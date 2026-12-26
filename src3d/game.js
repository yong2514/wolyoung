import { BALANCE } from '../src/config/balance.js';
import { Rng } from '../src/systems/rng.js';
import { GameClock, STEP } from '../src/systems/clock.js';
import { Leveling } from '../src/systems/leveling.js';
import { SpellBookCore } from '../src/systems/spellbookCore.js';
import { C3D } from './config.js';
import { enterPlace, travel, powerUp, recenter } from './places.js';
import { Player } from './player.js';
import { Enemies } from './enemies.js';
import { EnemyBullets } from './enemyAI.js';
import { Orbs } from './combat.js';
import { Fx } from './fx.js';
import { Impacts } from './impact.js';
import { Marks } from './marks.js';
import { Hud } from './hud.js';
import { FieldCards } from './cards.js';
import { SPELL_CLASSES } from './spells/index.js';
import { Bosses } from './bosses.js';
import { Companion } from './companion.js';
import { Revive } from './revive.js';
import { Jars } from './jars.js';
import { Realm } from './realm.js';
import { Chests } from './chests.js';
import { sfx } from '../src/systems/audio.js';
import { applyTraining } from './training.js';
import { checkDuel } from './duel.js';
import { updateEndless } from './endless.js';
import { skyRule } from '../src/systems/daily.js';
import { Crowd } from './crowd.js';
import { Mission } from './mission.js';
import { Blade } from './blade.js';

// 한 판 (3D): 장소 4곳을 차례로 지난다. 장소마다 길을 따라 앞으로 나아가 관문 하나(문지기 → 칼로 문 부수기 → 문 안의 요괴왕 결전, mission.js·showdown.js)를 지난다 → 다음 장소. 마지막은 요황.
// 게임은 2D와 같이 1/60초 걸음·게임 시계·시드 난수로 진행하고, 법술·카드 규칙(spellbookCore·cards)도 2D와 같은 것을 쓴다.
export class Game {
  constructor(view, models, input, opts) {
    this.view = view;
    this.models = models;
    this.input = input;
    this.seed = opts.seed;
    this.god = opts.god;
    this.speed = opts.speed;
    this.rng = new Rng(this.seed);
    this.fxRng = this.rng.fork('fx');
    this.cardRng = this.rng.fork('cards'); // 카드 순서 전용 → 같은 시드면 같은 카드
    this.autoRng = opts.auto ? this.rng.fork('auto') : null;
    this.clock = new GameClock();
    this.state = 'play'; // play · aim(멸요인 구역 고르기, 게임은 멈춤) · revive(부활을 묻는 중, 멈춤) · report(관문 결과를 보여 주는 중, 멈춤) · travel(장소 옮기는 중) · ending(요황 격파 연출) · over
    this.stats = { kills: 0, elites: 0, bosses: 0, summons: 0, compCasts: 0, jars: 0, chests: 0, seonok: 0, cardPicks: {}, fusions: [] };
    this.result = null;  // 끝났을 때 { win, reason }
    this.sky = opts.sky ?? skyRule(0); // 이번 주 천기 (켰을 때만. 없으면 모두 1)
    this.challenge = opts.challenge ?? null; // 오늘의 도전 { day, comp, spells, seed }
    this.rule = { effect: this.sky.effect, playerHp: this.sky.playerHp }; // 법술 책이 읽는 값
    this.regionIndex = BALANCE.regions[opts.region] ? opts.region : 0; // 지역 (요괴 숲 · 천계 폐허 · 봉인의 달)
    this.region = BALANCE.regions[this.regionIndex];
    this.sima = Math.min(BALANCE.sima.max, opts.sima ?? 0); // 심마 단계: 요괴가 세지고 점수·선옥이 는다
    this.enterPlace(opts.place ?? 0);
    this.mission = new Mission(this); // 장소의 길: 관문을 돌파하면 요괴왕이 온다
    this.fx = new Fx(this);
    this.impact = new Impacts(this); // 쏠 때·맞힐 때 번쩍이는 빛
    this.marks = new Marks(this);
    this.hud = new Hud(this);
    this.effects = { number: (x, y, text, color) => this.hud.toast(text, color) }; // 법술 책의 알림("○○ 효과 끝")
    this.player = new Player(this);
    this.enemies = new Enemies(this);
    this.bullets = new EnemyBullets(this);
    this.orbs = new Orbs(this);
    this.leveling = new Leveling();
    this.book = new SpellBookCore(this, SPELL_CLASSES);
    this.book.learn(BALANCE.spells.startWith, 1);
    for (const [key, lv] of opts.learn ?? []) this.book.learn(key, lv); // 점검용
    for (const key of this.challenge?.spells ?? []) this.book.learn(key, BALANCE.daily.challenge.level); // 오늘의 도전: 정해진 법술을 판 내내
    this.book.damageMult *= this.sky.playerDamage;
    this.duel = opts.duel ? { ...opts.duel, beaten: false, lampText: '' } : null; // 친구 도전장 (같은 시드·같은 동료)
    this.saved = !!opts.save; // 기록이 남는 판인가 (점검용 판은 아님)
    if (opts.save) applyTraining(this, opts.save); // 수련 (점검용 판·오늘의 도전은 뺀다)
    this.book.applySupports();
    this.player.hp = this.player.maxHp;
    this.companion = new Companion(this, opts.companion ?? 'seoha', opts.bond ?? 1); // 동료 (카드를 주우면 15초 함께)
    this.cards = new FieldCards(this);
    this.crowd = new Crowd(this); // 쓸어버리는 무기 (월광파 · 천뢰만상 · 유성우)
    this.blade = new Blade(this); // 월광검: 가까운 요괴를 저절로 벤다
    if ((opts.bond ?? 1) >= BALANCE.bond.auraAt) this.player.aura.material.color.set(this.companion.card.color); // 인연 10단계: 기운이 동료의 색으로
    this.bosses = new Bosses(this);
    this.jars = new Jars(this); // 폭발 항아리
    this.realm = new Realm(this); // 경지 돌파
    this.chests = new Chests(this); // 보물상자
    this.revive = new Revive(this); // 쓰러지면 한 판에 한 번 다시 일어선다
    if (this.placeIndex || this.regionIndex || this.sima) this.powerUp(this.placeIndex); // 점검용: 뒤 장소에서 시작
    this.waveIndex = -1;
    this.waveLabel = '';
    this.acc = 0;
    this.eliteQueue = [];
    this.autoVec = { x: 0, z: 0, until: 0 };
    this.near = [];
    this.view.follow(0, this.terrain.heightAt(0, 0), 0, true);
    this.hud.banner(this.place.name, '길을 따라 위쪽으로 · 요괴를 뚫고 관문까지');
  }

  /** 결전 중인가 (이 장소의 초대형 요괴와 1대1. 끝난 뒤 다음 장소로 가기 전까지) */
  get dueling() { return this.showdown?.place === this.placeIndex; }

  /** 이 장소에서 지난 시간 (게임 시간, ms) */
  placeTime(now) { return now - this.placeStart; }

  enterPlace(i) { enterPlace(this, i); }

  travel() { travel(this); }

  powerUp(i) { powerUp(this, i); }

  /** 판의 끝. 이기면 격파 연출을 보여 준 뒤 결과 화면 */
  finish(win, reason) {
    if (this.endless) { // 무한 모드의 끝: 버틴 시간만 따로
      if (!this.endless.over) { this.endless.over = true; this.state = 'over'; this.onEndless?.(this); }
      return;
    }
    if (this.result) return;
    this.result = { win, reason };
    const done = () => { if (!this.disposed) { this.state = 'over'; this.onOver?.(this); } };
    if (!win) { sfx.play('gameover'); done(); return; }
    this.state = 'ending';
    setTimeout(done, BALANCE.victory.resultDelayMs);
  }

  gainXp(v) { this.leveling.add(v); }

  /** 이번 걸음에 움직일 거리 */
  moveVector(dt, now) {
    if (!this.autoRng) return this.input.take();
    // 자동 플레이(점검용, 2D와 같은 방식): 카드가 있으면 가장 가까운 카드로, 대형 요괴가 있으면 그 둘레(약 200)를 돌고, 아니면 무작위로
    const a = this.autoVec;
    const p = this.player;
    const c = this.cards.nearest();
    const b = this.bosses.current;
    if (c) {
      const d = Math.hypot(c.x - p.x, c.z - p.z) || 1;
      a.x = (c.x - p.x) / d; a.z = (c.z - p.z) / d; a.until = 0;
    } else if (b) {
      const [dx, dz] = [b.x - p.x, b.z - p.z];
      const d = Math.hypot(dx, dz) || 1;
      const toward = d > 240 ? 1 : d < 160 ? -1 : 0;
      const [vx, vz] = [(dx / d) * toward - (dz / d) * 0.8, (dz / d) * toward + (dx / d) * 0.8];
      const m = Math.hypot(vx, vz) || 1;
      a.x = vx / m; a.z = vz / m; a.until = 0;
    } else if (now >= a.until) {
      const tg = this.mission.target; // 관문으로 가는 중이면 그쪽으로
      const th = tg ? Math.atan2(tg.z - p.z, tg.x - p.x) + (this.autoRng.next() - 0.5) * 0.7 : this.autoRng.next() * Math.PI * 2;
      const m = this.autoRng.chance(0.15) ? 0 : 1;
      a.x = Math.cos(th) * m; a.z = Math.sin(th) * m; a.until = now + this.autoRng.range(600, 1800);
    }
    const k = (BALANCE.player.speed * dt) / 1000;
    return { x: a.x * k, z: a.z * k };
  }

  waves(dt, now) {
    const W = BALANCE.waves;
    if (this.dueling) return; // 결전: 다른 요괴는 나오지 않는다
    // 장소마다 웨이브 2개(15초씩). 장소 번호가 오를수록 뒤쪽(센) 웨이브. 대형 요괴가 나오면 마지막(보스) 웨이브(요괴 적게)
    const last = W.list.length - 1;
    const local = this.mission.ratio >= C3D.mission.wave2At ? 1 : 0; // 문지기가 덤벼든 뒤로는 두 번째 웨이브
    const idx = this.endless ? last - 1 - (Math.floor(now / (W.waveSec * 1000)) % 2) : this.bosses.current ? last : Math.min(this.placeIndex * 2 + Math.min(local, 1), last - 1);
    if (idx !== this.waveIndex) {
      this.waveIndex = idx;
      const w = W.list[idx];
      this.waveLabel = w.boss ? `${this.place.name} · 대형 요괴` : `${this.place.name} · 웨이브 ${idx + 1}`;
      this.eliteQueue = (w.elites ?? []).flatMap((s) => Array(Math.round(this.sky.elites)).fill(now + s * 500)); // 천기: 정예 수
      for (let k = 0; k < (w.chests ?? 0) + (w.boss ? 0 : this.sky.chests); k++) this.chests.dropNear();
      if (this.endless) this.waveLabel = `무한 ${this.endless.level}단계`;
    }
    const w = W.list[this.waveIndex];
    this.acc += (w.rate * BALANCE.enemies.countMult * this.sky.count * (1 + BALANCE.sima.enemyCount * this.sima) * (this.endless?.count ?? 1) * dt) / 1000;
    while (this.acc >= 1) { this.acc -= 1; this.enemies.spawnRing(this.pickKey(w), now); }
    while (this.eliteQueue.length && now >= this.eliteQueue[0]) { this.eliteQueue.shift(); this.enemies.spawnRing(this.enemies.chaserKey(), now, true); }
  }

  pickKey(w) {
    let r = this.rng.next();
    for (const [k, v] of Object.entries(w.mix)) { if (r < v) return k === 'chaser' ? this.enemies.chaserKey() : this.region.swap[k] ?? k; r -= v; } // 지역마다 요괴 조합이 다르다
    return this.enemies.chaserKey();
  }

  step(dt) {
    const now = this.clock.now;
    this.player.update(dt, this.moveVector(dt, now), now);
    recenter(this);
    this.mission.update(now);
    this.waves(dt, now);
    this.enemies.update(dt, now);
    this.bosses.update(dt, now);
    if (this.endless) updateEndless(this, now);
    if (this.state !== 'play') return; // 다음 장소로 가기 시작함 · 요황에게 짐
    this.bullets.update(dt, now);
    this.book.update(dt, now);
    this.companion.update(dt, now);
    this.jars.update(dt, now);
    this.crowd.update(dt, now);
    this.blade.update(dt, now);
    this.chests.update(now);
    this.realm.check(now);
    if (this.duel && !this.endless) checkDuel(this); // 친구 도전장: 점수를 넘었나
    this.orbs.update(dt);
    this.cards.update();
    while (this.leveling.pending > 0) { this.leveling.pending--; this.cards.dropGroup(now); sfx.play('levelup'); } // 레벨업 → 카드 3장이 둘레에 떨어진다
    this.physics.step(dt / 1000);
    if (this.player.hp <= 0 && !this.revive.offer()) this.finish(false, '쓰러졌다');
  }

  /** 멸요인: 게임을 멈추고 원을 옮겨 자리를 고른다. 「발동」하면 onFire(x, z) */
  startAim(radius, onFire) {
    const p = this.player;
    this.state = 'aim';
    this.input.reset();
    this.aimS = { x: p.x, z: p.z, r: radius, onFire };
    this.aimRing ??= this.marks.plane('white', 0xe6dcff, 0.95, true);
    this.aimFill ??= this.marks.plane('white', 0xb9a6e8, 0.22);
    this.aimRing.visible = this.aimFill.visible = true;
    this.hud.aim(true);
  }

  endAim(fire) {
    if (this.state !== 'aim') return;
    const a = this.aimS;
    this.aimRing.visible = this.aimFill.visible = false;
    this.hud.aim(false);
    this.input.reset();
    this.state = 'play';
    if (fire) a.onFire(a.x, a.z);
  }

  aimFrame() {
    const a = this.aimS;
    const p = this.player;
    const m = this.input.takeAll();
    a.x += m.x; a.z += m.z;
    const d = Math.hypot(a.x - p.x, a.z - p.z);
    const R = C3D.spells.aimReach;
    if (d > R) { a.x = p.x + ((a.x - p.x) / d) * R; a.z = p.z + ((a.z - p.z) / d) * R; }
    this.world.clamp(a, 0);
    this.marks.sit(this.aimRing, a.x, a.z, a.r);
    this.marks.sit(this.aimFill, a.x, a.z, a.r);
    this.hud.aimCount(this.enemies.within(a.x, a.z, a.r, this.near).length);
  }

  /** 한 화면: 실제로 지난 시간(ms)만큼 게임을 진행하고 그린다 */
  frame(delta, t) {
    if (this.state === 'play' || this.state === 'ending') {
      this.clock.feed(delta, this.speed);
      while (this.state === 'play' && this.clock.take()) this.step(STEP);
    } else if (this.state === 'aim') this.aimFrame();
    else if (this.state === 'revive') this.revive.frame(delta);
    const now = this.clock.now;
    const p = this.player;
    this.fx.update(delta);
    this.impact.update(delta);
    this.marks.update(delta);
    p.draw(now);
    this.blade.draw(delta, t, now);
    this.mission.draw(t);
    this.enemies.draw(now, t);
    this.bullets.draw();
    this.orbs.draw(t);
    this.cards.draw(t);
    this.companion.draw(now);
    this.jars.draw(now, t);
    this.chests.draw(t);
    this.realm.draw();
    sfx.music.set(this.state === 'over' ? 'menu' : this.bosses.current ? 'boss' : 'battle');
    this.world.update(t, p);
    const [jx, jy] = this.fx.jitter();
    this.view.follow(p.x, p.y, p.z, false, jx, jy);
    this.hud.update(delta);
    this.view.render();
  }

  /** 점수 = 처치 수 + 버틴 초 × 10 + 경지 보너스 + 요황 봉인 보너스 (2D와 같은 값) */
  get score() { return Math.round((this.stats.kills + Math.floor(this.clock.now / 1000) * BALANCE.score.perSecond + BALANCE.score.realmBonus[this.realm.index] + (this.result?.win ? BALANCE.score.clearBonus : 0)) * (1 + BALANCE.sima.score * this.sima)); }

  dispose() {
    this.disposed = true;
    this.clock.scale = 1;
    this.hud.fade(false);
    this.hud.boss(null);
    this.hud.skill(false);
    this.crowd.dispose();
    this.hud.aim(false);
    this.revive.show(false);
    this.physics.dispose();
    this.nav.crowd.destroy();
    this.nav.navMesh.destroy();
    const sc = this.view.scene;
    for (const o of [...sc.children]) if (!o.isLight && o !== this.view.moon.target) sc.remove(o);
  }
}

import { BALANCE } from '../src/config/balance.js';
import { Rng } from '../src/systems/rng.js';
import { GameClock, STEP } from '../src/systems/clock.js';
import { Leveling } from '../src/systems/leveling.js';
import { SpellBookCore } from '../src/systems/spellbookCore.js';
import { C3D } from './config.js';
import { Terrain } from './terrain.js';
import { World } from './world.js';
import { Physics } from './physics.js';
import { Nav } from './nav.js';
import { Player } from './player.js';
import { Enemies } from './enemies.js';
import { EnemyBullets } from './enemyAI.js';
import { Orbs } from './combat.js';
import { Fx } from './fx.js';
import { Marks } from './marks.js';
import { Hud } from './hud.js';
import { FieldCards } from './cards.js';
import { SPELL_CLASSES } from './spells/index.js';

// 한 판 (3D): 달빛 숲에서 요괴 무리를 법술로 물리친다. 웨이브는 15초마다 거세진다.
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
    this.state = 'play'; // play · aim(멸요인 구역 고르기, 게임은 멈춤) · over
    this.stats = { kills: 0, elites: 0, cardPicks: {}, fusions: [] };
    this.rule = { effect: 1, playerHp: 1 }; // (법술 책이 읽는 값. 천기·수련은 나중 단계)
    this.place = BALANCE.arena.places[0];
    this.terrain = new Terrain(this.seed % 100000, BALANCE.arena, C3D.terrain);
    view.scene.add(this.terrain.mesh);
    this.world = new World(this, this.place);
    this.physics = new Physics(this.terrain, this.world.obstacles, C3D.corpse.cap);
    this.nav = new Nav(BALANCE.arena, this.world.obstacles, C3D.enemyCap + 4, C3D.nav);
    this.fx = new Fx(this);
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
    this.cards = new FieldCards(this);
    this.waveIndex = -1;
    this.waveLabel = '';
    this.acc = 0;
    this.eliteQueue = [];
    this.autoVec = { x: 0, z: 0, until: 0 };
    this.near = [];
    this.view.follow(0, this.terrain.heightAt(0, 0), 0, true);
    this.hud.banner(this.place.name, '요괴를 물리치고 영기 구슬을 모으자');
  }

  gainXp(v) { this.leveling.add(v); }

  /** 이번 걸음에 움직일 거리 */
  moveVector(dt, now) {
    if (!this.autoRng) return this.input.take();
    const a = this.autoVec; // 자동 플레이(점검용): 무작위로 걷고, 가끔 가까운 카드를 주우러 간다
    if (now >= a.until) {
      const c = this.cards.nearest();
      const p = this.player;
      const th = c && this.autoRng.chance(0.6) ? Math.atan2(c.z - p.z, c.x - p.x) : this.autoRng.next() * Math.PI * 2;
      const m = this.autoRng.chance(0.15) ? 0 : 1;
      a.x = Math.cos(th) * m; a.z = Math.sin(th) * m; a.until = now + this.autoRng.range(500, 1500);
    }
    const k = (BALANCE.player.speed * dt) / 1000;
    return { x: a.x * k, z: a.z * k };
  }

  waves(dt, now) {
    const W = BALANCE.waves;
    const idx = Math.min(Math.floor(now / (W.waveSec * 1000)), W.list.length - 2);
    if (idx !== this.waveIndex) {
      this.waveIndex = idx;
      const w = W.list[idx];
      this.waveLabel = `웨이브 ${idx + 1} · ${w.label}`;
      this.eliteQueue = (w.elites ?? []).map((s) => now + s * 500);
      if (idx > 0) this.hud.banner(`웨이브 ${idx + 1}`, w.label);
    }
    const w = W.list[this.waveIndex];
    this.acc += (w.rate * BALANCE.enemies.countMult * dt) / 1000;
    while (this.acc >= 1) { this.acc -= 1; this.enemies.spawnRing(this.pickKey(w), now); }
    while (this.eliteQueue.length && now >= this.eliteQueue[0]) { this.eliteQueue.shift(); this.enemies.spawnRing(this.enemies.chaserKey(), now, true); }
  }

  pickKey(w) {
    let r = this.rng.next();
    for (const [k, v] of Object.entries(w.mix)) { if (r < v) return k === 'chaser' ? this.enemies.chaserKey() : k; r -= v; }
    return this.enemies.chaserKey();
  }

  step(dt) {
    const now = this.clock.now;
    this.player.update(dt, this.moveVector(dt, now), now);
    this.waves(dt, now);
    this.enemies.update(dt, now);
    this.bullets.update(dt, now);
    this.book.update(dt, now);
    this.orbs.update(dt);
    this.cards.update();
    while (this.leveling.pending > 0) { this.leveling.pending--; this.cards.dropGroup(now); } // 레벨업 → 카드 3장이 둘레에 떨어진다
    this.physics.step(dt / 1000);
    if (this.player.hp <= 0) { this.state = 'over'; this.onOver?.(this); }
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
    if (this.state === 'play') {
      this.clock.feed(delta, this.speed);
      while (this.state === 'play' && this.clock.take()) this.step(STEP);
    } else if (this.state === 'aim') this.aimFrame();
    const now = this.clock.now;
    const p = this.player;
    this.fx.update(delta);
    this.marks.update(delta);
    p.draw(now);
    this.enemies.draw(now, t);
    this.bullets.draw();
    this.orbs.draw(t);
    this.cards.draw(t);
    this.world.update(t, p);
    const [jx, jy] = this.fx.jitter();
    this.view.follow(p.x, p.y, p.z, false, jx, jy);
    this.hud.update(delta);
    this.view.render();
  }

  get score() { return this.stats.kills + Math.floor(this.clock.now / 1000) * 10; }

  dispose() {
    this.hud.skill(false);
    this.hud.aim(false);
    this.physics.dispose();
    this.nav.crowd.destroy();
    this.nav.navMesh.destroy();
    const sc = this.view.scene;
    for (const o of [...sc.children]) if (!o.isLight && o !== this.view.moon.target) sc.remove(o);
  }
}

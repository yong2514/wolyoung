import { BALANCE } from '../src/config/balance.js';
import { Rng } from '../src/systems/rng.js';
import { GameClock, STEP } from '../src/systems/clock.js';
import { Leveling } from '../src/systems/leveling.js';
import { C3D } from './config.js';
import { Terrain } from './terrain.js';
import { World } from './world.js';
import { Physics } from './physics.js';
import { Nav } from './nav.js';
import { Player } from './player.js';
import { Enemies } from './enemies.js';
import { Swords, Orbs } from './combat.js';
import { Fx } from './fx.js';
import { Hud } from './hud.js';

// 한 판 (3D 1단계): 달빛 숲에서 요괴 무리를 비검으로 물리친다. 웨이브는 15초마다 거세진다.
// 게임은 2D와 같이 1/60초 걸음·게임 시계·시드 난수로 진행한다.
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
    this.autoRng = opts.auto ? this.rng.fork('auto') : null;
    this.clock = new GameClock();
    this.state = 'play';
    this.stats = { kills: 0, elites: 0 };
    this.place = BALANCE.arena.places[0];
    this.magnetMult = 1;
    this.terrain = new Terrain(this.seed % 100000, BALANCE.arena, C3D.terrain);
    view.scene.add(this.terrain.mesh);
    this.world = new World(this, this.place);
    this.physics = new Physics(this.terrain, this.world.obstacles, C3D.corpse.cap);
    this.nav = new Nav(BALANCE.arena, this.world.obstacles, C3D.enemyCap + 4, C3D.nav);
    this.fx = new Fx(this);
    this.hud = new Hud(this);
    this.player = new Player(this);
    this.enemies = new Enemies(this);
    this.swords = new Swords(this);
    this.orbs = new Orbs(this);
    this.leveling = new Leveling();
    this.waveIndex = -1;
    this.waveLabel = '';
    this.acc = 0;
    this.eliteQueue = [];
    this.autoVec = { x: 0, z: 0, until: 0 };
    this.view.follow(0, this.terrain.heightAt(0, 0), 0, true);
    this.hud.banner(this.place.name, '요괴를 물리치고 영기 구슬을 모으자');
  }

  gainXp(v) {
    const lv = this.leveling;
    const before = lv.level;
    lv.add(v);
    if (lv.level === before) return;
    lv.pending = 0;
    const G = C3D.growth; // (임시) 레벨업 카드가 들어오기 전까지: 비검이 저절로 강해진다
    const p = this.player;
    p.heal(G.healPerLevel * (lv.level - before));
    const sl = Math.min(BALANCE.spells.maxLevel, 1 + Math.floor((lv.level - 1) / G.swordEvery));
    this.swords.damageMult = 1 + G.damagePerLevel * (lv.level - 1);
    if (sl > this.swords.level) { this.swords.level = sl; this.hud.banner(`비검 ${sl}단계`, '검이 더 강해졌다'); }
    this.fx.burst(p.x, p.y + 40, p.z, 26, 0x8fd8ff, 260);
  }

  /** 이번 걸음에 움직일 거리 */
  moveVector(dt, now) {
    if (!this.autoRng) return this.input.take();
    const a = this.autoVec; // 자동 플레이(점검용): 무작위로 걷는다
    if (now >= a.until) {
      const th = this.autoRng.next() * Math.PI * 2;
      const m = this.autoRng.chance(0.15) ? 0 : 1;
      a.x = Math.cos(th) * m; a.z = Math.sin(th) * m; a.until = now + this.autoRng.range(600, 1800);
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
    this.swords.update(dt, now);
    this.orbs.update(dt);
    this.physics.step(dt / 1000);
    if (this.player.hp <= 0) { this.state = 'over'; this.onOver?.(this); }
  }

  /** 한 화면: 실제로 지난 시간(ms)만큼 게임을 진행하고 그린다 */
  frame(delta, t) {
    if (this.state === 'play') {
      this.clock.feed(delta, this.speed);
      while (this.state === 'play' && this.clock.take()) this.step(STEP);
    }
    const now = this.clock.now;
    const p = this.player;
    this.fx.update(delta);
    p.draw(now);
    this.enemies.draw(now, t);
    this.orbs.draw(t);
    this.world.update(t, p);
    const [jx, jy] = this.fx.jitter();
    this.view.follow(p.x, p.y, p.z, false, jx, jy);
    this.hud.update(delta);
    this.view.render();
  }

  get score() { return this.stats.kills + Math.floor(this.clock.now / 1000) * 10; }

  dispose() {
    this.physics.dispose();
    this.nav.crowd.destroy();
    this.nav.navMesh.destroy();
    const sc = this.view.scene;
    for (const o of [...sc.children]) if (!o.isLight && o !== this.view.moon.target) sc.remove(o);
  }
}

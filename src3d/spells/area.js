import { AttackSpell } from '../../src/systems/spells/base.js';
import { C3D } from '../config.js';

// 한 번에 넓게 치는 법술: 뇌부 · 빙결 · 청염 · 월하봉마진(합일)

/** 뇌부: 가까이 있는 요괴 가운데 무작위로 낙뢰 (범위 피해) */
export class Thunder extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'thunder');
    this.cands = [];
    this.near = [];
  }

  update(dt, now) {
    if (!this.ready(now)) return;
    const g = this.scene;
    const p = g.player;
    const cands = g.enemies.within(p.x, p.z, C3D.spells.thunderRange, this.cands);
    if (!cands.length) { this.nextAt = now + 200; return; }
    const r = this.stat('radius');
    const dmg = this.damage();
    for (let k = 0; k < this.stat('strikes'); k++) {
      const t = cands[Math.floor(g.rng.next() * cands.length)];
      const [x, z] = [t.x, t.z];
      g.marks.bolt(x, z);
      g.marks.flash('ring', x, z, { r0: r * 0.5, r1: r * 1.1, life: 280, color: 0xbcd4ff });
      g.marks.flash('disc', x, z, { r0: r, r1: r * 1.6, life: 200, color: 0xd6e6ff, alpha: 0.8 });
      g.fx.burst(x, t.y + 10, z, 14, 0xd6e6ff, 320);
      g.impact.pop(x, t.y + 30, z, 230, 0xcfe2ff, 220);
      for (const e of g.enemies.within(x, z, r, this.near)) g.enemies.hit(e, dmg, now, x, z);
    }
    g.fx.shake(5);
    this.nextAt = now + this.cooldown();
  }
}

/** 빙결: 내 둘레를 얼려 피해 + 느리게 */
export class Frost extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'frost');
    this.near = [];
  }

  update(dt, now) {
    if (!this.ready(now)) return;
    const g = this.scene;
    const p = g.player;
    const r = this.stat('radius');
    const dmg = this.damage();
    for (const e of g.enemies.within(p.x, p.z, r, this.near)) {
      g.enemies.slow(e, this.stat('slowMult'), this.stat('slowMs'), now);
      g.enemies.hit(e, dmg, now);
    }
    g.marks.flash('ring', p.x, p.z, { r0: r * 0.25, r1: r, life: 380, color: 0x9fdcff });
    g.marks.flash('disc', p.x, p.z, { r0: r * 0.5, r1: r * 1.2, life: 320, color: 0x6fc4ff, alpha: 0.8 });
    g.fx.burst(p.x, p.y + 20, p.z, 22, 0xcfefff, 340);
    g.impact.pop(p.x, p.y + 30, p.z, 280, 0x9fdcff, 260);
    this.nextAt = now + this.cooldown();
  }
}

/** 청염: 가장 가까운 적 쪽으로 부채꼴 푸른 불꽃 */
export class BlueFlame extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'blueFlame');
    this.near = [];
  }

  update(dt, now) {
    if (!this.ready(now)) return;
    const g = this.scene;
    const p = g.player;
    const range = this.stat('range');
    const target = g.enemies.nearest(p.x, p.z, range + 40);
    if (!target) { this.nextAt = now + 150; return; }
    const dir = Math.atan2(target.z - p.z, target.x - p.x);
    p.face(dir, now);
    const deg = this.stat('angleDeg');
    const half = ((deg / 2) * Math.PI) / 180;
    const dmg = this.damage();
    for (const e of g.enemies.within(p.x, p.z, range, this.near)) {
      const [dx, dz] = [e.x - p.x, e.z - p.z];
      let da = Math.atan2(dz, dx) - dir;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) <= half + e.radius / Math.max(Math.hypot(dx, dz), 1)) g.enemies.hit(e, dmg, now, p.x, p.z, true);
    }
    g.marks.flash('fan', p.x, p.z, { r0: range * 0.55, r1: range, life: 280, color: 0x5fb0ff, alpha: 0.85, tex: 'glow', dir, angleDeg: deg });
    g.marks.flash('fan', p.x, p.z, { r0: range * 0.3, r1: range * 0.75, life: 220, color: 0xcfeaff, alpha: 0.7, dir, angleDeg: deg });
    g.impact.pop(p.x + Math.cos(dir) * 26, p.y + 34, p.z + Math.sin(dir) * 26, 170, 0x7fc4ff, 200);
    for (let k = 0; k < 9; k++) {
      const a = dir + (g.fxRng.next() - 0.5) * half * 2;
      const d = range * g.fxRng.range(0.3, 0.9);
      g.fx.burst(p.x + Math.cos(a) * d, p.y + 14, p.z + Math.sin(a) * d, 3, 0x7fc4ff, 200);
    }
    this.nextAt = now + this.cooldown();
  }
}

/** 월하봉마진 = 부적진 + 월륜: 주기적으로 큰 봉인진 → 안의 요괴 멈춤 + 피해 */
export class MoonSeal extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'moonSeal');
    this.near = [];
  }

  update(dt, now) {
    if (!this.ready(now)) return;
    const g = this.scene;
    const p = g.player;
    const r = this.stat('radius');
    for (const e of g.enemies.within(p.x, p.z, r, this.near)) {
      g.enemies.stun(e, this.stat('stunMs'), now);
      g.enemies.hit(e, this.damage(), now);
    }
    g.marks.flash('ring', p.x, p.z, { r0: r * 0.2, r1: r, life: 650, color: 0xe6dcff });
    g.marks.flash('disc', p.x, p.z, { r0: r * 0.5, r1: r, life: 650, color: 0xf3e6b0, alpha: 0.7, tex: 'lotus' });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + now / 500;
      g.marks.bolt(p.x + Math.cos(a) * r * 0.8, p.z + Math.sin(a) * r * 0.8, 0xe6dcff);
    }
    g.fx.shake(5);
    this.nextAt = now + this.cooldown();
  }
}

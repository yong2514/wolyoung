import { AttackSpell } from '../../src/systems/spells/base.js';
import { C3D } from '../config.js';

// 땅에 깔리는 법술: 연화진 · 빙련결계(합일) · 부적진

/** 연화진: 선 자리에 연꽃 장판. 안의 요괴에게 tickMs마다 피해 */
export class Lotus extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'lotus');
    this.near = [];
    this.zones = [];
    this.free = [];
  }

  update(dt, now) {
    const g = this.scene;
    if (this.ready(now)) {
      const z = this.free.pop() ?? (this.zones.length < C3D.spells.lotusCap ? { mesh: g.marks.plane('lotus', 0xffb8e0, 0) } : null);
      if (z) {
        const p = g.player;
        Object.assign(z, { x: p.x, z: p.z, r: this.stat('radius'), born: now, dieAt: now + this.stat('durationMs'), nextTick: now, damage: this.damage() });
        z.mesh.visible = true;
        this.zones.push(z);
        g.marks.flash('ring', z.x, z.z, { r0: z.r * 0.3, r1: z.r, life: 300, color: 0xffc8e8 });
      }
      this.nextAt = now + this.cooldown();
    }
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      if (now >= z.dieAt) { z.mesh.visible = false; this.free.push(z); this.zones.splice(i, 1); continue; }
      z.mesh.material.opacity = 0.8 * Math.min(1, (now - z.born) / 200, (z.dieAt - now) / 300);
      g.marks.sit(z.mesh, z.x, z.z, z.r, now / 1500);
      if (now < z.nextTick) continue;
      z.nextTick = now + this.stat('tickMs');
      for (const e of g.enemies.within(z.x, z.z, z.r, this.near)) g.enemies.hit(e, z.damage, now, z.x, z.z);
    }
  }

  destroy() {
    for (const z of [...this.zones, ...this.free]) this.scene.view.scene.remove(z.mesh);
    this.zones.length = 0; this.free.length = 0;
  }
}

/** 빙련결계 = 연화진 + 빙결: 나를 따라다니는 얼음 연꽃 */
export class FrostLotus extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'frostLotus');
    this.near = [];
    this.nextTick = 0;
    this.mesh = game.marks.plane('lotus', 0x8fdcff, 0.75);
    this.edge = game.marks.plane('white', 0xcfefff, 0.6, true);
    this.mesh.visible = this.edge.visible = true;
  }

  update(dt, now) {
    const g = this.scene;
    const p = g.player;
    const r = this.stat('radius');
    g.marks.sit(this.mesh, p.x, p.z, r, now / 1800);
    g.marks.sit(this.edge, p.x, p.z, r);
    if (now < this.nextTick) return;
    this.nextTick = now + this.stat('tickMs');
    for (const e of g.enemies.within(p.x, p.z, r, this.near)) {
      g.enemies.slow(e, this.stat('slowMult'), this.stat('slowMs'), now);
      g.enemies.hit(e, this.damage(), now);
    }
  }

  destroy() { this.scene.view.scene.remove(this.mesh, this.edge); }
}

/** 부적진: 내 둘레에 부적을 놓는다. 요괴가 가까이 오거나 시간이 지나면 폭발 */
export class Talisman extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'talisman');
    this.near = [];
    this.live = [];
    this.free = [];
  }

  update(dt, now) {
    const g = this.scene;
    if (this.ready(now)) {
      const p = g.player;
      for (let i = 0; i < this.stat('count'); i++) {
        const t = this.free.pop() ?? (this.live.length < C3D.spells.talismanCap ? { mesh: g.marks.plane('talisman', 0xffffff, 0.6) } : null);
        if (!t) break;
        const a = g.rng.next() * Math.PI * 2;
        const d = g.rng.range(20, this.stat('scatter'));
        Object.assign(t, { x: p.x + Math.cos(a) * d, z: p.z + Math.sin(a) * d, armAt: now + this.stat('armMs'), dieAt: now + this.stat('fuseMs'), yaw: g.rng.next() * 6 });
        t.mesh.material.blending = 1; // 종이는 그대로 보이게 (보통 섞기)
        t.mesh.visible = true;
        g.marks.sit(t.mesh, t.x, t.z, C3D.spells.talismanSize, t.yaw);
        this.live.push(t);
      }
      this.nextAt = now + this.cooldown();
    }
    const trig = this.stat('triggerRadius');
    for (let i = this.live.length - 1; i >= 0; i--) {
      const t = this.live[i];
      if (now < t.armAt) continue;
      t.mesh.material.opacity = 0.75 + 0.25 * Math.sin(now / 90); // 준비되면 깜빡
      if (now >= t.dieAt || g.enemies.within(t.x, t.z, trig, this.near).length) { this.explode(t, now); this.live.splice(i, 1); }
    }
  }

  explode(t, now) {
    const g = this.scene;
    const r = this.stat('radius');
    const dmg = this.damage();
    for (const e of g.enemies.within(t.x, t.z, r, this.near)) g.enemies.hit(e, dmg, now, t.x, t.z);
    g.marks.flash('ring', t.x, t.z, { r0: r * 0.3, r1: r * 1.15, life: 420, color: 0xf3e6b0 });
    g.marks.flash('ring', t.x, t.z, { r0: r * 0.2, r1: r * 0.7, life: 300, color: 0xffffff });
    g.marks.flash('disc', t.x, t.z, { r0: r * 0.6, r1: r * 1.5, life: 280, color: 0xffe9a8, alpha: 1 });
    const y = g.terrain.heightAt(t.x, t.z) + 10;
    g.fx.burst(t.x, y, t.z, 18, 0xf3e6b0, 340);
    g.fx.burst(t.x, y, t.z, 6, 0xffffff, 220);
    g.fx.shake(4);
    t.mesh.visible = false;
    this.free.push(t);
  }

  destroy() {
    for (const t of [...this.live, ...this.free]) this.scene.view.scene.remove(t.mesh);
    this.live.length = 0; this.free.length = 0;
  }
}

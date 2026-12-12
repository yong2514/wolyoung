import { BALANCE } from '../config/balance.js';
import { Pool } from './pool.js';
import { sfx } from './audio.js';

const WARN = 0xff9a2e;   // 예고 (주황)
const DANGER = 0xff5a3c; // 공격 (붉은)
const TAU = Math.PI * 2;

// 요황 내려찍기: 내 자리 + 둘레에 예고 원 → warnMs 뒤 폭발 (bosses.js에서 나눔)
export class SlamZones {
  constructor(scene) {
    this.scene = scene;
    this.pool = new Pool(() => ({
      fill: scene.add.circle(0, 0, 10, WARN, 0.2).setDepth(4).setVisible(false),
      ring: scene.add.image(0, 0, 'ring').setTint(WARN).setDepth(4).setVisible(false),
      x: 0, y: 0, r: 0, at: 0, warn: 0,
    }), 12, 6);
  }

  /** 예고 원 놓기. rage: 광폭화 배율 */
  start(sl, ph, now, rage) {
    const sc = this.scene;
    const p = sc.player;
    for (let i = 0; i < sl.count[ph]; i++) {
      const z = this.pool.get();
      if (!z) break;
      const a = sc.rng.next() * TAU;
      const d = i === 0 ? 0 : sc.rng.range(sl.radius, sl.spread);
      z.x = p.x + Math.cos(a) * d;
      z.y = p.y + Math.sin(a) * d;
      sc.arena.clamp(z, 20);
      z.r = sl.radius;
      z.warn = sl.warnMs;
      z.at = now + sl.warnMs;
      z.damage = sl.damage * rage * sc.enemies.dmgMult * BALANCE.enemies.damageMult;
      z.fill.setPosition(z.x, z.y).setRadius(z.r).setFillStyle(WARN, 0.15).setVisible(true);
      z.ring.setPosition(z.x, z.y).setScale(z.r / 32).setTint(WARN).setAlpha(0.8).setVisible(true);
    }
  }

  update(now) {
    const sc = this.scene;
    const p = sc.player;
    const list = this.pool.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const z = list[i];
      const k = 1 - (z.at - now) / z.warn; // 0 → 1
      z.fill.setFillStyle(k > 0.75 ? DANGER : WARN, 0.15 + 0.3 * k);
      if (now < z.at) continue;
      sc.effects.flash('ring', z.x, z.y, { life: 300, scale: (z.r / 32) * 0.5, scaleTo: z.r / 32, tint: DANGER, depth: 27 });
      sc.effects.burst(z.x, z.y, DANGER, 8);
      if (Math.hypot(p.x - z.x, p.y - z.y) <= z.r + p.radius) p.hurt(z.damage, now);
      sfx.play('boom');
      this.free(z);
    }
  }

  clear() {
    for (const z of this.pool.active.slice()) this.free(z);
  }

  free(z) {
    z.fill.setVisible(false);
    z.ring.setVisible(false);
    this.pool.release(z);
  }
}

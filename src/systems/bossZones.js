import { BALANCE } from '../config/balance.js';
import { Pool } from './pool.js';
import { sfx } from './audio.js';

const WARN = 0xff9a2e;   // 예고 (주황)
const DANGER = 0xff5a3c; // 공격 (붉은)
const TAU = Math.PI * 2;

// 요황 내려찍기·천뢰: 내 자리 + 둘레에 예고 원 → warnMs 뒤 폭발 (bosses.js에서 나눔)
export class SlamZones {
  constructor(scene) {
    this.scene = scene;
    this.pool = new Pool(() => ({
      fill: scene.add.circle(0, 0, 10, WARN, 0.2).setDepth(4).setVisible(false),
      ring: scene.add.image(0, 0, 'ring').setTint(WARN).setDepth(4).setVisible(false),
      x: 0, y: 0, r: 0, at: 0, warn: 0,
    }), 40, 6);
  }

  /** 예고 원 놓기. rage: 광폭화 배율 */
  start(sl, ph, now, rage) {
    const sc = this.scene;
    const p = sc.player;
    for (let i = 0; i < sl.count[ph]; i++) {
      const a = sc.rng.next() * TAU;
      const d = i === 0 ? 0 : sc.rng.range(sl.radius, sl.spread);
      this.put(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, sl, sl.warnMs, now, rage);
    }
  }

  /** 천뢰 (천계 폐허): 요황에서 내 쪽으로 줄지어 떨어진다. 2단계는 세 줄 */
  rain(c, ph, now, rage, e) {
    const p = this.scene.player;
    const ar = this.scene.arena;
    const aim = Math.atan2(p.y - e.y, p.x - e.x);
    const lines = c.lines[ph];
    for (let l = 0; l < lines; l++) {
      const a = aim + (l - (lines - 1) / 2) * c.spreadRad;
      for (let i = 1; i <= c.count; i++) {
        const x = e.x + Math.cos(a) * c.spacing * i;
        const y = e.y + Math.sin(a) * c.spacing * i;
        if (x < ar.x0 || x > ar.x1 || y < ar.y0 || y > ar.y1) break; // 결계 벽 밖은 빼고
        this.put(x, y, c, c.warnMs + i * c.gapMs, now, rage);
      }
    }
  }

  put(x, y, c, warnMs, now, rage) {
    const z = this.pool.get();
    if (!z) return;
    const sc = this.scene;
    z.x = x; z.y = y;
    sc.arena.clamp(z, 20);
    z.r = c.radius;
    z.warn = warnMs;
    z.at = now + warnMs;
    z.damage = c.damage * rage * sc.enemies.dmgMult * BALANCE.enemies.damageMult;
    z.fill.setPosition(z.x, z.y).setRadius(z.r).setFillStyle(WARN, 0.15).setVisible(true);
    z.ring.setPosition(z.x, z.y).setScale(z.r / 32).setTint(WARN).setAlpha(0.8).setVisible(true);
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

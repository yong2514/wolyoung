import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';

// 특수 요괴의 행동 (규칙·수치는 2D와 같다). 위협적인 공격은 모두 주황 → 붉은 예고를 땅에 먼저 보여 준다.
// e.ai = { st: 상태, t: 상태가 끝나는 시각, dx·dz: 고정된 방향 }, e.hold = 서 있기(길 찾기 멈춤), e.warn = 땅 위 예고 그림
const WARN = 0xff9a2e;   // 예고 (주황)
const DANGER = 0xff5a3c; // 공격 (붉은)

/** 길을 다시 물을 때 갈 곳. 서 있어야 하면 제자리 */
export function aiGoal(e, p, out) {
  out.x = p.x; out.z = p.z;
  if (e.hold) { out.x = e.x; out.z = e.z; return out; }
  if (e.key !== 'ranged') return out;
  const c = e.def; // 원귀: 거리를 둔다
  const [dx, dz] = [p.x - e.x, p.z - e.z];
  const d = Math.hypot(dx, dz) || 1;
  if (d > c.keepRange + 20) return out;
  const back = d < c.keepRange - 40 ? C3D.ai.backOff : 0;
  out.x = e.x - (dx / d) * back; out.z = e.z - (dz / d) * back;
  return out;
}

export function hold(sys, e, on) {
  e.hold = on;
  if (!on) { sys.warnFree(e); sys.game.nav.goto(e.agent, sys.game.player.x, sys.game.player.z); }
}

export const AI = {
  /** 돌진귀: 가까우면 멈추고 예고선 → 그 방향으로 빠르게 돌진 → 쉬기 */
  charger(sys, e, s, now, dx, dz, d) {
    const c = e.def;
    const ai = e.ai;
    const g = sys.game;
    if (ai.st === 'walk') {
      if (d >= c.triggerRange || now < ai.t) return;
      Object.assign(ai, { st: 'windup', t: now + c.windupMs, dx: dx / d, dz: dz / d, sx: e.x, sz: e.z, len: (c.dashSpeed * c.dashMs) / 1000 + e.radius });
      hold(sys, e, true);
      sys.warnTake(e, 'line', WARN);
    } else if (ai.st === 'windup') {
      const k = 1 - (ai.t - now) / c.windupMs; // 0 → 1 점점 진하게
      e.warn.material.opacity = 0.3 + 0.6 * k;
      g.marks.line(e.warn, ai.sx, ai.sz, ai.dx, ai.dz, ai.len, C3D.ai.lineW * e.scale);
      if (now >= ai.t) { ai.st = 'dash'; ai.t = now + c.dashMs; e.warn.material.color.set(DANGER); }
    } else {
      const v = c.dashSpeed * s * (now < e.slowUntil ? e.slowMult : 1);
      e.x += ai.dx * v; e.z += ai.dz * v;
      g.world.block(e, e.radius);
      g.world.clamp(e, e.radius);
      sys.place(e);
      e.warn.material.opacity = Math.max(0, (ai.t - now) / c.dashMs) * 0.6;
      if (now >= ai.t) { ai.st = 'walk'; ai.t = now + c.restMs; hold(sys, e, false); }
    }
  },

  /** 원귀: 거리 유지, 주기적으로 빛을 모았다가(예고) 탄 발사 */
  ranged(sys, e, s, now, dx, dz, d) {
    const c = e.def;
    const ai = e.ai;
    if (ai.st === 'walk') {
      if (!ai.nextFire) ai.nextFire = now + c.fireEveryMs * (0.5 + sys.game.rng.next() * 0.5);
      if (now < ai.nextFire || d >= c.keepRange + 160) return;
      ai.st = 'charge'; ai.t = now + c.chargeMs;
      hold(sys, e, true);
      sys.warnTake(e, 'ring', WARN);
      e.warn.material.opacity = 0.9;
    } else {
      const k = 1 - (ai.t - now) / c.chargeMs;
      sys.game.marks.sit(e.warn, e.x, e.z, e.radius * (2.8 - 1.9 * k)); // 빛이 모인다
      if (now < ai.t) return;
      sys.game.bullets.fire(e.x, e.z, dx / d, dz / d, c, e.elite);
      ai.st = 'walk'; ai.nextFire = now + c.fireEveryMs;
      hold(sys, e, false);
    }
  },

  /** 폭귀: 빠르게 다가와 멈추고, 예고 원이 진해진 뒤 폭발 (스스로 사라짐) */
  bomber(sys, e, s, now, dx, dz, d) {
    const c = e.def;
    const ai = e.ai;
    const g = sys.game;
    const R = c.blastRadius * (e.elite ? 1.4 : 1);
    if (ai.st === 'walk') {
      if (d >= c.triggerRange + e.radius) return;
      ai.st = 'fuse'; ai.t = now + c.fuseMs;
      hold(sys, e, true);
      sys.warnTake(e, 'disc', WARN);
    } else {
      const k = 1 - (ai.t - now) / c.fuseMs;
      e.warn.material.opacity = 0.2 + 0.5 * k;
      e.warn.material.color.set(k > 0.7 ? DANGER : WARN);
      g.marks.sit(e.warn, e.x, e.z, R);
      e.swell = 1 + 0.25 * k;
      if (now < ai.t) return;
      g.marks.flash('ring', e.x, e.z, { r0: R * 0.6, r1: R, life: 300, color: DANGER });
      g.marks.flash('disc', e.x, e.z, { r0: R * 0.5, r1: R * 1.3, life: 260, color: 0xffb070, alpha: 1 });
      g.fx.burst(e.x, e.y + e.radius, e.z, 16, DANGER, 320);
      g.fx.shake(5);
      const p = g.player;
      if (Math.hypot(p.x - e.x, p.z - e.z) <= R + p.radius) p.hurt(e.damage, now);
      sys.remove(e); // 자폭은 처치로 세지 않는다 (구슬도 없음)
    }
  },
};

// 요괴가 쏜 탄 (붉은 빛 구슬). 주인공에 닿으면 피해
export class EnemyBullets {
  constructor(game) {
    this.game = game;
    this.list = [];
    const B = C3D.bullet;
    this.im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xff4a30, toneMapped: false }), B.cap);
    this.im.frustumCulled = false;
    this.im.count = 0;
    game.view.scene.add(this.im);
    this.m4 = new THREE.Matrix4();
  }

  fire(x, z, dx, dz, cfg, elite) {
    if (this.list.length >= C3D.bullet.cap) return;
    const k = elite ? 1.4 : 1;
    this.list.push({
      x, z, vx: dx * cfg.bulletSpeed, vz: dz * cfg.bulletSpeed, dieAt: this.game.clock.now + cfg.bulletLifeMs,
      damage: cfg.bulletDamage * k * this.game.enemies.dmgMult * BALANCE.enemies.damageMult, r: cfg.bulletRadius * k, trailAt: 0,
    });
  }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    const s = dt / 1000;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      b.x += b.vx * s; b.z += b.vz * s;
      if (now >= b.trailAt) { b.trailAt = now + C3D.bullet.trailMs; g.fx.burst(b.x, g.terrain.heightAt(b.x, b.z) + C3D.bullet.height, b.z, 1, WARN, 30); } // 붉은 꼬리
      const r = b.r + p.radius;
      const hit = (p.x - b.x) ** 2 + (p.z - b.z) ** 2 < r * r;
      if (hit) { p.hurt(b.damage, now); g.fx.burst(b.x, p.y + 24, b.z, 6, DANGER, 200); }
      if (hit || now >= b.dieAt) { this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
    }
  }

  draw() {
    const g = this.game;
    const n = this.list.length;
    this.im.count = n;
    for (let i = 0; i < n; i++) {
      const b = this.list[i];
      const y = g.terrain.heightAt(b.x, b.z) + C3D.bullet.height;
      const k = b.r * C3D.bullet.scale;
      this.m4.makeScale(k, k, k).setPosition(b.x, y, b.z);
      this.im.setMatrixAt(i, this.m4);
    }
    this.im.instanceMatrix.needsUpdate = true;
  }
}

import * as THREE from 'three';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';
import { DoorSmash } from './doorSmash.js';

// 월광검 (사용자 요청, 3D판에만): 달빛이 깃든 검. 늘 곁에 떠 있다가 요괴가 가까이 오면 저절로 벤다.
//  · 1·2번째: 앞쪽을 크게 가르는 베기 (좌우 번갈아)
//  · 관문의 문짝도 이 검으로 부순다: 뛰어올라 내리치는 동작 (doorSmash.js)
//  · 3번째: 한 바퀴 도는 회전베기 + 앞으로 날아가는 달빛 검기 (닿는 요괴를 모두 벤다)
// 피해는 레벨이 오를수록 커지고, 경지 돌파·동료 궁합의 공격력 배율도 받는다. 난수는 쓰지 않는다.
const B = C3D.blade;
const UP = new THREE.Vector3(0, 1, 0);

function arcGeo(deg, inner) {
  const a = (deg * Math.PI) / 180;
  return new THREE.RingGeometry(inner, 1, 40, 1, -a / 2, a).rotateX(-Math.PI / 2);
}

export class Blade {
  constructor(game) {
    this.game = game;
    const sc = game.view.scene;
    this.near = [];
    this.nextAt = game.clock.now + 500;
    this.combo = 0;
    this.swing = null;  // 휘두르는 중 { a0, dir, spin, t }
    this.waves = [];    // 날아가는 검기
    this.arcs = [];     // 베기 자국 (보기용)
    // 검: 날 + 날밑 + 손잡이 + 둘레 빛 (앞 = +Z)
    const bright = new THREE.MeshBasicMaterial({ color: B.color, toneMapped: false });
    const dark = new THREE.MeshBasicMaterial({ color: 0x4a3f8a, toneMapped: false });
    const blade = new THREE.Mesh(new THREE.ConeGeometry(4.6, B.length, 4).rotateX(Math.PI / 2).scale(1, 0.32, 1).translate(0, 0, B.length / 2 + 6), bright);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(18, 3.4, 4).translate(0, 0, 6), dark);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 13, 6).rotateX(Math.PI / 2).translate(0, 0, -1), dark);
    this.glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: game.fx.glowTex, color: B.glow, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.75 }));
    this.glow.position.z = B.length * 0.55;
    this.mesh = new THREE.Group();
    this.mesh.add(blade, guard, hilt, this.glow);
    sc.add(this.mesh);
    const mat = () => new THREE.MeshBasicMaterial({ color: B.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    const geos = { slash: arcGeo(B.arcDeg, 0.62), spin: arcGeo(360, 0.7), wave: arcGeo(B.wave.arcDeg, 0.72) };
    for (let i = 0; i < 4; i++) { // 베기 자국
      const m = new THREE.Mesh(geos.slash, mat());
      m.visible = false; m.renderOrder = 3; sc.add(m);
      this.arcs.push({ mesh: m, t: 1, geos });
    }
    for (let i = 0; i < B.wave.cap; i++) { // 검기
      const m = new THREE.Mesh(geos.wave, mat());
      m.visible = false; m.renderOrder = 3; sc.add(m);
      this.waves.push({ mesh: m, live: false, hit: new Set() });
    }
    this.arcI = 0;
    this.smash = new DoorSmash(game, this); // 문 부수기 동작
  }

  get damage() { return (B.damage + B.perLevel * (this.game.leveling.level - 1)) * this.game.book.damageMult; }

  /** 베기 자국 한 장 */
  arc(kind, x, y, z, dir, r, life) {
    const a = this.arcs[this.arcI = (this.arcI + 1) % this.arcs.length];
    a.mesh.geometry = a.geos[kind];
    a.mesh.position.set(x, y, z);
    a.mesh.rotation.y = -dir;
    Object.assign(a, { t: 0, r, life });
    a.mesh.visible = true;
  }

  /** 한 번 휘두른다. a0: 벨 쪽 */
  slash(a0, now) {
    const g = this.game;
    const p = g.player;
    const spin = ++this.combo % 3 === 0;
    const r = spin ? B.spinRange : B.range;
    const half = spin ? Math.PI : (B.arcDeg * Math.PI) / 360;
    const dmg = this.damage * (spin ? B.spinMult : 1);
    this.swing = { a0, dir: this.combo % 2 ? 1 : -1, spin, t: 0 };
    p.face(a0, now);
    this.nextAt = now + B.cooldownMs * (spin ? B.spinRest : 1);
    for (const e of g.enemies.within(p.x, p.z, r, this.near).slice()) {
      if (e.dead) continue;
      let d = Math.atan2(e.z - p.z, e.x - p.x) - a0;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (Math.abs(d) <= half) g.enemies.hit(e, dmg, now);
    }
    this.arc(spin ? 'spin' : 'slash', p.x, p.y + B.height, p.z, a0, r, B.swingMs + B.trailMs);
    g.marks.flash('fan', p.x, p.z, { r0: r * 0.4, r1: r, life: B.swingMs + 60, color: B.glow, alpha: 0.55, tex: 'glow', dir: a0, angleDeg: spin ? 360 : B.arcDeg });
    if (!spin) return;
    g.marks.flash('ring', p.x, p.z, { r0: 30, r1: r * 1.15, life: 260, color: 0xffffff, alpha: 0.8 });
    g.fx.burst(p.x, p.y + B.height, p.z, 14, B.glow, 300);
    g.fx.shake(3);
    sfx.play('frost');
    const w = this.waves.find((o) => !o.live); // 달빛 검기가 앞으로 날아간다
    if (!w) return;
    Object.assign(w, { live: true, x: p.x, z: p.z, vx: Math.cos(a0), vz: Math.sin(a0), dieAt: now + B.wave.lifeMs, born: now, dmg: this.damage * B.wave.mult });
    w.hit.clear();
    w.mesh.rotation.y = -a0;
    w.mesh.visible = true;
  }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    this.smash.update(dt, now);
    if (now >= this.nextAt && !this.smash.busy) {
      const e = g.enemies.nearest(p.x, p.z, B.range + 20);
      if (e) this.slash(Math.atan2(e.z - p.z, e.x - p.x), now);
      else this.nextAt = now + 80;
    }
    if (this.swing && (this.swing.t += dt / B.swingMs) >= 1) this.swing = null;
    const step = (B.wave.speed * dt) / 1000;
    for (const w of this.waves) {
      if (!w.live) continue;
      w.x += w.vx * step; w.z += w.vz * step;
      for (const e of g.enemies.within(w.x, w.z, B.wave.width / 2, this.near).slice()) {
        if (e.dead || w.hit.has(e.id)) continue;
        w.hit.add(e.id);
        g.enemies.hit(e, w.dmg, now, w.x - w.vx, w.z - w.vz);
        g.impact.pop(e.x, e.y + e.radius, e.z, 130, B.glow, 180);
      }
      if (now >= w.dieAt) { w.live = false; w.mesh.visible = false; }
    }
  }

  /** 그리기. delta: 실제 시간(ms), t: 실제 시각 */
  draw(delta, t, now) {
    const g = this.game;
    const p = g.player;
    const m = this.mesh;
    const s = this.swing;
    if (s) { // 휘두르는 중: 주인공 둘레를 돌며 날이 바깥을 향한다
      const k = 1 - (1 - s.t) ** 2;
      const sweep = s.spin ? Math.PI * 2 : (B.arcDeg * Math.PI) / 180;
      const a = s.a0 + (k - 0.5) * sweep * s.dir;
      m.position.set(p.x + Math.cos(a) * B.hold, p.y + B.height, p.z + Math.sin(a) * B.hold);
      m.quaternion.setFromAxisAngle(UP, Math.atan2(Math.cos(a), Math.sin(a)));
    } else { // 쉬는 중: 오른쪽 어깨 뒤에 떠서 날이 위를 향한다
      const [c, n] = [Math.cos(p.angle), Math.sin(p.angle)];
      const [lx, lz] = [20, -12];
      m.position.set(p.x + lx * c + lz * n, p.y + B.height + 8 + Math.sin(t / 380) * 3, p.z - lx * n + lz * c);
      m.rotation.set(-Math.PI / 2, 0, p.angle + Math.sin(t / 900) * 0.25, 'YXZ');
    }
    this.smash.draw(t, now);
    m.visible = p.mesh.visible;
    const pulse = 0.85 + Math.sin(t / 160) * 0.15;
    if (!this.smash.busy) this.glow.scale.setScalar((s ? B.glowSize * 1.5 : B.glowSize) * pulse);
    for (const a of this.arcs) {
      if (a.t >= 1) continue;
      a.t += delta / a.life;
      if (a.t >= 1) { a.mesh.visible = false; continue; }
      a.mesh.scale.setScalar(a.r * (0.75 + 0.3 * a.t));
      a.mesh.material.opacity = 0.95 * (1 - a.t) ** 1.5;
    }
    for (const w of this.waves) {
      if (!w.live) continue;
      const k = (now - w.born) / B.wave.lifeMs;
      w.mesh.position.set(w.x - w.vx * B.wave.width * 0.5, g.terrain.heightAt(w.x, w.z) + B.height, w.z - w.vz * B.wave.width * 0.5);
      w.mesh.scale.setScalar(B.wave.width * (0.7 + 0.4 * k));
      w.mesh.material.opacity = Math.min(1, (1 - k) * 2.2);
    }
  }
}

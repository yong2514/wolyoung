import * as THREE from 'three';
import { AttackSpell } from '../../src/systems/spells/base.js';
import { C3D } from '../config.js';

// 몸 둘레를 도는 법술: 호신강기 · 청염강기(합일) · 월륜

/** 호신강기: 몸 주위를 도는 기운 구슬. 구슬 하나는 hitsPerOrb번 부딪치면 깨지고, 모두 깨지면 법술을 잃는다 */
export class Guard extends AttackSpell {
  constructor(game, book, key = 'guard', color = 0xbcd4ff) {
    super(game, book, key);
    this.near = [];
    this.orbs = [];
    this.angle = 0;
    this.color = color;
  }

  /** 단계를 얻거나 올리면 구슬을 새것으로 모두 채운다 */
  setLevel(level) {
    super.setLevel(level);
    const n = this.stat('count');
    while (this.orbs.length < n) {
      const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(this.stat('orbRadius'), 1),
        new THREE.MeshBasicMaterial({ color: this.color, transparent: true, toneMapped: false }));
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.scene.fx.glowTex, color: this.color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
      s.scale.setScalar(this.stat('orbRadius') * 5);
      mesh.add(s);
      this.scene.view.scene.add(mesh);
      this.orbs.push({ mesh, glow: s, hitsLeft: 0 });
    }
    this.orbs.forEach((o, i) => { // 단계가 내려가면(카드 효과 끝) 남는 구슬은 숨긴다
      o.hitsLeft = i < n ? this.stat('hitsPerOrb') : 0;
      o.mesh.visible = i < n;
      o.mesh.material.opacity = o.glow.material.opacity = 1;
    });
  }

  update(dt, now) {
    const g = this.scene;
    const p = g.player;
    const alive = this.orbs.filter((o) => o.hitsLeft > 0);
    if (!alive.length) return;
    const [orbit, R, hitCd, kb, maxHits, dmg] = [this.stat('orbit'), this.stat('orbRadius'), this.stat('hitCooldownMs'), this.stat('knockback'), this.stat('hitsPerOrb'), this.damage()];
    this.angle += (this.stat('spin') * dt) / 1000;
    for (let i = 0; i < alive.length; i++) {
      const orb = alive[i];
      const a = this.angle + (i * Math.PI * 2) / alive.length; // 남은 구슬끼리 고르게
      const [ox, oz] = [p.x + Math.cos(a) * orbit, p.z + Math.sin(a) * orbit];
      orb.mesh.position.set(ox, g.terrain.heightAt(ox, oz) + C3D.spells.orbHeight, oz);
      orb.mesh.rotation.y = -a * 2;
      for (const e of g.enemies.within(ox, oz, R, this.near)) {
        if (orb.hitsLeft <= 0) break;
        if (e.dead || now < e.guardNext) continue;
        e.guardNext = now + hitCd;
        const d = Math.hypot(e.x - p.x, e.z - p.z) || 1;
        g.enemies.push(e, ((e.x - p.x) / d) * kb, ((e.z - p.z) / d) * kb); // 주인공 반대쪽으로 살짝 밀어낸다
        g.enemies.hit(e, dmg, now);
        if (!Number.isFinite(maxHits)) continue; // 청염강기: 깨지지 않음
        orb.hitsLeft--;
        orb.mesh.material.opacity = orb.glow.material.opacity = 0.35 + 0.65 * (orb.hitsLeft / maxHits); // 닳을수록 흐려짐
        if (orb.hitsLeft <= 0) {
          orb.mesh.visible = false;
          g.fx.burst(ox, orb.mesh.position.y, oz, 10, this.color, 220);
          g.marks.flash('ring', ox, oz, { r0: 8, r1: 30, life: 220, color: this.color });
        }
      }
    }
    if (this.orbs.every((o) => o.hitsLeft <= 0)) this.book.forget(this.key);
  }

  destroy() {
    for (const o of this.orbs) this.scene.view.scene.remove(o.mesh);
    this.orbs.length = 0;
  }
}

/** 청염강기 = 호신강기 + 청염: 깨지지 않는 푸른 불꽃 구슬 */
export class FlameGuard extends Guard {
  constructor(game, book) { super(game, book, 'flameGuard', 0x4fa8ff); }
}

/** 월륜: 가까운 적 쪽으로 날아갔다가 돌아오는 달 고리. 오가며 꿰뚫는다. 연사결 적용 */
export class MoonRing extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'moonRing');
    this.near = [];
    this.live = [];
    this.free = [];
    this.geo = new THREE.TorusGeometry(this.stat('radius'), 3.2, 6, 22).rotateX(Math.PI / 2);
    this.mat = new THREE.MeshBasicMaterial({ color: 0xfff4c8, toneMapped: false });
    this.glow = new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0xffe9a8, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 });
  }

  take() {
    if (this.free.length) return this.free.pop();
    if (this.live.length >= C3D.spells.ringCap) return null;
    const mesh = new THREE.Mesh(this.geo, this.mat);
    const s = new THREE.Sprite(this.glow);
    s.scale.setScalar(this.stat('radius') * 4);
    mesh.add(s);
    this.scene.view.scene.add(mesh);
    return { mesh };
  }

  update(dt, now) {
    const g = this.scene;
    const p = g.player;
    if (this.ready(now)) {
      const range = this.stat('range');
      const target = g.enemies.nearest(p.x, p.z, range + 60);
      if (target) {
        const base = Math.atan2(target.z - p.z, target.x - p.x);
        p.face(base, now);
        const n = this.stat('count') + this.book.extraShots;
        const sp = this.stat('speed') * this.book.shotSpeedMult;
        for (let i = 0; i < n; i++) {
          const r = this.take();
          if (!r) break;
          const a = base + (i - (n - 1) / 2) * this.stat('spread');
          Object.assign(r, { x: p.x, z: p.z, vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, out: true, travelled: 0, range, damage: this.damage() });
          r.mesh.visible = true;
          this.live.push(r);
        }
        this.nextAt = now + this.cooldown();
      } else this.nextAt = now + 150;
    }
    const s = dt / 1000;
    const [R, hitCd] = [this.stat('radius'), this.stat('hitCooldownMs')];
    for (let i = this.live.length - 1; i >= 0; i--) {
      const r = this.live[i];
      const [px, pz] = [r.x, r.z]; // 움직이기 전 자리 = 날아온 쪽
      if (r.out) {
        r.x += r.vx * s; r.z += r.vz * s;
        r.travelled += Math.hypot(r.vx, r.vz) * s;
        if (r.travelled >= r.range) r.out = false;
      } else { // 돌아오기
        const [dx, dz] = [p.x - r.x, p.z - r.z];
        const d = Math.hypot(dx, dz);
        if (d < 20) { r.mesh.visible = false; this.free.push(r); this.live.splice(i, 1); continue; }
        const sp = this.stat('returnSpeed') * this.book.shotSpeedMult;
        r.x += (dx / d) * sp * s; r.z += (dz / d) * sp * s;
      }
      r.mesh.position.set(r.x, g.terrain.heightAt(r.x, r.z) + C3D.spells.orbHeight, r.z);
      r.mesh.rotation.y = now / 60;
      for (const e of g.enemies.within(r.x, r.z, R, this.near)) {
        if (e.dead || now < e.moonNext) continue;
        e.moonNext = now + hitCd;
        g.enemies.hit(e, r.damage, now, px, pz, true);
      }
    }
  }

  destroy() {
    for (const r of [...this.live, ...this.free]) this.scene.view.scene.remove(r.mesh);
    this.live.length = 0; this.free.length = 0;
  }
}

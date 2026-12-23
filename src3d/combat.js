import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';

// 비검(가장 가까운 요괴에게 날아가 꿰뚫는 검)과 영기 구슬. 수치는 2D와 같은 balance를 쓴다
export class Swords {
  constructor(game) {
    this.game = game;
    this.level = 1;
    this.damageMult = 1;
    this.readyAt = 400;
    this.list = [];
    this.pool = [];
    const blade = new THREE.ConeGeometry(3.2, 34, 4);
    blade.rotateX(Math.PI / 2);
    blade.scale(1, 0.35, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xdff2ff, toneMapped: false });
    const glow = new THREE.SpriteMaterial({ map: game.fx.glowTex, color: 0x8fc8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
    for (let i = 0; i < BALANCE.limits.bullets / 5; i++) {
      const m = new THREE.Mesh(blade, mat);
      const s = new THREE.Sprite(glow);
      s.scale.set(46, 46, 1);
      m.add(s);
      m.visible = false;
      game.view.scene.add(m);
      this.pool.push({ mesh: m, hit: new Set() });
    }
  }

  stat(k) { const v = BALANCE.spells.flyingSword[k]; return Array.isArray(v) ? v[this.level - 1] : v; }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    if (now >= this.readyAt) {
      const range = this.stat('range');
      let best = null;
      let bestD = range * range;
      for (const e of g.enemies.list) { const d = (e.x - p.x) ** 2 + (e.z - p.z) ** 2; if (d < bestD) { bestD = d; best = e; } }
      if (best) {
        this.readyAt = now + this.stat('cooldownMs');
        const n = this.stat('count');
        const a0 = Math.atan2(best.z - p.z, best.x - p.x);
        for (let i = 0; i < n; i++) {
          const s = this.pool.pop();
          if (!s) break;
          const a = a0 + (i - (n - 1) / 2) * this.stat('spread');
          Object.assign(s, { x: p.x, z: p.z, vx: Math.cos(a), vz: Math.sin(a), pierce: this.stat('pierce'), dieAt: now + this.stat('lifeMs') });
          s.hit.clear();
          s.mesh.visible = true;
          s.mesh.rotation.y = Math.atan2(s.vx, s.vz);
          this.list.push(s);
        }
      }
    }
    const step = (this.stat('speed') * dt) / 1000;
    const dmg = this.stat('damage') * this.damageMult;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.x += s.vx * step; s.z += s.vz * step;
      let dead = now >= s.dieAt;
      for (const e of g.enemies.list) {
        if (dead) break;
        const r = e.radius + C3D.sword.hitPad;
        if (s.hit.has(e.id) || (e.x - s.x) ** 2 + (e.z - s.z) ** 2 > r * r) continue;
        s.hit.add(e.id);
        g.enemies.damage(e, dmg, s.vx, s.vz, now);
        if (s.pierce-- <= 0) dead = true;
      }
      if (dead) { s.mesh.visible = false; this.list.splice(i, 1); this.pool.push(s); } else s.mesh.position.set(s.x, g.terrain.heightAt(s.x, s.z) + C3D.sword.height, s.z);
    }
  }
}

export class Orbs {
  constructor(game) {
    this.game = game;
    this.list = [];
    const geo = new THREE.OctahedronGeometry(6);
    geo.scale(0.75, 1.2, 0.75);
    this.im = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ color: 0xaeeaff, toneMapped: false }), C3D.orb.cap);
    this.im.frustumCulled = false;
    this.im.count = 0;
    game.view.scene.add(this.im);
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.up = new THREE.Vector3(0, 1, 0);
    this.v = new THREE.Vector3();
    this.s = new THREE.Vector3();
  }

  drop(x, z, value) {
    if (this.list.length >= C3D.orb.cap) { this.game.leveling.add(value); return; }
    this.list.push({ x, z, value, speed: 0, id: this.list.length });
  }

  update(dt) {
    const g = this.game;
    const p = g.player;
    const O = BALANCE.orbs;
    const s = dt / 1000;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const o = this.list[i];
      const [dx, dz] = [p.x - o.x, p.z - o.z];
      const d = Math.hypot(dx, dz);
      if (o.speed || d < O.magnetRange * g.magnetMult) {
        o.speed = (o.speed || O.pullSpeed) + O.pullAccel * s;
        const m = Math.min(d, o.speed * s);
        o.x += (dx / (d || 1)) * m; o.z += (dz / (d || 1)) * m;
        if (d - m < O.pickRadius + p.radius) { g.gainXp(o.value); this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
      }
    }
  }

  draw(t) {
    const g = this.game;
    this.im.count = this.list.length;
    this.list.forEach((o, i) => {
      this.q.setFromAxisAngle(this.up, t / 500 + o.x);
      const k = o.value > 3 ? 1.5 : 1;
      this.m4.compose(this.v.set(o.x, g.terrain.heightAt(o.x, o.z) + C3D.orb.height + Math.sin(t / 300 + o.x) * 3, o.z), this.q, this.s.set(k, k, k));
      this.im.setMatrixAt(i, this.m4);
    });
    this.im.instanceMatrix.needsUpdate = true;
  }
}

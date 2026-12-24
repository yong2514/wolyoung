import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

// 영기 구슬: 요괴가 쓰러지면 떨어지고, 가까이 가면 끌려온다. 수치는 2D와 같은 balance
export class Orbs {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.magnetRange = BALANCE.orbs.magnetRange; // 섭기술이 넓힌다 (법술 책)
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

  /** fly: 저절로 날아온다 (대형 요괴가 흘린 구슬) */
  drop(x, z, value, fly = false) {
    if (this.list.length >= C3D.orb.cap) { this.game.leveling.add(value); return; }
    this.list.push({ x, z, value, speed: fly ? BALANCE.orbs.pullSpeed : 0, id: this.list.length });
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
      if (o.speed || d < this.magnetRange) {
        o.speed = (o.speed || O.pullSpeed) + O.pullAccel * s;
        const m = Math.min(d, o.speed * s);
        o.x += (dx / (d || 1)) * m; o.z += (dz / (d || 1)) * m;
        if (d - m < O.pickRadius + p.radius) { g.gainXp(o.value); sfx.play('pickup'); this.list[i] = this.list[this.list.length - 1]; this.list.pop(); }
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

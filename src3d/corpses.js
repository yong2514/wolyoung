import * as THREE from 'three';
import { C3D } from './config.js';

// 쓰러진 요괴: 물리(Jolt) 몸을 따라 날아가 구르다 작아지며 사라진다
export class Corpses {
  constructor(game, mat) {
    this.game = game;
    this.list = [];
    this.pool = [];
    for (let i = 0; i < C3D.corpse.cap; i++) {
      const g = new THREE.Group();
      const mesh = new THREE.Mesh(undefined, mat);
      mesh.castShadow = true;
      g.add(mesh);
      g.visible = false;
      game.view.scene.add(g);
      this.pool.push({ g, mesh, body: null, until: 0 });
    }
  }

  /** 요괴 e가 (dx, dz) 쪽으로 날아간다 */
  toss(e, dx, dz, now) {
    const g = this.game;
    const K = C3D.corpse;
    const c = this.pool.pop();
    if (!c) return;
    const f = g.fxRng;
    const d = Math.hypot(dx, dz) || 1;
    const k = e.tossK ?? 1; // 폭발 항아리에 맞으면 더 멀리
    c.body = g.physics.toss(e.x, e.y + 22, e.z, (dx / d) * K.push * k + f.range(-90, 90), K.up * k + f.range(0, 140), (dz / d) * K.push * k + f.range(-90, 90),
      [f.range(-K.spin, K.spin), f.range(-K.spin, K.spin), f.range(-K.spin, K.spin)]);
    c.mesh.geometry = g.models[e.key][0];
    c.mesh.position.y = -e.radius;
    c.mesh.rotation.y = e.angle;
    c.scale = e.scale;
    c.until = now + K.lifeMs;
    c.g.visible = true;
    this.list.push(c);
  }

  update(now) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      const left = c.until - now;
      if (left <= 0) { this.game.physics.release(c.body); c.g.visible = false; this.pool.push(c); this.list.splice(i, 1); continue; }
      c.g.position.fromArray(c.body.pos);
      c.g.quaternion.fromArray(c.body.quat);
      c.g.scale.setScalar(c.scale * Math.min(1, left / 300));
    }
  }

  /** 모두 치운다. 장소를 옮길 때(물리 세계를 새로 만들기 전) · 물리 판의 가운데를 옮길 때(release: 몸도 돌려준다) */
  clear(release = false) {
    for (const c of this.list) { if (release) this.game.physics.release(c.body); c.g.visible = false; this.pool.push(c); }
    this.list.length = 0;
  }
}

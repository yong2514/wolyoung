import * as THREE from 'three';
import { C3D } from './config.js';

// 보기용 효과: 빛 조각(한 번에 그림) · 화면 흔들림. 게임 흐름과 무관 (fxRng만 씀)
export class Fx {
  constructor(game) {
    this.game = game;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    this.glowTex = new THREE.CanvasTexture(cv);
    const n = C3D.particles;
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.base = new Float32Array(n * 3);
    this.next = 0;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    this.points = new THREE.Points(geo, new THREE.PointsMaterial({ size: 24, map: this.glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    this.points.frustumCulled = false;
    game.view.scene.add(this.points);
    this.shakeK = 0;
    this.c = new THREE.Color();
  }

  burst(x, y, z, count, color, speed) {
    const r = this.game.fxRng;
    this.c.set(color);
    for (let k = 0; k < count; k++) {
      const i = this.next = (this.next + 1) % this.n;
      const a = r.next() * Math.PI * 2;
      const up = r.range(0.2, 1);
      const s = speed * r.range(0.4, 1);
      this.pos.set([x, y, z], i * 3);
      this.vel.set([Math.cos(a) * s, up * s, Math.sin(a) * s], i * 3);
      this.base.set([this.c.r, this.c.g, this.c.b], i * 3);
      this.life[i] = 1;
    }
  }

  shake(k) { this.shakeK = Math.max(this.shakeK, k); }

  /** dt: 실제 시간(ms) */
  update(dt) {
    const s = dt / 1000;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= s * 2.2;
      const L = Math.max(0, this.life[i]);
      const o = i * 3;
      this.vel[o + 1] -= 420 * s;
      for (let k = 0; k < 3; k++) { this.pos[o + k] += this.vel[o + k] * s; this.col[o + k] = this.base[o + k] * L; }
      if (L <= 0) this.pos[o + 1] = -9999;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
    this.shakeK *= 0.86;
  }

  jitter() { const r = this.game.fxRng; return this.shakeK > 0.2 ? [r.range(-1, 1) * this.shakeK, r.range(-1, 1) * this.shakeK] : [0, 0]; }
}

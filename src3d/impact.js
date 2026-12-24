import * as THREE from 'three';
import { C3D } from './config.js';

// 터지는 빛 (보기용): 법술을 쏠 때 손에서, 맞힐 때 요괴에게서 번쩍 커졌다가 사라지는 별 모양 빛. 한꺼번에 C3D.impact.cap개까지 돌려 쓴다.
export class Impacts {
  constructor(game) {
    this.game = game;
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const c = cv.getContext('2d');
    const glow = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    glow.addColorStop(0, 'rgba(255,255,255,1)'); glow.addColorStop(0.18, 'rgba(255,255,255,.75)'); glow.addColorStop(0.5, 'rgba(255,255,255,.16)'); glow.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = glow; c.fillRect(0, 0, 128, 128);
    c.globalCompositeOperation = 'lighter';
    for (const a of [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4]) { // 네 갈래 + 짧은 네 갈래 빛살
      const len = a % (Math.PI / 2) === 0 ? 62 : 34;
      c.save(); c.translate(64, 64); c.rotate(a);
      const ray = c.createLinearGradient(-len, 0, len, 0);
      ray.addColorStop(0, 'rgba(255,255,255,0)'); ray.addColorStop(0.5, 'rgba(255,255,255,.95)'); ray.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = ray;
      c.beginPath(); c.moveTo(-len, 0); c.lineTo(0, -3.2); c.lineTo(len, 0); c.lineTo(0, 3.2); c.closePath(); c.fill();
      c.restore();
    }
    const tex = new THREE.CanvasTexture(cv);
    this.list = Array.from({ length: C3D.impact.cap }, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false }));
      s.visible = false;
      s.renderOrder = 5;
      game.view.scene.add(s);
      return { s, t: 0, life: 1, size: 1 };
    });
    this.next = 0;
  }

  /** (x, y, z)에서 size만큼 번쩍 */
  pop(x, y, z, size, color = 0xffffff, life = 160) {
    const o = this.list[this.next = (this.next + 1) % this.list.length];
    o.t = 0; o.life = life; o.size = size;
    o.s.material.color.set(color);
    o.s.material.rotation = this.game.fxRng.range(0, Math.PI);
    o.s.position.set(x, y, z);
    o.s.visible = true;
  }

  /** dt: 실제 시간(ms) */
  update(dt) {
    for (const o of this.list) {
      if (!o.s.visible) continue;
      o.t += dt;
      const k = o.t / o.life;
      if (k >= 1) { o.s.visible = false; continue; }
      const grow = 0.45 + 0.55 * Math.sqrt(k); // 빠르게 커지고 천천히 사라진다
      o.s.scale.setScalar(o.size * grow);
      o.s.material.opacity = 1 - k * k;
    }
  }
}

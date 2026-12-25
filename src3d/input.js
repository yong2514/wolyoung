import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';

// 손가락 따라 움직이기 (2D와 같은 방식): 화면을 누르고 끌면 끈 만큼 월영이 움직인다
export class Input {
  constructor(el) {
    this.pending = { x: 0, z: 0 };
    this.id = null;
    const k = () => BALANCE.drag.ratio * C3D.drag.unitsPerPx * (390 / Math.min(innerWidth, innerHeight * (390 / 844)));
    el.addEventListener('pointerdown', (e) => { if (this.id === null) { this.id = e.pointerId; this.lx = e.clientX; this.ly = e.clientY; } });
    addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.id) return;
      this.pending.x += (e.clientX - this.lx) * k();
      this.pending.z += (e.clientY - this.ly) * k();
      this.lx = e.clientX; this.ly = e.clientY;
    });
    const up = (e) => { if (e.pointerId === this.id) this.id = null; }; // 손을 떼면 남은 거리만큼 부드럽게 멈춘다
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  }

  take() {
    const p = this.pending;
    const d = Math.hypot(p.x, p.z);
    if (d < 0.01) return { x: 0, z: 0 };
    // 부드럽게 (사용자 요청): 남은 거리의 일부만 가고, 한 걸음에 너무 멀리 가지 않는다. 거의 다 왔으면 한 번에
    const D = C3D.drag;
    const s = d < 0.6 ? 1 : Math.min(D.smooth, D.maxStep / d);
    const out = { x: p.x * s, z: p.z * s };
    p.x -= out.x; p.z -= out.z;
    return out;
  }

  /** 쌓인 끌기를 한 번에 모두 (멸요인 원 옮기기) */
  takeAll() {
    const out = { x: this.pending.x, z: this.pending.z };
    this.pending.x = 0; this.pending.z = 0;
    return out;
  }

  reset() { this.id = null; this.pending.x = 0; this.pending.z = 0; }
}

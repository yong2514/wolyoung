import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

// 섬광보 (사용자 요청 '직접 누르는 기술'): 버튼을 누르면 가던 쪽으로 번개처럼 미끄러진다.
//  · 미끄러지는 동안과 직후 잠깐은 다치지 않는다 → 돌진·폭발·탄을 직접 피한다
//  · 지나간 자리의 요괴를 벤다 → 방패를 든 문지기의 등 뒤로 돌아갈 때 쓴다
//  · 다시 쓰려면 잠깐 기다린다 (버튼이 차오른다). 난수는 쓰지 않는다.
const D = C3D.dash;

export class Dash {
  constructor(game, player) {
    this.game = game;
    this.p = player;
    this.dx = 0; this.dz = -1; // 마지막으로 가던 쪽
    this.until = 0;      // 미끄러지는 중
    this.safeUntil = 0;  // 다치지 않는 동안
    this.readyAt = 0;
    this.hitSet = new Set();
    this.near = [];
    this.shown = -1;
    this.btn = document.getElementById('dash');
    this.btn.hidden = false;
    this.btn.onpointerdown = (ev) => { ev.preventDefault(); ev.stopPropagation(); this.press(); };
  }

  press() {
    const g = this.game;
    const now = g.clock.now;
    if (g.state !== 'play' || now < this.readyAt || this.p.hp <= 0) return;
    this.until = now + D.ms;
    this.safeUntil = now + D.safeMs;
    this.readyAt = now + D.cooldownMs;
    this.hitSet.clear();
    const p = this.p;
    const dir = Math.atan2(this.dz, this.dx);
    p.face(dir, now);
    g.marks.flash('fan', p.x, p.z, { r0: 20, r1: D.dist, life: 280, color: D.color, alpha: 0.75, tex: 'glow', dir, angleDeg: 26 });
    g.fx.burst(p.x, p.y + 24, p.z, 14, D.color, 320);
    sfx.play('veil');
    if (navigator.vibrate) navigator.vibrate(20);
  }

  /** 이번 걸음에 움직일 거리를 돌려준다 (미끄러지는 중이면 그 거리로 바꾼다) */
  step(dt, move, now) {
    const m = Math.hypot(move.x, move.z);
    const sliding = now < this.until;
    if (m > 0.05 && !sliding) { this.dx = move.x / m; this.dz = move.z / m; }
    if (!sliding) return move;
    const g = this.game;
    const p = this.p;
    const k = (D.dist / D.ms) * dt;
    for (const e of g.enemies.within(p.x, p.z, D.cut, this.near).slice()) { // 지나가며 벤다
      if (e.dead || this.hitSet.has(e.id)) continue;
      this.hitSet.add(e.id);
      g.enemies.hit(e, g.blade.damage * D.mult, now, p.x - this.dx * 40, p.z - this.dz * 40);
    }
    g.fx.burst(p.x, p.y + 24, p.z, 2, D.color, 120); // 잔상
    return { x: this.dx * k, z: this.dz * k };
  }

  draw(now) {
    const left = Math.max(0, this.readyAt - now);
    const pct = Math.round((1 - left / D.cooldownMs) * 20) * 5;
    if (pct === this.shown) return;
    this.shown = pct;
    this.btn.style.setProperty('--p', `${pct}%`);
    this.btn.classList.toggle('full', pct >= 100);
  }
}

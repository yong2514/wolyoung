import * as THREE from 'three';
import { C3D } from './config.js';

// 화면 표시 (HTML): 체력 · 영기 · 시간 · 처치 · 레벨 · 알림 · 피해 숫자. 글자는 textContent로만 넣는다
const $ = (id) => document.getElementById(id);
const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

export class Hud {
  constructor(game) {
    this.game = game;
    this.last = {};
    this.nums = [];
    this.v = new THREE.Vector3();
    const root = $('hud');
    root.querySelectorAll('.num').forEach((n) => n.remove());
    for (let i = 0; i < C3D.numbers; i++) {
      const el = document.createElement('div');
      el.className = 'num';
      root.appendChild(el);
      this.nums.push({ el, t: 1, p: new THREE.Vector3() });
    }
    this.cursor = 0;
    this.bannerTimer = 0;
  }

  set(id, value, prop = 'textContent') {
    if (this.last[id] === value) return;
    this.last[id] = value;
    if (prop === 'width') $(id).style.width = value; else $(id).textContent = value;
  }

  banner(title, sub) {
    const b = $('banner');
    b.textContent = title;
    const s = document.createElement('small');
    s.textContent = sub;
    b.appendChild(s);
    b.style.opacity = 1;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { b.style.opacity = 0; }, 2000);
  }

  /** 세계의 (x, y, z)에 뜨는 숫자 */
  number(x, y, z, text, color = '#ffffff') {
    const n = this.nums[this.cursor = (this.cursor + 1) % this.nums.length];
    n.p.set(x, y, z);
    n.t = 0;
    n.el.textContent = text;
    n.el.style.color = color;
  }

  /** dt: 실제 시간(ms) */
  update(dt) {
    const g = this.game;
    const p = g.player;
    this.set('hpFill', `${Math.max(0, (p.hp / p.maxHp) * 100)}%`, 'width');
    this.set('hpText', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.set('xpFill', `${g.leveling.ratio * 100}%`, 'width');
    this.set('time', mmss(g.clock.now));
    this.set('wave', g.waveLabel);
    this.set('kills', `처치 ${g.stats.kills}`);
    this.set('level', `Lv ${g.leveling.level}`);
    const low = p.hp > 0 && p.hp / p.maxHp <= 0.2;
    $('low').style.opacity = low ? 0.5 + 0.4 * Math.sin(performance.now() / 160) : 0;
    for (const n of this.nums) {
      if (n.t >= 1) continue;
      n.t = Math.min(1, n.t + dt / 600);
      g.view.project(n.p, this.v);
      n.el.style.transform = `translate(${this.v.x.toFixed(1)}px, ${(this.v.y - 34 * n.t).toFixed(1)}px) translate(-50%, -50%)`;
      n.el.style.opacity = n.t >= 1 ? 0 : Math.min(1, 2.4 * (1 - n.t));
    }
  }
}

import * as THREE from 'three';
import { SPELLS } from '../src/data/spells.js';
import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';

// 화면 표시 (HTML): 체력 · 영기 · 시간 · 처치 · 레벨 · 알림 · 피해 숫자 · 가진 법술 · 카드 이름표 · 멸요인 버튼.
// 글자는 textContent로만 넣는다
const $ = (id) => document.getElementById(id);
const mmss = (ms) => { const s = Math.floor(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };

export class Hud {
  constructor(game) {
    this.game = game;
    this.last = {};
    this.nums = [];
    this.v = new THREE.Vector3();
    const root = $('hud');
    root.querySelectorAll('.num, .tag').forEach((n) => n.remove());
    $('toasts').replaceChildren();
    $('spells').replaceChildren();
    for (let i = 0; i < C3D.numbers; i++) {
      const el = document.createElement('div');
      el.className = 'num';
      root.appendChild(el);
      this.nums.push({ el, t: 1, p: new THREE.Vector3() });
    }
    this.cursor = 0;
    this.bannerTimer = 0;
    this.chipAt = 0;
    this.skill(false);
    this.aim(false);
    $('aimFire').onclick = () => this.game.endAim(true);
    $('aimCancel').onclick = () => this.game.endAim(false);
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

  /** 주운 카드 알림: 여러 개면 아래로 쌓였다가 사라진다 */
  toast(text, color = '#dfe4f2') {
    const box = $('toasts');
    while (box.children.length >= C3D.hud.toasts) box.firstChild.remove();
    const el = document.createElement('div');
    el.textContent = text;
    el.style.color = color;
    box.appendChild(el);
    setTimeout(() => el.remove(), C3D.hud.toastMs);
  }

  /** 세계의 (x, y, z)에 뜨는 숫자 */
  number(x, y, z, text, color = '#ffffff') {
    const n = this.nums[this.cursor = (this.cursor + 1) % this.nums.length];
    n.p.set(x, y, z);
    n.t = 0;
    n.el.textContent = text;
    n.el.style.color = color;
  }

  /** 카드 이름표 한 장 (카드가 들고 다닌다) */
  tag() {
    const el = document.createElement('div');
    el.className = 'tag';
    $('hud').appendChild(el);
    return el;
  }

  tagSet(el, text, color = '#fff') { el.textContent = text; el.style.color = color; el.style.display = text ? 'block' : 'none'; el.half = el.offsetWidth / 2; }

  /** 이름표를 세계의 한 점 위에. 화면 밖이면 가장자리에 붙여 어느 쪽에 있는지 알려 준다 */
  tagAt(el, p) {
    const v = this.game.view.project(p, this.v);
    const H = C3D.hud;
    if (v.z > 1) { v.x = innerWidth - v.x; v.y = innerHeight; } // 카메라 뒤쪽
    const side = Math.max(H.tagSide, (el.half ?? 0) + H.tagPad); // 긴 이름도 화면 안에
    const x = Math.min(innerWidth - side, Math.max(side, v.x));
    const y = Math.min(innerHeight - H.tagBottom, Math.max(H.tagTop, v.y));
    const far = x !== v.x || y !== v.y;
    if (el.far !== far) { el.far = far; el.classList.toggle('far', far); }
    el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
    return far;
  }

  /** 장소를 옮길 때 화면을 어둡게·밝게 */
  fade(on) { $('fade').style.opacity = on ? 1 : 0; }

  /** 대형 요괴 체력 막대 (없으면 숨김) */
  boss(e) {
    const on = !!e;
    if (this.last.bossOn !== on) { this.last.bossOn = on; $('boss').hidden = !on; }
    if (!on) return;
    this.set('bossName', e.def.name);
    this.set('bossFill', `${Math.max(0, (e.hp / e.maxHp) * 100).toFixed(1)}%`, 'width');
  }

  /** 멸요인 버튼 보이기·숨기기 */
  skill(on, press) {
    const b = $('skill');
    b.hidden = !on;
    b.onclick = on ? press : null;
  }

  /** 멸요인을 다시 쓸 때까지 남은 시간 (ms) */
  skillTime(left) {
    const s = Math.ceil(left / 1000);
    this.set('skill', s > 0 ? String(s) : '멸');
    $('skill').classList.toggle('wait', s > 0);
  }

  /** 멸요인 구역 고르기 화면 */
  aim(on) { $('aim').hidden = !on; $('skill').style.visibility = on ? 'hidden' : 'visible'; }

  aimCount(n) { this.set('aimCount', `원 안의 요괴 ${n}마리`); }

  /** 가진 법술 줄 (왼쪽 아래): 이름 · 단계 · 남은 시간 */
  chips(now) {
    const book = this.game.book;
    const box = $('spells');
    const keys = book.order;
    const comp = this.game.companion;
    const rain = this.game.crowd?.rainLeft(now) ?? 0;
    const n = keys.length + (comp.active ? 1 : 0) + (rain ? 1 : 0);
    while (box.children.length > n) box.lastChild.remove();
    while (box.children.length < n) box.appendChild(document.createElement('div'));
    keys.forEach((k, i) => {
      const left = book.timeLeft(k, now);
      const def = SPELLS[k];
      const lv = def.fusion ? '' : ` ${book.level(k)}`;
      const text = `${def.name}${lv}${Number.isFinite(left) ? ` · ${Math.ceil(left / 1000)}초` : ''}`;
      const el = box.children[i];
      if (el.textContent !== text) el.textContent = text;
      const cls = def.fusion ? 'fusion' : def.kind;
      if (el.className !== cls) el.className = cls;
      el.style.opacity = Number.isFinite(left) && left < C3D.hud.chipWarnMs ? 0.55 : 1;
    });
    if (rain) { // 유성우가 남은 시간
      const el = box.children[keys.length];
      const text = `유성우 · ${Math.ceil(rain / 1000)}초`;
      if (el.textContent !== text) el.textContent = text;
      if (el.className !== 'fusion') el.className = 'fusion';
      el.style.opacity = 1;
    }
    if (comp.active) { // 함께 있는 동료와 남은 시간
      const el = box.lastChild;
      const text = `${comp.def.name} · ${Math.ceil(comp.timeLeft(now) / 1000)}초`;
      if (el.textContent !== text) el.textContent = text;
      if (el.className !== 'comp') el.className = 'comp';
      el.style.opacity = 1;
    }
  }

  /** dt: 실제 시간(ms) */
  update(dt) {
    const g = this.game;
    const p = g.player;
    this.set('hpFill', `${Math.max(0, (p.hp / p.maxHp) * 100)}%`, 'width');
    this.set('hpText', `${Math.ceil(p.hp)} / ${p.maxHp}`);
    this.set('xpFill', `${g.leveling.ratio * 100}%`, 'width');
    // 시간: 대형 요괴가 나오기까지 남은 시간. 요황이 나오면 봉인석이 부서지기까지 남은 시간
    const B = g.bosses;
    const left = B.king ? B.kingTimeLeft(g.clock.now) : g.placeTime(g.clock.now) - 999; // 요황: 남은 시간 · 그 밖: 이 장소에서 지난 시간
    this.set('mission', B.current ? '' : g.mission.text());
    this.set('time', g.endless ? mmss(g.clock.now - g.endless.startAt) : g.dueling ? '결전' : mmss(Math.max(0, left) + 999)); // 무한 모드: 버틴 시간
    $('time').classList.toggle('danger', !!B.king);
    this.boss(B.current);
    this.set('wave', g.endless ? `무한 ${g.endless.level}단계` : g.waveLabel);
    this.set('kills', `처치 ${g.stats.kills}`);
    this.set('level', `${g.realm.name} · Lv ${g.leveling.level}`);
    if ((this.chipAt -= dt) <= 0) { this.chipAt = 250; this.chips(g.clock.now); }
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

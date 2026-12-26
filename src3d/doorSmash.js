import * as THREE from 'three';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

// 문 부수기 (사용자 요청 '월영이 관문을 부수는 동작이 필요해'):
// 봉인이 풀린 문 앞에 서면 월영이 뛰어오르며 검을 머리 위로 크게 들었다가 문짝에 내리친다.
//  · 들기(몸이 뜨고 뒤로 젖힘, 검이 커짐) → 내리치기(앞으로 숙임) → 맞는 순간 세로 칼자국·나뭇조각·흔들림
//  · 문 위에 남은 체력 막대가 보인다. 문은 이 동작으로만 부서진다. 난수는 쓰지 않는다.
const B = C3D.blade;
const D = B.door;
const ease = (k) => k * k * (3 - 2 * k);
const clamp = (k) => Math.min(1, Math.max(0, k));

export class DoorSmash {
  constructor(game, blade) {
    this.game = game;
    this.blade = blade;
    this.chop = null; // 내리치는 중 { t: 0~1, hit: 맞혔나 }
    this.nextAt = 0;
    this.cutAt = -1e9;
    const sc = game.view.scene;
    // 문짝에 남는 세로 칼자국 (빛)
    this.cut = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({ map: game.fx.glowTex, color: B.color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.cut.renderOrder = 4;
    this.cut.visible = false;
    // 문 체력 막대 (늘 화면을 향한다)
    const bar = (color, opacity) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false }));
      s.renderOrder = 5;
      s.visible = false;
      return s;
    };
    this.back = bar(0x140f24, 0.85);
    this.fill = bar(C3D.mission.color, 1);
    this.fill.center.set(0, 0.5);
    sc.add(this.cut, this.back, this.fill);
  }

  get busy() { return !!this.chop; }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    const c = this.chop;
    if (!c) {
      if (now >= this.nextAt && g.mission.door(p, B.range)) { this.chop = { t: 0, hit: false }; sfx.play('veil'); }
      return;
    }
    p.face(-Math.PI / 2, now); // 문을 바라본다
    c.t += dt / D.ms;
    if (!c.hit && c.t >= D.hitAt) { c.hit = true; this.strike(now); }
    if (c.t >= 1) { this.chop = null; this.nextAt = now + D.restMs; p.lift = 0; p.lean = 0; }
  }

  /** 검이 문짝에 닿는 순간 */
  strike(now) {
    const g = this.game;
    const p = g.player;
    const gt = g.mission.door(p, B.range);
    if (!gt || !g.mission.hitDoor(this.blade.damage * D.mult, p, B.range, now)) return;
    const y = g.terrain.groundAt(gt.x, gt.z);
    const x = Math.min(gt.x + C3D.mission.door - 20, Math.max(gt.x - C3D.mission.door + 20, p.x));
    this.cutAt = now;
    this.cut.position.set(x, y + D.cutH / 2, gt.z + 16);
    this.cut.visible = true;
    g.marks.flash('ring', x, gt.z + 30, { r0: 20, r1: 190, life: 320, color: 0xffffff, alpha: 0.9 });
    g.fx.burst(x, y + 90, gt.z + 14, 22, 0xd9a060, 460); // 나뭇조각
    g.fx.burst(x, y + 40, gt.z + 14, 12, B.glow, 380);
    g.impact.pop(x, y + 70, gt.z + 18, 300, 0xffffff, 220);
    g.fx.shake(D.shake);
    sfx.play('thunder');
    if (navigator.vibrate) navigator.vibrate(50);
  }

  draw(t, now) {
    const g = this.game;
    const p = g.player;
    const m = this.blade.mesh;
    const c = this.chop;
    if (c) {
      const a = ease(clamp(c.t / (D.hitAt * 0.75)));                     // 들기
      const b = clamp((c.t - D.hitAt * 0.75) / (D.hitAt * 0.25)) ** 2;   // 내리치기
      const r = clamp((c.t - D.hitAt) / (1 - D.hitAt));                  // 되돌아오기
      const high = a * (1 - b);
      p.lift = D.lift * high;
      p.lean = -0.25 * high + D.lean * b * (1 - r);
      m.position.set(p.x + 16 * b, p.y + p.lift + B.height + 26 + D.rise * high + 22 * b, p.z + 8 - 40 * b);
      m.rotation.set(-Math.PI / 2 + (Math.PI / 2 + 0.28) * b, Math.PI, 0, 'YXZ'); // 위로 세웠다가 문 쪽 아래로
      m.scale.setScalar(1 + (D.scale - 1) * a * (1 - r));
      this.blade.glow.scale.setScalar(B.glowSize * 2.2);
    } else m.scale.setScalar(1);
    const k = (now - this.cutAt) / D.cutMs;
    if (k < 1) {
      this.cut.scale.set(D.cutW * (1 + k), D.cutH, 1);
      this.cut.material.opacity = (1 - k) ** 1.5;
    } else this.cut.visible = false;
    const gt = g.mission.gate;
    const on = gt?.state === 'door' && !g.dueling && !g.endless;
    this.back.visible = this.fill.visible = !!on;
    if (!on) return;
    const y = g.terrain.groundAt(gt.x, gt.z) + D.barY;
    this.back.position.set(gt.x, y, gt.z + 30);
    this.back.scale.set(D.barW + 6, 16, 1);
    this.fill.position.set(gt.x - D.barW / 2, y, gt.z + 30);
    this.fill.scale.set(Math.max(0.001, D.barW * clamp(gt.hp / gt.maxHp)), 10, 1);
  }
}

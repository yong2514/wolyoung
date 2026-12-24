import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { sfx } from '../src/systems/audio.js';

// 경지 (규칙·수치는 2D와 같다: balance realms): 연기 → 축기 → 금단 → 원영 → 화신. 레벨이 닿으면 돌파.
//   잠깐 느려짐 · 하늘에서 빛기둥 · 둘레 요괴가 밀려나며 다침 · 큰 글씨 · 그동안 무적 · 체력 30% 회복 · 공격력 +15%
const C = BALANCE.realms;

export class Realm {
  constructor(game) {
    this.game = game;
    this.index = 0;
    this.breaking = false;
    this.breakEnd = 0;
    this.mult = 1; // 돌파로 오른 공격력 (장소를 옮겨도 남는다: places.powerUp)
    this.near = [];
    this.pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 900, 20, 1, true).translate(0, 450, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.pillar.visible = false;
    game.view.scene.add(this.pillar);
    this.shownAt = 0;
  }

  get name() { return C.list[this.index].name; }

  /** 걸음마다: 돌파할 레벨이면 시작, 연출이 끝나면 원래 속도로 */
  check(now) {
    const g = this.game;
    if (this.breaking && now >= this.breakEnd) { this.breaking = false; g.clock.scale = 1; }
    const n = C.list[this.index + 1];
    if (!this.breaking && n && g.leveling.level >= n.level) this.breakthrough(n, now);
  }

  breakthrough(realm, now) {
    const g = this.game;
    const p = g.player;
    this.index++;
    this.breaking = true;
    p.heal(p.maxHp * C.healRatio);
    this.mult *= 1 + C.damageBonus;
    g.book.damageMult *= 1 + C.damageBonus;
    g.clock.scale = C.slowScale; // 느려짐. 끝나는 때도 게임 시간으로 잰다 (같은 시드 = 같은 판)
    this.breakEnd = now + C.slowMs * C.slowScale;
    p.invulnUntil = Math.max(p.invulnUntil, this.breakEnd);
    for (const e of g.enemies.within(p.x, p.z, C.blastRadius, this.near).slice()) { // 둘레 요괴가 밀려나며 다친다
      const [dx, dz] = [e.x - p.x, e.z - p.z];
      const d = Math.hypot(dx, dz) || 1;
      const k = (C.blastRadius - d) * 0.6;
      g.enemies.push(e, (dx / d) * k, (dz / d) * k);
      g.enemies.damage(e, C.blastDamage * g.book.damageMult, dx, dz, now);
    }
    g.marks.flash('ring', p.x, p.z, { r0: 20, r1: C.blastRadius, life: 900, color: realm.color, alpha: 1 });
    g.marks.flash('ring', p.x, p.z, { r0: 14, r1: C.blastRadius * 0.6, life: 600, color: 0xffffff, alpha: 1 });
    g.fx.burst(p.x, p.y + 40, p.z, 40, realm.color, 380);
    g.fx.shake(12);
    if (navigator.vibrate) navigator.vibrate(120);
    this.pillar.material.color.setHex(realm.color);
    this.pillar.position.set(p.x, p.y, p.z);
    this.pillar.visible = true;
    this.shownAt = performance.now();
    g.hud.banner(`${realm.name} 돌파!`, `체력 회복 · 공격력 +${Math.round(C.damageBonus * 100)}%`);
    sfx.play('breakthrough');
  }

  /** 빛기둥: 빠르게 굵어졌다가 넓어지며 사라진다 (실제 시간) */
  draw() {
    if (!this.pillar.visible) return;
    const t = performance.now() - this.shownAt;
    if (t > 1400) { this.pillar.visible = false; return; }
    const k = t < 220 ? t / 220 : 1;
    const out = Math.max(0, (t - 650) / 750);
    const r = 5 + 17 * k + 22 * out;
    this.pillar.scale.set(r, 1, r);
    this.pillar.material.opacity = 0.6 * k * (1 - out);
    const p = this.game.player;
    this.pillar.position.set(p.x, p.y, p.z);
  }
}

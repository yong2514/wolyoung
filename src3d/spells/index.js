import { AttackSpell } from '../../src/systems/spells/base.js';
import { sfx } from '../../src/systems/audio.js';
import { BALANCE } from '../../src/config/balance.js';
import { C3D } from '../config.js';
import { FlyingSword, ThunderSword } from './sword.js';
import { Thunder, Frost, BlueFlame, MoonSeal } from './area.js';
import { Lotus, FrostLotus, Talisman } from './zones.js';
import { Guard, FlameGuard, MoonRing } from './orbit.js';

/** 멸요인: 「멸」 버튼 → 원 옮기기 → 발동 → 원 안 요괴를 모두 없앤다. 쓰고 나면 cooldownMs 뒤에 다시 */
export class Annihilate extends AttackSpell {
  constructor(game, book) {
    super(game, book, 'annihilate');
    this.nextAt = 0; // 얻자마자 쓸 수 있다
    this.near = [];
    game.hud.skill(true, () => this.press());
  }

  press() {
    const g = this.scene;
    if (g.state !== 'play' || !this.ready(g.clock.now)) return;
    g.startAim(this.stat('radius'), (x, z) => this.fire(x, z));
  }

  update(dt, now) {
    const g = this.scene;
    const left = Math.max(0, this.nextAt - now);
    g.hud.skillTime(left);
    if (g.autoRng && left <= 0) this.fire(g.player.x, g.player.z); // 자동 플레이: 쓸 수 있으면 바로 내 자리에
  }

  /** (x, z) 둘레 radius 안의 요괴를 모두 없앤다 */
  fire(x, z) {
    const g = this.scene;
    const now = g.clock.now;
    const r = this.stat('radius');
    sfx.play('annihilate');
    for (const e of g.enemies.within(x, z, r, this.near)) g.enemies.hit(e, e.def.boss || e.keeper ? e.maxHp * BALANCE.boss.annihilateRatio : e.guard ? e.maxHp * C3D.mission.annihilate : e.hp + 1, now, x, z); // 대형 요괴·수문장·문지기는 큰 피해만
    g.marks.flash('ring', x, z, { r0: r * 0.3, r1: r * 1.15, life: 520, color: 0xe6dcff });
    g.marks.flash('ring', x, z, { r0: r, r1: r * 0.2, life: 360, color: 0xffffff, alpha: 0.8 });
    g.marks.flash('disc', x, z, { r0: r * 0.6, r1: r * 1.4, life: 420, color: 0xd9ccff, alpha: 1 });
    for (let k = 0; k < C3D.spells.annihilateBolts; k++) {
      const a = (k / C3D.spells.annihilateBolts) * Math.PI * 2;
      g.marks.bolt(x + Math.cos(a) * r * 0.6, z + Math.sin(a) * r * 0.6, 0xe6dcff);
    }
    g.fx.burst(x, g.terrain.heightAt(x, z) + 14, z, 24, 0xe6dcff, 380);
    g.fx.shake(10);
    if (navigator.vibrate) navigator.vibrate(60);
    this.nextAt = now + this.cooldown();
  }

  destroy() { this.scene.hud.skill(false); }
}

// 3D판 공격 법술 (규칙·수치는 2D와 같고 그리는 방법만 다르다)
export const SPELL_CLASSES = {
  flyingSword: FlyingSword, thunder: Thunder, lotus: Lotus, guard: Guard, annihilate: Annihilate,
  frost: Frost, blueFlame: BlueFlame, talisman: Talisman, moonRing: MoonRing,
  thunderSword: ThunderSword, frostLotus: FrostLotus, flameGuard: FlameGuard, moonSeal: MoonSeal,
};

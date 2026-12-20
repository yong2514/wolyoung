import { BALANCE } from '../config/balance.js';
import { FONT } from '../config/display.js';
import { COMPANIONS } from '../data/companions.js';
import { STORY } from '../data/story.js';
import { facing, footOrigin, personFrame, setFrame } from './sheets.js';
import { sfx } from './audio.js';
import { makeSkill } from './companionSkills.js';

// 동료 (기획서 4번): 주인공 뒤를 따라다니고, 멀어지면 곁으로 순간이동, 피해를 받지 않는다.
// 지원 법술은 systems/companionSkills.js (천검결·여우불·회춘진·봉마인). 부활 때는 크게 한 번(burst).
// 사용자 요청: 늘 있지 않고 동료 카드(바닥 카드)를 주울 때만 summon.durationMs 동안 나온다.
// 인연 7단계부터는 전용 법술 카드: 동료 없이 내가 그 법술을 effectMs 동안 직접 쓴다(solo).
export class Companion {
  constructor(scene, key, bond = 1) {
    this.scene = scene;
    this.key = key;
    this.def = COMPANIONS[key];
    this.bond = bond;
    this.cfg = BALANCE.companion;
    this.boost = bond >= BALANCE.bond.skillBoostAt ? BALANCE.bond.skillBoost : 1; // 인연 3단계: 지원 법술 강화
    this.lines = STORY[key];
    const p = scene.player;
    this.x = p.x - this.cfg.followDist;
    this.y = p.y;
    this.shadow = scene.add.image(this.x, this.y, 'shadow').setDepth(2).setScale(0.75);
    this.sprite = scene.add.image(this.x, this.y, this.def.texture).setDepth(18).setOrigin(0.5, footOrigin(this.def.texture, 20));
    this.bubble = scene.add.text(0, 0, '', {
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#0b0f26',
      backgroundColor: '#dfe4f2', padding: { x: 8, y: 4 },
    }).setOrigin(0.5, 1).setDepth(70).setVisible(false);
    this.skill = makeSkill(this);
    this.walkT = 0;
    this.dir = 0;
    this.active = false;   // 지금 함께 있나
    this.until = 0;        // 이때 떠남
    this.soloUntil = 0;    // 전용 법술 카드: 이때까지 내가 직접 씀
    this.setVisible(false);
  }

  /** 궁합 법술 (카드 '인연' 표시, 효과 +20%) — 함께 있을 때만 */
  get synergy() { return this.active ? this.def.synergy : null; }

  setVisible(v) {
    this.sprite.setVisible(v);
    this.shadow.setVisible(v);
  }

  /** 곁에 나타나기 (부르기·부활·말할 때) */
  appear() {
    const p = this.scene.player;
    this.x = p.x - (p.dirX || 1) * this.cfg.followDist;
    this.y = p.y;
    this.sprite.setPosition(this.x, this.y);
    this.shadow.setPosition(this.x, this.y + 20);
    this.setVisible(true);
    this.scene.effects.flash('ring', this.x, this.y, { life: 350, scale: 0.1, scaleTo: 0.9, tint: this.def.color, alpha: 0.8 });
  }

  /** 동료 카드를 주움: 함께 싸우기 (이미 있으면 시간이 늘어남) */
  summon(now) {
    this.scene.stats.summons = (this.scene.stats.summons ?? 0) + 1; // 개발자 통계
    const S = this.cfg.summon;
    if (this.active) {
      this.until += S.durationMs;
      this.say(this.lines.summon.more);
      return;
    }
    this.active = true;
    this.until = now + S.durationMs;
    this.skill.start(now);
    this.appear();
    this.say(this.lines.summon.come);
    sfx.play('veil');
  }

  /** 전용 법술 카드: ms 동안 내가 직접 (이미 쓰는 중이면 늘어남) */
  solo(now, ms) {
    if (!this.soloing(now)) this.skill.start(now);
    this.soloUntil = Math.max(this.soloUntil, now) + ms;
  }

  soloing(now) { return now < this.soloUntil; }

  /** 함께 있는 남은 시간 (ms, 없으면 0) */
  timeLeft(now) { return this.active ? Math.max(0, this.until - now) : 0; }

  leave() {
    this.active = false;
    this.scene.effects.flash('ring', this.x, this.y, { life: 400, scale: 0.8, scaleTo: 0.1, tint: this.def.color, alpha: 0.8 });
    this.setVisible(false);
  }

  update(dt, now) {
    if (this.active && now >= this.until) this.leave();
    this.skill.update(dt, now, this.active || this.soloing(now));
    if (!this.active) return;
    const p = this.scene.player;
    const c = this.cfg;
    // 주인공 뒤쪽 자리로
    const tx = p.x - (p.dirX || 1) * c.followDist;
    const ty = p.y - p.dirY * c.followDist * 0.6;
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d > c.teleportDist) { // 너무 멀면 곁으로 순간이동
      this.scene.effects.flash('ring', this.x, this.y, { life: 250, scale: 0.4, scaleTo: 0.1, tint: this.def.color, alpha: 0.7 });
      this.x = tx; this.y = ty;
      this.scene.effects.flash('ring', tx, ty, { life: 300, scale: 0.1, scaleTo: 0.6, tint: this.def.color, alpha: 0.7 });
    } else if (d > 2) {
      const sp = Math.max(p.speed * 1.1, d * 5) * (dt / 1000);
      const k = Math.min(1, sp / d);
      this.x += dx * k; this.y += dy * k;
      this.walkT += dt;
    } else {
      this.walkT = 0;
    }
    if (d > 2) { this.dir = facing(dx, dy, this.dir); if (Math.abs(dx) > 1) this.sprite.flipX = dx < 0; }
    setFrame(this.sprite, personFrame(this.dir, this.walkT, now));
    this.sprite.setPosition(this.x, this.y);
    this.shadow.setPosition(this.x, this.y + 20);
    this.bubble.setPosition(this.x, this.y - 72);
  }

  /** 부활 순간: 크게 한 번 — 둘레 요괴를 쓸어내고(보스는 큰 피해) 동료 법술 그림 */
  burst(now) {
    const sc = this.scene;
    const R = BALANCE.revive;
    const p = sc.player;
    const list = sc.enemies.pool.active;
    for (let i = list.length - 1; i >= 0; i--) {
      const e = list[i];
      if (!e?.alive || Math.hypot(e.x - p.x, e.y - p.y) > R.burstRadius + e.radius) continue;
      if (e.def.boss) sc.enemies.hit(e, e.maxHp * R.bossBurstRatio, now);
      else sc.enemies.kill(e);
    }
    this.skill.burst();
    sc.effects.flash('ring', p.x, p.y, { life: 700, scale: 0.3, scaleTo: R.burstRadius / 32, tint: this.def.color, depth: 44 });
    sc.effects.shake('hurt');
    sfx.play('annihilate');
  }

  /** 말풍선 한 줄 (실제 시간 ms) */
  say(text, ms = 1800) {
    if (!this.active) { // 곁에 없을 때는 주인공 머리 위에 목소리만
      const p = this.scene.player;
      this.bubble.setPosition(p.x, p.y - 74);
    }
    this.bubble.setText(text).setVisible(true);
    this.scene.time.delayedCall(ms, () => this.bubble.setVisible(false));
  }
}

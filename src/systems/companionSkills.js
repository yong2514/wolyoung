import { BALANCE } from '../config/balance.js';
import { Pool } from './pool.js';
import { sfx } from './audio.js';

// 동료 지원 법술 4가지 (기획서 4번). 모두 주인공 둘레에서 일어난다 → 동료가 곁에 있을 때도, 전용 카드로 내가 직접 쓸 때도 같다.
// boost: 인연 3단계부터 강해짐 (피해·회복·멈춤 × boost, 검·불꽃 +1)
// update(dt, now, on): on = 지금 쓰는 중 · start(now): 막 시작 · burst(): 부활 순간 그림

class Skill {
  constructor(comp) {
    this.c = comp;
    this.sc = comp.scene;
    this.cfg = BALANCE.companion[comp.key];
    this.boost = comp.boost;
    this.color = comp.def.color;
    this.alpha = BALANCE.companion.effectAlpha;
    this.next = 0;
    this.near = [];
  }

  start(now) { this.next = Math.max(this.next, now + 400); }

  /** 주인공 둘레 r 안의 살아 있는 요괴 */
  around(r) {
    const p = this.sc.player;
    const n = this.sc.grid.queryInto(p.x, p.y, r, this.near);
    const out = [];
    for (let i = 0; i < n; i++) if (this.near[i].alive) out.push(this.near[i]);
    return out;
  }

  cast() { this.sc.stats.compCasts = (this.sc.stats.compCasts ?? 0) + 1; } // 점검용

  ring(x, y, scaleTo, life = 300) {
    this.sc.effects.flash('ring', x, y, { life, scale: 0.2, scaleTo, tint: this.color, alpha: this.alpha });
  }

  burst() {}
}

/** 서하 · 천검결: 둘레 요괴 여러 마리에게 검이 떨어진다 */
class SwordRain extends Skill {
  constructor(comp) {
    super(comp);
    this.swords = new Pool(() => this.sc.add.image(0, 0, 'sword').setVisible(false).setDepth(27), 40, 10);
  }

  update(dt, now, on) {
    if (!on || now < this.next) return;
    this.next = now + this.cfg.cooldownMs;
    const sc = this.sc;
    const targets = this.around(this.cfg.radius);
    if (!targets.length) return;
    const count = this.cfg.swords + (this.boost > 1 ? 2 : 0);
    for (let k = 0; k < count && targets.length; k++) {
      const e = targets.splice(Math.floor(sc.rng.next() * targets.length), 1)[0];
      this.drop(e.x, e.y);
      sc.enemies.hit(e, this.cfg.damage * this.boost * sc.book.damageMult, now);
    }
    this.cast();
    sfx.play('shoot');
  }

  drop(x, y) {
    const s = this.swords.get();
    if (!s) return;
    s.setPosition(x, y - 160).setRotation(Math.PI / 2).setScale(1.3).setTint(this.color).setAlpha(this.alpha).setVisible(true);
    this.sc.tweens.add({
      targets: s, y, duration: 160, ease: 'Quad.easeIn',
      onComplete: () => { s.setVisible(false); this.swords.release(s); this.ring(x, y, 0.7, 200); },
    });
  }

  burst() {
    const p = this.sc.player;
    const n = BALANCE.revive.burstSwords;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const d = 60 + (k % 3) * 70;
      this.drop(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d);
    }
  }
}

/** 운결 · 여우불: 주인공 둘레를 도는 불꽃. 닿은 요괴는 hitEveryMs마다 피해 */
class FoxFire extends Skill {
  constructor(comp) {
    super(comp);
    const n = this.cfg.wisps + (this.boost > 1 ? 1 : 0);
    this.angle = 0;
    this.wisps = [];
    for (let i = 0; i < n; i++) {
      this.wisps.push(this.sc.add.image(0, 0, 'spark').setTint(this.color).setScale(2.6).setDepth(26)
        .setAlpha(this.alpha + 0.25).setVisible(false));
    }
  }

  update(dt, now, on) {
    if (!on) { if (this.wisps[0].visible) this.wisps.forEach((w) => w.setVisible(false)); return; }
    const sc = this.sc;
    const p = sc.player;
    const c = this.cfg;
    this.angle += c.turnPerSec * (dt / 1000);
    const dmg = c.damage * this.boost * sc.book.damageMult;
    this.wisps.forEach((w, i) => {
      const a = this.angle + (i / this.wisps.length) * Math.PI * 2;
      const x = p.x + Math.cos(a) * c.orbitRadius;
      const y = p.y + Math.sin(a) * c.orbitRadius;
      w.setPosition(x, y).setVisible(true).setScale(2.4 + 0.4 * Math.sin(now / 90 + i));
      const n = sc.grid.queryInto(x, y, c.hitRadius, this.near);
      for (let k = 0; k < n; k++) {
        const e = this.near[k];
        if (!e.alive || (e.foxAt ?? 0) > now) continue;
        e.foxAt = now + c.hitEveryMs;
        sc.enemies.hit(e, dmg, now);
        this.cast();
      }
    });
  }

  burst() {
    const p = this.sc.player;
    for (let k = 0; k < 3; k++) this.sc.time.delayedCall(k * 120, () => this.ring(p.x, p.y, 3 + k * 2.5, 500));
  }
}

/** 청란 · 회춘진: 발밑에 회복 장판. 장판 안에 있으면 체력 회복 */
class HealField extends Skill {
  constructor(comp) {
    super(comp);
    this.zone = this.sc.add.image(0, 0, 'lotus').setTint(this.color).setAlpha(0.32).setDepth(3).setVisible(false);
    this.until = 0;
  }

  update(dt, now, on) {
    const sc = this.sc;
    const p = sc.player;
    const c = this.cfg;
    if (on && now >= this.next) {
      this.next = now + c.cooldownMs;
      this.until = now + c.durationMs;
      this.zx = p.x; this.zy = p.y;
      this.zone.setPosition(p.x, p.y).setScale((c.radius * (this.boost > 1 ? 1.15 : 1)) / 64).setVisible(true);
      this.cast();
      sfx.play('pickup');
    }
    if (now >= this.until) { if (this.zone.visible) this.zone.setVisible(false); return; }
    this.zone.rotation += dt / 2000;
    const r = c.radius * (this.boost > 1 ? 1.15 : 1);
    if ((p.x - this.zx) ** 2 + (p.y - this.zy) ** 2 <= r * r) p.heal(c.healPerSec * this.boost * (dt / 1000));
  }

  burst() {
    const p = this.sc.player;
    this.ring(p.x, p.y, 6, 600);
    this.sc.effects.burst(p.x, p.y, this.color, 16);
  }
}

/** 묵진 · 봉마인: 둘레 요괴를 잠시 멈추고 약한 피해 (보스는 느려지기만) */
class SealMark extends Skill {
  update(dt, now, on) {
    if (!on || now < this.next) return;
    const sc = this.sc;
    const c = this.cfg;
    this.next = now + c.cooldownMs;
    const targets = this.around(c.radius);
    if (!targets.length) return;
    for (const e of targets) {
      if (e.def.boss) sc.enemies.slow(e, c.bossSlow, c.stunMs * this.boost, now);
      else sc.enemies.stun(e, c.stunMs * this.boost, now);
      sc.enemies.hit(e, c.damage * this.boost * sc.book.damageMult, now);
    }
    const p = sc.player;
    this.ring(p.x, p.y, c.radius / 32, 450);
    this.cast();
    sfx.play('annihilate');
  }

  burst() {
    const p = this.sc.player;
    this.ring(p.x, p.y, 8, 700);
    this.ring(p.x, p.y, 4, 500);
  }
}

const SKILLS = { seoha: SwordRain, ungyeol: FoxFire, cheongran: HealField, mukjin: SealMark };

export function makeSkill(comp) { return new SKILLS[comp.key](comp); }

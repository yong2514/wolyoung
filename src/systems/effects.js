import { BALANCE } from '../config/balance.js';
import { FONT } from '../config/display.js';
import { NUMBER_SCALE, NUMBER_SPACING } from '../scenes/numberFont.js';
import { Pool } from './pool.js';
import { settings } from './settings.js';

// 타격감: 파티클(조각), 피해 숫자, 화면 흔들림, 진동. 모두 풀에서 꺼내 쓴다.
export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.rng = scene.fxRng; // 화면 효과 전용 난수 (게임 흐름에 영향 없음)
    this.particleScale = 1;
    this.particles = new Pool(
      () => ({ sprite: scene.add.image(0, 0, 'spark').setVisible(false).setDepth(30).setBlendMode('ADD'), x: 0, y: 0, vx: 0, vy: 0, life: 0, left: 0 }),
      BALANCE.limits.particles, 120,
    );
    this.flashes = new Pool(
      () => ({ sprite: scene.add.image(0, 0, 'spark').setVisible(false).setBlendMode('ADD'), life: 0, left: 0, alpha: 1, s0: 1, s1: 1, sx: 1, sy: 1 }),
      60, 20,
    );
    // 피해 숫자는 미리 그려 둔 숫자 그림으로 (맞을 때마다 글자를 새로 그리면 느리다). 말로 된 알림만 글자로
    this.numbers = new Pool(
      () => ({ text: scene.add.bitmapText(0, 0, 'numbers', '').setLetterSpacing(NUMBER_SPACING).setOrigin(0.5).setVisible(false).setDepth(60), base: NUMBER_SCALE, left: 0, vy: 0 }),
      BALANCE.limits.damageNumbers, BALANCE.limits.damageNumbers,
    );
    this.words = new Pool(
      () => ({
        text: scene.add.text(0, 0, '', {
          fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffffff', stroke: '#0b0f26', strokeThickness: 3,
        }).setOrigin(0.5).setVisible(false).setDepth(60),
        base: 1, left: 0, vy: 0,
      }),
      8, 2,
    );
  }

  /** 잠깐 보였다 사라지는 그림 (낙뢰, 고리 등). opts: life, tint, alpha, scale→scaleTo, scaleX/Y, originY, depth */
  flash(key, x, y, opts = {}) {
    const f = this.flashes.get();
    if (!f) return;
    f.life = f.left = opts.life ?? 250;
    f.alpha = opts.alpha ?? 1;
    f.s0 = opts.scale ?? 1;
    f.s1 = opts.scaleTo ?? f.s0;
    f.sx = opts.scaleX ?? 1;
    f.sy = opts.scaleY ?? 1;
    f.sprite.setTexture(key, opts.frame).setFlipX(Boolean(opts.flipX)).setPosition(x, y).setOrigin(opts.originX ?? 0.5, opts.originY ?? 0.5).setTint(opts.tint ?? 0xffffff)
      .setAlpha(f.alpha).setDepth(opts.depth ?? 29).setRotation(opts.rotation ?? 0).setVisible(true);
    f.sprite.setScale(f.s0 * f.sx, f.s0 * f.sy);
  }

  /** 쓰러진 요괴의 혼: 모습이 연보라 빛으로 부풀며 사라진다 (효과가 많을 때는 건너뜀) */
  soul(e) {
    if (this.flashes.count >= BALANCE.feel.soulMax) return;
    const s = e.radius / e.def.radius;
    this.flash(e.def.texture, e.x, e.y, {
      life: BALANCE.feel.soulMs, tint: 0xb9a0ff, alpha: 0.9, scale: s, scaleTo: s * 1.5, flipX: e.sprite.flipX, frame: e.sprite.frame.name, originY: e.sprite.originY, depth: 12,
    });
  }

  burst(x, y, tint, count) {
    const n = Math.max(1, Math.round(count * this.particleScale));
    for (let i = 0; i < n; i++) {
      const p = this.particles.get();
      if (!p) return;
      const a = this.rng.next() * Math.PI * 2;
      const sp = this.rng.range(60, 200);
      p.x = x; p.y = y;
      p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
      p.life = p.left = this.rng.range(250, 450);
      p.sprite.setPosition(x, y).setTint(tint).setAlpha(1).setScale(this.rng.range(0.6, 1.2)).setVisible(true);
    }
  }

  number(x, y, value, color = '#ffffff') {
    const digits = typeof value === 'number';
    const t = (digits ? this.numbers : this.words).get();
    if (!t) return; // 40개가 넘으면 띄우지 않는다
    t.left = BALANCE.feel.numberLifeMs;
    t.vy = -60;
    if (digits) t.text.setTint(parseInt(color.slice(1), 16)); else t.text.setColor(color);
    t.text.setText(String(value)).setPosition(x + this.rng.range(-6, 6), y).setAlpha(1).setScale(1.25 * t.base).setVisible(true);
  }

  update(dt) {
    const s = dt / 1000;
    const ps = this.particles.active;
    for (let i = ps.length - 1; i >= 0; i--) {
      const p = ps[i];
      p.left -= dt;
      if (p.left <= 0) { p.sprite.setVisible(false); this.particles.release(p); continue; }
      p.x += p.vx * s; p.y += p.vy * s;
      p.vx *= 0.92; p.vy *= 0.92;
      p.sprite.setPosition(p.x, p.y).setAlpha(p.left / p.life);
    }
    const fs = this.flashes.active;
    for (let i = fs.length - 1; i >= 0; i--) {
      const f = fs[i];
      f.left -= dt;
      if (f.left <= 0) { f.sprite.setVisible(false); this.flashes.release(f); continue; }
      const k = f.left / f.life; // 1 → 0
      const sc = f.s1 + (f.s0 - f.s1) * k;
      f.sprite.setAlpha(f.alpha * k).setScale(sc * f.sx, sc * f.sy);
    }
    this.floatUp(this.numbers, dt);
    this.floatUp(this.words, dt);
  }

  /** 숫자·알림이 떠오르며 사라진다 */
  floatUp(pool, dt) {
    const s = dt / 1000;
    const ns = pool.active;
    const life = BALANCE.feel.numberLifeMs;
    for (let i = ns.length - 1; i >= 0; i--) {
      const t = ns[i];
      t.left -= dt;
      if (t.left <= 0) { t.text.setVisible(false); pool.release(t); continue; }
      t.text.y += t.vy * s;
      t.vy *= 0.9;
      const k = t.left / life;
      t.text.setAlpha(Math.min(1, k * 2)).setScale(t.base * (1 + 0.25 * Math.max(0, k - 0.7) / 0.3));
    }
  }

  /** 게임 화면 흑백 (쓰러짐·첫 판 체력 1). WebGL에서만 (안 되면 그냥 넘어감) */
  setGray(on) {
    const cam = this.scene.cameras.main;
    if (!cam.postFX) return;
    if (on && !this.gray) {
      this.gray = cam.postFX.addColorMatrix();
      this.gray.grayscale(1);
    } else if (!on && this.gray) {
      cam.postFX.remove(this.gray);
      this.gray = null;
    }
  }

  shake(kind) {
    if (!settings.shake) return;
    const c = kind === 'hurt' ? BALANCE.feel.hurtShake : BALANCE.feel.killShake;
    this.scene.cameras.main.shake(c.durationMs, c.intensity);
  }

  /** 진동: 지원하는 기기만 (아이폰 사파리는 없음 → 흔들림·소리로 대신) */
  vibrate(ms) {
    if (!settings.vibration) return;
    if (navigator.userActivation?.hasBeenActive === false) return; // 화면을 한 번도 안 눌렀으면 브라우저가 막는다
    if (typeof navigator.vibrate === 'function') navigator.vibrate(ms);
  }
}

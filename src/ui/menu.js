import { GAME_WIDTH as W, GAME_HEIGHT as H, FONT } from '../config/display.js';
import { sfx } from '../systems/audio.js';

// 메인·수련·설정 화면이 같이 쓰는 작은 도구 (글자는 모두 Phaser 글자로만 그린다. HTML로 넣지 않음)

/** 밤하늘 배경 + 달 (칸이 많은 화면은 달 없이) */
export function menuBackground(scene, moon = true) {
  sfx.music.set('menu');
  scene.add.image(0, 0, moon ? 'menuMoon' : 'menuPlain').setOrigin(0);
  if (!moon) return;
  for (let i = 0; i < 12; i++) { // 천천히 떠오르는 반딧불
    const x = ((i * 97) % W) + 8;
    const y = H * (0.45 + ((i * 37) % 50) / 100);
    const dot = scene.add.image(x, y, 'spark').setTint(i % 3 ? 0xc9b8ff : 0xffe7a8).setScale(0.35 + (i % 4) * 0.12).setAlpha(0).setBlendMode('ADD');
    scene.tweens.add({ targets: dot, alpha: 0.75, duration: 1400 + i * 130, yoyo: true, repeat: -1, delay: i * 260, ease: 'Sine.easeInOut' });
    scene.tweens.add({ targets: dot, x: x + (i % 2 ? 26 : -26), y: y - 70, duration: 6000 + i * 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }
}

/** 글자 하나 (ox: 가로 기준 0·0.5·1) */
export function label(scene, x, y, s, size, color = '#dfe4f2', opts = {}) {
  return scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: size, fontStyle: opts.bold === false ? 'normal' : 'bold', color,
    align: opts.align ?? 'left', wordWrap: opts.wrap ? { width: opts.wrap, useAdvancedWrap: true } : undefined,
    lineSpacing: opts.lineSpacing ?? 0,
  }).setOrigin(opts.ox ?? 0.5, opts.oy ?? 0.5).setDepth(opts.depth ?? 5);
}

/** 화면 가운데(또는 y)에 잠깐 뜨는 알림. y를 주면 바탕을 깔아 아래 글자와 안 겹치게 */
export function toast(scene, msg, color = '#ffe7a8', y = null, holdMs = 1300) {
  window.__wolyoung.lastToast = msg; // 점검용: 마지막 알림
  const t = label(scene, W / 2, y ?? H * 0.5, msg, '18px', color, { depth: 400, align: 'center', wrap: W - 60 });
  t.setStroke('#0b0f26', 5).setPadding(8);
  if (y !== null) t.setBackgroundColor('#0b0f26').setPadding(18, 8, 18, 8);
  scene.tweens.add({ targets: t, alpha: 0, y: t.y - 24, delay: holdMs, duration: 500, onComplete: () => t.destroy() });
}

/** 글자를 클립보드에 복사. 안 되면 직접 복사할 수 있게 창으로 보여 준다 */
export function copyText(scene, text, done = '복사했어요', y = null) {
  const fallback = () => window.prompt('아래 글자를 길게 눌러 복사하세요', text);
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(text).then(() => toast(scene, done, undefined, y), fallback);
  else fallback();
}

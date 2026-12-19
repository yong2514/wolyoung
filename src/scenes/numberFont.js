import Phaser from 'phaser';
import { FONT, RENDER_SCALE as R } from '../config/display.js';

// 피해 숫자용 그림 글꼴: 0~9를 기기 글꼴로 한 번만 그려 두고 계속 다시 쓴다
const CELL_W = Math.round(14 * R); // 테두리까지 들어가는 칸
const CELL_H = Math.round(22 * R);
const ADVANCE = Math.round(9.5 * R); // 다음 숫자까지

export const NUMBER_SCALE = 1 / R;
export const NUMBER_SPACING = ADVANCE - CELL_W;

export function makeNumberFont(scene) {
  const chars = '0123456789';
  const t = scene.textures.createCanvas('numbers', CELL_W * chars.length, CELL_H);
  const c = t.getContext();
  c.font = `bold ${16 * R}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.lineJoin = 'round';
  c.lineWidth = 3 * R;
  c.strokeStyle = '#0b0f26';
  c.fillStyle = '#ffffff';
  [...chars].forEach((s, i) => {
    const x = CELL_W * (i + 0.5);
    c.strokeText(s, x, CELL_H / 2);
    c.fillText(s, x, CELL_H / 2);
  });
  t.refresh();
  scene.cache.bitmapFont.add('numbers', Phaser.GameObjects.RetroFont.Parse(scene, { image: 'numbers', width: CELL_W, height: CELL_H, chars, charsPerRow: chars.length }));
}

import { RENDER_SCALE as R } from '../config/display.js';
import { fitFrame } from './hidpi.js';

// 그림 도구: 캔버스로 곡선·명암·빛을 그려 그림(텍스처)으로 만든다. 모든 그림은 코드로 직접 그린 것.
// 모양은 'M10 10 C…' 같은 선 그리기 글(Path2D)로 적는다.

/** w×h 그림을 scale배로 그린 캔버스 */
export function paintCanvas(w, h, scale, draw) {
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * scale);
  cv.height = Math.ceil(h * scale);
  const c = cv.getContext('2d');
  c.scale(scale, scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  return cv;
}

/** 그림 둘레에 테두리를 두른다 (배경과 또렷이 나뉘게) */
function outlined(cv, color, width) {
  const make = () => Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  const shape = make();
  const s = shape.getContext('2d');
  s.drawImage(cv, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = color;
  s.fillRect(0, 0, cv.width, cv.height);
  const out = make();
  const o = out.getContext('2d');
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    o.drawImage(shape, Math.cos(a) * width, Math.sin(a) * width);
  }
  o.drawImage(cv, 0, 0);
  return out;
}

/** 텍스처 등록. edge: 테두리 색 (있으면 그만큼 살짝 줄여 그려 잘리지 않게) */
export function paint(scene, key, w, h, draw, edge = null, edgeW = 1.2) {
  let cv = paintCanvas(w, h, R, (c) => {
    if (edge) {
      const k = 1 - (edgeW * 2) / Math.min(w, h);
      c.translate((w * (1 - k)) / 2, (h * (1 - k)) / 2);
      c.scale(k, k);
    }
    draw(c);
  });
  if (edge) cv = outlined(cv, edge, edgeW * R);
  scene.textures.addCanvas(key, cv);
  fitFrame(scene, key, w, h);
}

const stops = (g, list) => { list.forEach((s, i) => (Array.isArray(s) ? g.addColorStop(s[0], s[1]) : g.addColorStop(i / Math.max(1, list.length - 1), s))); return g; };

/** 직선 그라데이션. list: 색 목록 또는 [자리, 색] 목록 */
export const lin = (c, x0, y0, x1, y1, list) => stops(c.createLinearGradient(x0, y0, x1, y1), list);
/** 둥근 그라데이션 (가운데 → 바깥) */
export const rad = (c, x, y, r, list, r0 = 0) => stops(c.createRadialGradient(x, y, r0, x, y, r), list);

/** 모양 칠하기 */
export function fill(c, d, color) { c.fillStyle = color; c.fill(new Path2D(d)); }
/** 선 긋기 */
export function line(c, d, color, width = 1) { c.strokeStyle = color; c.lineWidth = width; c.stroke(new Path2D(d)); }
/** 타원 */
export function oval(c, x, y, rx, ry, color, rot = 0) { c.fillStyle = color; c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); c.fill(); }
/** 모양 안에만 그리기 */
export function inside(c, d, draw) { c.save(); c.clip(new Path2D(d)); draw(c); c.restore(); }
/** 원을 선 그리기 글로 */
export const circle = (x, y, r) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;

/** 덩어리감 있는 몸: 왼쪽 위에서 빛, 오른쪽 아래는 그늘, 윗가장자리에 얇은 빛 */
export function solid(c, d, [light, mid, dark], x, y, r, rim = 'rgba(255,255,255,.35)') {
  fill(c, d, rad(c, x - r * 0.35, y - r * 0.45, r * 1.5, [light, [0.45, mid], dark]));
  inside(c, d, () => { c.translate(0.9, 1.1); line(c, d, rim, 1.1); });
}

/** 빛 번짐 */
export const glow = (c, x, y, r, rgb, a = 0.8) => oval(c, x, y, r, r, rad(c, x, y, r, [`rgba(${rgb},${a})`, [0.4, `rgba(${rgb},${a * 0.45})`], `rgba(${rgb},0)`]));

/** 요괴 눈: 붉은 빛 + 날카로운 눈매. tilt: 안쪽으로 처진 정도 */
export function demonEye(c, x, y, r, tilt = 0) {
  glow(c, x, y, r * 2.3, '255,70,40', 0.75);
  oval(c, x, y, r * 1.15, r * 0.8, '#ff5a3c', tilt);
  oval(c, x, y, r * 0.6, r * 0.5, '#ffd9b0', tilt);
}

import { fill, line, lin, inside } from './paint.js';
import { Rng } from './rng.js';

// 인물 그림 붓: 번지는 그늘·빛, 머리카락 가닥, 주름진 옷감 (사용자 요청: 납작하지 않게)
// 흐리게 번지는 효과는 그림자 기능으로 만든다 (아이폰 사파리는 filter를 못 쓰기 때문)
const FAR = 4000;

const shade = (c, color, blur, draw) => {
  const m = c.getTransform();
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur * Math.hypot(m.a, m.b) * 2;
  c.shadowOffsetX = FAR;
  c.setTransform(m.a, m.b, m.c, m.d, m.e - FAR, m.f); // 본 그림은 화면 밖에, 그림자만 제자리에
  draw();
  c.restore();
};
/** 가장자리가 번지는 면 */
export const soft = (c, d, color, blur) => shade(c, color, blur, () => fill(c, d, '#000'));
/** 가장자리가 번지는 선 */
export const softLine = (c, d, color, width, blur) => shade(c, color, blur, () => line(c, d, '#000', width));

const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
/** 두 색 섞기 (k 0→1) */
export function mix(a, b, k) {
  const [p, q] = [hex(a), hex(b)];
  return `#${p.map((v, i) => Math.round(v + (q[i] - v) * Math.min(1, Math.max(0, k))).toString(16).padStart(2, '0')).join('')}`;
}

/** 머리카락 한 가닥: 뿌리에서 굵고 끝으로 갈수록 가늘다. g = [x0,y0, x1,y1, x2,y2, x3,y3] */
function lock(c, g, w, color) {
  const left = [];
  const right = [];
  const N = 12;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    const x = u * u * u * g[0] + 3 * u * u * t * g[2] + 3 * u * t * t * g[4] + t * t * t * g[6];
    const y = u * u * u * g[1] + 3 * u * u * t * g[3] + 3 * u * t * t * g[5] + t * t * t * g[7];
    const dx = 3 * u * u * (g[2] - g[0]) + 6 * u * t * (g[4] - g[2]) + 3 * t * t * (g[6] - g[4]);
    const dy = 3 * u * u * (g[3] - g[1]) + 6 * u * t * (g[5] - g[3]) + 3 * t * t * (g[7] - g[5]);
    const d = Math.hypot(dx, dy) || 1;
    const r = (w / 2) * (0.7 + 0.5 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.6)) * (1 - t ** 2.6);
    left.push([x - (dy / d) * r, y + (dx / d) * r]);
    right.unshift([x + (dy / d) * r, y - (dx / d) * r]);
  }
  c.beginPath();
  [...left, ...right].forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

/**
 * 머리카락 다발: 안내선 A에서 B 사이를 가닥으로 채운다. tones = [빛, 밝은, 중간, 어두운]
 *  n 가닥 수 · w 굵기 · shine 윤기 자리(0~1, 없으면 null) · from 밝은 쪽(0=A, 1=B)
 */
export function hair(c, A, B, tones, { n = 14, w = 6, shine = 0.35, from = 0, seed = 1, jitter = 1.4 } = {}) {
  const rng = new Rng(seed);
  const at = (t, j) => A.map((a, i) => a + (B[i] - a) * t + (i > 1 ? (rng.next() - 0.5) * j * (i / 4) : 0));
  const layer = (count, width, pick, j) => {
    for (let i = 0; i < count; i++) {
      const t = (i + (rng.next() - 0.5) * 0.7) / Math.max(1, count - 1);
      const g = at(t, j);
      lock(c, g, width * rng.range(0.75, 1.25), pick(g, Math.abs(Math.min(1, Math.max(0, t)) - from)));
    }
  };
  const [glow, light, mid, dark] = tones;
  layer(n, w * 1.5, () => dark, jitter);                                             // 바탕
  layer(n, w, (g, far) => lin(c, g[0], g[1], g[6], g[7], [mix(light, mid, 0.5 + far * 0.6), mix(mid, dark, far * 0.8), dark]), jitter * 1.3);
  layer(n * 2, w * 0.36, (g, far) => {                                               // 가는 결 + 윤기
    const base = mix(mid, dark, far);
    if (shine === null) return lin(c, g[0], g[1], g[6], g[7], [mix(light, mid, far), base]);
    const hi = mix(glow, mid, Math.min(1, far * 1.1));
    return lin(c, g[0], g[1], g[6], g[7], [[0, base], [Math.max(0.01, shine - 0.16), mix(light, base, 0.55)], [shine, hi], [Math.min(0.98, shine + 0.16), mix(light, base, 0.6)], [1, dark]]);
  }, jitter * 1.6);
}

/** 옷감: 바탕 명암 + 번지는 주름. folds = 주름 선 글 목록 (짝: 어두운 골 옆에 밝은 결) */
export function cloth(c, d, [light, mid, dark], [x0, y0, x1, y1], folds = [], w = 4) {
  fill(c, d, lin(c, x0, y0, x1, y1, [light, [0.42, mid], [1, dark]]));
  inside(c, d, () => {
    for (const f of folds) {
      softLine(c, f, dark, w, w * 0.45);
      c.save();
      c.translate(-w * 0.62, 0);
      softLine(c, f, light, w * 0.42, w * 0.22);
      c.restore();
    }
  });
}

/** 다 그린 인물 위에 빛: 왼쪽 위는 따뜻하게, 오른쪽 가장자리는 푸른 달빛, 아래는 그늘 */
export function relight(c, w, h, { rim = 'rgba(150,185,255,.34)', warm = 'rgba(255,240,215,.2)', floor = 'rgba(20,14,60,.34)' } = {}) {
  c.save();
  c.globalCompositeOperation = 'source-atop';
  c.fillStyle = lin(c, 0, 0, w, h * 0.4, [[0, warm], [0.5, 'rgba(255,240,215,0)'], [0.78, 'rgba(150,185,255,0)'], [1, rim]]);
  c.fillRect(0, 0, w, h);
  c.fillStyle = lin(c, 0, h * 0.6, 0, h, ['rgba(20,14,60,0)', floor]);
  c.fillRect(0, 0, w, h);
  c.restore();
}

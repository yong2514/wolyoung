import { GAME_WIDTH as W, GAME_HEIGHT as H, RENDER_SCALE as R } from '../config/display.js';
import { paintCanvas, fill, line, oval, lin, rad, glow } from '../systems/paint.js';
import { fitFrame } from '../systems/hidpi.js';
import { Rng } from '../systems/rng.js';

// 메뉴 배경: 밤하늘 · 별 · 초승달 · 겹겹 산 · 안개 · 물에 비친 달빛. 글자가 잘 읽히게 아래는 어둡게
function ridge(c, rng, y, rough, colors) {
  const pts = []; // 뾰족한 봉우리와 낮은 골짜기를 번갈아
  for (let x = -30, i = 0; x <= W + 60; x += rng.range(26, 44), i++) pts.push([x, y + (i % 2 ? rng.range(-rough * 1.6, -rough * 0.5) : rng.range(0, rough * 0.7))]);
  let d = `M-30 ${H} L-30 ${y}`;
  for (let i = 1; i < pts.length - 1; i++) d += ` Q${pts[i][0]} ${pts[i][1]} ${(pts[i][0] + pts[i + 1][0]) / 2} ${(pts[i][1] + pts[i + 1][1]) / 2}`;
  fill(c, `${d} L${W + 30} ${y} L${W + 30} ${H} Z`, lin(c, 0, y - rough, 0, y + 130, colors));
}

function sky(c, moon) {
  const rng = new Rng(77); // 그림 전용 (늘 같은 하늘)
  c.fillStyle = lin(c, 0, 0, 0, H, ['#0a0d24', [0.3, '#1b1f4c'], [0.52, '#2d2a62'], [0.75, '#12163a'], [1, '#080b1e']]);
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 120; i++) {
    const r = rng.range(0.3, 1.1);
    oval(c, rng.next() * W, rng.next() * H * 0.5, r, r, `rgba(226,230,255,${rng.range(0.15, 0.8)})`);
  }
  if (moon) {
    const [mx, my] = [W * 0.87, H * 0.085];
    glow(c, mx, my, 170, '185,166,232', 0.5);
    glow(c, mx, my, 74, '230,226,255', 0.55);
    const m = paintCanvas(100, 100, R, (q) => { // 초승달: 둥근 달에서 비낀 원을 파낸다
      oval(q, 50, 50, 40, 40, lin(q, 16, 20, 74, 84, ['#ffffff', '#e2e0fa', '#b4a8e0']));
      q.globalCompositeOperation = 'destination-out';
      oval(q, 66, 40, 34, 34, '#000');
    });
    c.drawImage(m, mx - 50, my - 50, 100, 100);
  }
  ridge(c, rng, H * 0.43, 40, ['#3a3878', '#242654']);
  ridge(c, rng, H * 0.52, 34, ['#282a5e', '#171b42']);
  ridge(c, rng, H * 0.61, 24, ['#171a44', '#0a0e26']);
  c.fillStyle = lin(c, 0, H * 0.66, 0, H, ['rgba(16,20,52,0)', [0.14, '#10143a'], [1, '#070a1c']]); // 물
  c.fillRect(0, H * 0.66, W, H * 0.34);
  for (let i = 0; i < 26; i++) { // 물에 비친 달빛
    const y = H * 0.72 + i * 8.6;
    const w = rng.range(8, 46);
    const x = W * 0.78 + rng.range(-34, 34);
    line(c, `M${x - w / 2} ${y} L${x + w / 2} ${y}`, `rgba(200,192,250,${0.2 - i * 0.006})`, 1.4);
  }
}

export function makeMenuTextures(scene) {
  for (const [key, moon] of [['menuMoon', true], ['menuPlain', false]]) {
    scene.textures.addCanvas(key, paintCanvas(W, H, R, (c) => {
      sky(c, moon);
      if (!moon) { c.fillStyle = 'rgba(9,12,32,.66)'; c.fillRect(0, 0, W, H); } // 칸이 많은 화면은 차분하게
    }));
    fitFrame(scene, key, W, H);
  }
}

import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { paint, paintCanvas, fill, line, oval, lin, rad, inside } from '../systems/paint.js';
import { Rng } from '../systems/rng.js';

// 바닥·장식·그림자·화면 가장자리 그림 (사용자 요청: 배경이 요괴·구슬과 헷갈리지 않게, 선명하고 입체적으로)
// 원칙: 배경은 모나고 어두운 무채색, 땅에 붙은 사물. 게임 물체(요괴·구슬·카드)는 밝고 둥글고 그림자가 있다.
const T = 256; // 바닥 무늬 크기 (이어 붙여도 티가 안 나게 넓게)

/** 바닥: 크기가 다른 낡은 돌판. 모서리 빛·그늘, 얼룩, 금, 틈의 이끼 (흰 계열 → 장소 색을 입힘) */
function floor(c) {
  const rng = new Rng(20260411); // 그림 전용 (게임 난수와 무관, 늘 같은 무늬)
  c.fillStyle = '#6e6e72'; c.fillRect(0, 0, T, T);
  const slabs = [[0, 0, 96, 64], [96, 0, 64, 96], [160, 0, 96, 64], [0, 64, 96, 96], [160, 64, 96, 64], [96, 96, 64, 64], [160, 128, 96, 96],
    [0, 160, 64, 96], [64, 160, 96, 48], [64, 208, 96, 48], [160, 224, 96, 32]];
  for (const [sx, sy, sw, sh] of slabs) {
    const [x, y, w, h] = [sx + 2, sy + 2, sw - 4, sh - 4];
    const j = () => rng.range(1, 5);
    const d = `M${x + j()} ${y} L${x + w - j()} ${y} L${x + w} ${y + j()} L${x + w} ${y + h - j()} L${x + w - j()} ${y + h} L${x + j()} ${y + h} L${x} ${y + h - j()} L${x} ${y + j()} Z`;
    const v = Math.round(rng.range(196, 220));
    fill(c, d, lin(c, x, y, x + w, y + h, [`rgb(${v + 12},${v + 12},${v + 12})`, `rgb(${v - 14},${v - 14},${v - 12})`]));
    inside(c, d, () => {
      for (let i = 0; i < 4; i++) { // 얼룩
        const [bx, by, br] = [x + rng.next() * w, y + rng.next() * h, rng.range(12, 34)];
        const dark = rng.next() < 0.6;
        oval(c, bx, by, br, br * 0.7, rad(c, bx, by, br, dark ? ['rgba(90,90,100,.22)', 'rgba(90,90,100,0)'] : ['rgba(255,255,255,.28)', 'rgba(255,255,255,0)']));
      }
      for (let i = 0; i < (w * h) / 190; i++) { // 돌 알갱이
        c.fillStyle = rng.next() < 0.5 ? 'rgba(70,70,80,.2)' : 'rgba(255,255,255,.3)';
        c.fillRect(x + rng.next() * w, y + rng.next() * h, rng.range(0.6, 1.8), rng.range(0.6, 1.4));
      }
      c.save(); c.translate(1.2, 1.2); line(c, d, 'rgba(255,255,255,.75)', 2.2); c.restore();   // 빛 받는 모서리
      c.save(); c.translate(-1.2, -1.2); line(c, d, 'rgba(70,70,84,.42)', 2.4); c.restore();    // 그늘진 모서리
    });
    if (rng.next() < 0.55) { // 금
      let [px, py] = [x + rng.next() * w * 0.4, y];
      let p = `M${px} ${py}`;
      for (let i = 0; i < 4; i++) { px += rng.range(4, 16); py += rng.range(5, h / 4.4); if (px > x + w) break; p += ` L${px} ${py}`; }
      line(c, p, 'rgba(255,255,255,.5)', 2); line(c, p, 'rgba(66,66,78,.75)', 1);
    }
  }
  for (let i = 0; i < 46; i++) { // 틈에 낀 이끼
    const [sx, sy, sw, sh] = slabs[Math.floor(rng.next() * slabs.length)];
    const across = rng.next() < 0.5;
    const [mx, my] = across ? [sx + 6 + rng.next() * (sw - 12), sy + 3] : [sx + 3, sy + 6 + rng.next() * (sh - 12)];
    oval(c, mx, my, across ? rng.range(2, 6) : 1.8, across ? 1.8 : rng.range(2, 6), 'rgba(112,134,116,.55)');
  }
}

/** 바닥 위 큰 얼룩과 달빛 (이어 붙여도 티 안 나게 가장자리를 넘는 것은 반대쪽에도 그림) */
function shade(c) {
  const rng = new Rng(20261220);
  for (let i = 0; i < 26; i++) {
    const [x, y, r] = [rng.next() * S, rng.next() * S, rng.range(50, 130)];
    const dark = i % 3 !== 0;
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      oval(c, x + ox, y + oy, r, r * 0.7, rad(c, x + ox, y + oy, r, dark ? ['rgba(4,6,22,.34)', 'rgba(4,6,22,0)'] : ['rgba(200,214,255,.13)', 'rgba(200,214,255,0)']));
    }
  }
}
const S = 512;

export function makeGroundTextures(scene, tileScale) {
  scene.textures.addCanvas('bgtile', paintCanvas(T, T, tileScale, floor));

  // 갈라진 땅
  paint(scene, 'decorCrack', 64, 40, (c) => {
    const d = 'M2 21 L13 17 L22 14 L25 3 L28 14 L35 21 L44 16 L52 9 L63 12 L54 14 L46 21 L38 26 L41 38 L34 28 L24 20 L14 21 Z';
    c.save(); c.translate(0.8, 1.6); fill(c, d, 'rgba(200,200,216,.5)'); c.restore();
    fill(c, d, lin(c, 0, 4, 0, 38, ['#05050a', '#20202c']));
    line(c, 'M8 25 L14 27 M50 24 L56 22 L59 25 M14 11 L17 8', 'rgba(20,20,30,.8)', 1.2);
  });
  scene.textures.addCanvas('bgshade', paintCanvas(S, S, 0.5, shade));
  // 주인공 발밑 빛 · 결계 벽에서 번지는 빛 · 떠다니는 빛가루
  paint(scene, 'groundLight', 220, 150, (c) => { c.scale(1, 150 / 220); oval(c, 110, 110, 110, 110, rad(c, 110, 110, 110, ['rgba(255,255,255,.5)', [0.45, 'rgba(255,255,255,.2)'], 'rgba(255,255,255,0)'])); });
  paint(scene, 'wallGlow', 8, 64, (c) => { c.fillStyle = lin(c, 0, 0, 0, 64, ['rgba(255,255,255,0)', [0.5, 'rgba(255,255,255,.07)'], [0.85, 'rgba(255,255,255,.26)'], 'rgba(255,255,255,.55)']); c.fillRect(0, 0, 8, 64); });
  paint(scene, 'mote', 10, 10, (c) => oval(c, 5, 5, 5, 5, rad(c, 5, 5, 5, ['rgba(255,255,255,.9)', [0.4, 'rgba(255,255,255,.3)'], 'rgba(255,255,255,0)'])));
  scene.textures.addCanvas('hudScrim', paintCanvas(W, 130, 1, (c) => { c.fillStyle = lin(c, 0, 0, 0, 130, ['rgba(6,8,24,.62)', [0.55, 'rgba(6,8,24,.3)'], 'rgba(6,8,24,0)']); c.fillRect(0, 0, W, 130); }));
  // 그림자 (주인공·요괴 발밑)
  paint(scene, 'shadow', 48, 16, (c) => {
    c.scale(1, 1 / 3);
    oval(c, 24, 24, 24, 24, rad(c, 24, 24, 24, ['rgba(0,0,10,.62)', [0.55, 'rgba(0,0,10,.4)'], 'rgba(0,0,10,0)']));
  });

  // 화면 가장자리를 살짝 어둡게 (깊이감) + 위에서 비치는 옅은 달빛
  scene.textures.addCanvas('vignette', paintCanvas(W, H, 1, (c) => {
    c.fillStyle = rad(c, W * 0.5, H * 0.42, H * 0.42, [[0, 'rgba(190,200,255,.07)'], [1, 'rgba(190,200,255,0)']]); c.fillRect(0, 0, W, H);
    c.fillStyle = rad(c, W / 2, H / 2, H * 0.62, [[0, 'rgba(5,7,20,0)'], [1, 'rgba(5,7,20,.6)']], H * 0.28); c.fillRect(0, 0, W, H);
  }));
}

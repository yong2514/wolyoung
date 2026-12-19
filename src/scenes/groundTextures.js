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

const ground = (c, x, y, rx, ry) => oval(c, x, y, rx, ry, rad(c, x, y, rx, ['rgba(0,0,0,.6)', [0.6, 'rgba(0,0,0,.35)'], 'rgba(0,0,0,0)']));
const EDGE = '#15151f';

export function makeGroundTextures(scene, tileScale) {
  scene.textures.addCanvas('bgtile', paintCanvas(T, T, tileScale, floor));

  // 이끼 낀 바위 (윗면 밝게, 옆면 어둡게)
  paint(scene, 'decorRock', 56, 40, (c) => {
    ground(c, 28, 34, 27, 6);
    fill(c, 'M4 31 L8 17 L18 8 L32 4 L46 11 L53 25 L50 34 L30 37 L10 35 Z', lin(c, 8, 8, 50, 36, ['#8f93a6', '#5b5f72', '#2f323f']));
    fill(c, 'M8 17 L18 8 L32 4 L46 11 L37 17 L22 19 Z', lin(c, 10, 6, 44, 18, ['#d4d8e6', '#9297aa']));
    fill(c, 'M22 19 L37 17 L40 35.6 L30 37 L24 36 Z', 'rgba(30,32,44,.3)');
    line(c, 'M22 19 L24 36 M37 17 L40 35 M12 24 L17 28 M44 20 L47 28', 'rgba(24,26,36,.6)', 1);
    fill(c, 'M14 12 C17 10 22 9 25 7 C27 9 23 12 20 12.6 C18 15 14 15 14 12 Z M40 10 C43 10 46 12 47 15 C44 15 41 13 40 10 Z', '#6d8570');
  }, EDGE, 1);
  // 나무 그루터기 (나이테·뿌리)
  paint(scene, 'decorStump', 44, 40, (c) => {
    ground(c, 22, 34, 21, 6);
    fill(c, 'M9 13 C9 22 8 27 2 33 C7 34 10 33 13 31 C15 35 18 36 22 33 C26 36 30 35 32 31 C35 33 39 34 42 32 C37 27 35 22 35 13 Z', lin(c, 6, 14, 38, 34, ['#8c7360', '#5a4637', '#2a1f18']));
    line(c, 'M14 18 C14 24 13 28 12 30 M21 19 L21 31 M29 18 C29 24 31 28 32 30', 'rgba(24,16,10,.6)', 1.1);
    oval(c, 22, 13, 13.4, 6.4, lin(c, 10, 8, 34, 19, ['#d6bd9c', '#96795c']));
    c.strokeStyle = 'rgba(84,60,40,.75)'; c.lineWidth = 0.9;
    for (const k of [0.78, 0.52, 0.26]) { c.beginPath(); c.ellipse(21.4, 13, 13 * k, 6 * k, 0, 0, Math.PI * 2); c.stroke(); }
    line(c, 'M22 13 L31 16', 'rgba(60,40,24,.7)', 1);
  }, EDGE, 1);
  // 물웅덩이 (납작, 달빛이 비침)
  paint(scene, 'decorPuddle', 70, 30, (c) => {
    const d = 'M3 15 C3 8 14 4 26 4 C36 1 52 3 60 7 C69 11 69 19 60 23 C50 28 34 28 24 26 C12 26 3 22 3 15 Z';
    fill(c, d, lin(c, 0, 2, 0, 28, ['#16233c', '#32507c', '#223658']));
    inside(c, d, () => { line(c, d, 'rgba(8,12,24,.7)', 3.4); line(c, 'M16 12 C24 9 34 9 42 11 M34 18 C42 16 50 17 56 19', 'rgba(190,214,246,.65)', 1.5); oval(c, 48, 11, 5, 1.8, 'rgba(226,236,255,.55)'); });
    line(c, d, 'rgba(150,168,200,.7)', 1.3);
  });
  // 갈라진 땅
  paint(scene, 'decorCrack', 64, 40, (c) => {
    const d = 'M2 21 L13 17 L22 14 L25 3 L28 14 L35 21 L44 16 L52 9 L63 12 L54 14 L46 21 L38 26 L41 38 L34 28 L24 20 L14 21 Z';
    c.save(); c.translate(0.8, 1.6); fill(c, d, 'rgba(200,200,216,.5)'); c.restore();
    fill(c, d, lin(c, 0, 4, 0, 38, ['#05050a', '#20202c']));
    line(c, 'M8 25 L14 27 M50 24 L56 22 L59 25 M14 11 L17 8', 'rgba(20,20,30,.8)', 1.2);
  });
  // 부러진 돌기둥
  paint(scene, 'decorPillar', 40, 52, (c) => {
    ground(c, 20, 46, 19.6, 6);
    fill(c, 'M3 40 L37 40 L38 48 L2 48 Z', lin(c, 2, 0, 38, 0, ['#b4b0c2', '#77748a', '#3b394a']));
    const d = 'M7 41 L7 15 L13 7 L18 13 L24 4 L29 11 L33 10 L33 41 Z';
    fill(c, d, lin(c, 7, 0, 33, 0, ['#d8d4e6', '#8d8a9e', '#454354']));
    line(c, 'M12.6 14 L12.6 40 M19 15 L19 40 M25.6 13 L25.6 40', 'rgba(40,38,54,.5)', 1.5);
    line(c, 'M13.8 14 L13.8 40 M20.2 15 L20.2 40', 'rgba(255,255,255,.3)', 0.8);
    fill(c, 'M7 15 L13 7 L18 13 L24 4 L29 11 L33 10 L33 14 L24 12 L18 18 L12 13 Z', 'rgba(255,255,255,.4)');
    line(c, 'M8 27 L14 30 L17 27 L24 33', 'rgba(26,24,38,.8)', 1.1);
    line(c, 'M3 41 L37 41', 'rgba(255,255,255,.45)', 1);
  }, EDGE, 1);
  // 풀 포기
  paint(scene, 'decorGrass', 30, 22, (c) => {
    ground(c, 15, 20, 13, 2.6);
    const blades = [[2, 10, 10], [6, 4, 12], [11, 1, 14], [17, 2, 15], [23, 4, 18], [28, 10, 20]];
    for (const [x, y, b] of blades) fill(c, `M${b - 1.6} 21 C${b - 1} ${y + 10} ${(x + b) / 2} ${y + 5} ${x} ${y} C${(x + b) / 2 + 2} ${y + 6} ${b + 1.6} ${y + 12} ${b + 1.6} 21 Z`, lin(c, 0, 2, 0, 21, ['#8aa58c', '#41594a', '#1c2a22']));
  });
  // 꺼진 석등
  paint(scene, 'decorLantern', 40, 56, (c) => {
    ground(c, 20, 50, 19.6, 6);
    const stone = lin(c, 6, 0, 34, 0, ['#cfcabc', '#8a8678', '#3f3c34']);
    fill(c, 'M7 44 L33 44 L35 51 L5 51 Z', stone);
    fill(c, 'M16 29 L24 29 L25 44 L15 44 Z', stone);
    fill(c, 'M8 26 L32 26 L29 31 L11 31 Z', stone);
    fill(c, 'M10 14 L30 14 L30 26 L10 26 Z', stone);
    fill(c, 'M15.4 17 C15.4 14.6 24.6 14.6 24.6 17 L24.6 25 L15.4 25 Z', '#14130f');
    fill(c, 'M1 16 C7 13 11 9 13 4 L27 4 C29 9 33 13 39 16 L36 17 L4 17 Z', lin(c, 2, 4, 38, 16, ['#f0ecdf', '#a39e8e', '#4e4a40']));
    oval(c, 20, 3.4, 3, 2.4, '#b8b3a2');
    line(c, 'M11 19 L13 22 M30 33 L26 36', 'rgba(20,18,14,.7)', 1);
  }, EDGE, 1);
  // 모난 달 바위. 구슬과 헷갈리지 않게 크고 칙칙한 회색
  paint(scene, 'decorCrystal', 48, 56, (c) => {
    ground(c, 24, 50, 23, 6);
    const shard = (pts, edge, a, b) => { fill(c, pts, a); fill(c, edge, b); };
    shard('M4 50 L10 24 L17 20 L23 34 L22 52 Z', 'M4 50 L10 24 L17 20 L14 51 Z', '#3c4054', '#70758c');
    shard('M30 52 L35 30 L41 27 L45 38 L44 50 Z', 'M30 52 L35 30 L41 27 L38 51 Z', '#363a4c', '#666b82');
    shard('M14 52 L17 14 L27 2 L36 17 L35 53 Z', 'M14 52 L17 14 L27 2 L24 53 Z', lin(c, 24, 4, 36, 52, ['#7a8098', '#3e4256']), lin(c, 14, 4, 26, 52, ['#d0d5e6', '#7e849c']));
    line(c, 'M27 2 L24 53 M17 14 L26 20 L36 17', 'rgba(236,240,255,.5)', 0.9);
  }, EDGE, 1);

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

import { paint, fill, line, oval, lin, rad, inside } from '../systems/paint.js';
import { soft, softLine, hair, cloth, relight } from '../systems/brush.js';

// 게임 안 인물 (주인공·동료 4명). 60×84, 오른쪽을 비스듬히 보는 날씬한 자세 (왼쪽은 flipX).
// 서 있기 4장(숨쉬기) `이름_i0~3`, 걷기 8장 `이름_w0~7`. 머리카락·소매·도포 자락이 뒤로 휘날린다.
export const FIGURE = { w: 60, h: 84, originY: 0.69, walkFrames: 8, idleFrames: 4, walkMs: 70, idleMs: 260 };

const LOOKS = {
  // 월영: 검은 긴 머리 + 은비녀, 흰 도포 위에 연보라 겉옷, 등에 검
  player: {
    hair: ['#b9a8f0', '#5b4c8c', '#2a2148', '#120d24'], long: true, style: 'pin',
    robe: ['#e6dcff', '#b49cf0', '#6a50b4'], coat: ['#ffffff', '#e2e2f8', '#8f88c4'], trim: '#b598f6', belt: ['#8c70d8', '#3f2c80'], iris: '#7a5cd0', sash: '#c6b0ff', sword: '#6a54b0',
  },
  // 서하: 은발을 높이 묶은 검선, 남색 도포
  seoha: {
    hair: ['#ffffff', '#eef2ff', '#b4bedd', '#6d78a4'], long: true, style: 'tail',
    robe: ['#dfe7ff', '#a3b1e0', '#4c5a9c'], coat: ['#6f84dc', '#2d3c8c', '#101844'], trim: '#dbe5ff', belt: ['#e8eeff', '#7f8cc0'], iris: '#4c86e0', sash: '#aebfff', sword: '#2c3a84', male: true,
  },
  // 운결: 주황 머리, 여우 귀·꼬리
  ungyeol: {
    hair: ['#ffe2a8', '#ffa94e', '#d9701e', '#7c350a'], style: 'fox',
    robe: ['#fffaf0', '#f4dab4', '#b88350'], coat: ['#ffb070', '#cc5e28', '#64230e'], trim: '#ffe6c2', belt: ['#9c3c1c', '#4e180a'], iris: '#e08420', sash: '#ffc98e', male: true,
  },
  // 청란: 청록 쪽머리 + 옥비녀, 연둣빛 흰 도포
  cheongran: {
    hair: ['#a8ece0', '#3f8482', '#1c4a4e', '#0a2024'], long: true, style: 'bun',
    robe: ['#ffffff', '#e2f4ea', '#8fbfac'], coat: ['#c2f4de', '#62bd9c', '#1f6450'], trim: '#f4fffa', belt: ['#4fae8a', '#1c5c46'], iris: '#34a07a', sash: '#a4f0d0',
  },
  // 묵진: 상투 튼 봉인사, 먹색 도포 + 금빛
  mukjin: {
    hair: ['#9a9ab8', '#454558', '#1e1e28', '#08080c'], style: 'knot',
    robe: ['#d8d2c2', '#948c7c', '#4a4438'], coat: ['#66667e', '#2a2a36', '#0a0a10'], trim: '#e6c67a', belt: ['#e2bc62', '#7a5216'], iris: '#b08c44', sash: '#e6c67a', male: true, seal: true,
  },
};

/** a: 걸음 단계(0~2π), m: 걷는 정도(0 서 있음, 1 걷는 중) */
function figure(c, L, a, m) {
  const s = Math.sin(a);
  const lag = Math.sin(a - 1.1) * (m ? 1 : 0.7);  // 자락은 몸보다 조금 늦게 움직인다
  const lag2 = Math.sin(a - 2.1) * (m ? 1.3 : 0.8);
  const back = m * 5;                              // 걸을 때 뒤로 날리는 만큼
  const breathe = m ? Math.abs(Math.cos(a)) * 0.9 : Math.sin(a) * 0.35;
  c.save();
  c.translate(0, -breathe + 0.6);

  if (L.style === 'fox') { // 꼬리
    const d = `M27 56 C14 62 ${4 - back + lag} 54 ${4 - back + lag2 * 1.6} 40 C${5 - back + lag2} 31 ${13 - back + lag2} 33 ${13 - back + lag} 41 C13 50 20 50 28 46 Z`;
    fill(c, d, lin(c, 4, 34, 26, 58, ['#fff4e0', [0.28, '#ffbe6c'], [0.6, '#e07a26'], '#8a3c0e']));
    inside(c, d, () => softLine(c, `M24 56 C13 58 ${7 - back} 52 ${7 - back + lag} 42`, 'rgba(110,40,4,.6)', 3, 1.4));
  }
  if (L.sword) { // 등에 비스듬히 멘 검
    line(c, 'M40 27 L13 56', '#181432', 3.6);
    line(c, 'M39.6 27 L13 55.4', L.sword, 2.2);
    line(c, 'M39 27 L13.4 54.4', 'rgba(255,255,255,.5)', 0.6);
    line(c, 'M42 25 L47.6 18.6', '#3a2d70', 2.6);
    line(c, 'M38.6 23.8 L44 28.4', '#f4e4b0', 1.7);
  }
  // 뒤로 흐르는 머리
  if (L.long) {
    hair(c, [27, 10, 18, 16, 17 - back * 0.6, 34, 13 - back * 1.5 + lag2 * 1.6, 54 - m * 8], [33, 12, 27, 24, 25 - back * 0.5, 40, 23 - back + lag * 1.4, 57 - m * 5], L.hair, { n: 11, w: 2.7, shine: 0.3, from: 0.2, seed: 3, jitter: 1.1 });
  }
  if (L.style === 'tail') {
    hair(c, [27, 6, 17, 1, 11 - back * 0.5, 16, 8 - back * 1.5 + lag2 * 1.8, 40 - m * 9], [30, 7, 22, 6, 18 - back * 0.5, 22, 16 - back + lag * 1.6, 46 - m * 7], L.hair, { n: 9, w: 2.6, shine: 0.25, from: 0, seed: 5, jitter: 1.1 });
  }

  // 겉옷 뒷자락 (안감이 어둡게 보임)
  const tail = `M24 32 C18 44 ${13 - back} 58 ${9 - back * 1.5 + lag} 74 C${14 - back + lag} 77 ${20 - back + lag2} 73 ${25 + lag} 77 L38 74 L37 34 Z`;
  cloth(c, tail, [L.coat[1], L.coat[2], L.coat[2]], [10, 40, 36, 76], [`M22 46 C19 56 ${17 - back} 64 ${15 - back + lag} 76`], 2.4);

  // 먼 쪽 소매 (오른팔, 다리와 반대로)
  const f = -s * m * 2.6;
  oval(c, 42.5 + f, 53.4, 1.7, 2, '#e8bfa8');
  cloth(c, `M35 31 C40 33 43 40 ${44.6 + f} 51 C${45 + f} 55 ${40 + f} 57 ${36.5 + f} 54 C36 46 34 40 34 34 Z`, [L.coat[1], L.coat[2], L.coat[2]], [34, 32, 45, 56], [`M39 38 C40 44 41 49 ${41 + f} 55`], 1.8);
  line(c, `M${44.6 + f} 51.4 C${44.6 + f} 55 ${40 + f} 56.8 ${36.8 + f} 54`, L.trim, 0.9);

  // 다리와 신
  for (const k of [-1, 1]) {
    const q = Math.sin(a + (k > 0 ? 0 : Math.PI)) * m;
    const up = Math.max(0, Math.cos(a + (k > 0 ? 0 : Math.PI))) * m * 3;
    const x = 30.4 + k * 2.6 + q * 4.6;
    line(c, `M${30.4 + k * 2} 66 L${x} ${78 - up}`, k < 0 ? '#70759c' : '#c4cae4', 3.4);
    fill(c, `M${x - 2.4} ${77 - up} C${x - 2} ${75.6 - up} ${x + 1.6} ${75.6 - up} ${x + 2.2} ${78 - up} C${x + 5} ${79 - up} ${x + 5.6} ${81.6 - up} ${x + 4} ${81.8 - up} L${x - 2.4} ${81.8 - up} C${x - 3.2} ${80 - up} ${x - 3} ${78.6 - up} ${x - 2.4} ${77 - up} Z`, lin(c, 0, 75 - up, 0, 82 - up, [L.belt[0], L.belt[1]]));
  }

  // 속도포 (여러 폭 주름)
  const skirt = `M26 42 C24 52 ${21 - back * 0.4} 64 ${17.6 - back * 0.7 + lag} 76 C${22 + lag} 78.6 ${26 + lag2} 75.6 ${30 + lag} 78 C${34 + lag2} 79 ${38 + lag} 76.4 ${42 + lag * 0.8 - back * 0.2} 75 C40 64 37 52 35 42 Z`;
  cloth(c, skirt, L.robe, [22, 46, 42, 76], [`M28 48 C27 58 ${25 - back * 0.3} 68 ${23 - back * 0.4 + lag} 78`, `M31 48 C31 60 ${31 + lag * 0.5} 70 ${31 + lag} 79`, `M34 50 C36 60 ${37 + lag * 0.5} 68 ${38 + lag} 78`], 2.4);
  inside(c, skirt, () => { c.translate(0, -0.7); line(c, skirt, L.coat[0], 1.3); });

  // 겉옷 앞자락: 왼쪽은 넓게 뒤로, 오른쪽은 좁게
  const left = `M25 31 C21 42 ${17 - back * 0.6} 58 ${12 - back * 1.2 + lag} 73 C${17 - back + lag} 75.6 ${20 - back * 0.6 + lag} 73 ${22 - back * 0.5 + lag} 75 C24 62 26.6 52 28 43 L27.6 33 Z`;
  cloth(c, left, L.coat, [16, 34, 26, 74], [`M24 42 C21.6 54 ${19 - back * 0.6} 64 ${17 - back + lag} 75`], 2.2);
  line(c, `M28 43 C26.6 52 24 62 ${22 - back * 0.5 + lag} 75`, L.trim, 0.8);
  const right = `M35 32 C37 42 40 58 ${44 + lag * 0.8} 72 C${42 + lag} 74 ${40 + lag} 73 ${38.6 + lag * 0.8} 74 C37.4 62 35.6 52 34 43 Z`;
  cloth(c, right, [L.coat[0], L.coat[1], L.coat[2]], [33, 34, 44, 72], [], 2);
  line(c, `M34 43 C35.6 52 37.4 62 ${38.6 + lag * 0.8} 74`, L.trim, 0.7);

  // 몸통: 어깨에서 허리로 좁아짐
  const sh = L.male ? 1.2 : 0; // 어깨 너비
  const chest = `M${24.4 - sh} 31.6 C26 29 34 28.6 ${36.4 + sh} 31 C37 35 36 39 35.2 43 L26 43 C25 39 24 35 ${24.4 - sh} 31.6 Z`;
  cloth(c, chest, L.coat, [24, 30, 37, 43], [], 2);
  fill(c, 'M28.6 28 L31.8 38 L34.8 28 Z', '#f2cfba'); // 목 아래 살결
  soft(c, 'M28 27 L35.4 27 L33 31.6 L30 31 Z', 'rgba(150,80,80,.6)', 0.7);
  line(c, 'M28 28.6 C29 32.6 30.8 36.6 33.4 40', L.robe[0], 2);
  line(c, 'M26.8 29.4 C28 34 29.6 38 32 42', L.trim, 0.9);
  line(c, 'M35.6 28.2 C35 33 32.6 38 28.6 42.4', L.robe[0], 2.2);
  line(c, 'M36.8 29 C36 34.6 33.6 39 30.4 43', L.trim, 0.9);
  // 허리띠 + 늘어진 끈 + 옥패
  fill(c, 'M25.6 40.6 C29 42 33 42 35.8 40.4 L36.2 45 C33 46.6 29 46.6 25.4 45.2 Z', lin(c, 25, 0, 36.4, 0, [L.belt[0], L.belt[1]]));
  line(c, 'M25.8 41.2 C29 42.6 33 42.6 35.8 41', 'rgba(255,255,255,.5)', 0.6);
  line(c, `M32 45 C${33 + lag * 0.6} 52 ${31 + lag} 58 ${33 - back * 0.5 + lag2} 65`, L.sash, 1.5);
  line(c, `M30.4 45 C${30 + lag * 0.6} 51 ${29 + lag} 55 ${28.4 - back * 0.5 + lag2} 61`, L.sash, 1.1);
  oval(c, 31.6, 43.2, 1.5, 1.5, rad(c, 31.2, 42.7, 1.7, ['#ffffff', '#bfe6ff', '#4d7cc0']));

  // 가까운 쪽 넓은 소매 (앞뒤로 흔들림)
  const n = s * m * 3.4;
  oval(c, 19.6 + n * 1.1, 56.4, 1.9, 2.2, '#f6d3be');
  const sleeve = `M${24.6 - sh} 31 C20 35 17.6 43 ${14.4 + n} 52 C${13 + n - back * 0.5} 57 ${14 + n - back * 0.7} 61 ${18 + n - back * 0.5} 62.4 C${22 + n} 62.6 ${25 + n * 0.6} 58 ${26 + n * 0.4} 54 C27.4 46 28.4 40 28 34 C27.6 31.6 26 30.4 ${24.6 - sh} 31 Z`;
  cloth(c, sleeve, L.coat, [17, 32, 28, 60], [`M24 37 C21.6 44 ${19 + n} 52 ${17.6 + n} 61`, `M26.4 40 C25 48 ${23.6 + n * 0.6} 54 ${22 + n} 61`], 2);
  inside(c, sleeve, () => { // 소매 끝 안감과 테두리
    line(c, `M${13 + n - back * 0.6} 57.4 C${16 + n} 60.6 ${22 + n} 60.6 ${27 + n * 0.4} 55`, L.robe[0], 1.9);
    line(c, `M${13 + n - back * 0.6} 55.6 C${16 + n} 58.6 ${22 + n} 58.6 ${27 + n * 0.4} 53`, L.trim, 0.6);
  });
  if (L.seal) { fill(c, `M${16 + n} 55 L${21.6 + n} 54 L${22.4 + n} 60 L${16.8 + n} 61 Z`, lin(c, 16 + n, 54, 22 + n, 61, ['#fff2c0', '#d8a844', '#8a5c18'])); line(c, `M${17.8 + n} 56.6 L${20.6 + n} 56.2 M${18.2 + n} 59 L${21 + n} 58.6 M${19.2 + n} 56.4 L${19.6 + n} 58.8`, '#6a4410', 0.6); }

  head(c, L, back, lag, lag2);
  c.restore();
  relight(c, FIGURE.w, FIGURE.h);
}

/** 얼굴: 오른쪽을 비스듬히 봄. 이목구비가 오른쪽으로 치우친다 */
function head(c, L, back, lag, lag2) {
  fill(c, 'M29.4 23 L34.4 23 L34.6 29.6 C33 31.4 30.4 31.4 28.8 29.6 Z', lin(c, 0, 23, 0, 31, ['#c98e7c', '#f0c8b2']));
  if (L.style === 'fox' || L.style === 'knot') hair(c, [25, 10, 22, 16, 23, 22, 25 - back * 0.4 + lag, 28], [31, 10, 29, 16, 28, 22, 29, 27], L.hair, { n: 7, w: 2.6, shine: null, seed: 8, jitter: 0.8 }); // 뒷머리
  const face = 'M25.4 15 C25.4 8.6 38.2 8.2 38.6 15.4 C38.8 17 39 17.8 38.8 19 C38.4 22 36 25.8 33.6 26.6 C30 26.2 25.6 22 25.4 15 Z';
  fill(c, face, lin(c, 38, 12, 26, 25, ['#fff4ea', [0.5, '#fbdcc8'], '#dea48e']));
  inside(c, face, () => {
    soft(c, 'M24 8 L40 8 L40 14.6 C36 13 30 13.4 27 18 L24 26 Z', 'rgba(140,70,90,.42)', 0.9); // 머리카락 그늘
    soft(c, 'M36.6 20.6 a1.6 1 0 1 0 0.1 0 Z M29.6 21 a1.8 1 0 1 0 0.1 0 Z', 'rgba(240,120,130,.45)', 0.7);
  });
  // 눈: 가까운 눈은 크게, 먼 눈은 좁게
  for (const [x, w] of [[31.3, 1.75], [36.4, 1.25]]) {
    oval(c, x, 18.6, w, 1.45, '#ffffff');
    oval(c, x + 0.2, 18.6, w * 0.68, 1.5, '#1c1434');
    oval(c, x + 0.2, 19, w * 0.5, 0.9, L.iris);
    oval(c, x + 0.55, 18, 0.42, 0.46, '#ffffff');
    line(c, `M${x - w - 0.3} 18.4 C${x - w * 0.5} 16.7 ${x + w * 0.6} 16.6 ${x + w + 0.2} 17.8`, '#140e28', 0.75);
    line(c, `M${x - w * 0.9} 15.5 C${x - w * 0.3} 14.8 ${x + w * 0.5} 14.8 ${x + w} ${L.male ? 15.6 : 15.2}`, L.hair[2], L.male ? 0.75 : 0.5);
  }
  line(c, 'M35.4 21.1 L35.8 21.7', 'rgba(170,90,80,.8)', 0.5);
  line(c, 'M33.3 23.6 C34 24 34.8 24 35.4 23.5', L.male ? '#b06a66' : '#cc4c62', 0.75);

  // 앞머리: 가르마에서 양쪽으로 + 귀 앞 긴 옆머리
  const side = L.long ? 32 : 25;
  hair(c, [33, 8.6, 27, 8.4, 24.6, 14, 25 - back * 0.3 + lag * 0.5, side + 2], [34, 9, 31, 10.6, 28, 14, 27.4 - back * 0.2 + lag * 0.4, side - 7], L.hair, { n: 7, w: 2, shine: 0.36, from: 0.4, seed: 11, jitter: 0.6 });
  hair(c, [33.4, 8.6, 37, 8, 40, 12, 39.2 - back * 0.2 + lag2 * 0.5, side - 3], [34, 9.4, 36, 11, 38, 13, 38.6, 17.4], L.hair, { n: 5, w: 1.5, shine: 0.4, from: 0, seed: 12, jitter: 0.5 });
  const cap = 'M24.4 14.6 C23 5.6 34 2.6 39 9 C39.8 10.6 39.8 12 39.4 13 C37.6 10.4 35.6 9.4 33.6 9.4 C29 9.6 26.6 13 26 17 Z';
  fill(c, cap, lin(c, 26, 4, 38, 14, [L.hair[1], L.hair[2], L.hair[3]]));
  inside(c, cap, () => softLine(c, 'M26 10.6 C28.6 6.6 33 5.6 37 8', L.hair[0], 1.1, 0.5)); // 윤기

  // 머리 장식
  if (L.style === 'pin' || L.style === 'bun') {
    oval(c, 28.4, 5.2, 4.2, 3.4, rad(c, 27.4, 3.8, 5.4, [L.hair[1], L.hair[2], L.hair[3]]), -0.3);
    softLine(c, 'M25.6 4.4 C27 2.8 29.4 2.6 31 3.6', L.hair[0], 0.8, 0.4);
    const jade = L.style === 'bun' ? ['#e2fff2', '#58c898'] : ['#ffffff', '#b8c4e8'];
    line(c, 'M22.4 7.4 L35 3.4', jade[1], 1.3);
    line(c, 'M22.4 7 L35 3', jade[0], 0.6);
    oval(c, 35.4, 3.2, 1.3, 1.3, jade[0]);
    line(c, `M22.6 7.4 C${22 - back * 0.3} 10 ${22.4 - back * 0.4 + lag} 12 ${21.6 - back * 0.5 + lag2} 14.4`, L.sash, 0.7);
    oval(c, 21.6 - back * 0.5 + lag2, 14.8, 0.8, 1.1, jade[0]);
  } else if (L.style === 'tail') {
    oval(c, 28, 5.6, 2.8, 2.4, lin(c, 26, 3, 31, 8, [L.hair[0], L.hair[2]]));
    line(c, 'M25.4 6.2 C27 8 29.6 8 31 6', L.coat[1], 1.5);
    oval(c, 28.6, 7.3, 0.9, 0.9, '#dff0ff');
    line(c, `M26 7 C${21 - back * 0.4} 10 ${21 - back + lag} 14 ${17 - back + lag2} 18`, L.coat[0], 0.9);
  } else if (L.style === 'knot') {
    fill(c, 'M26 6.4 C25.4 1 32.6 0.6 32 6 Z', lin(c, 26, 1, 32, 6, [L.hair[1], L.hair[3]]));
    line(c, 'M25.8 6 C28 7.2 30.4 7 32.2 5.8', '#f2d07c', 1.5);
    line(c, 'M23 4.6 L35.4 5', '#f8e2a4', 0.7);
  } else if (L.style === 'fox') {
    for (const [d, e] of [['M24.4 10 C23 5 24 1.6 25.6 0.4 C28.6 2 30.6 4.6 31.4 7.2 Z', 'M25.6 7.4 C25 5 25.6 3 26.2 2.4 C28 3.6 29 5 29.4 6.4 Z'], ['M33.6 7 C34.4 3.6 36.4 1.4 38.6 0.6 C39.8 3.6 39.6 7.4 38.8 9.6 Z', 'M35.4 6.6 C36 4.6 37 3.2 37.8 2.8 C38.4 4.6 38.2 6.4 37.8 7.8 Z']]) {
      fill(c, d, lin(c, 25, 0, 34, 10, [L.hair[0], L.hair[1], L.hair[2]]));
      fill(c, e, '#ffe9d6');
    }
  }
}

const EDGE = '#100c26';
const draw = (scene, key, L, name, a, m) => paint(scene, name, FIGURE.w, FIGURE.h, (c) => figure(c, L, a, m), EDGE, 0.7);

/** 처음에 한 장씩 (`이름`) */
export function makeFigures(scene) {
  for (const [key, L] of Object.entries(LOOKS)) draw(scene, key, L, key, 0, 0);
  ensureFrames(scene, 'player');
}

/** 움직임 그림: 그 인물이 나올 때 한 번만 그린다 */
export function ensureFrames(scene, key) {
  if (scene.textures.exists(`${key}_w0`)) return;
  for (let i = 0; i < FIGURE.walkFrames; i++) draw(scene, key, LOOKS[key], `${key}_w${i}`, (i / FIGURE.walkFrames) * Math.PI * 2, 1);
  for (let i = 0; i < FIGURE.idleFrames; i++) draw(scene, key, LOOKS[key], `${key}_i${i}`, (i / FIGURE.idleFrames) * Math.PI * 2, 0);
}

/** 지금 보일 그림 이름. walkT: 걷는 동안의 시간(0이면 서 있음) */
export function figureFrame(key, walkT, now) {
  return walkT ? `${key}_w${Math.floor(walkT / FIGURE.walkMs) % FIGURE.walkFrames}` : `${key}_i${Math.floor(now / FIGURE.idleMs) % FIGURE.idleFrames}`;
}

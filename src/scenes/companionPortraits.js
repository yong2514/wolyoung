import { fill, line, oval, lin, rad, inside } from '../systems/paint.js';
import { soft, softLine, hair, relight } from '../systems/brush.js';
import { bust, face, eyes, mouth } from './portraitParts.js';

// 인물 초상 200×240 (주인공 월영 + 동료 4명). 메인·부활·대화·동료 화면, 공유 카드는 더 크게 다시 그린다. 배경은 투명
const FAIR = ['#fff6ee', '#fbdccb', '#d99c8c'];
const WARM = ['#fff0e0', '#f5cfb4', '#c48a70'];

/** 머리 윗부분: 가르마에서 뒤로 넘긴 머리. part = 가르마 x */
function crown(c, T, part = 92) {
  const cap = 'M62 78 C56 40 80 16 110 18 C142 20 158 46 152 92 C148 74 140 60 124 52 C112 46 100 44 92 46 C78 50 68 62 62 78 Z';
  fill(c, cap, lin(c, 70, 20, 150, 90, [T[1], T[2], T[3]]));
  hair(c, [part, 34, 112, 22, 140, 34, 150, 92], [part, 42, 112, 40, 134, 54, 144, 96], T, { n: 12, w: 7, shine: 0.42, from: 0, seed: 21, jitter: 3 });
  hair(c, [part, 34, 78, 24, 62, 46, 59, 86], [part, 42, 82, 42, 70, 58, 64, 84], T, { n: 7, w: 5, shine: 0.45, from: 0, seed: 22, jitter: 2 });
  softLine(c, `M${part} 34 L${part} 44`, T[3], 1.6, 0.8);
}
const finish = (c) => relight(c, 200, 240, { rim: 'rgba(140,180,255,.3)', warm: 'rgba(255,242,220,.16)', floor: 'rgba(16,12,50,.2)' });

const DRAW = {
  // 월영: 검은 긴 머리, 은비녀와 달 장식, 흰 겉옷
  playerPortrait(c) {
    const T = ['#b8a6f4', '#54467e', '#241c3e', '#0f0b1e'];
    hair(c, [118, 40, 168, 60, 164, 140, 186, 226], [78, 60, 50, 110, 60, 170, 30, 232], T, { n: 26, w: 12, shine: 0.3, from: 0.5, seed: 31, jitter: 12 });
    bust(c, { skin: FAIR, coat: ['#ffffff', '#dcd8f2', '#7a70b0'], robe: ['#d8c8ff', '#9a80dc', '#4e3a96'], trim: '#b598f6', inner: '#ffffff' });
    face(c, { skin: FAIR, blush: 0.36 });
    eyes(c, { h: 8.2, iris: ['#3c2488', '#c0a0ff'], lash: '#130c22', lid: 0.3, shadow: 'rgba(150,80,130,.4)', brow: { color: '#2e2444', w: 1.7, tilt: 0.4 } });
    mouth(c, 'calm', ['#e0707c', '#8a2c40']);
    hair(c, [136, 46, 152, 90, 142, 130, 152, 196], [146, 46, 160, 96, 152, 140, 164, 204], T, { n: 8, w: 6, shine: 0.25, from: 0, seed: 34, jitter: 8 });
    crown(c, T, 90);
    hair(c, [90, 40, 70, 46, 50, 86, 56, 164], [90, 44, 76, 52, 60, 80, 56, 124], T, { n: 6, w: 4.4, shine: 0.4, from: 0, seed: 33, jitter: 5 });
    hair(c, [94, 40, 104, 48, 120, 62, 138, 96], [92, 42, 98, 52, 108, 60, 118, 72], T, { n: 4, w: 3, shine: 0.4, from: 0, seed: 35, jitter: 3 });
    oval(c, 126, 18, 23, 16, rad(c, 118, 8, 36, [T[1], T[2], T[3]]), 0.25); // 올림머리
    hair(c, [106, 20, 112, 4, 136, 2, 148, 18], [108, 26, 116, 16, 136, 18, 146, 26], T, { n: 8, w: 4, shine: 0.45, from: 0, seed: 36, jitter: 3 });
    softLine(c, 'M92 10 L164 36', 'rgba(10,6,30,.7)', 5, 2);
    line(c, 'M90 8 L164 34', '#8d98c4', 4);
    line(c, 'M90 7.2 L164 33', '#ffffff', 1.5);
    fill(c, 'M92 -1 C83 -1 78 6 80 13 C82 20 90 22 96 18 C90 18 86 14 86 9 C86 5 88 1 92 -1 Z', lin(c, 80, 0, 94, 20, ['#ffffff', '#dfe6ff', '#8c9ad0'])); // 달 장식
    for (const [x, y, l] of [[84, 20, 16], [89, 21, 24], [94, 19, 14]]) { line(c, `M${x} ${y} L${x - 1} ${y + l}`, '#e8ecff', 0.9); oval(c, x - 1, y + l + 2.4, 1.9, 2.6, rad(c, x - 1.6, y + l + 1.6, 3, ['#ffffff', '#c8b0ff', '#6c50b8'])); }
  },

  // 서하: 은발을 높이 묶은 냉정한 검선
  seohaPortrait(c) {
    const T = ['#ffffff', '#e6ecfc', '#a7b3d6', '#5a668f'];
    hair(c, [124, 14, 182, 2, 196, 90, 178, 206], [118, 26, 156, 30, 170, 110, 150, 214], T, { n: 20, w: 10, shine: 0.28, from: 0.1, seed: 41, jitter: 12 }); // 높이 묶은 머리
    hair(c, [84, 60, 56, 100, 62, 150, 40, 208], [130, 70, 150, 110, 150, 160, 158, 214], T, { n: 14, w: 11, shine: null, from: 0, seed: 42, jitter: 10 });
    line(c, 'M152 206 L190 112', '#0c1030', 13); // 어깨 위의 검
    line(c, 'M151 204 L188 112', lin(c, 146, 0, 196, 0, ['#8ea2f0', '#2a388a', '#10163e']), 9);
    line(c, 'M178 106 L200 116', '#8a6a24', 7);
    line(c, 'M178 105 L199 114.6', '#fbe6a6', 3.4);
    line(c, 'M191 104 L199 82', '#3c3180', 8);
    line(c, 'M190 102 L197 84', '#8f80dc', 2);
    bust(c, { skin: FAIR, coat: ['#6a80dc', '#26347e', '#0c1236'], robe: ['#eef3ff', '#a9b8e8', '#5060a4'], trim: '#dfe8ff', inner: '#ffffff', wide: 4 });
    face(c, { skin: FAIR, blush: 0.12 });
    eyes(c, { h: 6.4, iris: ['#1c4a9c', '#a4dcff'], lash: '#1c1a34', lid: 0.55, shadow: 'rgba(90,90,150,.4)', brow: { color: '#7e88ac', w: 2.2, tilt: 2 } });
    mouth(c, 'stern', ['#cf8284', '#7c3a48']);
    hair(c, [138, 46, 154, 90, 144, 130, 150, 178], [147, 46, 162, 96, 154, 140, 162, 188], T, { n: 7, w: 5.4, shine: 0.25, from: 0, seed: 45, jitter: 6 });
    crown(c, T, 96);
    hair(c, [96, 40, 72, 46, 51, 88, 55, 150], [96, 46, 80, 54, 61, 80, 55, 114], T, { n: 6, w: 4.6, shine: 0.38, from: 0, seed: 43, jitter: 5 });
    hair(c, [98, 42, 98, 60, 92, 76, 84, 90], [100, 42, 106, 60, 104, 74, 100, 84], T, { n: 4, w: 4, shine: 0.4, from: 0, seed: 44, jitter: 3 }); // 이마로 흘러내린 머리
    oval(c, 122, 16, 15, 12, rad(c, 116, 10, 22, [T[0], T[1], T[2]]));
    fill(c, 'M104 14 C108 26 134 30 142 20 L143 28 C132 37 110 33 103 22 Z', lin(c, 103, 0, 143, 0, ['#8c9ef0', '#2a388a', '#10163e'])); // 머리 관
    line(c, 'M104 14.6 C108 26 134 30 142 20.6', '#e8eeff', 1.2);
    fill(c, 'M120 18 L126 25 L121 33 L115 25.6 Z', lin(c, 115, 18, 126, 33, ['#ffffff', '#9fd0ff', '#2c5cae']));
  },

  // 운결: 장난기 많은 여우 요괴
  ungyeolPortrait(c) {
    const T = ['#ffe9ae', '#ffae54', '#d66a1a', '#742e08'];
    const tail = 'M124 238 C160 226 158 190 152 160 C146 128 158 104 178 92 C196 106 206 132 203 166 C200 206 184 232 160 244 Z'; // 꼬리
    fill(c, tail, lin(c, 176, 92, 160, 236, ['#ffffff', [0.2, '#fff4e2'], [0.34, '#ffb45e'], [0.65, '#dd7220'], [1, '#8a3a0c']]));
    inside(c, tail, () => {
      soft(c, 'M186 96 L214 96 L214 244 L170 244 C196 214 200 150 186 96 Z', 'rgba(110,40,6,.6)', 8);
      for (let i = 0; i < 12; i++) line(c, `M${140 + i * 4} 236 C${158 + i * 3} 200 ${156 + i * 4} 150 ${170 + i * 1.6} ${104 + (i % 3) * 8}`, i % 2 ? 'rgba(255,240,205,.4)' : 'rgba(120,46,8,.35)', 1.1);
    });
    hair(c, [84, 50, 56, 80, 62, 120, 56, 150], [134, 60, 156, 90, 148, 130, 152, 156], T, { n: 14, w: 11, shine: null, seed: 53, jitter: 8 });
    bust(c, { skin: WARM, coat: ['#ff9e5c', '#b84c1e', '#54180a'], robe: ['#fff6e2', '#f2d2a2', '#b07a44'], trim: '#ffdf9a', inner: '#fffdf6', wide: 2 });
    face(c, { skin: WARM, blush: 0.45 });
    eyes(c, { smile: true, lash: '#4a1c08', brow: { color: '#a8541c', w: 2.4, tilt: -1.6 } });
    mouth(c, 'grin', ['#d0606c', '#6e1c2c']);
    for (const [d, e, x] of [['M108 34 C112 14 128 -2 144 -4 C154 14 156 34 150 54 Z', 'M118 34 C122 20 132 10 142 6 C147 20 148 34 144 46 Z', 1], ['M62 56 C56 34 60 14 68 2 C82 8 94 20 98 34 Z', 'M67 48 C63 34 66 22 71 14 C80 20 86 28 89 36 Z', 0]]) { // 여우 귀
      fill(c, d, lin(c, 60, 0, 120 + x * 40, 56, [T[0], T[1], T[2]]));
      fill(c, e, lin(c, 0, 8, 0, 48, ['#ffeede', '#e0987c']));
      inside(c, d, () => soft(c, x ? 'M140 -6 L162 -6 L162 60 L146 60 Z' : 'M88 10 L104 40 L92 44 Z', T[3], 5));
    }
    const bang = (a, b, seed, n = 4, w = 5) => hair(c, a, b, T, { n, w, shine: 0.4, from: 0.2, seed, jitter: 4 }); // 삐죽삐죽한 앞머리
    bang([142, 46, 156, 80, 150, 106, 142, 130], [148, 46, 164, 86, 158, 114, 152, 140], 58, 5);
    crown(c, T, 100);
    bang([98, 32, 80, 40, 66, 62, 60, 104], [98, 36, 86, 48, 74, 66, 66, 88], 54);
    bang([100, 32, 90, 44, 82, 62, 76, 84], [100, 34, 98, 48, 94, 64, 88, 80], 55);
    bang([102, 32, 104, 48, 104, 64, 98, 84], [104, 32, 114, 46, 116, 64, 112, 82], 56);
    bang([106, 32, 124, 44, 132, 64, 126, 88], [110, 30, 138, 44, 146, 70, 142, 106], 57, 5);
  },

  // 청란: 다정한 의선
  cheongranPortrait(c) {
    const T = ['#b4f4e6', '#3f8884', '#17464a', '#07191d'];
    hair(c, [84, 60, 52, 104, 58, 166, 34, 226], [124, 50, 164, 80, 158, 160, 176, 228], T, { n: 24, w: 12, shine: 0.3, from: 0.4, seed: 61, jitter: 12 });
    bust(c, { skin: FAIR, coat: ['#ffffff', '#cdeadc', '#5e9a82'], robe: ['#b8f2d8', '#58b492', '#1c5c48'], trim: '#5cc498', inner: '#ffffff' });
    face(c, { skin: FAIR, blush: 0.4 });
    eyes(c, { h: 7.8, iris: ['#14604a', '#aef6d4'], lash: '#0f2024', lid: 0.12, shadow: 'rgba(110,130,120,.35)', brow: { color: '#2a5050', w: 1.6, tilt: -1 } });
    mouth(c, 'smile', ['#e27e82', '#8c3846']);
    hair(c, [138, 46, 154, 96, 144, 136, 150, 190], [147, 46, 162, 100, 156, 146, 166, 200], T, { n: 8, w: 6, shine: 0.25, from: 0, seed: 65, jitter: 7 });
    crown(c, T, 94);
    hair(c, [94, 40, 70, 46, 50, 88, 57, 172], [94, 45, 78, 52, 60, 80, 55, 134], T, { n: 7, w: 5, shine: 0.38, from: 0, seed: 63, jitter: 5 });
    hair(c, [98, 40, 112, 48, 132, 66, 142, 104], [96, 43, 106, 54, 122, 66, 134, 84], T, { n: 5, w: 4, shine: 0.4, from: 0, seed: 64, jitter: 3 });
    oval(c, 124, 18, 26, 16, rad(c, 114, 8, 40, [T[1], T[2], T[3]]), 0.2); // 쪽머리
    hair(c, [100, 22, 108, 2, 138, 0, 152, 20], [102, 28, 112, 16, 138, 18, 150, 30], T, { n: 9, w: 4.4, shine: 0.45, from: 0, seed: 66, jitter: 3 });
    softLine(c, 'M88 34 L168 8', 'rgba(4,20,20,.7)', 5, 2);
    line(c, 'M86 32 L168 5.6', '#2a8a68', 4.6); // 옥비녀
    line(c, 'M86 31 L168 4.6', '#d4ffec', 1.6);
    oval(c, 170, 6, 6, 6, rad(c, 168, 4, 8, ['#ffffff', '#7ce0b4', '#1e7454']));
    line(c, 'M170 12 C171 20 169 28 171 36', '#d4ffec', 1);
    oval(c, 171, 40, 2.6, 4, rad(c, 170, 38, 5, ['#ffffff', '#7ce0b4', '#1e7454']));
    for (const [fx, fy, r] of [[98, 30, 10], [110, 37, 7]]) { // 흰 꽃
      for (let i = 0; i < 5; i++) {
        c.save(); c.translate(fx, fy); c.rotate((i / 5) * Math.PI * 2 + 0.3); c.scale(r / 10, r / 10);
        fill(c, 'M0 0 C7 -3 6.4 -11 0 -12 C-6.4 -11 -7 -3 0 0 Z', rad(c, 0, -2, 11, ['#b8e6cc', '#ffffff', '#eefaf4']));
        c.restore();
      }
      oval(c, fx, fy, r * 0.22, r * 0.22, '#ffd873');
    }
  },

  // 묵진: 말수 적은 봉인사
  mukjinPortrait(c) {
    const T = ['#a6a6c8', '#44445a', '#1b1b26', '#060609'];
    hair(c, [82, 60, 58, 100, 62, 140, 52, 186], [132, 60, 156, 96, 150, 140, 156, 192], T, { n: 16, w: 11, shine: null, seed: 71, jitter: 8 });
    bust(c, { skin: WARM, coat: ['#62627c', '#24242f', '#08080e'], robe: ['#e6dfcc', '#a0967e', '#544a38'], trim: '#e8c878', inner: '#f6f0e0', wide: 8 });
    for (const [x, y, k] of [[38, 214, 0.86], [170, 216, 1]]) { // 어깨의 금빛 인장 무늬
      c.save(); c.translate(x, y); c.scale(k, 1);
      c.beginPath(); c.arc(0, 0, 13, 0, Math.PI * 2); c.lineWidth = 1.8; c.strokeStyle = lin(c, -13, -13, 13, 13, ['#fff0bc', '#d8ae54', '#7a5618']); c.stroke();
      line(c, 'M-6 -6 L6 -6 M0 -6 L0 6 M-6 0 L6 0 M-6 6 L6 6', '#e2bc66', 1.6); c.restore();
    }
    face(c, { skin: WARM, blush: 0.08 });
    softLine(c, 'M72 122 C76 138 84 147 94 148 C108 144 122 132 132 116', 'rgba(60,44,60,.5)', 5, 3.4); // 굵은 턱과 옅은 수염 자국
    eyes(c, { h: 5.6, iris: ['#5c4014', '#f2cf86'], lash: '#0e0c14', lid: 0.35, shadow: 'rgba(70,50,60,.5)', brow: { color: '#15141c', w: 3.8, tilt: 2.6 } });
    softLine(c, 'M117 106 C119 112 121 117 124 122', '#b8605c', 1.8, 0.6); // 옛 흉터
    line(c, 'M117 106 C119 112 121 117 124 122', 'rgba(255,220,210,.7)', 0.6);
    mouth(c, 'stern', ['#b4746c', '#64302e']);
    hair(c, [140, 46, 154, 84, 146, 112, 144, 138], [147, 46, 162, 92, 156, 122, 154, 150], T, { n: 6, w: 5, shine: 0.25, from: 0, seed: 75, jitter: 5 });
    crown(c, T, 98);
    hair(c, [98, 38, 76, 42, 55, 72, 54, 120], [98, 44, 84, 50, 64, 70, 57, 98], T, { n: 5, w: 4.6, shine: 0.4, from: 0, seed: 73, jitter: 4 });
    hair(c, [102, 40, 106, 54, 104, 70, 96, 82], [104, 40, 112, 54, 112, 66, 108, 76], T, { n: 3, w: 3.4, shine: 0.4, from: 0, seed: 74, jitter: 3 });
    fill(c, 'M106 24 C100 -4 142 -6 138 24 Z', lin(c, 104, 0, 140, 22, [T[1], T[2], T[3]])); // 상투
    hair(c, [108, 22, 108, 2, 122, -2, 130, 6], [134, 22, 136, 8, 128, 0, 118, 2], T, { n: 7, w: 4, shine: 0.4, from: 0, seed: 76, jitter: 2 });
    line(c, 'M92 10 L156 22', '#8a6420', 4);
    line(c, 'M92 9 L156 21', '#ffeeb4', 1.5);
    fill(c, 'M103 18 C112 26 132 27 142 20 L143 29 C132 36 112 35 102 27 Z', lin(c, 102, 0, 143, 0, ['#fff2c4', '#d2a03c', '#6a4410']));
    fill(c, 'M122 20 L127 27 L122 34 L117 27 Z', lin(c, 117, 20, 127, 34, ['#ffffff', '#c84a4a', '#5c1018']));
  },
};

/** 이름 → 그리기. 장식이 잘리지 않게 아래를 기준으로 조금 줄이고, 마지막에 빛을 입힌다 */
export const PORTRAITS = Object.fromEntries(Object.entries(DRAW).map(([key, draw]) => [key, (c) => {
  c.save();
  c.translate(100, 242);
  c.scale(0.94, 0.94);
  c.translate(-101, -240);
  draw(c);
  c.restore();
  finish(c);
}]));

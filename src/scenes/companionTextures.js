import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { paint, paintCanvas, fill, line, oval, lin, rad, inside } from '../systems/paint.js';
import { PORTRAITS } from './companionPortraits.js';

// 동료 그림 (오리지널). 게임 안 44×60은 여기, 초상 200×240은 companionPortraits.js
//  서하: 은발을 높이 묶은 냉정한 검선, 남색 도포 · 운결: 주황 머리 여우 귀·꼬리, 살구색 옷
//  청란: 짙은 청록 쪽머리 + 비녀, 연둣빛 흰 도포 · 묵진: 상투 튼 봉인사, 먹색 도포 + 금빛 인장
const EDGE = '#15122e';

/** 작은 몸: 다리 · 도포 · 소매 · 깃 · 허리띠 · 얼굴. robe·hair = [밝은, 중간, 어두운] */
function body(c, { robe, trim, belt, hair, eye, long }) {
  if (long) fill(c, 'M12 14 C7 26 8 40 10 47 C14 43 17 46 20 48 C25 44 31 46 35 45 C37 36 36 24 32 14 Z', lin(c, 10, 14, 34, 48, hair)); // 뒤로 늘어진 머리
  for (const x of [17.5, 26.5]) { line(c, `M${x} 50 L${x} 55`, '#5a5f80', 4); oval(c, x + 0.8, 57, 3.6, 2.2, '#241e3c'); }
  const d = 'M16 26 C12 34 10 44 7.5 53 C12 55.5 17 53 22 55 C27 53 32 55.5 36.5 53 C34 44 32 34 28 26 Z';
  fill(c, d, lin(c, 10, 28, 35, 52, robe));
  inside(c, d, () => {
    fill(c, 'M28 34 C29 44 31 50 32 58 L42 58 L36 28 Z', 'rgba(10,8,40,.28)');
    line(c, 'M17 40 C16 46 15 50 14 55 M27 40 C27.6 46 28 50 29 55', 'rgba(10,8,40,.35)', 1.1);
    c.translate(0, -1);
    line(c, d, trim, 2);
  });
  line(c, 'M22 38 L22 54', trim, 1.8);
  for (const [x, k] of [[14, -1], [30, 1]]) { // 소매
    oval(c, x + k * 5, 46.6, 2.1, 2, '#f0cdb6');
    const s = `M${x} 27.5 C${x + k * 5} 31 ${x + k * 8.4} 38 ${x + k * 8.6} 44 C${x + k * 5} 47.4 ${x} 46 ${x - k * 1.6} 43 C${x - k * 1.6} 37 ${x - k * 2} 31 ${x} 27.5 Z`;
    fill(c, s, lin(c, x - 6, 28, x + 7, 46, robe));
    inside(c, s, () => line(c, `M${x - k * 3} 43 C${x} 46.4 ${x + k * 5} 47.6 ${x + k * 9} 43.6`, trim, 2.4));
  }
  line(c, 'M17 26.5 L22.3 34.5 M27 26.5 L21.7 34.5', trim, 2);
  fill(c, 'M14.6 35 C19 36.4 25 36.4 29.4 35 L30 39 C25 40.4 19 40.4 14 39 Z', belt);
  oval(c, 22, 11, 9, 6, hair[1]); // 앞머리 틈으로 보이는 머리
  // 얼굴
  fill(c, 'M14 16 C14 10 30 10 30 16 C30.4 21.5 27.4 26 22 27 C16.6 26 13.6 21.5 14 16 Z', lin(c, 14, 12, 30, 27, ['#fff0e4', '#f8d9c6', '#dfa993']));
  for (const x of [18.6, 25.6]) {
    oval(c, x, 20, 1.6, 2, '#241c3c');
    oval(c, x, 20.7, 1.1, 1.2, eye);
    oval(c, x + 0.5, 19.3, 0.6, 0.6, '#ffffff');
    line(c, `M${x - 1.9} 18.4 C${x - 0.8} 17.6 ${x + 1} 17.6 ${x + 1.9} 18.4`, '#1a1430', 0.9);
  }
  line(c, 'M21 24.2 C21.7 24.6 22.5 24.6 23.2 24.2', '#b0586c', 0.8);
}

/** 앞머리 (가르마 + 옆머리). len: 옆머리 끝 */
const bangs = (c, hair, len = 27) => fill(c, `M22 10 C24.6 14 28 15.6 30 15 C30.4 19 31 ${len - 3} 30 ${len} C33 ${len - 4} 34 18 32.4 12.6 C30.6 5.6 13.4 5.6 11.6 12.6 C10 18 11 ${len - 4} 14 ${len} C13 ${len - 3} 13.6 19 14 15.4 C17 15.6 20 14 22 10 Z`, lin(c, 12, 5, 32, 24, hair));

const SMALL = {
  seoha(c) {
    const hair = ['#ffffff', '#cfd6ec', '#8f99bd'];
    line(c, 'M31 34 L42 50', '#2c3566', 3.6); // 허리의 검
    line(c, 'M31.4 34.4 L41.6 49.6', '#aebbe8', 1.2);
    line(c, 'M28 37 L34 33', '#e8edff', 1.8);
    fill(c, 'M20 4 C10 6 5 16 7 30 C9 25 11 24 12 20 C13 12 17 9 24 7 Z', lin(c, 6, 4, 20, 30, hair)); // 높이 묶어 흘린 머리
    body(c, { robe: ['#5a68bc', '#2c387c', '#131a44'], trim: '#c9d4f4', belt: '#dfe6fa', hair, eye: '#5a8ad8', long: true });
    bangs(c, hair);
    oval(c, 22, 4.6, 4.4, 3.4, '#eef2ff');
    line(c, 'M18.6 7.6 C21 8.6 23.6 8.6 25.6 7.6', '#2c387c', 1.9);
  },
  ungyeol(c) {
    const hair = ['#ffc07a', '#ee8434', '#a04a14'];
    fill(c, 'M28 48 C36 50 43 42 41.6 31 C40.8 26 37 25 36 29 C35 35 31 38 27 42 Z', lin(c, 30, 48, 40, 26, ['#b85818', '#f49a48', '#ffd09a'])); // 꼬리
    fill(c, 'M41.6 31 C40.8 26 37 25 36 29 C37 30 38 30 38.4 32 C39.6 31 40.6 32 41.6 31 Z', '#fff6ea');
    body(c, { robe: ['#fff0d8', '#f2c48e', '#b8794a'], trim: '#c8612a', belt: '#b04e20', hair, eye: '#e08a2c' });
    bangs(c, hair, 22);
    for (const k of [1, -1]) { // 여우 귀
      c.save();
      if (k < 0) { c.translate(44, 0); c.scale(-1, 1); }
      fill(c, 'M11.4 12 L12 0.6 L20.4 7.4 Z', lin(c, 12, 1, 18, 11, hair));
      fill(c, 'M13.2 9.6 L13.4 4 L17.6 7.6 Z', '#ffe4c8');
      c.restore();
    }
  },
  cheongran(c) {
    const hair = ['#6aa8a4', '#2c5c5e', '#122e32'];
    body(c, { robe: ['#ffffff', '#e0f2e8', '#98c2b0'], trim: '#6cc8a2', belt: '#4fa886', hair, eye: '#3f9a7a', long: true });
    bangs(c, hair);
    oval(c, 22, 4.8, 5.4, 4.2, rad(c, 20, 3, 8, hair));
    line(c, 'M13 3 L31.5 6.6', '#a8f4d2', 1.8);
    oval(c, 32, 6.8, 1.8, 1.8, '#7fe0b4');
    fill(c, 'M28 41 C32 41 33 46 30.6 47 C27.6 47.4 26.6 44 28 41 Z', '#7fd8b0'); // 약 주머니
  },
  mukjin(c) {
    const hair = ['#5c5c70', '#22222c', '#08080e'];
    body(c, { robe: ['#62627a', '#2c2c38', '#0e0e16'], trim: '#dcc078', belt: '#c8a450', hair, eye: '#a88a4c' });
    bangs(c, hair, 21);
    fill(c, 'M18.6 7 C17.6 1 26.4 1 25.4 7 Z', hair[1]);
    line(c, 'M18.4 6.8 L25.6 6.8', '#f0d48c', 1.8);
    fill(c, 'M2.4 39 L9.6 38 L10.6 46 L3.4 47 Z', lin(c, 3, 38, 10, 47, ['#fff0bc', '#c89a3c'])); // 금 인장
    line(c, 'M4.6 41 L8.4 40.6 M5 43.8 L8.8 43.4 M6.6 41 L7 43.6', '#6a4410', 0.9);
  },
};

export function makeCompanionTextures(scene) {
  for (const [key, draw] of Object.entries(SMALL)) paint(scene, key, 44, 60, draw, EDGE, 1);
  for (const [key, draw] of Object.entries(PORTRAITS)) paint(scene, key, 200, 240, draw);

  // 손가락 안내 (끌어서 움직이기)
  paint(scene, 'hand', 40, 48, (c) => {
    fill(c, 'M14 8 C14 2 23 2 23 8 L23 20 C27 18 29 20 29.4 22 C33 20.4 36 22.6 36 26 L35 36 C34 44 29 46 23 46 C15 46 12 42 8 35 L4.6 28.6 C3.4 25 8 23 10.4 26 L14 30 Z', lin(c, 8, 4, 32, 46, ['#ffffff', '#cfd5ea']));
    line(c, 'M16 8.6 C16 5.6 21 5.6 21 8.6', 'rgba(120,130,170,.6)', 1.2);
  }, '#2a2450', 1.4);

  // 체력 20% 이하: 붉은 화면 가장자리
  scene.textures.addCanvas('vignetteRed', paintCanvas(W, H, 1, (c) => {
    c.fillStyle = rad(c, W / 2, H / 2, H * 0.6, ['rgba(255,60,40,0)', 'rgba(255,60,40,.55)'], H * 0.35);
    c.fillRect(0, 0, W, H);
  }));
}

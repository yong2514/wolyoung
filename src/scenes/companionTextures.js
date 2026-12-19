import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { paint, paintCanvas, fill, line, lin, rad } from '../systems/paint.js';
import { PORTRAITS } from './companionPortraits.js';

// 동료 그림 (오리지널). 게임 안 작은 그림은 figureTextures.js, 초상 200×240은 companionPortraits.js
//  서하: 은발을 높이 묶은 냉정한 검선, 남색 도포 · 운결: 주황 머리 여우 귀·꼬리, 살구색 옷
//  청란: 짙은 청록 쪽머리 + 비녀, 연둣빛 흰 도포 · 묵진: 상투 튼 봉인사, 먹색 도포 + 금빛 인장
export function makeCompanionTextures(scene) {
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

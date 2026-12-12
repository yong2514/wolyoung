// 동료 운결·청란·묵진 그림 (도형, 오리지널). 게임 안 44×60, 초상 200×240 (부활·대화·동료 화면)
//  운결: 주황 머리 + 여우 귀·꼬리, 연한 살구색 옷 · 청란: 짙은 청록 쪽머리 + 비녀, 연둣빛 흰 도포
//  묵진: 검은 머리를 뒤로 묶은 키 큰 봉인사, 먹색 도포 + 금빛 인장 무늬
const SKIN = 0xf3dccb;

/** 게임 안 몸: 도포(사다리꼴) + 얼굴 + 신발 (머리·장식은 각자) */
function body(g, robe, robeLight, trim, back) {
  if (back) back(g);
  g.fillStyle(robe, 1);
  g.fillPoints([{ x: 14, y: 28 }, { x: 30, y: 28 }, { x: 36, y: 56 }, { x: 8, y: 56 }], true);
  g.fillStyle(robeLight, 1); g.fillRect(20, 30, 4, 26);
  g.lineStyle(2, trim, 1); g.lineBetween(8, 56, 36, 56); g.lineBetween(17, 28, 22, 36); g.lineBetween(27, 28, 22, 36);
  g.fillStyle(trim, 1); g.fillRect(13, 37, 18, 3);
  g.fillStyle(SKIN, 1); g.fillCircle(22, 18, 8.5);
  g.fillStyle(0x2a2440, 1); g.fillEllipse(19, 59, 6, 3); g.fillEllipse(26, 59, 6, 3);
}

/** 초상 몸: 어깨·도포·깃·목·얼굴 */
function bust(g, robe, robeLight, trim) {
  g.fillStyle(robe, 1);
  g.fillPoints([{ x: 24, y: 240 }, { x: 40, y: 170 }, { x: 100, y: 150 }, { x: 160, y: 170 }, { x: 176, y: 240 }], true);
  g.fillStyle(robeLight, 1);
  g.fillPoints([{ x: 100, y: 150 }, { x: 130, y: 160 }, { x: 112, y: 240 }, { x: 88, y: 240 }], true);
  g.lineStyle(5, trim, 1); g.lineBetween(76, 158, 100, 205); g.lineBetween(124, 158, 100, 205);
  g.fillStyle(SKIN, 1); g.fillRect(88, 130, 24, 26);
  g.fillStyle(SKIN, 1); g.fillEllipse(100, 98, 76, 88);
}

function eyes(g, iris, lid, smile = false) {
  if (smile) { // 웃는 눈 (반달)
    g.lineStyle(4, lid, 1);
    g.beginPath(); g.arc(80, 104, 9, Math.PI * 1.1, Math.PI * 1.9); g.strokePath();
    g.beginPath(); g.arc(120, 104, 9, Math.PI * 1.1, Math.PI * 1.9); g.strokePath();
    return;
  }
  g.fillStyle(0xffffff, 1); g.fillEllipse(80, 102, 18, 10); g.fillEllipse(120, 102, 18, 10);
  g.fillStyle(iris, 1); g.fillEllipse(81, 102, 10, 10); g.fillEllipse(119, 102, 10, 10);
  g.lineStyle(3, lid, 1); g.lineBetween(70, 96, 90, 95); g.lineBetween(110, 95, 130, 96);
}

export function makeCompanionTextures2(tex) {
  // ── 운결 ──
  const FOX = 0xf08a3c, FOX_LIGHT = 0xffd2a8, FOX_DARK = 0xb85a22;
  tex('ungyeol', 44, 60, (g) => {
    body(g, 0xf3c9a0, 0xffe2c4, FOX_DARK, (b) => { // 뒤로 흔들리는 꼬리
      b.fillStyle(FOX, 1); b.fillEllipse(36, 44, 14, 24);
      b.fillStyle(0xfff4e6, 1); b.fillEllipse(38, 34, 8, 8);
    });
    g.fillStyle(FOX, 1); g.fillEllipse(22, 12, 20, 10); g.fillRect(13, 12, 3, 9); g.fillRect(28, 12, 3, 9);
    g.fillTriangle(12, 10, 15, 0, 19, 8); g.fillTriangle(25, 8, 29, 0, 32, 10); // 여우 귀
    g.fillStyle(FOX_LIGHT, 1); g.fillTriangle(14, 9, 15, 3, 17, 8); g.fillTriangle(27, 8, 29, 3, 30, 9);
    g.fillStyle(0x7a3a12, 1); g.fillRect(17, 18, 3, 2); g.fillRect(24, 18, 3, 2);
    g.lineStyle(1.5, 0xb07080, 1); g.lineBetween(20, 22, 24, 22);
  });
  tex('ungyeolPortrait', 200, 240, (g) => {
    g.fillStyle(FOX, 1); g.fillEllipse(170, 180, 60, 120);                 // 꼬리
    g.fillStyle(0xfff4e6, 1); g.fillEllipse(176, 130, 34, 34);
    bust(g, 0xf3c9a0, 0xffe2c4, FOX_DARK);
    g.fillStyle(FOX, 1);
    g.fillEllipse(100, 64, 96, 52);                                         // 앞머리 (삐죽)
    g.fillTriangle(54, 70, 60, 118, 74, 76); g.fillTriangle(146, 70, 140, 118, 126, 76);
    g.fillTriangle(80, 70, 92, 92, 100, 66); g.fillTriangle(100, 66, 112, 92, 122, 70);
    g.fillTriangle(50, 54, 64, 0, 86, 44); g.fillTriangle(114, 44, 136, 0, 150, 54); // 여우 귀
    g.fillStyle(FOX_LIGHT, 1); g.fillTriangle(60, 48, 66, 14, 80, 42); g.fillTriangle(120, 42, 134, 14, 140, 48);
    eyes(g, 0xc8641e, 0x7a3a12, true);
    g.fillStyle(0xf2a0a0, 0.5); g.fillEllipse(70, 118, 16, 8); g.fillEllipse(130, 118, 16, 8); // 볼
    g.lineStyle(3, 0xb07080, 1); g.beginPath(); g.arc(100, 120, 9, 0.2, Math.PI - 0.2); g.strokePath(); // 웃는 입
  });

  // ── 청란 ──
  const TEAL = 0x2c5a5a, TEAL_LIGHT = 0x3f7a76, JADE = 0x7fd8b0;
  tex('cheongran', 44, 60, (g) => {
    body(g, 0xe8f4ec, 0xffffff, JADE);
    g.fillStyle(TEAL, 1); g.fillEllipse(22, 12, 20, 10); g.fillRect(13, 12, 3, 12); g.fillRect(28, 12, 3, 12);
    g.fillCircle(22, 4, 6);                                                 // 쪽머리
    g.lineStyle(2, JADE, 1); g.lineBetween(14, 2, 32, 6);                   // 비녀
    g.fillStyle(0x2f6a58, 1); g.fillRect(17, 18, 3, 2); g.fillRect(24, 18, 3, 2);
    g.fillStyle(0x7fd8b0, 1); g.fillCircle(31, 44, 3);                      // 약 주머니
  });
  tex('cheongranPortrait', 200, 240, (g) => {
    g.fillStyle(TEAL, 1); g.fillEllipse(100, 118, 116, 150);                // 뒷머리
    bust(g, 0xe8f4ec, 0xffffff, JADE);
    g.fillStyle(TEAL, 1);
    g.fillEllipse(100, 62, 92, 48);
    g.fillTriangle(58, 62, 60, 128, 74, 80); g.fillTriangle(142, 62, 140, 128, 126, 80);
    g.fillStyle(TEAL_LIGHT, 1); g.fillCircle(100, 28, 26);                  // 쪽머리
    g.lineStyle(6, JADE, 1); g.lineBetween(56, 18, 150, 36);                // 비녀
    g.fillStyle(JADE, 1); g.fillCircle(150, 36, 8);
    eyes(g, 0x2f6a58, 0x2a2440);
    g.fillStyle(0xf2a0a0, 0.35); g.fillEllipse(70, 118, 14, 7); g.fillEllipse(130, 118, 14, 7);
    g.lineStyle(2, 0xb07080, 1); g.beginPath(); g.arc(100, 122, 7, 0.3, Math.PI - 0.3); g.strokePath(); // 옅은 미소
  });

  // ── 묵진 ──
  const INK = 0x26262e, INK_LIGHT = 0x3a3a46, GOLD = 0xd8c07a;
  tex('mukjin', 44, 60, (g) => {
    body(g, INK, INK_LIGHT, GOLD);
    g.fillStyle(0x15151a, 1); g.fillEllipse(22, 12, 20, 9); g.fillRect(13, 12, 3, 8); g.fillRect(28, 12, 3, 8);
    g.fillRect(19, 2, 6, 6);                                                // 뒤로 묶은 상투
    g.fillStyle(GOLD, 1); g.fillRect(20, 7, 4, 2);
    g.fillStyle(0x15151a, 1); g.fillRect(16, 18, 4, 1.5); g.fillRect(24, 18, 4, 1.5); // 가는 눈
    g.fillStyle(GOLD, 1); g.fillRect(4, 38, 8, 8);                          // 손에 든 인장
    g.lineStyle(1, INK, 1); g.strokeRect(5, 39, 6, 6);
  });
  tex('mukjinPortrait', 200, 240, (g) => {
    bust(g, INK, INK_LIGHT, GOLD);
    g.lineStyle(3, GOLD, 0.8); g.strokeCircle(52, 210, 16); g.strokeCircle(148, 210, 16); // 도포의 인장 무늬
    g.fillStyle(0x15151a, 1);
    g.fillEllipse(100, 64, 90, 44);
    g.fillRect(56, 64, 10, 50); g.fillRect(134, 64, 10, 50);
    g.fillRect(88, 10, 24, 30);                                             // 상투
    g.fillStyle(GOLD, 1); g.fillRect(84, 34, 32, 6);
    g.fillStyle(0xffffff, 1); g.fillEllipse(80, 104, 18, 6); g.fillEllipse(120, 104, 18, 6);
    g.fillStyle(0x3a3020, 1); g.fillEllipse(81, 104, 8, 6); g.fillEllipse(119, 104, 8, 6);
    g.lineStyle(4, 0x15151a, 1); g.lineBetween(68, 94, 92, 96); g.lineBetween(108, 96, 132, 94); // 굵은 눈썹
    g.lineStyle(2, 0x8a6060, 1); g.lineBetween(92, 126, 108, 126);
  });
}

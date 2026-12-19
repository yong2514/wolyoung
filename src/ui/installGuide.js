import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { installKind, promptInstall } from '../systems/app.js';
import { exportCode, loadSave } from '../systems/save.js';
import { makeButton } from './button.js';
import { label, toast, copyText } from './menu.js';

// 아이폰은 홈 화면 앱이 사파리와 기록을 따로 쓰므로, 저장 코드로 옮기는 법을 꼭 함께 알린다
const GUIDES = {
  prompt: { lines: ['아래 버튼을 누르면', '앱처럼 바로 열 수 있어요.'], button: '홈 화면에 추가' },
  menu: { lines: ['① 브라우저 메뉴(⋮)를 눌러요', '② 「홈 화면에 추가」를 골라요'] },
  ios: {
    lines: ['① 사파리의 공유 버튼(□↑)을 눌러요', '② 「홈 화면에 추가」를 골라요', '', '아이폰은 앱의 기록이 새로 시작돼요.', '저장 코드를 복사해 두고, 앱에서 첫 판을', '마친 뒤 「설정」에 넣어 주세요.'],
    button: '저장 코드 복사',
  },
  inapp: { lines: ['지금은 다른 앱 안에서 열려 있어요.', '크롬이나 사파리로 이 주소를 연 뒤', '홈 화면에 추가해 주세요.'] },
  app: { lines: ['이미 홈 화면 앱으로 열었어요.', '이대로 하면 돼요!'] },
};

/** 홈 화면 안내 창 (첫 클리어 뒤 한 번 · 설정에서 언제든) */
export function showInstallGuide(scene) {
  const kind = installKind();
  const g = GUIDES[kind];
  const D = 350;
  const h = (g.button ? 250 : 186) + g.lines.length * 26;
  const top = H / 2 - h / 2 + 40;
  const objs = [];
  const add = (o) => { objs.push(o); return o; };
  const close = () => objs.forEach((o) => o.destroy());
  add(scene.add.rectangle(0, 0, W, H, 0x0b0f26, 0.82).setOrigin(0).setDepth(D).setInteractive()); // 뒤의 버튼이 눌리지 않게
  add(scene.add.rectangle(W / 2, top + h / 2, W - 36, h, 0x141a3a, 1).setStrokeStyle(2, 0xb9a6e8, 0.9).setDepth(D));
  add(label(scene, W / 2, top + 34, '홈 화면에 추가하면', '19px', '#ffe7a8', { depth: D + 1 }));
  add(label(scene, W / 2, top + 62, kind === 'app' ? '기록이 안전해요' : '기록이 안전해요 · 화면도 넓어져요', '17px', '#ffe7a8', { depth: D + 1 }));
  g.lines.forEach((s, i) => add(label(scene, W / 2, top + 102 + i * 26, s, '16px', '#dfe4f2', { depth: D + 1, bold: false })));
  const y = top + h - 100;
  if (g.button) {
    add(makeButton(scene, W / 2, y, W - 90, 56, g.button, () => {
      if (kind === 'ios') { copyText(scene, exportCode(loadSave()), '저장 코드를 복사했어요'); return; }
      close();
      promptInstall().then((ok) => { if (ok && scene.sys.isActive()) toast(scene, '홈 화면에 추가했어요'); });
    }, { fontSize: '20px', fill: 0x4a3590, depth: D + 2 }));
  }
  add(makeButton(scene, W / 2, y + 62, W - 90, 50, '닫기', close, { fontSize: '18px', fill: 0x1b2148, depth: D + 2 }));
  return { close };
}

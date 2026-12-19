import { GAME_WIDTH as W, GAME_HEIGHT as H, FONT } from '../config/display.js';
import { BALANCE } from '../config/balance.js';

// 도전장으로 시작한 판: 친구 기록을 몇 초 보여 준다 (판은 멈추지 않는다). 주소가 잘못됐으면 그 안내
export function showDuelIntro(sc, duel) {
  const lines = duel
    ? [[`${duel.nick}님의 기록`, '17px', '#d9ccff'],
      [`${duel.score.toLocaleString('ko-KR')}점 · ${BALANCE.realms.list[duel.realm].name} 경지`, '25px', '#ffe7a8'],
      ['넘어볼래?', '20px', '#ffffff'],
      ['화면을 끌면 움직여요', '13px', '#b9a6e8']]
    : [['도전장 주소가 맞지 않아요', '20px', '#ffe7a8'], ['일반 판으로 시작할게요', '15px', '#d9ccff']];
  const y = H * 0.35; // 목표 막대와 일시정지 버튼을 가리지 않게
  const h = lines.length * 30 + 24;
  const objs = [sc.add.rectangle(W / 2, y, W - 112, h, 0x141a3a, 0.88).setStrokeStyle(2, 0xffd36a, 0.8)];
  lines.forEach(([s, size, color], i) => objs.push(sc.add.text(W / 2, y - h / 2 + 27 + i * 30, s, {
    fontFamily: FONT, fontSize: size, fontStyle: 'bold', color,
  }).setOrigin(0.5)));
  objs.forEach((o) => o.setScrollFactor(0).setDepth(200));
  sc.tweens.add({ targets: objs, alpha: 0, delay: BALANCE.duel.introMs, duration: 500, onComplete: () => objs.forEach((o) => o.destroy()) });
}

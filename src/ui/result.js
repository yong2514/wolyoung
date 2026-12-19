import { GAME_WIDTH as W, GAME_HEIGHT as H, FONT } from '../config/display.js';
import { makeButton } from './button.js';
import { formatTime } from './overlays.js';

const TAP_DELAY = 400;

/**
 * 판의 끝 결과 화면 (사용자 요청: 최고 점수 · 순위) + 받은 선옥·혼등 · 다음 목표
 * info: { title, color, sub, score, prevBest, rank, list(순위표), timeMs, kills, button,
 *         reward?{ seonok, lamps, totalSeonok, totalLamps }, goal?, news?[임무·업적 줄들](있으면 다음 목표 대신), bond?(인연 한 줄), second?{ label, onTap }, third?{ label, onTap },
 *         duel?{ text, win }(도전장 한 줄), share?[{ label, onTap } 1~2개](누르면 결과 화면 위에 공유 화면) }
 * "다시 도전"(또는 첫 판이면 "계속")이 가장 크고 엄지 자리에 있다.
 */
export function showResult(scene, info, onNext) {
  const objs = [];
  const fix = (o, depth = 305) => { objs.push(o); return o.setScrollFactor(0).setDepth(depth); };
  const txt = (x, y, s, size, color = '#dfe4f2', bold = true, ox = 0.5) => fix(scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: size, fontStyle: bold ? 'bold' : 'normal', color,
  }).setOrigin(ox, 0.5));

  const dim = fix(scene.add.rectangle(0, 0, W, H, 0x0b0f26, 0).setOrigin(0), 300);
  scene.tweens.add({ targets: dim, fillAlpha: 0.9, duration: 400 });

  txt(W / 2, H * 0.08, info.title, '34px', info.color ?? '#dfe4f2');
  if (info.sub) txt(W / 2, H * 0.08 + 36, info.sub, '15px', '#b9a6e8', false);
  txt(W / 2, H * 0.08 + 62, `버틴 시간 ${formatTime(info.timeMs)}  ·  처치 ${info.kills}`, '14px', '#8a90b0', false);

  // 점수와 최고 기록
  txt(W / 2, H * 0.215, `${info.score.toLocaleString('ko-KR')}점`, '40px', '#ffffff');
  const newBest = info.score > info.prevBest;
  const cmp = newBest ? (info.prevBest ? '최고 기록 경신!' : '첫 기록!')
    : `최고 기록까지 ${(info.prevBest - info.score + 1).toLocaleString('ko-KR')}점!`;
  txt(W / 2, H * 0.215 + 36, cmp, '17px', newBest ? '#ffd36a' : '#d9ccff');

  if (info.duel) txt(W / 2, H * 0.215 + 60, info.duel.text, '15px', info.duel.win ? '#9fe8c8' : '#ffb98a');

  // 순위표 (이 기기 안 상위 기록). 공유 버튼이 있으면 7줄만, 내 순위가 그 아래면 마지막 줄에 내 기록
  const top = H * 0.32;
  const rows = info.share ? 7 : 10;
  const cut = (10 - rows) * 22;
  const shown = info.list.map((r, i) => ({ r, i })).filter(({ i }) => i < rows);
  if (info.rank > rows && info.list[info.rank - 1]) shown[rows - 1] = { r: info.list[info.rank - 1], i: info.rank - 1 };
  fix(scene.add.rectangle(W / 2, top + 126 - cut / 2, W - 40, 262 - cut, 0x141a3a, 0.95).setStrokeStyle(1, 0xb9a6e8, 0.7), 302);
  txt(W / 2, top + 10, `내 순위 · 이번 판 ${info.rank}위`, '16px', '#b9a6e8');
  shown.forEach(({ r, i }, row) => {
    const y = top + 36 + row * 22;
    const me = i + 1 === info.rank;
    if (me) fix(scene.add.rectangle(W / 2, y, W - 48, 20, 0x4a3590, 0.9), 303);
    const c = me ? '#ffe7a8' : '#dfe4f2';
    txt(38, y, `${i + 1}`, '14px', c, true, 0);
    txt(70, y, r.score.toLocaleString('ko-KR'), '14px', c, me, 0);
    txt(170, y, `${r.realm}${r.clear ? ' · 봉인' : ''}`, '13px', me ? c : '#b9a6e8', false, 0);
    txt(W - 38, y, r.date, '12px', me ? c : '#8a90b0', false, 1);
  });
  if (info.rank > 10) txt(W / 2, top + 36 + rows * 22, `이번 판은 ${info.rank}위`, '13px', '#ffe7a8', false);

  // 받은 재화와 다음 목표 한 줄
  if (info.reward) {
    const r = info.reward;
    const y = top + 276 - cut;
    txt(W / 2, y, `선옥 +${r.seonok}${r.lamps ? `  ·  혼등 +${r.lamps}` : ''}`, '20px', '#9fe8c8');
    txt(W / 2, y + 24, `가진 선옥 ${r.totalSeonok}  ·  혼등 ${r.totalLamps}`, '13px', '#8a90b0', false);
    // 임무·업적을 이뤘으면 그것을(여러 줄이면 차례로 바꿔 보여 줌), 아니면 다음 목표 하나
    const t = txt(W / 2, y + 46, info.news?.[0] ?? info.goal ?? '', '15px', info.news?.length ? '#ffd36a' : '#ffe7a8');
    if (info.news?.length > 1) {
      let i = 0;
      const turn = scene.time.addEvent({ delay: 1800, loop: true, callback: () => { if (t.active) t.setText(info.news[++i % info.news.length]); else turn.remove(); } });
    }
    if (info.bond) txt(W / 2, y + 68, info.bond, '15px', '#d9ccff');
  }

  // 「다시 도전」이 가장 크고 엄지 자리, 「메인」은 아래 작게
  const two = !!info.second;
  const btn = makeButton(scene, W / 2, two ? H - 165 : H - 110, W - 60, 88, info.button ?? '다시 도전', () => { destroy(); onNext(); },
    { fontSize: '32px', delayMs: TAP_DELAY });
  // 아래 줄: 「메인」 (클리어했으면 왼쪽 「메인」 · 오른쪽 「무한 모드로 계속」)
  const row = [];
  const small = (x, w, b, fill) => row.push(makeButton(scene, x, H - 62, w, 54, b.label, () => { destroy(); b.onTap(); },
    { fontSize: '20px', delayMs: TAP_DELAY, fill }));
  if (two && info.third) {
    small(30 + 55, 110, info.second, 0x1b2148);
    small(W - 30 - 105, 210, info.third, 0x5a3a1a);
  } else if (two) small(W / 2, W - 160, info.second, 0x1b2148);
  info.share?.forEach((b, i) => row.push(makeButton(scene, info.share.length < 2 ? W / 2 : i ? W - 30 - 100 : 30 + 60, H - 252,
    info.share.length < 2 ? W - 60 : i ? 200 : 120, 48, b.label, b.onTap,
    { fontSize: '18px', delayMs: TAP_DELAY })));
  function destroy() { objs.forEach((o) => o.destroy()); btn.destroy(); row.forEach((b) => b.destroy()); }
  return { destroy };
}

/** 무한 모드 결과: 버틴 시간과 최고 기록만 (일반 점수와 섞지 않음) */
export function showEndlessResult(scene, info, onRetry, onMain) {
  const objs = [];
  const txt = (y, s, size, color, bold = true) => objs.push(scene.add.text(W / 2, y, s, {
    fontFamily: FONT, fontSize: size, fontStyle: bold ? 'bold' : 'normal', color,
  }).setOrigin(0.5).setScrollFactor(0).setDepth(305));
  const dim = scene.add.rectangle(0, 0, W, H, 0x0b0f26, 0).setOrigin(0).setScrollFactor(0).setDepth(300);
  objs.push(dim);
  scene.tweens.add({ targets: dim, fillAlpha: 0.9, duration: 400 });
  const best = info.sec > info.prevBest;
  txt(H * 0.16, '무한 모드 끝', '34px', '#ffe7a8');
  txt(H * 0.27, '버틴 시간', '17px', '#b9a6e8', false);
  txt(H * 0.33, formatTime(info.sec * 1000), '60px', '#ffffff');
  txt(H * 0.4, best ? '무한 모드 최고 기록!' : `최고 기록 ${formatTime(info.prevBest * 1000)}`, '19px', best ? '#ffd36a' : '#d9ccff');
  txt(H * 0.47, `무한 ${info.level}단계  ·  처치 ${info.kills}`, '16px', '#dfe4f2', false);
  txt(H * 0.55, `선옥 +${info.seonok}`, '22px', '#9fe8c8');
  txt(H * 0.55 + 28, `가진 선옥 ${info.totalSeonok}`, '13px', '#8a90b0', false);
  const btns = [
    makeButton(scene, W / 2, H - 165, W - 60, 88, '다시 도전', () => { destroy(); onRetry(); }, { fontSize: '32px', delayMs: TAP_DELAY }),
    makeButton(scene, W / 2, H - 62, W - 160, 54, '메인', () => { destroy(); onMain(); }, { fontSize: '20px', delayMs: TAP_DELAY, fill: 0x1b2148 }),
  ];
  function destroy() { objs.forEach((o) => o.destroy()); btns.forEach((b) => b.destroy()); }
}

import { BALANCE } from '../config/balance.js';

// 개발자 통계 (기획서 11번): 이 기기 안에만 남긴다. 설정 화면 「개발자 통계」에서 보고 복사한다.
// save.stats 구조
//  runs 끝난 판 · totalSec 버틴 시간 합 · clears 클리어 · deathsByPlace { 장소: 수 } · firstRunDone 첫 판 완주
//  retry / toMain 결과 화면에서 「다시 도전」/「메인」을 누른 수 · cards { 카드: 주운 수 } · summonRuns 서하를 부른 판
//  reviveRuns 부활을 쓴 판 · lampRevives 혼등 부활 · perDay { 날짜: 판 수 } · visits [날짜] · fpsSum/fpsN · screen

const DAY_START_HOUR = 4; // 하루는 새벽 4시에 바뀐다
const KEEP_DAYS = 60;

function pad(n) { return String(n).padStart(2, '0'); }

/** 오늘 날짜 'YYYY-MM-DD' (새벽 4시 기준) */
export function dayKey(d = new Date()) {
  const t = new Date(d.getTime() - DAY_START_HOUR * 3600 * 1000);
  return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;
}

function keepRecent(obj) { // 오래된 날짜는 지운다
  const keys = Object.keys(obj).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - KEEP_DAYS))) delete obj[k];
}

/** 접속: 날짜와 화면 크기 */
export function noteVisit(save) {
  const st = save.stats;
  const day = dayKey();
  st.visits = Array.isArray(st.visits) ? st.visits : [];
  if (!st.visits.includes(day)) st.visits.push(day);
  st.visits = st.visits.slice(-KEEP_DAYS);
  st.screen = `${window.innerWidth}x${window.innerHeight}`;
}

const inc = (o, k, n = 1) => { o[k] = (o[k] ?? 0) + n; };

/** 판이 끝났을 때 (sc: GameScene) */
export function noteRunEnd(save, sc, kind) {
  const st = save.stats;
  inc(st, 'runs');
  inc(st, 'totalSec', Math.round(sc.clock.now / 1000));
  if (kind === 'clear') inc(st, 'clears');
  else { st.deathsByPlace ??= {}; inc(st.deathsByPlace, sc.arena.index + 1); }
  if (sc.scripted) st.firstRunDone = kind === 'clear';
  st.cards ??= {};
  for (const [k, n] of Object.entries(sc.stats.cardPicks ?? {})) inc(st.cards, k, n);
  if (sc.stats.summons) inc(st, 'summonRuns');
  st.companions ??= {};
  inc(st.companions, sc.companion.key); // 동료별 사용률
  if (sc.stats.revives) inc(st, 'reviveRuns');
  if (sc.stats.lampRevives) inc(st, 'lampRevives', sc.stats.lampRevives);
  st.perDay ??= {};
  inc(st.perDay, dayKey());
  keepRecent(st.perDay);
  if (sc.perf.avg > 0) { inc(st, 'fpsSum', Math.round(sc.perf.avg)); inc(st, 'fpsN'); }
}

/** 결과 화면 버튼: 'retry' 또는 'toMain' */
export function noteChoice(save, which) { inc(save.stats, which); }

/** 화면에 보여 줄 줄들 */
export function statsLines(save) {
  const st = save.stats;
  const runs = st.runs ?? 0;
  const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '-');
  const choices = (st.retry ?? 0) + (st.toMain ?? 0);
  const places = BALANCE.arena.places.map((_, i) => `${i + 1}:${st.deathsByPlace?.[i + 1] ?? 0}`).join(' ');
  const cards = Object.entries(st.cards ?? {}).sort((a, b) => b[1] - a[1]);
  const cardSum = cards.reduce((a, [, n]) => a + n, 0);
  const days = Object.entries(st.perDay ?? {}).sort().slice(-7);
  return [
    `판 수 ${runs} · 클리어율 ${pct(st.clears ?? 0, runs)}`,
    `평균 생존 ${runs ? Math.round((st.totalSec ?? 0) / runs) : 0}초`,
    `다시 도전 비율 ${pct(st.retry ?? 0, choices)} (${st.retry ?? 0}/${choices})`,
    `장소별 쓰러짐 ${places}`,
    `첫 판 완주 ${st.firstRunDone ? '예' : '아니오'} · 2판째 ${runs >= 2 ? '함' : '아직'}`,
    `동료별 ${Object.entries(st.companions ?? {}).map(([k, n]) => `${k} ${pct(n, runs)}`).join(', ') || '-'}`,
    `동료 카드 사용 ${pct(st.summonRuns ?? 0, runs)} · 부활 사용 ${pct(st.reviveRuns ?? 0, runs)} · 혼등 부활 ${st.lampRevives ?? 0}`,
    `카드 선택률 ${cards.slice(0, 6).map(([k, n]) => `${k} ${pct(n, cardSum)}`).join(', ') || '-'}`,
    `날짜별 판 ${days.map(([d, n]) => `${d.slice(5)}:${n}`).join(' ') || '-'}`,
    `접속 ${(st.visits ?? []).length}일 · 평균 프레임 ${st.fpsN ? Math.round(st.fpsSum / st.fpsN) : '-'} · 화면 ${st.screen ?? '-'}`,
  ];
}

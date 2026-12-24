import { BALANCE } from '../src/config/balance.js';
import { missionsOf } from '../src/systems/daily.js';
import { dayKey } from '../src/systems/stats.js';
import { lampMax } from '../src/systems/meta.js';
import { loadSave, writeSave } from './save.js';

// 일일 임무 · 7일 출석 (규칙·보상은 2D와 같다: balance_daily.js, 그날의 임무 3개도 2D와 같은 것). 하루는 새벽 4시에 바뀐다.
// 보상은 끝내는 순간 저절로 받는다 (놓치지 않게).
const $ = (id) => document.getElementById(id);
const D = BALANCE.daily;

/** 보상 주기 → 글. 혼등이 가득하면 선옥으로 */
function give(save, { seonok = 0, lamps = 0 }) {
  if (lamps && save.lamps + lamps > lampMax(save)) { seonok += D.lampFullSeonok * lamps; lamps = 0; }
  save.seonok += seonok;
  save.lamps += lamps;
  return [seonok && `선옥 +${seonok}`, lamps && `혼등 +${lamps}`].filter(Boolean).join(' · ');
}

/** 저장의 오늘 칸 (날이 바뀌었으면 새로) */
function today(save) {
  const day = dayKey();
  if (save.daily.day !== day) save.daily = { day, progress: [0, 0, 0], bonus: false };
  return save.daily;
}

/** 출석: 오늘 처음이면 보상을 주고 글을 돌려준다 (이미 받았으면 null) */
export function attend() {
  const s = loadSave();
  const day = dayKey();
  if (s.attend.day >= day) return null; // 날짜를 뒤로 돌려도 두 번 받지 않게
  s.attend.day = day;
  const i = s.attend.n % D.attend.length;
  s.attend.n++;
  const text = `출석 ${i + 1}일째 · ${give(s, D.attend[i])}`;
  writeSave(s);
  return text;
}

/** 판이 끝났을 때: 임무 진행 → 결과 화면에 띄울 줄들 */
export function noteRun(g, win) {
  const s = loadSave();
  const d = today(s);
  const st = g.stats;
  const r = {
    score: g.score, kills: st.kills, elites: st.elites, chests: st.chests, summons: st.summons,
    bosses: g.placeIndex + (win ? 1 : 0), place: g.placeIndex + 1, realm: g.realm.index,
    cards: Object.values(st.cardPicks).reduce((a, n) => a + n, 0), minutes: g.clock.now / 60000,
  };
  const list = missionsOf(d.day);
  const lines = [];
  let done = 0;
  list.forEach((m, i) => {
    const before = d.progress[i];
    const now = Math.min(m.goal, m.how === 'sum' ? before + r[m.stat] : Math.max(before, r[m.stat]));
    d.progress[i] = now;
    if (before < m.goal && now >= m.goal) done++;
  });
  if (done) lines.push(`임무 ${done}개 완료 · ${give(s, { seonok: D.missionSeonok * done })}`);
  if (!d.bonus && list.every((m, i) => d.progress[i] >= m.goal)) {
    d.bonus = true;
    lines.push(`오늘의 임무 모두 완료 · ${give(s, { lamps: D.missionLamps })}`);
  }
  writeSave(s);
  return lines;
}

/** 「임무」 버튼 글: 끝낸 수 */
export function dailyLabel() {
  const s = loadSave();
  const d = today(s);
  const n = missionsOf(d.day).filter((m, i) => d.progress[i] >= m.goal).length;
  return `임무 ${n}/3`;
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 임무·출석 화면 */
export function openDaily(onClose) {
  const s = loadSave();
  const d = today(s);
  const list = $('dailyList');
  list.replaceChildren();
  missionsOf(d.day).forEach((m, i) => {
    const row = el('div', 'row');
    const info = el('div', 'info');
    const have = d.progress[i];
    info.append(el('b', '', m.text), el('span', '', `보상: 선옥 ${D.missionSeonok}`));
    const mark = el('b', 'mark', have >= m.goal ? '완료' : m.yesNo ? '아직' : `${Math.floor(have)}/${m.goal}`);
    if (have >= m.goal) row.classList.add('done');
    row.append(info, mark);
    list.append(row);
  });
  const next = D.attend[s.attend.n % D.attend.length];
  $('dailyNote').textContent = `세 개를 모두 끝내면 혼등 ${D.missionLamps}개${d.bonus ? ' (받음)' : ''}\n출석 ${s.attend.n}번 · 다음 출석 보상: ${next.lamps ? `혼등 ${next.lamps}개` : `선옥 ${next.seonok}`}\n임무와 출석은 새벽 4시에 바뀌어요.`;
  $('dailyClose').onclick = () => { $('daily').hidden = true; onClose(); };
  $('daily').hidden = false;
}

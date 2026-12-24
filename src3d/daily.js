import { BALANCE } from '../src/config/balance.js';
import { missionsOf, challengeOf, weekNumber, skyOfWeek, chosenSky, skyRule } from '../src/systems/daily.js';
import { COMPANIONS } from '../src/data/companions.js';
import { SPELLS } from '../src/data/spells.js';
import { dayKey } from '../src/systems/stats.js';
import { lampMax } from '../src/systems/meta.js';
import { loadSave, writeSave } from './save.js';

// 일일 임무 · 7일 출석 · 오늘의 도전 · 이번 주 천기 (규칙·보상은 2D와 같다: balance_daily.js, 그날의 임무 3개도 2D와 같은 것). 하루는 새벽 4시에 바뀐다.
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
  if (save.daily.day !== day) save.daily = { day, progress: [0, 0, 0], bonus: false, played: false, cleared: false, best: 0 };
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
  if (g.challenge?.day === d.day) { // 오늘의 도전 (보상은 하루 한 번씩)
    const C = D.challenge;
    const win2 = { seonok: d.played ? 0 : C.playSeonok, lamps: win && !d.cleared ? C.clearLamps : 0 };
    d.played = true;
    d.cleared ||= win;
    d.best = Math.max(d.best, g.score);
    if (win2.seonok || win2.lamps) lines.push(`오늘의 도전 · ${give(s, win2)}`);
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

/** 오늘의 도전 (날짜가 같으면 누구나 같은 동료·법술·시드) */
export function todayChallenge() { return challengeOf(dayKey()); }

/** 이번 판의 천기 (이번 주에 켠 사람만. 아니면 null) */
export function activeSky() { return chosenSky(loadSave()) ? skyRule(skyOfWeek()) : null; }

/** 임무·출석·오늘의 도전·천기 화면. onChallenge: 「도전」을 눌렀을 때 */
export function openDaily(onClose, onChallenge) {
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
  // 오늘의 도전
  const ch = todayChallenge();
  const crow = el('div', 'row');
  const cinfo = el('div', 'info');
  cinfo.append(el('b', '', '오늘의 도전'), el('span', '', `${COMPANIONS[ch.comp].name}와(과) 함께 · ${ch.spells.map((k) => SPELLS[k].name).join('·')} ${D.challenge.level}단계`),
    el('span', '', `누구나 같은 판 · 수련과 혼등 부활 없음${d.best ? ` · 오늘 최고 ${d.best}점` : ''}`));
  const go = el('button', '', '도전');
  go.onclick = () => { $('daily').hidden = true; onChallenge(ch); };
  crow.append(cinfo, go);
  // 이번 주 천기
  const sky = skyRule(skyOfWeek());
  const on = chosenSky(s) > 0;
  const srow = el('div', 'row');
  if (on) srow.classList.add('done');
  const sinfo = el('div', 'info');
  sinfo.append(el('b', '', `이번 주 천기 · ${sky.name}`), el('span', '', sky.desc));
  const sw = el('button', '', on ? '끄기' : '켜기');
  sw.onclick = () => { const now = loadSave(); now.skyWeek = on ? 0 : weekNumber(); writeSave(now); openDaily(onClose, onChallenge); };
  srow.append(sinfo, sw);
  list.append(crow, srow);
  const next = D.attend[s.attend.n % D.attend.length];
  $('dailyNote').textContent = `세 개를 모두 끝내면 혼등 ${D.missionLamps}개${d.bonus ? ' (받음)' : ''}\n출석 ${s.attend.n}번 · 다음 출석 보상: ${next.lamps ? `혼등 ${next.lamps}개` : `선옥 ${next.seonok}`}\n임무·출석·도전은 새벽 4시, 천기는 월요일 새벽 4시에 바뀌어요.`;
  $('dailyClose').onclick = () => { $('daily').hidden = true; onClose(); };
  $('daily').hidden = false;
}

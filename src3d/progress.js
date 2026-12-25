import { BALANCE } from '../src/config/balance.js';
import { COMPANIONS } from '../src/data/companions.js';
import { STORY } from '../src/data/story.js';
import { ACHIEVEMENTS } from '../src/data/achievements.js';
import { MEMORIES, REGION_STORY } from '../src/data/memories.js';
import { addBondXp, bondLevel, bondToNext, bondReward } from '../src/systems/bonds.js';
import { loadSave, writeSave } from './save.js';

// 인연 · 업적 (규칙·보상·이야기는 2D와 같다: systems/bonds.js · data/achievements.js · data/story).
//  인연: 함께한 판·부활·봉인으로 경험치 → 단계가 오르면 이야기. 3단계 지원 법술 강화 · 5단계 부활 체력 70% · 7단계 전용 법술 카드
//  기억 조각: 봉인할 때마다 하나 (= 봉인 횟수, 30개까지). 2D와 같은 글.
//  업적: 3D에 없는 것(무한 모드)은 뺀다. 이루는 순간 선옥을 저절로 받는다.
const $ = (id) => document.getElementById(id);
const SKIP = ['endless3'];
export const ACH = ACHIEVEMENTS.filter((a) => !SKIP.includes(a.key));

/** 판이 끝났을 때 → { lines: 결과 화면 줄들, talks: 이어서 볼 이야기들 } */
export function noteProgress(g, win, metBefore, clearsBefore) {
  const s = loadSave();
  const lines = [];
  const talks = [];
  // 기억 조각 (봉인 횟수가 늘었을 때만)
  for (let n = clearsBefore + 1; n <= Math.min(s.clears, MEMORIES.length); n++) {
    talks.push({ title: `기억 조각 ${n}`, lines: [{ who: '되찾은 기억', text: MEMORIES[n - 1] }] });
    lines.push(`기억 조각을 되찾았다 (${n}/${MEMORIES.length})`);
    const r = n / BALANCE.shard.perRegion; // 10개마다 새 지역
    if (REGION_STORY[r] && BALANCE.regions[r]) {
      talks.push({ title: `새 지역 · ${BALANCE.regions[r].name}`, lines: REGION_STORY[r] });
      lines.push(`새 지역 「${BALANCE.regions[r].name}」이(가) 열렸다!`);
    }
  }
  const key = g.companion.key;
  const name = COMPANIONS[key].name;
  // 인연 (만난 동료만. 오늘의 도전·도전장으로 빌린 동료는 만난 뒤부터)
  if (metBefore.includes(key)) {
    const X = BALANCE.bond.xp;
    const xp = X.run + g.revive.used * X.revive + (win ? X.clear : 0);
    const { from, to } = addBondXp(s, key, xp);
    for (let L = from + 1; L <= to; L++) {
      const reward = bondReward(L);
      talks.push({ title: `${name} · 인연 ${L}단계${reward && L !== BALANCE.bond.auraAt ? ` — ${reward}` : ''}`, lines: STORY[key].bond[L] });
    }
    const left = bondToNext(s, key);
    lines.push(to > from ? `${name} 인연 ${to}단계!` : `${name} 인연 +${xp}${left === null ? '' : ` (${to + 1}단계까지 ${left})`}`);
  }
  for (const k of s.met) if (!metBefore.includes(k)) talks.push({ title: `새 동료 · ${COMPANIONS[k].name}`, lines: STORY[k].meet }); // 새로 만난 동료
  // 심마: 열린 가장 높은 단계에서 봉인하면 다음 단계가 열린다
  if (win && g.sima >= s.simaMax && s.simaMax < BALANCE.sima.max) {
    s.simaMax++;
    lines.push(`심마 ${s.simaMax}단계 열림`);
  }
  if (win && clearsBefore === 0) lines.push('「심마」가 열렸다! 더 어렵게 도전할 수 있어요'); // 첫 봉인 (1단계는 저장을 읽을 때 열린다)
  // 업적
  s.totals.kills += g.stats.kills;
  s.totals.elites += g.stats.elites;
  for (const k of g.stats.fusions) if (!s.fused.includes(k)) s.fused.push(k);
  const r = { clear: win, revives: g.revive.used + g.revive.lampUsed, realm: g.realm.index, kills: g.stats.kills, chests: g.stats.chests, score: g.score, sima: g.sima, rule: g.sky.name ? 1 : 0, duelWon: !!g.duel?.beaten };
  const got = ACH.filter((a) => !s.ach.includes(a.key) && a.test(s, r));
  let seonok = 0;
  for (const a of got) { s.ach.push(a.key); seonok += a.seonok; }
  s.seonok += seonok;
  if (got.length) lines.push(`업적 달성: ${got.map((a) => a.name).join(' · ')} · 선옥 +${seonok}`);
  writeSave(s);
  return { lines, talks };
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 이야기를 차례로 보여 준다 */
export function showTalks(talks) {
  const next = () => {
    const t = talks.shift();
    if (!t) { $('talk').hidden = true; return; }
    $('talkTitle').textContent = t.title;
    const list = $('talkList');
    list.replaceChildren();
    for (const l of t.lines) { const p = el('p', l.who === '월영' ? 'me' : ''); p.append(el('b', '', l.who), el('span', '', l.text)); list.append(p); }
    $('talkClose').textContent = talks.length ? '다음' : '닫기';
    $('talk').hidden = false;
    $('talk').scrollTop = 0;
  };
  $('talkClose').onclick = next;
  next();
}

/** 「업적 n/16」 */
export function achLabel() { return `업적 ${loadSave().ach.filter((k) => ACH.some((a) => a.key === k)).length}/${ACH.length}`; }

/** 업적 화면 */
export function openAch() {
  const s = loadSave();
  const list = $('achList');
  list.replaceChildren();
  for (const a of ACH) {
    const row = el('div', 'row');
    const done = s.ach.includes(a.key);
    if (done) row.classList.add('done');
    const info = el('div', 'info');
    info.append(el('b', '', a.name), el('span', '', a.desc));
    row.append(info, el('b', 'mark', done ? '달성' : `선옥 ${a.seonok}`));
    list.append(row);
  }
  $('achClose').onclick = () => { $('ach').hidden = true; };
  $('ach').hidden = false;
  $('ach').scrollTop = 0;
}

/** 「기억 n/30」 */
const memCount = () => Math.min(loadSave().clears, MEMORIES.length);
export function memLabel() { return `기억 ${memCount()}/${MEMORIES.length}`; }

/** 기억 조각 화면: 지역마다 10개씩 */
export function openMem() {
  const n = memCount();
  const per = BALANCE.shard.perRegion;
  const list = $('memList');
  list.replaceChildren(el('p', 'note', `요황을 봉인할 때마다 하나씩 되찾아요. ${per}개마다 새 지역이 열려요.`));
  MEMORIES.forEach((text, i) => {
    if (i % per === 0) list.append(el('h3', '', `${BALANCE.regions[i / per].name}의 기억 ${Math.min(per, Math.max(0, n - i))} / ${per}`));
    const row = el('div', i < n ? 'row done' : 'row');
    row.append(el('b', 'mark', String(i + 1)), el('span', 'info', i < n ? text : '아직 되찾지 못한 기억'));
    list.append(row);
  });
  $('memClose').onclick = () => { $('mem').hidden = true; };
  $('mem').hidden = false;
  $('mem').scrollTop = 0;
}

/** 시작 화면의 동료 설명 뒤에 붙는 인연 글 */
export function bondText(save, key) {
  const left = bondToNext(save, key);
  return `인연 ${bondLevel(save, key)}단계${left === null ? '' : ` (다음까지 ${left})`}`;
}

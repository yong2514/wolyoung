import { BALANCE } from '../config/balance.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { FUSIONS } from '../data/spells.js';
import { lampMax } from './meta.js';
import { missionsOf, today } from './daily.js';
import { dayKey } from './stats.js';

// 임무·출석·오늘의 도전·업적의 진행과 보상. 보상은 끝내는 순간 저절로 받는다 (놓치지 않게)
const D = () => BALANCE.daily;

/** 보상 주기 → 글. 혼등이 가득하면 선옥으로 */
function give(save, { seonok = 0, lamps = 0 }) {
  if (lamps && save.lamps + lamps > lampMax(save)) { seonok += D().lampFullSeonok * lamps; lamps = 0; }
  save.seonok += seonok;
  save.lamps += lamps;
  return [seonok && `선옥 +${seonok}`, lamps && `혼등 +${lamps}`].filter(Boolean).join(' · ');
}

/** 출석 (하루 첫 접속 때 한 번). 이미 했으면 null */
export function attend(save, day = dayKey()) {
  if (save.attend.day >= day) return null; // 날짜를 뒤로 돌려도 두 번 받지 않게
  save.attend.day = day;
  const i = save.attend.n % D().attend.length;
  save.attend.n++;
  return `출석 ${i + 1}일째 · ${give(save, D().attend[i])}`;
}

/** 끝난 판에서 임무·업적이 보는 값 */
function runFacts(sc, kind, score) {
  const st = sc.stats;
  const clear = kind === 'clear';
  return {
    clear, score, kills: st.kills, elites: st.elites, chests: st.chests, summons: st.summons, revives: st.revives,
    bosses: sc.arena.index + (clear ? 1 : 0), place: sc.arena.index + 1, realm: sc.realm.index,
    cards: Object.values(st.cardPicks).reduce((a, n) => a + n, 0), minutes: sc.clock.now / 60000,
    sima: sc.sima, rule: sc.ruleIndex, duelWon: !!sc.duel?.beaten,
  };
}

/** 아직 할 일이 남았나 (메인 화면의 작은 점) */
export function todayLeft(save) {
  const d = today(save);
  return !d.played || missionsOf(d.day).some((m, i) => d.progress[i] < m.goal);
}

/** 새로 이룬 업적 주기 → { names, seonok } */
export function checkAchievements(save, r = null) {
  const got = ACHIEVEMENTS.filter((a) => !save.ach.includes(a.key) && a.test(save, r));
  let seonok = 0;
  for (const a of got) { save.ach.push(a.key); seonok += a.seonok; }
  save.seonok += seonok;
  return { names: got.map((a) => a.name), seonok };
}

export function achievementText({ names, seonok }) {
  return names.length ? `업적 「${names[0]}」${names.length > 1 ? ` 외 ${names.length - 1}개` : ''} · 선옥 +${seonok}` : '';
}

/** 판의 끝 (첫 판 각본은 빼고): 임무·오늘의 도전·업적 → 결과 화면에 보일 줄들 */
export function afterRunProgress(sc, kind, score) {
  if (sc.scripted) return [];
  const save = sc.save;
  const r = runFacts(sc, kind, score);
  const lines = [];
  save.totals.kills += r.kills;
  save.totals.elites += r.elites;
  for (const k of sc.stats.fusions) if (FUSIONS.includes(k) && !save.fused.includes(k)) save.fused.push(k);

  const d = today(save);
  const list = missionsOf(d.day);
  let done = 0;
  list.forEach((m, i) => {
    const before = d.progress[i];
    const now = Math.min(m.goal, m.how === 'sum' ? before + r[m.stat] : Math.max(before, r[m.stat]));
    d.progress[i] = now;
    if (before < m.goal && now >= m.goal) done++;
  });
  if (done) lines.push(`임무 ${done}개 완료 · ${give(save, { seonok: D().missionSeonok * done })}`);
  if (!d.bonus && list.every((m, i) => d.progress[i] >= m.goal)) {
    d.bonus = true;
    lines.push(`오늘의 임무 모두 완료 · ${give(save, { lamps: D().missionLamps })}`);
  }

  if (sc.daily?.day === d.day) { // 오늘의 도전 (보상은 하루 한 번씩)
    const C = D().challenge;
    const win = { seonok: d.played ? 0 : C.playSeonok, lamps: r.clear && !d.cleared ? C.clearLamps : 0 };
    d.played = true;
    d.cleared ||= r.clear;
    d.best = Math.max(d.best, score);
    if (win.seonok || win.lamps) lines.push(`오늘의 도전 · ${give(save, win)}`);
  }
  const ach = achievementText(checkAchievements(save, r));
  if (ach) lines.push(ach);
  return lines;
}

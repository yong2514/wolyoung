import { BALANCE } from '../config/balance.js';
import { COMPANION_KEYS } from '../data/companions.js';
import { toB64, fromB64, hash, writeSave } from './save.js';
import { lampMax } from './meta.js';
import { runScore } from './score.js';
import { PARAMS } from './params.js';

// 친구 도전장 (기획서 10번). 서버 없이 주소 하나에 기록과 그 판의 조건을 담는다.
//  ?d=2.<닉네임>.<점수>.<경지>.<동료>.<지역>.<심마>.<난이도>.<시드>.<천기>.<검증값>  (숫자는 36진수). 1로 시작하는 예전 주소는 천기가 없다
//  정해진 형식만 받고, 검증값이 맞지 않으면 기록 없이 일반 판. 검증값은 주소만 고치는 것을 막는 정도다(서버가 없어 완벽하진 않다)
//  save.nick 닉네임 · save.duels [혼등을 이미 받았거나 내가 만든 도전장의 검증값]
export const NICK_RE = /^[가-힣a-zA-Z0-9]{2,8}$/;
const FORM = /^([12])\.([A-Za-z0-9_-]{2,40})\.([0-9a-z]{1,6})\.(\d)\.(\d)\.(\d)\.([0-9a-z])\.(\d)\.([0-9a-z]{1,7})(?:\.(\d))?\.([0-9a-z]{14})$/;
const b36 = (n) => n.toString(36);
const checkValue = (body) => ['달그림자', '봉인석'].map((salt) => hash(`${salt}|${body}|${salt}`).padStart(7, '0')).join('');

/** d: { nick, score, realm, comp(동료 키), region, sima, diff, seed, rule } → 주소에 넣을 글자 */
export function encodeDuel(d) {
  const body = ['2', toB64(d.nick), b36(d.score), d.realm, COMPANION_KEYS.indexOf(d.comp), d.region, b36(d.sima), d.diff, b36(d.seed), d.rule].join('.');
  return `${body}.${checkValue(body)}`;
}

/** 주소의 글자 → 도전장 (형식·범위·검증값이 하나라도 안 맞으면 null) */
export function decodeDuel(code) {
  const m = FORM.exec(String(code));
  if (!m || checkValue(code.slice(0, -15)) !== m[11] || (m[1] === '2') !== (m[10] !== undefined)) return null;
  let nick;
  try { nick = fromB64(m[2]); } catch { return null; }
  const n = (i) => parseInt(m[i], 36);
  const d = {
    id: m[11], nick, score: n(3), realm: n(4), comp: COMPANION_KEYS[n(5)], region: n(6), sima: n(7), diff: n(8), seed: n(9),
    rule: m[10] === undefined ? 0 : n(10),
  };
  const ok = NICK_RE.test(nick) && BALANCE.realms.list[d.realm] && d.comp && BALANCE.regions[d.region]
    && d.sima <= BALANCE.sima.max && d.diff <= BALANCE.runDifficulty.length && d.seed <= 0xffffffff && d.rule <= BALANCE.sky.length;
  return ok ? d : null;
}

export function duelUrl(code) { return `${location.origin}${location.pathname}?d=${code}`; }

// ── 지금 받은 도전장 (주소를 열었을 때 한 번 읽는다. 「다시 도전」은 같은 도전장, 메인으로 가면 끝) ──
const raw = new URLSearchParams(location.search).get('d');
let current = raw === null ? null : decodeDuel(raw);
let broken = raw !== null && !current;

export function currentDuel() { return current; }
export function hasDuelLink() { return !!current || broken; }
/** 주소가 잘못됐나 (한 번만 알린다) */
export function takeBroken() { const b = broken; broken = false; return b; }

export function leaveDuel() {
  current = null;
  broken = false;
  const u = new URL(location.href);
  if (!u.searchParams.has('d')) return;
  u.searchParams.delete('d');
  history.replaceState(null, '', u);
}

/** 이 도전장으로는 혼등을 더 받지 않게 적어 둔다 (받은 것 · 내가 만든 것) */
export function markDuel(save, id) {
  if (!save.duels.includes(id)) save.duels = [...save.duels, id].slice(-BALANCE.duel.keepIds);
}

/** 매 걸음·판의 끝: 친구 점수를 넘었나. 넘으면 혼등 1개 (같은 도전장은 한 번, 가득이면 다음 기회에) */
export function checkDuel(sc, score = runScore(sc)) {
  const d = sc.duel;
  if (!d || d.beaten || sc.endless || score <= d.score) return;
  d.beaten = true;
  const save = sc.save;
  if (save.duels.includes(d.id)) d.lampText = '';
  else if (save.lamps >= lampMax(save)) d.lampText = '혼등이 이미 가득해요';
  else {
    save.lamps += BALANCE.duel.lamps;
    markDuel(save, d.id);
    d.lampText = `혼등 +${BALANCE.duel.lamps}`;
    if (!PARAMS.debug) writeSave(save);
  }
  sc.hud.banner('기록을 넘었다!', [`${d.nick}님을 이겼어요`, d.lampText].filter(Boolean).join(' · '));
}

/** 결과 화면 한 줄 */
export function duelLine(sc, score) {
  const d = sc.duel;
  if (!d) return null;
  if (d.beaten) return { text: [`${d.nick}님의 기록을 넘었다!`, d.lampText].filter(Boolean).join(' · '), win: true };
  return { text: `${d.nick}님의 기록까지 ${(d.score - score + 1).toLocaleString('ko-KR')}점`, win: false };
}

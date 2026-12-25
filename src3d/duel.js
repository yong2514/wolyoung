import { BALANCE } from '../src/config/balance.js';
import { COMPANION_KEYS } from '../src/data/companions.js';
import { toB64, fromB64, hash } from '../src/systems/save.js';
import { lampMax } from '../src/systems/meta.js';
import { NICK_RE } from '../src/systems/duel.js';
import { askNickname } from '../src/ui/nickname.js';
import { loadSave, writeSave } from './save.js';

// 친구 도전장 (3D): 서버 없이 주소 하나에 내 기록과 그 판의 조건(시드·동료)을 담는다. 친구는 같은 판에서 내 점수를 넘으면 혼등을 받는다.
//  ?c=3.<닉네임>.<점수>.<경지>.<동료>.<시드>.<검증값>  (숫자는 36진수). 2D 월영의 도전장(?d=)과는 다른 주소
//  정해진 형식만 받고, 범위·검증값이 하나라도 안 맞으면 보통 판. 닉네임은 화면에 글자로만 보여 준다.
//  검증값은 주소만 고치는 것을 막는 정도다 (서버가 없어 완벽하진 않다)
const FORM = /^3\.([A-Za-z0-9_-]{2,40})\.([0-9a-z]{1,6})\.([0-4])\.([0-9a-z]{1,2})\.([0-9a-z]{1,7})\.([0-9a-z]{14})$/;
const b36 = (n) => n.toString(36);
const checkValue = (body) => ['달빛입체', '봉인의검'].map((salt) => hash(`${salt}|${body}|${salt}`).padStart(7, '0').slice(-7)).join('');

/** d: { nick, score, realm, comp, region, sima, seed } (동료 칸 = 동료 번호 + 4 × 지역 번호 + 12 × 심마 단계) → 주소에 넣을 글자 */
export function encodeDuel(d) {
  const body = ['3', toB64(d.nick), b36(d.score), d.realm, b36(COMPANION_KEYS.indexOf(d.comp) + 4 * (d.region ?? 0) + 12 * (d.sima ?? 0)), b36(d.seed)].join('.');
  return `${body}.${checkValue(body)}`;
}

/** 주소의 글자 → 도전장 (하나라도 안 맞으면 null) */
export function decodeDuel(code) {
  const m = FORM.exec(String(code));
  if (!m || checkValue(code.slice(0, -15)) !== m[6]) return null;
  let nick;
  try { nick = fromB64(m[1]); } catch { return null; }
  const d = { id: m[6], nick, score: parseInt(m[2], 36), realm: Number(m[3]), comp: COMPANION_KEYS[parseInt(m[4], 36) % 4], region: Math.floor(parseInt(m[4], 36) / 4) % 3, sima: Math.floor(parseInt(m[4], 36) / 12), seed: parseInt(m[5], 36) };
  return NICK_RE.test(nick) && d.comp && d.sima <= 10 && d.seed <= 0xffffffff && d.score <= 1e7 ? d : null;
}

// 지금 받은 도전장 (주소를 열었을 때 한 번 읽는다. 「다시 하기」는 같은 도전장, 「보통 판으로」를 누르면 끝)
const raw = new URLSearchParams(location.search).get('c');
let current = raw === null ? null : decodeDuel(raw);
let broken = raw !== null && !current;

export function currentDuel() { return current; }
/** 주소가 잘못됐나 (한 번만 알린다) */
export function takeBroken() { const b = broken; broken = false; return b; }

export function leaveDuel() {
  current = null;
  const u = new URL(location.href);
  if (!u.searchParams.has('c')) return;
  u.searchParams.delete('c');
  history.replaceState(null, '', u);
}

function mark(save, id) {
  if (!save.duels.includes(id)) save.duels = [...save.duels, id].slice(-BALANCE.duel.keepIds);
}

/** 걸음마다: 친구 점수를 넘었나. 넘으면 혼등 (같은 도전장은 한 번, 내가 만든 도전장은 안 줌) */
export function checkDuel(g) {
  const d = g.duel;
  if (!d || d.beaten || g.score <= d.score) return;
  d.beaten = true;
  d.lampText = '';
  if (g.saved) {
    const s = loadSave();
    if (s.duels.includes(d.id)) d.lampText = '';
    else if (s.lamps >= lampMax(s)) d.lampText = '혼등이 이미 가득해요';
    else { s.lamps += BALANCE.duel.lamps; mark(s, d.id); writeSave(s); d.lampText = `혼등 +${BALANCE.duel.lamps}`; }
  }
  g.hud.banner('기록을 넘었다!', [`${d.nick}님을 이겼어요`, d.lampText].filter(Boolean).join(' · '));
}

/** 결과 화면 한 줄 */
export function duelLine(g) {
  const d = g.duel;
  if (!d) return '';
  return d.beaten ? [`${d.nick}님의 기록을 넘었다!`, d.lampText].filter(Boolean).join(' · ') : `${d.nick}님의 기록까지 ${d.score - g.score + 1}점`;
}

/** 시작 화면 한 줄 */
export function duelIntro() {
  if (current) return `${current.nick}님의 도전장\n같은 판에서 ${current.score}점을 넘어 보세요`;
  return takeBroken() ? '도전장 주소가 잘못됐어요. 보통 판으로 시작해요.' : '';
}

/** 도전장 보내기: 닉네임(처음 한 번) → 주소를 만들어 공유 창 또는 복사. say(글)로 결과를 알린다 */
export function sendDuel(rec, say) {
  const s = loadSave();
  askNickname(s, async (nick) => {
    const now = loadSave();
    now.nick = nick;
    const code = encodeDuel({ ...rec, nick });
    mark(now, code.slice(-14)); // 내가 만든 도전장으로는 혼등을 받지 않는다
    writeSave(now);
    const url = `${location.origin}${location.pathname}?c=${code}`;
    const text = `월영에서 ${rec.score}점! 같은 판에서 내 기록을 넘어 봐`;
    try {
      if (navigator.share) { await navigator.share({ title: '월영 도전장', text, url }); say('도전장을 보냈어요'); return; }
    } catch (e) { if (e?.name === 'AbortError') return; } // 공유 창을 닫음
    try { await navigator.clipboard.writeText(url); say('도전장 주소를 복사했어요. 친구에게 붙여 넣어 보내세요'); } catch { say(url); }
  }, false, '친구에게 보일 이름');
}

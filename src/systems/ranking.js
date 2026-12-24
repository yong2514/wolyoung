import { RANKING } from '../config/online.js';
import { NICK_RE } from './duel.js';
import { weekNumber } from './daily.js';
import { loadSave, writeSave } from './save.js';

// 주간 순위 (기획서 10번): 로그인 없이 닉네임만. 서버 규칙은 supabase/ranking.sql (이상한 점수는 서버가 거른다)
//  save.rank { on 올리기로 했나, week, best 이번 주 최고 기록, sent 서버에 올린 점수 }
const CFG = window.__wolyoungOnline?.ranking ?? RANKING; // 점검(scripts/check_rank.mjs)은 가짜 서버 주소를 넣는다
const isSecret = (k) => {
  if (k.startsWith('sb_secret_')) return true;
  try { return JSON.parse(atob(k.split('.')[1])).role === 'service_role'; } catch { return false; }
};
const READY = /^https:\/\/[a-z0-9.-]+$/.test(CFG.url) && CFG.key.length > 10 && !isSecret(CFG.key);

export function rankingOn() { return READY; }

async function call(path, body) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), CFG.timeoutMs);
  try {
    const r = await fetch(`${CFG.url}/rest/v1/${path}`, {
      method: body ? 'POST' : 'GET', signal: stop.signal, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      headers: { apikey: CFG.key, ...(body ? { 'Content-Type': 'application/json', Prefer: 'return=minimal' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!r.ok) throw new Error(`순위 서버 ${r.status}`);
    const text = await r.text();
    return text ? JSON.parse(text) : null;
  } finally { clearTimeout(timer); }
}

const int = (v, max) => Number.isInteger(v) && v >= 0 && v <= max;

/** 이번 주 순위표. 서버가 준 값도 정해진 모양만 받는다 */
export async function fetchTop() {
  const list = await call(`weekly_top?select=nick,score,realm,clear,sima&limit=${CFG.rows}`);
  return (Array.isArray(list) ? list : []).filter((r) => r && NICK_RE.test(r.nick) && int(r.score, 1e7) && int(r.realm, 4) && int(r.sima, 10)).slice(0, CFG.rows)
    .map((r) => ({ nick: r.nick, score: r.score, realm: r.realm, sima: r.sima, clear: r.clear === true }));
}

/** 이 점수면 이번 주 몇 위 */
export async function fetchRank(score) {
  const n = await call(`rpc/weekly_rank?p_score=${Math.floor(score)}`);
  return int(n, 1e9) ? n : null;
}

/** 기록 하나 올리기 (3D 월영 src3d/rank.js도 쓴다) */
export async function postScore(nick, rec) { await call('scores', { nick, ...rec }); }

/** 저장의 이번 주 칸. 주가 바뀌었으면 새로 (올리기 선택은 그대로) */
export function rankWeek(save) {
  const week = weekNumber();
  if (save.rank.week !== week) save.rank = { on: save.rank.on, week, best: null, sent: 0 };
  return save.rank;
}

/** 판의 끝: 이번 주 최고면 적어 두고, 올리기로 한 사람이면 서버에 보낸다 (안 되면 다음에 다시) */
export function noteRank(save, rec) {
  if (!READY) return;
  const r = rankWeek(save);
  if (!r.best || rec.score > r.best.score) r.best = rec;
  if (r.on) sendBest(save).catch(() => {});
}

/** 이번 주 최고 기록을 올린다. 보낼 것이 없으면 false */
export async function sendBest(save) {
  const r = rankWeek(save);
  if (!r.best || r.best.score <= r.sent || !NICK_RE.test(save.nick)) return false;
  const { week, best } = r;
  await postScore(save.nick, best);
  const done = (s) => { if (s.rank.week === week) s.rank.sent = Math.max(s.rank.sent, best.score); };
  done(save);
  const now = loadSave(); // 기다리는 동안 저장이 바뀌었을 수 있다 → 새로 읽어 그 칸만
  done(now);
  writeSave(now);
  return true;
}

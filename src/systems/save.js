// 기기에 저장 (localStorage). 저장 데이터에는 버전 번호(v)가 있고, 구조가 바뀌면 옛 저장을 새 구조로 옮긴다(migrate).
// 저장 코드: 다른 브라우저·폰으로 옮길 때 쓰는 글자 묶음 (WY2.<내용>.<검사값>). 정해진 형식만 받는다.
//
// v2 구조
//  runs 시작한 판 수 · firstRunDone 첫 판 각본을 봤나 · bonds { 동료: 인연 단계 } · records 점수 순위표
//  seonok 선옥 · lamps 혼등 · upgrades { 수련: 단계 } · settings { sound, music, vibration, shake, leftHand }
//  stats 개발자 통계 (systems/stats.js)
//  region 고른 지역 · sima 고른 심마 · simaMax 열린 심마 · endlessBest 무한 모드 최고 기록(초) (6b). 기억 조각 = clears
//  nick 닉네임(첫 공유 때) · duels [혼등을 받았거나 내가 만든 도전장] (7, systems/duel.js)
//  attend { n 모두 며칠, day 마지막 날 } · daily 오늘 칸(systems/daily.js today) · skyWeek 천기를 켠 주 (8)
//  ach [이룬 업적] · totals { kills, elites } 모두 합친 수 · fused [완성해 본 합일] (8)
//  installSeen 홈 화면 안내를 봤나 (9) · rank 주간 순위 (10, systems/ranking.js)
//  companion 고른 동료 · bondXp { 동료: 인연 경험치 } · clears 봉인 성공 횟수 · met [만난 동료] · greetDay 오늘 인사를 했나 (6a)
import { BALANCE } from '../config/balance.js';
import { COMPANION_KEYS } from '../data/companions.js';

const KEY = 'wolyoung.save';
const VERSION = 2;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function defaultSave() {
  return {
    v: VERSION,
    runs: 0,
    firstRunDone: false,
    bonds: { seoha: 1 },
    records: [],
    seonok: 0,
    lamps: 0,
    upgrades: {},
    settings: { sound: true, music: true, vibration: true, shake: true, leftHand: false },
    stats: {},
    companion: 'seoha',
    bondXp: { seoha: 0 },
    clears: 0,
    met: ['seoha'],
    greetDay: '',
    region: 0,
    sima: 0,
    simaMax: 0,
    endlessBest: 0,
    nick: '',
    duels: [],
    attend: { n: 0, day: '' },
    daily: { day: '', progress: [0, 0, 0], bonus: false, best: 0, played: false, cleared: false },
    skyWeek: 0,
    ach: [],
    totals: { kills: 0, elites: 0 },
    fused: [],
    installSeen: false,
    rank: { on: false, week: 0, best: null, sent: 0 },
  };
}

/** 옛 저장 → 새 구조 (v1 → v2: 재화·수련·설정·통계가 생김) */
export function migrate(s) {
  if (!s || typeof s !== 'object' || typeof s.v !== 'number') return null;
  const d = defaultSave();
  let out = s;
  if (out.v === 1) out = { ...out, v: 2 };
  if (out.v !== VERSION) return null; // 모르는 버전 (더 새 판의 저장 등)
  // 정해진 형식만 받는다 (저장 코드는 남이 만든 글자일 수 있다): 숫자는 범위 안 정수, 글자는 짧은 정해진 모양
  const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
  const num = (v, max = 1e9) => (Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);
  const str = (v, re) => (typeof v === 'string' && re.test(v) ? v : '');
  const map = (o, keyRe, max) => {
    const r = {};
    for (const [k, v] of Object.entries(obj(o)).slice(0, 100)) if (keyRe.test(k)) r[k] = num(v, max);
    return r;
  };
  const st = obj(out.stats);
  const stats = {};
  for (const [k, v] of Object.entries(st)) if (/^[a-zA-Z]{1,20}$/.test(k) && typeof v === 'number') stats[k] = num(v);
  stats.deathsByPlace = map(st.deathsByPlace, /^\d{1,2}$/);
  stats.cards = map(st.cards, /^[a-zA-Z]{1,20}$/);
  stats.perDay = map(st.perDay, /^\d{4}-\d{2}-\d{2}$/);
  stats.visits = (Array.isArray(st.visits) ? st.visits : []).filter((x) => str(x, /^\d{4}-\d{2}-\d{2}$/)).slice(-60);
  stats.screen = str(st.screen, /^\d{1,5}x\d{1,5}$/);
  stats.firstRunDone = st.firstRunDone === true;
  stats.companions = map(st.companions, /^[a-z]{1,12}$/);
  const known = (o, max) => Object.fromEntries(COMPANION_KEYS.filter((k) => k in obj(o)).map((k) => [k, num(o[k], max)]));
  const bonds = { ...d.bonds, ...known(out.bonds, 10) };
  for (const k of Object.keys(bonds)) bonds[k] = Math.max(1, bonds[k]);
  const records = (Array.isArray(out.records) ? out.records : []).slice(0, 20).filter((r) => r && typeof r === 'object').map((r) => ({
    score: num(r.score), date: str(r.date, /^\d{2}\.\d{2}$/), realm: str(r.realm, /^[가-힣]{1,4}$/),
    kills: num(r.kills), sec: num(r.sec), clear: r.clear === true,
  })).sort((a, b) => b.score - a.score);
  const daily = obj(out.daily);
  const words = (a, max) => [...new Set((Array.isArray(a) ? a : []).filter((x) => str(x, /^[a-zA-Z0-9]{1,20}$/)))].slice(0, max);
  const settings = {};
  for (const k of Object.keys(d.settings)) settings[k] = typeof obj(out.settings)[k] === 'boolean' ? out.settings[k] : d.settings[k];
  return {
    v: VERSION,
    runs: num(out.runs),
    firstRunDone: out.firstRunDone === true,
    bonds,
    records,
    seonok: num(out.seonok),
    lamps: num(out.lamps, 10),
    upgrades: Object.fromEntries(Object.entries(BALANCE.meta.upgrades).map(([k, u]) => [k, num(obj(out.upgrades)[k], u.max)])),
    settings,
    stats,
    companion: COMPANION_KEYS.includes(out.companion) ? out.companion : 'seoha',
    bondXp: { ...d.bondXp, ...known(out.bondXp, 1000) },
    clears: num(out.clears ?? stats.clears, 10000),
    met: ['seoha', ...COMPANION_KEYS.filter((k) => k !== 'seoha' && Array.isArray(out.met) && out.met.includes(k))],
    greetDay: str(out.greetDay, /^\d{4}-\d{2}-\d{2}$/),
    region: num(out.region, BALANCE.regions.length - 1),
    sima: num(out.sima, BALANCE.sima.max),
    simaMax: num(out.simaMax ?? (out.clears > 0 ? 1 : 0), BALANCE.sima.max), // 6b 전에 클리어했으면 1단계부터
    endlessBest: num(out.endlessBest, 1e6),
    nick: str(out.nick, /^[가-힣a-zA-Z0-9]{2,8}$/),
    duels: (Array.isArray(out.duels) ? out.duels : []).filter((x) => str(x, /^[0-9a-z]{14}$/)).slice(-BALANCE.duel.keepIds),
    attend: { n: num(obj(out.attend).n, 100000), day: str(obj(out.attend).day, DAY_RE) },
    daily: {
      day: str(daily.day, DAY_RE),
      progress: [0, 1, 2].map((i) => (Number.isFinite(daily.progress?.[i]) ? Math.min(1e7, Math.max(0, daily.progress[i])) : 0)), // 소수도 있다 (분)
      bonus: daily.bonus === true, best: num(daily.best), played: daily.played === true, cleared: daily.cleared === true,
    },
    skyWeek: num(out.skyWeek, 1e5),
    ach: words(out.ach, 60),
    totals: { kills: num(obj(out.totals).kills), elites: num(obj(out.totals).elites) },
    fused: words(out.fused, 20),
    installSeen: out.installSeen === true,
    rank: rankOf(obj(out.rank), num),
  };
}

/** 주간 순위 칸: 정해진 모양만 */
function rankOf(r, num) {
  const b = r.best;
  const best = b && typeof b === 'object' && num(b.score) > 0
    ? { score: num(b.score, 1e7), realm: num(b.realm, 4), kills: num(b.kills, 1e6), sec: num(b.sec, 1e5), clear: b.clear === true, sima: num(b.sima, 10) } : null;
  return { on: r.on === true, week: num(r.week, 1e5), best, sent: num(r.sent, 1e7) };
}

export function loadSave() {
  try {
    const s = migrate(JSON.parse(localStorage.getItem(KEY)));
    if (s) return s;
  } catch { /* 저장이 깨졌으면 새로 */ }
  return defaultSave();
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장 못 해도 게임은 계속 */ }
}

export function resetSave() {
  try { localStorage.removeItem(KEY); } catch { /* 무시 */ }
}

// ── 저장 코드 ──
export function hash(str) { // 글자가 바뀌었는지 알아보는 간단한 검사값 (FNV-1a)
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h.toString(36);
}

export function toB64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64(b) {
  const s = atob(b.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)));
}

/** 지금 저장 → 저장 코드 */
export function exportCode(s) {
  const body = toB64(JSON.stringify(s));
  return `WY${VERSION}.${body}.${hash(body)}`;
}

/** 저장 코드 → 저장 (형식·검사값이 맞지 않으면 null) */
export function importCode(code) {
  const m = /^WY(\d+)\.([A-Za-z0-9_-]+)\.([a-z0-9]+)$/.exec(String(code).trim());
  if (!m || hash(m[2]) !== m[3]) return null;
  try { return migrate(JSON.parse(fromB64(m[2]))); } catch { return null; }
}

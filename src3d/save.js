import { BALANCE } from '../src/config/balance.js';
import { COMPANION_KEYS } from '../src/data/companions.js';
import { lampMax } from '../src/systems/meta.js';

// 저장 (3D 월영 전용, 이 기기 안에만): 최고 점수 · 요황을 봉인한 횟수 · 한 판 수 · 선옥 · 수련 단계 · 고른 동료 · 소리 켬/끔 · 혼등 · 이 기기 순위(높은 점수 10개) · 오늘의 임무 · 출석 · 닉네임과 주간 순위 · 도전장 · 오늘의 도전 · 천기 · 인연 · 업적. 2D 월영의 저장과는 따로 둔다.
const KEY = 'wolyoung3d.v1';
const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0); // 저장된 값은 믿지 않고 형식을 본다
/** 수련 종류 (2D와 같다) */
export const TRAIN_KEYS = ['hp', 'atk', 'magnet', 'start', 'lamps', 'duration'];
const KEEP = BALANCE.score.keepRecords;
const NICK = /^[가-힣a-zA-Z0-9]{2,8}$/;
const best = (b) => (b && typeof b === 'object' && num(b.score) > 0 ? { score: num(b.score), realm: Math.min(4, num(b.realm)), kills: num(b.kills), sec: Math.min(1800, Math.max(1, num(b.sec))), clear: b.clear === true, sima: 0 } : null);
const words = (a) => (Array.isArray(a) ? a : []).filter((v) => typeof v === 'string' && /^[a-zA-Z0-9]{1,20}$/.test(v)).slice(0, 40);
const date = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '');
const record = (r) => ({ score: num(r?.score), sec: num(r?.sec), place: Math.min(3, num(r?.place)), win: r?.win === true });

export function loadSave() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* 깨진 저장: 처음부터 */ }
  const upgrades = {};
  for (const k of TRAIN_KEYS) upgrades[k] = Math.min(BALANCE.meta.upgrades[k].max, num(o?.upgrades?.[k]));
  const records = (Array.isArray(o?.records) ? o.records : []).slice(0, KEEP).map(record).filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  const s = { best: num(o?.best), clears: num(o?.clears), runs: num(o?.runs), seonok: num(o?.seonok), upgrades, companion: COMPANION_KEYS.includes(o?.companion) ? o.companion : 'seoha', sound: o?.sound !== false, lamps: 0, records,
    daily: { day: date(o?.daily?.day), progress: [0, 1, 2].map((i) => Math.max(0, Number(o?.daily?.progress?.[i]) || 0)), bonus: o?.daily?.bonus === true,
      played: o?.daily?.played === true, cleared: o?.daily?.cleared === true, best: num(o?.daily?.best) }, // + 오늘의 도전: 했나 · 봉인했나 · 최고 점수
    endlessBest: Math.min(1e6, num(o?.endlessBest)), // 무한 모드 최고 기록(초)
    skyWeek: num(o?.skyWeek), // 천기를 켠 주 // 오늘의 임무
    attend: { day: date(o?.attend?.day), n: num(o?.attend?.n) }, // 출석
    bonds: Object.fromEntries(COMPANION_KEYS.map((k) => [k, Math.min(BALANCE.bond.maxLevel, Math.max(1, num(o?.bonds?.[k])))])), // 인연 단계
    bondXp: Object.fromEntries(COMPANION_KEYS.map((k) => [k, num(o?.bondXp?.[k])])),
    sima: Math.min(BALANCE.sima.max, num(o?.sima)), // 고른 심마 단계
    simaMax: Math.min(BALANCE.sima.max, Math.max(num(o?.simaMax), num(o?.clears) >= 1 ? 1 : 0)), // 열린 심마 단계 (한 번 봉인하면 1단계)
    region: Math.min(BALANCE.regions.length - 1, num(o?.region)), // 고른 지역 (열리지 않았으면 판을 시작할 때 요괴 숲)
    met: COMPANION_KEYS.filter((k) => num(o?.clears) >= BALANCE.companion.unlockClears[k]), // 만난 동료 (봉인 횟수로 정해진다)
    totals: { kills: num(o?.totals?.kills), elites: num(o?.totals?.elites) }, // 업적용 합계
    fused: words(o?.fused), ach: words(o?.ach), // 완성해 본 합일 · 이룬 업적
    duels: (Array.isArray(o?.duels) ? o.duels : []).filter((v) => typeof v === 'string' && /^[0-9a-z]{14}$/.test(v)).slice(-BALANCE.duel.keepIds), // 혼등을 받았거나 내가 만든 도전장
    nick: typeof o?.nick === 'string' && NICK.test(o.nick) ? o.nick : '', // 순위에 보일 이름
    rank: { on: o?.rank?.on === true, week: num(o?.rank?.week), best: best(o?.rank?.best), sent: num(o?.rank?.sent) } }; // 주간 순위: 올리기로 했나 · 이번 주 최고 · 올린 점수
  s.lamps = Math.min(lampMax(s), num(o?.lamps));
  return s;
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장할 수 없는 기기: 이번만 보여 준다 */ }
}

/** 한 판의 결과를 적는다 → 저장 + { isBest, gained(선옥), lampGain(혼등), rank(이번 판 순위. 10위 밖이면 0) } */
export function recordRun(score, win, seonok, sec, place) {
  const s = loadSave();
  const isBest = score > s.best;
  const mine = record({ score, sec, place, win });
  const records = [...s.records, mine].sort((a, b) => b.score - a.score).slice(0, KEEP);
  const next = { ...s, best: Math.max(s.best, num(score)), clears: s.clears + (win ? 1 : 0), runs: s.runs + 1, seonok: s.seonok + num(seonok), records };
  next.lamps = win ? Math.min(lampMax(next), s.lamps + BALANCE.meta.lamp.perClear) : s.lamps; // 요황을 봉인하면 혼등 (가질 수 있는 수까지)
  writeSave(next);
  return { ...next, isBest, gained: num(seonok), lampGain: next.lamps - s.lamps, rank: records.indexOf(mine) + 1 };
}

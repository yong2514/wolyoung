import { BALANCE } from '../src/config/balance.js';
import { COMPANION_KEYS } from '../src/data/companions.js';

// 저장 (3D 월영 전용, 이 기기 안에만): 최고 점수 · 요황을 봉인한 횟수 · 한 판 수 · 선옥 · 수련 단계 · 고른 동료 · 소리 켬/끔. 2D 월영의 저장과는 따로 둔다.
const KEY = 'wolyoung3d.v1';
const num = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0); // 저장된 값은 믿지 않고 형식을 본다
/** 3D에서 하는 수련 (혼등 등잔은 혼등이 들어온 뒤에) */
export const TRAIN_KEYS = ['hp', 'atk', 'magnet', 'start', 'duration'];

export function loadSave() {
  let o = null;
  try { o = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { /* 깨진 저장: 처음부터 */ }
  const upgrades = {};
  for (const k of TRAIN_KEYS) upgrades[k] = Math.min(BALANCE.meta.upgrades[k].max, num(o?.upgrades?.[k]));
  return { best: num(o?.best), clears: num(o?.clears), runs: num(o?.runs), seonok: num(o?.seonok), upgrades, companion: COMPANION_KEYS.includes(o?.companion) ? o.companion : 'seoha', sound: o?.sound !== false };
}

export function writeSave(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* 저장할 수 없는 기기: 이번만 보여 준다 */ }
}

/** 한 판의 결과를 적는다 → 저장 + { isBest, gained } */
export function recordRun(score, win, seonok) {
  const s = loadSave();
  const isBest = score > s.best;
  const next = { ...s, best: Math.max(s.best, num(score)), clears: s.clears + (win ? 1 : 0), runs: s.runs + 1, seonok: s.seonok + num(seonok) };
  writeSave(next);
  return { ...next, isBest, gained: num(seonok) };
}

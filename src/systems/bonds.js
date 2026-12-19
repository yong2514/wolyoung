import { BALANCE } from '../config/balance.js';
import { COMPANIONS, COMPANION_KEYS } from '../data/companions.js';
import { STORY } from '../data/story.js';
import { PARAMS } from './params.js';

// 인연 (기획서 4번): 동료마다 단계 1~10과 누적 경험치. 새 동료 만나기(봉인 성공 횟수, 사용자 결정)
//  save.bonds { 동료: 단계 } · save.bondXp { 동료: 경험치 } · save.clears 봉인 성공 횟수 · save.met [만난 동료] · save.companion 고른 동료
const B = () => BALANCE.bond;

export function bondLevel(save, key) { return save.bonds[key] ?? 1; }

function levelForXp(xp) {
  let L = 1;
  while (L < B().maxLevel && xp >= B().need[L + 1]) L++;
  return L;
}

/** 경험치 더하기 → { from, to } (단계가 오르지 않았으면 from === to) */
export function addBondXp(save, key, xp) {
  const from = bondLevel(save, key);
  save.bondXp[key] = (save.bondXp[key] ?? 0) + xp;
  save.bonds[key] = Math.max(from, levelForXp(save.bondXp[key]));
  return { from, to: save.bonds[key] };
}

/** 단계를 직접 정하기 (첫 판 각본·디버그): 경험치도 그 단계의 시작으로 */
export function setBondLevel(save, key, L) {
  L = Math.max(1, Math.min(B().maxLevel, L));
  save.bonds[key] = L;
  save.bondXp[key] = B().need[L];
}

/** 다음 단계까지 남은 경험치 (최고 단계면 null) */
export function bondToNext(save, key) {
  const L = bondLevel(save, key);
  if (L >= B().maxLevel) return null;
  return B().need[L + 1] - (save.bondXp[key] ?? 0);
}

/** 이 단계에서 받는 보상 글 (없으면 '') */
export function bondReward(L) {
  const b = B();
  if (L === b.skillBoostAt) return '지원 법술 강화';
  if (L === b.reviveHpAt) return `인연 부활 체력 ${Math.round(b.reviveHpRatio * 100)}%`;
  if (L === b.soloCardAt) return '전용 법술 카드';
  if (L === b.auraAt) return '마지막 이야기 · 전용 기운 색';
  return '';
}

/** 다음 보상이 있는 단계 */
export function nextRewardLevel(save, key) {
  for (let L = bondLevel(save, key) + 1; L <= B().maxLevel; L++) if (bondReward(L)) return L;
  return null;
}

export function isUnlocked(save, key) { return save.clears >= BALANCE.companion.unlockClears[key]; }

/** 고른 동료 (만나지 않았으면 서하) */
export function chosenCompanion(save) {
  const k = save.companion;
  return COMPANIONS[k] && isUnlocked(save, k) ? k : 'seoha';
}

/** 판이 끝난 뒤: 인연 경험치 · 새로 만난 동료 → 이어서 볼 대화 목록과 결과 화면 한 줄 */
export function afterRun(sc, kind) {
  const save = sc.save;
  const key = sc.companion.key;
  const dialogs = [];
  if (sc.scripted) { // 첫 판 각본: 서하 인연 2단계 대화 (기획서 3번)
    if (bondLevel(save, 'seoha') < 2) setBondLevel(save, 'seoha', 2);
    dialogs.push(bondDialog('seoha', 2));
    return { dialogs, line: '서하 인연 2단계!' };
  }
  if (!save.firstRunDone && !PARAMS.debug) return { dialogs, line: '' }; // 첫 판 전에 도전장으로 온 사람: 이야기는 첫 판부터
  const met = save.met.includes(key) || isUnlocked(save, key); // 도전장·오늘의 도전으로 빌린 동료는 만난 뒤부터 인연이 쌓인다
  const X = B().xp;
  const xp = X.run + sc.stats.revives * X.revive + (kind === 'clear' ? X.clear : 0);
  const { from, to } = met ? addBondXp(save, key, xp) : { from: 1, to: 1 };
  for (let L = from + 1; L <= to; L++) dialogs.push(bondDialog(key, L));
  if (kind === 'clear') save.clears++;
  for (const k of COMPANION_KEYS) { // 새로 만난 동료
    if (save.met.includes(k) || !isUnlocked(save, k)) continue;
    save.met.push(k);
    dialogs.push({ companion: k, title: `새 동료 · ${COMPANIONS[k].name}`, lines: STORY[k].meet });
  }
  const name = COMPANIONS[key].name;
  const left = bondToNext(save, key);
  const line = !met ? '' : to > from ? `${name} 인연 ${to}단계!` : `${name} 인연 +${xp}` + (left === null ? '' : ` (${to + 1}단계까지 ${left})`);
  return { dialogs, line };
}

function bondDialog(key, L) {
  const reward = bondReward(L);
  return { companion: key, title: `${COMPANIONS[key].name} · 인연 ${L}단계${reward ? ` — ${reward}` : ''}`, lines: STORY[key].bond[L] };
}

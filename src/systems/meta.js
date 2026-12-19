import { BALANCE } from '../config/balance.js';

// 판 밖 성장 (기획서 9번): 수련 단계·비용, 판이 끝났을 때 받는 재화(선옥·혼등), 판을 시작할 때 수련 효과 적용
const U = () => BALANCE.meta.upgrades;

export const UPGRADE_KEYS = Object.keys(BALANCE.meta.upgrades);

export function upgradeLevel(save, key) { return save.upgrades[key] ?? 0; }

/** 다음 단계 비용: base × growth^단계 를 5 단위로 반올림 (최대면 null) */
export function upgradeCost(save, key) {
  const u = U()[key];
  const L = upgradeLevel(save, key);
  if (L >= u.max) return null;
  return Math.round((u.base * u.growth ** L) / 5) * 5;
}

/** 수련 하나 사기. 샀으면 true (저장은 부르는 쪽) */
export function buyUpgrade(save, key) {
  const cost = upgradeCost(save, key);
  if (cost === null || save.seonok < cost) return false;
  save.seonok -= cost;
  save.upgrades[key] = upgradeLevel(save, key) + 1;
  return true;
}

/** 이 단계에서의 효과 글 ('+20' 등) */
export function upgradeText(save, key, L = upgradeLevel(save, key)) {
  const u = U()[key];
  return u.fmt(key === 'start' ? L : +(L * u.per).toFixed(2));
}

/** 가질 수 있는 혼등 최대 수 */
export function lampMax(save) {
  return BALANCE.meta.lamp.baseMax + upgradeLevel(save, 'lamps') * U().lamps.per;
}

/** 판이 끝났을 때 받는 재화. kind: clear · seal · dead */
export function runRewards(sc, kind) {
  const S = BALANCE.meta.seonok;
  if (sc.scripted) return { seonok: S.firstRun, lamps: 0 }; // 첫 판은 딱 정해진 만큼 (가장 싼 수련 1개)
  const placesCleared = sc.arena.index + (kind === 'clear' ? 1 : 0);
  const base = Math.floor(sc.clock.now / 1000 / S.perSeconds)
    + Math.floor(sc.stats.kills / S.perKills)
    + placesCleared * S.perPlace
    + (kind === 'clear' ? S.clear : 0);
  const seonok = Math.round(base * sc.mults.seonok) + (sc.stats.seonok ?? 0); // 지역·심마 배율 + 보물상자에서 나온 선옥
  return { seonok, lamps: kind === 'clear' ? BALANCE.meta.lamp.perClear : 0 };
}

/** 받은 재화를 저장에 더한다 (혼등은 최대 수까지). 실제로 더한 혼등 수를 돌려준다 */
export function addRewards(save, r) {
  save.seonok += r.seonok;
  const before = save.lamps;
  save.lamps = Math.max(before, Math.min(lampMax(save), save.lamps + r.lamps));
  return save.lamps - before;
}

/** 가장 가까운 다음 목표 한 줄 (결과 화면·메인 화면) */
export function nextGoal(save) {
  let best = null;
  for (const key of UPGRADE_KEYS) {
    const cost = upgradeCost(save, key);
    if (cost === null) continue;
    const need = cost - save.seonok;
    if (!best || need < best.need) best = { key, need };
  }
  if (!best) return '수련을 모두 마쳤다!';
  const name = U()[best.key].name;
  return best.need <= 0 ? `「수련」에서 ${name} 수련을 할 수 있어요!` : `선옥 ${best.need}개 더 모으면 ${name} 수련`;
}

/** 판을 시작할 때 수련 효과 적용 (첫 판 각본은 빼고) */
export function applyUpgrades(sc) {
  if (sc.scripted || sc.daily) return; // 오늘의 도전은 모두 같은 조건
  const s = sc.save;
  const u = U();
  const p = sc.player;
  p.metaHp = upgradeLevel(s, 'hp') * u.hp.per;
  sc.book.damageMult *= 1 + upgradeLevel(s, 'atk') * u.atk.per;
  sc.metaMagnet = 1 + upgradeLevel(s, 'magnet') * u.magnet.per;
  sc.book.effectBonusMs = upgradeLevel(s, 'duration') * u.duration.per * 1000;
  const start = upgradeLevel(s, 'start');
  if (start >= 1) sc.book.learn('thunder', 1);
  if (start >= 2) sc.book.learn('flyingSword', 2);
  if (start >= 3) sc.book.learn('lotus', 1);
  sc.book.applySupports();
  p.hp = p.maxHp;
}

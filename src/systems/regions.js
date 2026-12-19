import { BALANCE } from '../config/balance.js';
import { REGION_STORY } from '../data/memories.js';
import { chosenCompanion } from './bonds.js';

// 지역·기억 조각·심마 (기획서 7·9번)
//  기억 조각 = 봉인 성공 횟수(save.clears). 10개마다 다음 지역
//  save.region 고른 지역 번호 · save.sima 고른 심마 단계 · save.simaMax 열린 심마 단계
const R = () => BALANCE.regions;

export function shardCount(save) { return Math.min(save.clears, R().length * BALANCE.shard.perRegion); }

/** 지역 i를 여는 데 필요한 기억 조각 */
export function shardsNeeded(i) { return i * BALANCE.shard.perRegion; }

export function regionOpen(save, i) { return save.clears >= shardsNeeded(i); }

/** 고른 지역 번호 (열리지 않았으면 처음 지역) */
export function chosenRegion(save) { return R()[save.region] && regionOpen(save, save.region) ? save.region : 0; }

export function chosenSima(save) { return Math.min(save.sima, save.simaMax, BALANCE.sima.max); }

/** 지역의 네 장소 (요괴 숲은 balance_arena.js의 것) */
export function regionPlaces(region) { return region.places ?? BALANCE.arena.places; }

/** 다음 지역까지: '기억 조각 3 / 10' */
export function shardText(save) {
  const n = shardCount(save);
  const per = BALANCE.shard.perRegion;
  const goal = Math.min(R().length * per, (Math.floor(n / per) + 1) * per);
  return `기억 조각 ${n} / ${goal}`;
}

/** 이 판의 배율: 요괴 체력·공격력·수, 점수, 선옥 */
export function runMults(region, sima) {
  const S = BALANCE.sima;
  return {
    hp: region.enemyHp * (1 + S.enemyHp * sima),
    damage: region.enemyDamage * (1 + S.enemyDamage * sima),
    count: 1 + S.enemyCount * sima,
    score: 1 + S.score * sima,
    seonok: region.seonok * (1 + S.seonok * sima),
  };
}

/** 봉인 성공 (save.clears를 올린 뒤): 새 지역·다음 심마 → { dialogs, line } */
export function afterClear(save, sima) {
  const dialogs = [];
  const parts = [];
  const n = save.clears;
  if (n <= R().length * BALANCE.shard.perRegion) parts.push(`기억 조각 +1 (${n}개)`);
  if (sima >= save.simaMax && save.simaMax < BALANCE.sima.max) {
    save.simaMax++;
    parts.push(`심마 ${save.simaMax}단계 열림`);
  }
  const i = R().findIndex((_, k) => k > 0 && shardsNeeded(k) === n);
  if (i > 0) dialogs.push({ companion: chosenCompanion(save), title: `새 지역 · ${R()[i].name}`, lines: REGION_STORY[i] });
  return { dialogs, line: parts.join('  ·  ') };
}

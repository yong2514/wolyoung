// 동료 대사와 이야기 (오리지널). 동료마다 말투가 뚜렷하게 다르다 → data/story/<동료>.js
// 서하: 짧고 단호한 반말 · 운결: 장난스러운 반말 · 청란: 다정한 존댓말 · 묵진: 아주 짧은 하오체
// 죄책감을 주는 말("왜 안 왔어" 등)은 쓰지 않는다.
//  동료마다: summon{come,more} · revive[3구간][5] · greet[3구간][3] · meet(처음 만날 때) · bond{2~10: 대화 3~5줄}
import { SEOHA_STORY } from './story/seoha.js';
import { UNGYEOL_STORY } from './story/ungyeol.js';
import { CHEONGRAN_STORY } from './story/cheongran.js';
import { MUKJIN_STORY } from './story/mukjin.js';

export const STORY = {
  seoha: SEOHA_STORY,
  ungyeol: UNGYEOL_STORY,
  cheongran: CHEONGRAN_STORY,
  mukjin: MUKJIN_STORY,
};

/** 인연 단계(1~10) → 대사 구간 0·1·2 */
export function bondTier(bond) { return bond >= 7 ? 2 : bond >= 4 ? 1 : 0; }

/** 인연 부활 대사 (게임 난수로 하나) */
export function reviveLine(key, bond, rng) {
  const lines = STORY[key].revive[bondTier(bond)];
  return lines[Math.floor(rng.next() * lines.length)];
}

/** 하루 첫 인사 (날짜 번호로 고름 → 같은 날은 같은 인사) */
export function greetLine(key, bond, dayNum) {
  const lines = STORY[key].greet[bondTier(bond)];
  return lines[dayNum % lines.length];
}

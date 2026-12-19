import { BALANCE } from '../config/balance.js';
import { COMPANION_KEYS } from '../data/companions.js';

// 주소 뒤 값(?debug=1 등) 읽기. 숫자는 정해진 형식(숫자만, 범위 안)만 받는다.
const q = new URLSearchParams(location.search);

function int(key, def, min, max) {
  const v = q.get(key);
  if (v === null || !/^\d{1,10}$/.test(v)) return def;
  return Math.min(max, Math.max(min, Number(v)));
}

const debug = q.get('debug') === '1';
const auto = debug && q.get('auto') === '1';

export const PARAMS = {
  debug,
  auto,                                          // 자동 플레이
  god: debug && q.get('god') === '1',            // 처음부터 무적
  speed: auto ? int('speed', 4, 1, 8) : 1,       // 자동 플레이 배속
  seed: q.has('seed') ? int('seed', 1, 0, 4294967295) : null,
  fill: debug ? int('fill', 0, 0, 300) : 0,      // 요괴를 이 수만큼 유지 (성능 시험)
  fusions: debug && q.get('fusions') === '1',    // 합일 4종을 처음부터 가짐 (점검용)
  first: debug && q.get('first') === '1',        // 첫 판 각본으로 시험 (저장은 안 바꿈)
  still: auto && q.get('still') === '1',         // 자동 플레이가 가만히 서 있기 (첫 판 점검: 죽지 않고 보스까지)
  autoMax: int('autoMax', BALANCE.run.autoMaxSec, 5, 600),
  comp: debug && COMPANION_KEYS.includes(q.get('comp')) ? q.get('comp') : null, // 이 동료로 시험
  summon: debug && q.get('summon') === '1',      // 동료가 처음부터 끝까지 함께 (점검용)
  region: debug ? int('region', null, 0, 2) : null, // 이 지역으로 시험 (0 숲 · 1 천계 · 2 달)
  sima: debug ? int('sima', null, 0, 10) : null,     // 이 심마 단계로 시험
  place: debug ? int('place', 1, 1, 4) : 1,          // 이 장소부터 시작 (점검용)
  endless: auto && q.get('endless') === '1',         // 자동 플레이가 클리어하면 무한 모드로 이어서
  sky: debug ? int('sky', null, 0, 8) : null,        // 이 천기로 시험 (1~8)
  daily: debug && /^20\d{2}-[01]\d-[0-3]\d$/.test(q.get('daily') ?? '') && !Number.isNaN(Date.parse(q.get('daily'))) ? q.get('daily') : null, // 이 날짜의 오늘의 도전
  bond: debug ? int('bond', 0, 0, 10) : 0,       // 이 인연 단계로 시험 (0이면 저장된 단계)
};

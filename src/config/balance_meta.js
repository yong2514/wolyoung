// 판 밖 성장: 재화(선옥·혼등)와 수련(영구 강화). balance.js에서 불러 쓴다. 기획서 9번
// 강화 비용: 처음 3판 안에 2개를 살 수 있게 싸게 시작해서 점점 오르고, 전부 끝내는 데 약 60~80판

export const META_BALANCE = {
  // 선옥: 판이 끝나면 이기든 지든 받는다
  seonok: {
    perSeconds: 6,       // 버틴 초 ÷ 6
    perKills: 15,        // 처치 수 ÷ 15
    perPlace: 8,         // 깬 장소(대형 요괴 처치) 하나마다
    clear: 25,           // 요황 처치(봉인 성공)
    firstRun: 35,        // 첫 판은 이만큼 딱 (가장 싼 수련 1개를 살 수 있게)
  },
  // 혼등: 두 번째 부활에 쓴다 (기획서 8번). 클리어하면 받는다 (일일 임무·출석은 8단계)
  lamp: {
    perClear: 1,
    baseMax: 1,          // 가질 수 있는 최대 수 (수련으로 늘림)
    perRun: 1,           // 한 판에 혼등 부활은 이만큼 (인연 부활 1 + 혼등 1 = 판당 최대 2번)
    reviveHpRatio: 0.5,  // 혼등 부활 체력
  },
  // 수련: cost(단계) = base × growth^단계 (5 단위로 반올림). per = 단계마다 늘어나는 양
  upgrades: {
    hp: { name: '체력', unit: '최대 체력', per: 10, max: 10, base: 30, growth: 1.35, fmt: (v) => `+${v}` },
    atk: { name: '공격력', unit: '모든 법술 피해', per: 0.05, max: 10, base: 40, growth: 1.35, fmt: (v) => `+${Math.round(v * 100)}%` },
    magnet: { name: '흡수 범위', unit: '영기 구슬 끌어오는 범위', per: 0.1, max: 5, base: 35, growth: 1.35, fmt: (v) => `+${Math.round(v * 100)}%` },
    start: { name: '시작 법술', unit: '판을 시작할 때 가진 법술', per: 1, max: 3, base: 80, growth: 1.35, fmt: (v) => ['없음', '뇌부 1단계', '+ 비검 2단계', '+ 연화진 1단계'][v] },
    lamps: { name: '혼등 등잔', unit: '혼등 최대 수', per: 1, max: 3, base: 120, growth: 1.35, fmt: (v) => `+${v}` },
    duration: { name: '카드 효과 시간', unit: '주운 카드 효과 시간', per: 3, max: 5, base: 45, growth: 1.35, fmt: (v) => `+${v}초` },
  },
};

// 지역·기억 조각·심마·무한 모드 밸런스 (balance.js에서 불러 쓴다). 시간 ms, 거리 픽셀. 기획서 7·9번

// 지역 3곳: 배경 색감(places) · 요괴 조합(swap: 앞 종류 대신 뒤 종류가 나옴) · 요황 패턴 1개가 다르다
//  enemyHp·enemyDamage 요괴 배율 · seonok 받는 선옥 배율 · patterns 요황이 쓰는 패턴 3개
export const REGIONS = [
  {
    key: 'forest', name: '요괴 숲', color: 0xb9a6e8, desc: '달빛 아래 요괴가 들끓는 숲',
    enemyText: '잡귀와 돌진귀', patternText: '내려찍기·둥근 탄막',
    enemyHp: 1, enemyDamage: 1, seonok: 1, swap: {}, patterns: ['charge', 'volley', 'slam'],
    places: null, // balance_arena.js의 places (처음 만든 네 장소)
  },
  {
    key: 'heaven', name: '천계 폐허', color: 0xffe0a0, desc: '무너져 내린 하늘 사람들의 도시',
    enemyText: '멀리서 쏘는 원귀와 방패귀', patternText: '줄지어 떨어지는 천뢰',
    enemyHp: 1.2, enemyDamage: 1.1, seonok: 1.25, swap: { charger: 'ranged', splitter: 'shield' }, patterns: ['charge', 'volley', 'rain'],
    places: [
      { name: '무너진 천문', bg: 0x5a5236, wall: 0xffe0a0, decor: ['decorPillar', 'decorLantern', 'decorRock'], light: 0xd8ccaa, boss: 'yojang' },
      { name: '빛바랜 회랑', bg: 0x4a5a5c, wall: 0xc8f0e8, decor: ['decorPillar', 'decorLantern', 'decorCrack'], light: 0xc4d0cc, boss: 'yojang' },
      { name: '멈춘 종루', bg: 0x5c4438, wall: 0xffc49a, decor: ['decorLantern', 'decorCrack', 'decorRock'], light: 0xd4beb0, boss: 'yojang' },
      { name: '빈 옥좌', bg: 0x5e5028, wall: 0xffd36a, decor: ['decorPillar', 'decorLantern'], light: 0xe0d0a0, boss: 'yohwang' },
    ],
  },
  {
    key: 'moon', name: '봉인의 달', color: 0x9fd8ff, desc: '봉인이 처음 새겨진 달의 뒷면',
    enemyText: '터지는 폭귀와 나뉘는 분열귀', patternText: '소용돌이치는 탄막',
    enemyHp: 1.4, enemyDamage: 1.2, seonok: 1.5, swap: { ranged: 'bomber', shield: 'splitter' }, patterns: ['charge', 'spiral', 'slam'],
    places: [
      { name: '은빛 벌판', bg: 0x4a5064, wall: 0xdfe8ff, decor: ['decorCrystal', 'decorRock', 'decorCrack'], light: 0xc8d0e0, boss: 'yojang' },
      { name: '그림자 골짜기', bg: 0x262c48, wall: 0x9fb0ff, decor: ['decorCrystal', 'decorRock'], light: 0xa0a8c8, boss: 'yojang' },
      { name: '잠든 봉인터', bg: 0x2a4654, wall: 0x9fe8ff, decor: ['decorCrystal', 'decorPillar', 'decorCrack'], light: 0xa8c4cc, boss: 'yojang' },
      { name: '달의 심장', bg: 0x3a2c5c, wall: 0xe0c8ff, decor: ['decorCrystal', 'decorPillar'], light: 0xc4b4dc, boss: 'yohwang' },
    ],
  },
];

// 기억 조각: 클리어마다 1개. perRegion개마다 다음 지역이 열린다
export const SHARD_BALANCE = { perRegion: 10 };

// 심마 (0 = 없음, 1~10): 그 단계를 클리어하면 다음 단계가 열린다. 단계마다 더해지는 비율
export const SIMA_BALANCE = {
  max: 10,
  enemyHp: 0.08,      // 요괴 체력 +8%씩 (보스 포함. 요황 120초 제한이 있어 너무 크지 않게)
  enemyDamage: 0.08,  // 요괴 공격력 +8%씩
  enemyCount: 0.03,   // 요괴 수 +3%씩
  score: 0.15,        // 점수 +15%씩
  seonok: 0.12,       // 선옥 +12%씩
};

// 무한 모드: 요황을 이긴 뒤 이어서. stepMs마다 요괴가 강해지고 버틴 시간을 따로 기록한다 (일반 점수와 섞지 않음)
export const ENDLESS_BALANCE = {
  stepMs: 30000,
  enemyHp: 0.3,       // 단계마다 처음의 +30%
  enemyDamage: 0.15,
  enemyCount: 0.08,
  bossEveryMs: 60000, // 이 간격마다 요장 (앞의 요장이 살아 있으면 기다림)
  startHeal: 0.5,     // 시작할 때 최대 체력의 이만큼 회복
  startInvulnMs: 3000,
};

// 동료·인연 부활·첫 판 각본 밸런스 (balance.js에서 불러 쓴다). 시간 ms, 거리 픽셀

export const COMPANION_BALANCE = {
  // 동료는 카드로만 부른다 (사용자 요청: 늘 있으면 너무 쉬움). 서하 카드를 주우면 durationMs 동안 함께 싸우고 떠남
  summon: {
    durationMs: 15000,   // 함께 있는 시간 (함께 있을 때 또 주우면 그만큼 더)
    cardChance: 0.18,    // 카드 무리마다 서하 카드가 1장 섞일 확률
  },
  followDist: 46,        // 주인공 뒤 이만큼 떨어져 따라감
  teleportDist: 340,     // 이보다 멀어지면 곁으로 순간이동
  synergyBonus: 1.2,     // 궁합 법술 효과 배율 (그 동료와 함께일 때 +20%)
  effectAlpha: 0.55,     // 동료 법술은 내 법술보다 연하게
  seoha: {               // 서하 · 천검결: 주기적으로 둘레 요괴에게 검비
    cooldownMs: 4000,
    swords: 6,           // 한 번에 떨어지는 검 수
    damage: 26,
    radius: 300,         // 주인공 둘레 이 안의 요괴를 노림
  },
  ungyeol: {             // 운결 · 여우불: 주인공 둘레를 도는 불꽃. 닿은 요괴에게 피해
    wisps: 3,            // 불꽃 수 (인연 3단계부터 +1)
    orbitRadius: 78,     // 도는 반지름
    turnPerSec: 2.6,     // 1초에 도는 각도(라디안)
    hitRadius: 18,       // 불꽃 크기
    damage: 9,
    hitEveryMs: 450,     // 같은 요괴는 이 간격마다 한 번만
  },
  cheongran: {           // 청란 · 회춘진: 발밑에 회복 장판. 안에 있으면 체력 회복
    cooldownMs: 7000,
    durationMs: 3500,    // 장판이 남는 시간
    radius: 90,
    healPerSec: 7,       // 장판 안에서 1초에 회복하는 체력
  },
  mukjin: {              // 묵진 · 봉마인: 둘레 요괴를 잠시 멈춤 + 약한 피해
    cooldownMs: 5000,
    radius: 230,
    stunMs: 1400,        // 멈추는 시간 (보스는 멈추지 않고 느려지기만)
    bossSlow: 0.5,       // 보스는 이만큼 느려짐
    damage: 8,
  },
  // 새 동료를 만나는 조건: 봉인 성공(클리어) 횟수 (사용자 결정. 6b에서 지역 해금과 맞춰 다시 본다)
  unlockClears: { seoha: 0, ungyeol: 1, cheongran: 3, mukjin: 6 },
  // 전용 법술 카드 (인연 7단계): 주우면 그 동료의 지원 법술을 내가 카드 효과 시간 동안 직접 쓴다
  soloCard: { chance: 0.12 },
};

// 인연 (기획서 4번): 단계 1~10. 경험치는 함께한 판·인연 부활·클리어로 오른다. 1~3단계는 1~2판, 10단계까지 약 40판
export const BOND_BALANCE = {
  xp: { run: 1, revive: 1, clear: 2 },  // 고른 동료와 판을 끝냄 · 그 동료가 살려 줌 · 봉인 성공
  // 이 단계가 되는 데 필요한 누적 경험치 (index = 단계). 한 판 평균 1.6 정도 → 10단계 약 40판
  need: [0, 0, 2, 4, 8, 13, 19, 27, 37, 50, 65],
  maxLevel: 10,
  skillBoostAt: 3,       // 지원 법술 강화 (피해·회복·멈춤 ×boost, 검·불꽃 +1)
  skillBoost: 1.3,
  reviveHpAt: 5,         // 인연 부활 체력 50% → 70%
  reviveHpRatio: 0.7,
  soloCardAt: 7,         // 전용 법술 카드가 카드 무리에 섞임
  auraAt: 10,            // 마지막 이야기 + 주인공 기운이 그 동료의 색으로
};

export const REVIVE_BALANCE = {
  hpRatio: 0.5,          // 인연 부활: 최대 체력의 50%로 (인연 5단계부터 70% — 6a)
  invulnMs: 3000,        // 부활 뒤 무적
  countdownSec: 5,       // 부활 화면 카운트다운
  tapDelayMs: 400,       // 부활 버튼은 화면이 뜨고 이만큼 뒤부터 눌림
  freePerRun: 1,         // 인연 부활은 한 판에 1번 무료 (두 번째 부활 '혼등'은 5단계)
  burstRadius: 280,      // 부활 순간 동료 법술이 크게 터져 이 안의 요괴를 쓸어냄
  burstSwords: 20,
  bossBurstRatio: 0.05,  // 그때 보스는 최대 체력의 이만큼 피해
  lowHpRatio: 0.2,       // 체력이 이 아래면 화면 가장자리가 붉게 깜빡임
};

// 첫 판 각본 (기기당 한 번). 기획서 3번
export const FIRST_RUN = {
  seed: 20261127,        // 고정 시드 → 누구나 같은 흐름
  tutorialMs: 5000,      // 처음 5초 손가락 안내
  firstLevelXp: 3,       // 첫 레벨업에 필요한 영기 (요괴가 60%라 적게 → 20초 안에 첫 카드)
  holdLineCooldownMs: 8000, // '버텨라.' 다시 말하기까지
  sealAtRatio: 0.3,      // 요황 체력이 이 아래면 '봉인의 일격'
  sealDarkMs: 1000,      // 화면이 어두워지는 연출 (실제 시간)
  afterReviveBossRatio: 0.03, // 각본 부활 폭발 뒤 요황 체력 (최대 체력의 3%만 남김 → 마무리는 직접)
};

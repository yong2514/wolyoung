// 3D판에서만 쓰는 수치 (게임 밸런스는 2D와 같은 src/config/balance.js를 그대로 쓴다). 거리 = 게임 단위(2D의 픽셀), 시간 ms
export const C3D = {
  camera: { fov: 45, height: 600, back: 660, lookUp: 30, ahead: 40, follow: 0.18 }, // 주인공 뒤 위에서 비스듬히
  terrain: { hillAmp: 26, hillFreq: 0.0022, patchFreq: 0.006 }, // 언덕 높이·넓이 · 땅 색 얼룩 (땅 색은 아래 places)
  light: { sky: 0x93a4ff, ground: 0x1c1634, hemi: 1.25, moon: 0xd4dcff, moonK: 2.4, aura: 0xb9a6e8, auraSize: 300, auraAlpha: 0.5, shadow: 1024, shadowArea: 520 },
  grass: { count: 1300 }, // 한 장의 풀 포기 수 (네 장을 그린다)
  // 장소 4곳의 분위기 (순서는 balance_arena.js places와 같다): 땅 색(풀·흙·바위) · 풀 색(어두운~밝은) · 안개/하늘 · 하늘빛 · 달빛
  places: [
    { ground: [0x2c4a50, 0x3a3e60, 0x636a8c], grass: [0x2e5a52, 0x6fa08a], fog: 0x10153a, sky: 0x93a4ff, moon: 0xd4dcff }, // 달빛 숲
    { ground: [0x1f4f66, 0x2a4a78, 0x5a7aa0], grass: [0x2a6a70, 0x7fc8c0], fog: 0x0c1f40, sky: 0x8fc8ff, moon: 0xcfeaff }, // 연꽃 호수
    { ground: [0x4a4458, 0x5a4a52, 0x8a8494], grass: [0x4a4a5a, 0x9a94a8], fog: 0x1a1626, sky: 0xb8a8d8, moon: 0xe6dcff }, // 부서진 사당
    { ground: [0x4a2a52, 0x5a2a44, 0x8a6a7a], grass: [0x5a2a5a, 0xc070a0], fog: 0x200c24, sky: 0xd890c0, moon: 0xffd9a0 }, // 봉인의 제단
  ],
  // 뒤 지역 두 곳의 분위기 (순서는 balance_region.js의 places와 같다). 요괴 숲은 위 places
  regionLooks: [null, [
    { ground: [0x5a5236, 0x6a5a3a, 0x9a9070], grass: [0x6a6a3a, 0xd8c880], fog: 0x2a2416, sky: 0xffe0a0, moon: 0xfff0c8 }, // 무너진 천문
    { ground: [0x4a5a5c, 0x4a5060, 0x8aa09c], grass: [0x4a6a66, 0xa8d8cc], fog: 0x14262a, sky: 0xc8f0e8, moon: 0xe8fff8 }, // 빛바랜 회랑
    { ground: [0x5c4438, 0x644038, 0x9a8070], grass: [0x6a4a3a, 0xd8a080], fog: 0x2a1810, sky: 0xffc49a, moon: 0xffe0c0 }, // 멈춘 종루
    { ground: [0x5e5028, 0x6a4a20, 0xa08a50], grass: [0x6a5a20, 0xe8c860], fog: 0x2c2008, sky: 0xffd36a, moon: 0xffe8a0 }, // 빈 옥좌
  ], [
    { ground: [0x4a5064, 0x505870, 0x9098b0], grass: [0x505a78, 0xc0c8e8], fog: 0x161a2c, sky: 0xdfe8ff, moon: 0xf0f4ff }, // 은빛 벌판
    { ground: [0x262c48, 0x2a2850, 0x505a88], grass: [0x2a3060, 0x7080d0], fog: 0x080a1c, sky: 0x9fb0ff, moon: 0xc0c8ff }, // 그림자 골짜기
    { ground: [0x2a4654, 0x2a4060, 0x5a8898], grass: [0x2a5a68, 0x80d8e8], fog: 0x0a1c24, sky: 0x9fe8ff, moon: 0xc8f4ff }, // 잠든 봉인터
    { ground: [0x3a2c5c, 0x442a60, 0x7a68a0], grass: [0x4a3078, 0xb890f0], fog: 0x140c28, sky: 0xe0c8ff, moon: 0xf0e0ff }, // 달의 심장
  ]],
  // 결전 (사용자 요청): 대형 요괴를 쓰러뜨리면 둥근 결전장에서 초대형 요괴와 1대1. ring 결전장 반지름 · hillAmp 땅 굴곡 · lanterns 둘레 등불 수
  // introMs 「결전」 글이 떠 있는 시간(실제 시간) · startDist 초대형 요괴가 서는 거리 · firstPatternMs 첫 공격까지 · look 분위기
  // giants: 장소 1~3의 초대형 요괴 (없는 값은 요황의 값을 쓴다). model 모양 · scale 크기 · tint 색 · patterns 쓰는 공격 · 체력은 장소마다 곱해진다
  duel: { ring: 430, ringColor: 0xffc070, hillAmp: 5, lanterns: 14, introMs: 1500, startDist: 250, firstPatternMs: 1800, winHeal: 0.3, // winHeal: 결전을 이기면 최대 체력의 이만큼 회복
    look: { ground: [0x3a1c2a, 0x4a2030, 0x7a4a50], grass: [0x4a2030, 0xc06070], fog: 0x1a0810, sky: 0xff9a80, moon: 0xffd0a0 },
    giants: [
      { key: 'giant0', name: '거령귀', model: 'yojang', scale: 1.9, tint: [0.7, 1.6, 0.9], hp: 5500, speed: 54, damage: 22, radius: 62, orb: 30, patterns: ['charge', 'slam'], patternGapMs: [1800, 1200] },
      { key: 'giant1', name: '천수귀', model: 'yohwang', scale: 1.45, tint: [0.7, 1.0, 1.8], hp: 5500, speed: 54, damage: 24, radius: 68, orb: 30, patterns: ['volley', 'slam', 'charge'], patternGapMs: [1700, 1100] },
      { key: 'giant2', name: '철갑귀', model: 'yojang', scale: 2.2, tint: [1.8, 0.7, 0.6], hp: 5500, speed: 54, damage: 22, radius: 72, orb: 30, patterns: ['spiral', 'rain', 'charge'], patternGapMs: [2200, 1500] },
    ] },
  // 장소의 길 (사용자 요청): 앞으로 나아가며 관문을 지난다. 관문마다 문지기 → 문 안으로 → 큰 요괴. first 첫 관문까지 · every 관문 사이 · wake 이만큼 다가가면 문지기가 덤벼듦
  // pad 장벽 앞에서 멈추는 거리 · door 문 너비의 절반 · inside 문 안으로 이만큼 들어가면 큰 요괴 · keeper 관문의 큰 요괴(마지막 관문은 요괴왕) · keeperDist 그 요괴가 서는 거리
  // wave2At: 길을 이만큼 가면 두 번째 웨이브 · delayMs: 마지막 관문에 들어선 뒤 요괴왕까지 · gateHeal: 문을 열 때·큰 요괴를 이길 때 회복 · blast: 문이 열릴 때 쓸어버리는 범위
  // doorHp: 장소마다 문짝의 튼튼함 (월광검으로 부순다. 장소가 뒤로 갈수록 요괴 체력처럼 더 곱해진다)
  // guards: 장소마다 관문의 문지기 (사용자 요청: 관문은 장소마다 하나. elite = 정예. 지역의 swap이 적용된다)
  mission: { first: 1500, doorHp: [260, 420, 600, 800], every: 820, wake: 300, pad: 30, door: 84, inside: 50, keeper: 'yojang', keeperDist: 330, wave2At: 0.5, delayMs: 300, gateHeal: 0.15, blast: 460, slowScale: 0.3, slowMs: 160,
    color: 0xffc070, sealColor: 0xff7050, wallW: 4000, wallH: 150,
    // (사용자 요청 '관문이 너무 쉽게 뚫린다') guardHp·guardDmg: 문지기의 체력·공격력 배율 · captainHp·captainScale: 수문장(정예보다 큰 문지기)의 체력 배율·크기
    // guards[장소] = [처음 지키는 무리, 증원 무리, …]: 한 무리를 다 쓰러뜨리면 문에서 다음 무리가 나온다. 모두 쓰러뜨려야 문이 열린다
    // sweepK: 월광파·천뢰만상·유성우가 문지기에게 주는 피해 = 정예가 받는 비율 × sweepK (수문장은 대형 요괴의 2배만)
    // (사용자 요청 '첫 관문부터 어렵다') 관문마다 값이 다르다: 1관문은 쉽게, 뒤로 갈수록 어렵게
    guardHp: [1.4, 2.2, 3, 3.5], guardDmg: [0.85, 1.05, 1.2, 1.3], captainHp: [2.5, 3, 3.5, 4], captainScale: 1.3, sweepK: 0.3, annihilate: 0.25, // annihilate: 멸요인이 문지기에게 주는 피해 (최대 체력의 비율)
    guards: [
      [{ charger: 4, elite: 1 }, { charger: 3, elite: 1, captain: 1 }],
      [{ ranged: 6, splitter: 4, elite: 2 }, { ranged: 5, splitter: 4, elite: 3, captain: 1 }],
      [{ shield: 6, bomber: 4, elite: 3 }, { shield: 5, bomber: 5, elite: 3, captain: 1 }],
      [{ charger: 7, ranged: 6, elite: 4 }, { charger: 6, ranged: 6, elite: 4, captain: 2 }],
    ] },
  // 섬광보 (사용자 요청 '직접 누르는 기술'): dist 미끄러지는 거리 · ms 걸리는 시간 · safeMs 다치지 않는 시간 · cooldownMs 다시 쓰기까지 · cut 지나가며 베는 너비 · mult 월광검 피해의 배율
  dash: { dist: 210, ms: 170, safeMs: 420, cooldownMs: 2200, cut: 62, mult: 2.5, color: 0xbfe2ff },
  // 방패 문지기 (사용자 요청 '단단하게가 아니라 다르게'): front 앞에서 맞을 때·back 등 뒤를 맞을 때 피해 배율 · turn 몸을 돌리는 빠르기 · cap 방패 그림 수
  guard: { front: 0.25, back: 1.6, turn: 0.05, cap: 24, color: 0x7fb8ff },
  // 수문장마다 다른 공격. 호랑이·황소: 돌진귀와 같은 값 이름(shock = 멈추며 울리는 범위) · 뱀: 독침 fan발을 spreadDeg로 · 원혼: behind만큼 등 뒤에 나타나 blast 범위로 터짐
  keeper: {
    tiger: { triggerRange: 300, windupMs: 800, dashSpeed: 540, dashMs: 480, restMs: 1900 },
    ox: { triggerRange: 270, windupMs: 900, dashSpeed: 480, dashMs: 720, restMs: 1900, shock: 135 },
    snake: { everyMs: 2600, range: 460, warnMs: 650, fan: 5, spreadDeg: 60, bulletDamage: 12, bulletSpeed: 230, bulletLifeMs: 2600, bulletRadius: 8 },
    ghost: { everyMs: 3400, range: 480, warnMs: 850, behind: 75, blast: 100 },
  },
  // 지붕 (사용자 요청): 건물로 걸어가면 지붕 위로 날아오른다. ease 한 걸음에 오르는 비율 · leap 이만큼 높이가 달라지면 뛰는 소리·빛 · enemyEase 요괴가 따라 오르는 비율(한 화면)
  roof: { ease: 0.14, leap: 30, enemyEase: 0.1, treeTop: 0.8, treeWide: 0.55 }, // treeTop·treeWide: 나무 위에 서는 높이·넓이 (나무 크기에 곱함)
  // 건물 (사용자 요청): old: 장소마다 무협풍 건물의 비율 (나머지는 현대식)
  buildings: { old: [0.7, 0.5, 0.45, 0.6] },
  // 길 (사용자 요청 '넓은 공간이 아니라 길로'): half 길 너비의 절반 · slope 길 밖 비탈의 너비 · decor 길 위 장애물 수(한 장) · ahead 요괴가 길 앞쪽에서 나올 확률
  // kinds: 장소마다 길의 종류. edge 양옆에 늘어선 것(trees 나무·cliff 절벽·alley 건물·wall 담장) · bank 양옆 비탈 높이 · inLane 길 위 건물 수
  road: { half: 160, slope: 120, decor: 8, ahead: 0.8, kinds: [
    { name: '산길', edge: 'trees', bank: 90, inLane: 1 }, { name: '계곡길', edge: 'cliff', bank: 300, inLane: 0 },
    { name: '골목길', edge: 'alley', bank: 0, inLane: 2 }, { name: '담장 길', edge: 'wall', bank: 30, inLane: 1 }] },
  // 대형 요괴: 나오는 거리 · 격파 폭발 크기·번개 수
  // (사용자 요청) front·back: 앞에서 맞히면 피해가 줄고 등 뒤를 맞히면 크게 는다 (side는 그 사이) · turn: 몸을 돌리는 빠르기 (작을수록 굼뜸 → 뒤를 잡을 수 있다)
  // shedK: 싸우는 동안 흘리는 영기 배율 (카드가 너무 많이 나오지 않게) · catchUp: 멀어졌을 때 따라붙는 속도 배율 (2D의 4배 대신)
  boss: { spawnDist: 560, blast: 520, bolts: 8, front: 0.55, side: 1, back: 2, turn: 0.035, shedK: 0.3, catchUp: 2.2 },
  fog: { color: 0x10153a, near: 950, far: 1900 }, // 멀리는 안개에 잠긴다 (그려 둔 땅 3×3장의 끝이 보이지 않게)
  region: { margin: 760, shift: 150 }, // 끝없는 공간: 물리·길 찾기 판을 한 장 둘레로 이만큼 더 만들고, 주인공이 한 장 밖으로 이만큼 나가면 판을 옮긴다
  farDist: 1000,          // 주인공에게서 이보다 멀어진 요괴는 둘레에 다시 나타난다
  nav: { cell: 0.3, agentRadius: 0.4, accel: 24, separation: 2.2, retarget: 14 }, // 길 찾기(미터): 격자 · 요괴 몸 · 가속 · 서로 비키기 · 한 걸음에 길을 다시 묻는 요괴 수
  enemyCap: 110,          // 한꺼번에 나오는 요괴 수 (3D는 2D의 150보다 적게)
  spawnDist: 540,         // 주인공에게서 이만큼 떨어져 나온다 (화면 가장자리쯤. 땅에서 솟아오른다)
  spawnRiseMs: 350,       // 땅에서 솟아오르는 시간
  corpse: { cap: 36, lifeMs: 1500, push: 330, up: 300, spin: 9 }, // 쓰러진 요괴가 물리로 날아감: 수 · 남는 시간 · 밀리는 힘 · 위로 · 구르기
  sword: { height: 28, hitPad: 9, cap: 40, trail: 120, trailW: 20, glow: 84 }, // 비검: 뜬 높이 · 맞는 너비 · 한꺼번에 날아가는 수 · 빛 꼬리 길이·너비 · 둘레 빛
  spells: { thunderRange: 460, orbHeight: 26, lotusCap: 8, talismanCap: 24, talismanSize: 20, ringCap: 24, aimReach: 460, annihilateBolts: 6 }, // 법술 그리기: 뇌부가 닿는 거리 · 구슬/고리 높이 · 장판·부적·고리 수 · 멸요인 원이 갈 수 있는 거리
  marks: { cap: 48, lift: 5, bolts: 14, boltW: 120, boltH: 520, boltMs: 200 }, // 땅 위 빛: 수 · 땅에서 띄움 · 낙뢰 기둥
  cards: { w: 24, h: 34, float: 34, pickPad: 10, beamW: 46, beamH: 300, beamAlpha: 0.75, glow: 46 }, // 바닥 카드: 크기 · 뜬 높이 · 줍는 여유 · 빛기둥
  hud: { toasts: 4, toastMs: 1700, tagSide: 40, tagPad: 14, tagTop: 136, farTags: 4, tagBottom: 110, chipWarnMs: 6000 }, // 알림 수·시간 · 이름표가 붙는 가장자리 · 법술 남은 시간 경고
  ai: { backOff: 90, lineW: 26 }, // 특수 요괴: 원귀가 물러나는 거리 · 돌진 예고선 너비
  bullet: { cap: 80, height: 24, scale: 1.3, trailMs: 60 }, // 요괴 탄: 수 · 뜬 높이 · 보이는 크기 배율 · 꼬리 간격
  // 동료: 검비 그림 수 · 떨어지는 시간·높이 · 말풍선 높이
  // fight (사용자 요청 '독립적으로 싸우게'): 동료가 스스로 요괴를 찾아가 싸운다. leash 주인공에게서 이 안의 요괴만 노림 · teleport 이보다 멀어지면 곁으로 · speed 걷는 속도
  //  reach 요괴 앞 이 거리에서 멈춤 · range·arcDeg 베는 범위 · attackMs 간격 · damage 피해(+레벨마다 perLevel)
  companion: { swords: 30, dropMs: 180, dropHeight: 220, bubbleY: 92,
    fight: { leash: 230, teleport: 420, speed: 300, reach: 34, range: 78, arcDeg: 130, attackMs: 520, damage: 12, perLevel: 1 } },
  // 폭발 항아리: 한꺼번에 놓이는 수 · 첫 항아리·다음 항아리까지 · 놓이는 거리 · 크기 · 불붙고 터질 때까지 · 터지는 범위 · 정예·대형 요괴가 잃는 체력 비율 · 날아가는 힘 배율 · 조각
  jar: { count: 2, firstMs: 9000, everyMs: 14000, minDist: 240, maxDist: 400, farDist: 900, radius: 16, fuseMs: 650, blast: 210, eliteRatio: 0.5, bossRatio: 0.04, tossK: 1.9, shards: 6, shardCap: 12, shardMs: 1300 },
  chest: { cap: 6, minDist: 110, maxDist: 170 }, // 보물상자: 한꺼번에 놓이는 수 · 숨 고르기 웨이브에 놓이는 거리
  lookMs: 480, lookTurn: 0.4, // 공격한 뒤 이만큼은 쏜 쪽을 바라본다 · 그쪽으로 도는 빠르기
  veilAlpha: 0.4,         // 은형부: 투명한 정도
  orb: { height: 12, cap: 300 },
  perf: { lowFps: 42, sec: 3 }, // 이 프레임보다 낮은 채로 이만큼 지나면 화질을 한 단계 낮춘다
  particles: 480,
  impact: { cap: 48 },    // 터지는 빛(쏠 때·맞힐 때) 수
  numbers: 28,
  // 손가락 1픽셀 = 땅 위 이만큼 (balance.drag.ratio를 더 곱한다. 사용자 요청 '속도가 빠르다'로 1.03→0.82)
  // smooth: 남은 거리 가운데 한 걸음에 가는 비율 (작을수록 부드럽게 따라옴) · maxStep: 한 걸음에 가는 가장 먼 거리
  drag: { unitsPerPx: 0.82, smooth: 0.3, maxStep: 24 },
  // 월광검 (사용자 요청): 가까운 요괴를 저절로 베는 달빛 검. range 닿는 거리 · arcDeg 베는 각 · cooldownMs 간격 · damage 피해(+레벨마다 perLevel) · swingMs 휘두르는 시간 · trailMs 베기 자국이 더 남는 시간
  // 3번째는 회전베기: spinRange 범위 · spinMult 피해 배율 · spinRest 다음 베기까지 간격 배율 | wave 검기: 속도 · 날아가는 시간 · 너비 · 피해 배율 · 수 | 나머지는 모양
  blade: { range: 105, arcDeg: 150, cooldownMs: 650, damage: 11, perLevel: 0.8, swingMs: 190, trailMs: 230, spinRange: 150, spinMult: 1.5, spinRest: 1.3,
    wave: { speed: 620, lifeMs: 650, width: 90, mult: 1.2, arcDeg: 130, cap: 3 }, color: 0xeaf6ff, glow: 0x9fd0ff, glowSize: 60, length: 58, hold: 40, height: 34,
    // door 문 부수기 동작 (사용자 요청): ms 한 번 내리치는 시간 · hitAt 그중 문에 닿는 때 · restMs 다음까지 쉼 · mult 피해 배율 · lift 뜨는 높이 · lean 숙이는 정도 · scale 검이 커지는 배율 · rise 검을 드는 높이 · cut 칼자국 · bar 문 체력 막대
    door: { ms: 620, hitAt: 0.62, restMs: 380, mult: 4, lift: 42, lean: 0.55, scale: 2.4, rise: 80, shake: 13, cutW: 64, cutH: 240, cutMs: 450, barW: 170, barY: 185 } },
  // 쓸어버리는 무기 (사용자 요청): 요괴가 many마리 이상이면 카드가 cardChanceMany 확률로 · 정예·대형 요괴가 잃는 체력 비율 · 날아가는 힘
  // wave 월광파: 이만큼 잡으면 참 · 퍼지는 범위·시간 · 쏠 때 느려지는 정도·시간(게임 시간)·화면 번쩍 | praise: 한 번에 이만큼 잡으면 'N마리 격파!' | storm 천뢰만상: 범위 · 낙뢰 그림 수 | rain 유성우: 시간 · 간격 · 떨어지는 거리 · 터지는 범위
  crowd: { many: 40, cardChance: 0.1, cardChanceMany: 0.6, eliteRatio: 0.5, bossRatio: 0.05, tossK: 1.6,
    wave: { kills: 80, radius: 520, ms: 420, slowScale: 0.3, slowMs: 130, flash: 0.5 }, praise: 8, storm: { radius: 620, bolts: 14 }, rain: { ms: 6000, everyMs: 130, range: 440, blast: 85, bossRatio: 0.004, eliteRatio: 0.2 } }, // 유성우는 여러 번 맞으므로 정예·대형 요괴에게는 한 발이 약하다
};

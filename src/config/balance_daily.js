// 매일·매주 하는 것: 일일 임무 · 7일 출석 · 오늘의 도전 · 이번 주 천기 (balance.js에서 불러 쓴다). 기획서 9번

export const DAILY_BALANCE = {
  // 일일 임무: 날마다 이 중 3개. 한두 판(5~10분)이면 끝나는 것만
  //  how: sum 그날 한 판들의 합 · max 한 판에서 가장 좋은 것. stat: systems/progress.js runFacts의 이름
  missions: [
    { key: 'elites', text: '정예 요괴 3마리 처치', how: 'sum', stat: 'elites', goal: 3 },
    { key: 'kills', text: '요괴 300마리 처치', how: 'sum', stat: 'kills', goal: 300 },
    { key: 'chests', text: '보물상자 3개 열기', how: 'sum', stat: 'chests', goal: 3 },
    { key: 'bosses', text: '대형 요괴 2마리 처치', how: 'sum', stat: 'bosses', goal: 2 },
    { key: 'cards', text: '카드 20장 줍기', how: 'sum', stat: 'cards', goal: 20 },
    { key: 'summons', text: '동료와 2번 함께 싸우기', how: 'sum', stat: 'summons', goal: 2 },
    { key: 'minutes', text: '모두 합쳐 5분 버티기', how: 'sum', stat: 'minutes', goal: 5 },
    { key: 'realm', text: '금단 경지 도달', how: 'max', stat: 'realm', goal: 2, yesNo: true },
    { key: 'place', text: '세 번째 장소까지 가기', how: 'max', stat: 'place', goal: 3 },
    { key: 'score', text: '한 판에 2,500점 넘기', how: 'max', stat: 'score', goal: 2500 },
  ],
  missionSeonok: 20,   // 임무 하나마다
  missionLamps: 1,     // 3개를 모두 끝내면 혼등
  // 7일 출석 (하루를 건너뛰어도 이어진다, 7일이 지나면 다시 1일째부터)
  attend: [{ seonok: 20 }, { seonok: 30 }, { lamps: 1 }, { seonok: 40 }, { seonok: 50 }, { lamps: 1 }, { seonok: 100 }],
  lampFullSeonok: 30,  // 혼등이 가득 찼으면 혼등 대신 선옥
  // 오늘의 도전: 날짜로 동료·법술·시드를 정한다. 모두 같은 조건이 되게 수련·혼등 부활은 빼고 인연 단계도 고정
  challenge: {
    spells: ['flyingSword', 'thunder', 'lotus', 'frost', 'blueFlame', 'talisman', 'moonRing'], // 이 중 pick개를 판 내내
    pick: 3, level: 2, bond: 3,
    playSeonok: 30,    // 하루 한 번: 한 판을 끝내면
    clearLamps: 1,     // 하루 한 번: 클리어하면
  },
};

// 이번 주 천기 8개: 월요일 새벽 4시에 다음 규칙으로. 적지 않은 값은 그대로(1)
//  요괴: speed 속도 · hp 체력 · damage 공격력 · count 수 · orb 영기 · elites 정예 수 | 나: playerDamage 공격력 · playerHp 체력
//  effect 카드 효과 시간 · chests 웨이브마다 보물상자 더 · seonok 받는 선옥
export const SKY_RULES = [
  { name: '질풍의 천기', desc: '요괴가 2배 빠르다. 대신 선옥 2배', speed: 2, seonok: 2 },
  { name: '만월의 천기', desc: '요괴가 1.5배 몰려온다. 대신 영기 1.5배', count: 1.5, orb: 1.5 },
  { name: '철갑의 천기', desc: '요괴 체력이 1.5배. 대신 선옥 1.8배', hp: 1.5, seonok: 1.8 },
  { name: '살기의 천기', desc: '요괴 공격력이 1.7배. 대신 선옥 1.8배', damage: 1.7, seonok: 1.8 },
  { name: '칼날의 천기', desc: '내 공격력 1.8배. 대신 내 체력이 절반', playerDamage: 1.8, playerHp: 0.5 },
  { name: '보물의 천기', desc: '웨이브마다 보물상자 1개. 대신 요괴 공격력 1.3배', chests: 1, damage: 1.3 },
  { name: '여운의 천기', desc: '카드 효과 시간 1.5배. 대신 요괴 체력 1.3배', effect: 1.5, hp: 1.3 },
  { name: '정예의 천기', desc: '정예 요괴가 2배로 나온다. 보물상자도 그만큼', elites: 2 },
];

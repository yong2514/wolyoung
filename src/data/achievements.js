import { COMPANION_KEYS } from './companions.js';

// 업적 20개 (기획서 9번). test(save, r): r은 방금 끝난 판의 기록(systems/progress.js runFacts), 메인 화면에서 볼 때는 null
const run = (f) => (s, r) => !!r && f(r, s);

export const ACHIEVEMENTS = [
  { key: 'firstSeal', name: '첫 봉인', desc: '요황을 봉인한다 (첫 판은 빼고)', seonok: 30, test: (s) => s.clears >= 1 },
  { key: 'firstFusion', name: '합일의 시작', desc: '합일 법술을 처음 완성한다', seonok: 30, test: (s) => s.fused.length >= 1 },
  { key: 'allFusions', name: '네 갈래 합일', desc: '합일 법술 4종을 모두 완성한다', seonok: 80, test: (s) => s.fused.length >= 4 },
  { key: 'noRevive', name: '꺾이지 않는 달', desc: '부활 없이 봉인한다', seonok: 60, test: run((r) => r.clear && r.revives === 0) },
  { key: 'geumdan', name: '금빛 단전', desc: '금단 경지에 닿는다', seonok: 20, test: run((r) => r.realm >= 2) },
  { key: 'hwasin', name: '화신의 빛', desc: '화신 경지에 닿는다', seonok: 50, test: run((r) => r.realm >= 4) },
  { key: 'kills500', name: '오백 요괴', desc: '한 판에 500마리를 처치한다', seonok: 30, test: run((r) => r.kills >= 500) },
  { key: 'kills5000', name: '오천 요괴', desc: '모두 합쳐 5,000마리를 처치한다', seonok: 60, test: (s) => s.totals.kills >= 5000 },
  { key: 'elites50', name: '정예 사냥꾼', desc: '모두 합쳐 정예 50마리를 처치한다', seonok: 50, test: (s) => s.totals.elites >= 50 },
  { key: 'chests5', name: '보물 냄새', desc: '한 판에 보물상자 5개를 연다', seonok: 30, test: run((r) => r.chests >= 5) },
  { key: 'score10000', name: '만 점의 달', desc: '한 판에 10,000점을 넘긴다', seonok: 60, test: run((r) => r.score >= 10000) },
  { key: 'attend7', name: '이레의 달빛', desc: '모두 합쳐 7일 출석한다', seonok: 50, test: (s) => s.attend.n >= 7 },
  { key: 'endless3', name: '끝없는 밤', desc: '무한 모드에서 3분 버틴다', seonok: 50, test: (s) => s.endlessBest >= 180 },
  { key: 'sima1', name: '심마와 마주하다', desc: '심마 1단계 이상에서 봉인한다', seonok: 40, test: run((r) => r.clear && r.sima >= 1) },
  { key: 'sima5', name: '심마를 다스리다', desc: '심마 5단계 이상에서 봉인한다', seonok: 100, test: run((r) => r.clear && r.sima >= 5) },
  { key: 'sky', name: '하늘을 거스르다', desc: '천기를 켠 채 봉인한다', seonok: 50, test: run((r) => r.clear && r.rule > 0) },
  { key: 'regions', name: '달의 뒷면', desc: '세 지역을 모두 연다', seonok: 100, test: (s) => s.clears >= 20 },
  { key: 'friends', name: '네 개의 인연', desc: '동료 4명을 모두 만난다', seonok: 50, test: (s) => COMPANION_KEYS.every((k) => s.met.includes(k)) },
  { key: 'bond5', name: '깊어진 인연', desc: '한 동료와 인연 5단계가 된다', seonok: 50, test: (s) => Object.values(s.bonds).some((b) => b >= 5) },
  { key: 'duel', name: '도전을 넘어', desc: '친구의 도전장을 이긴다', seonok: 40, test: run((r) => r.duelWon) },
];

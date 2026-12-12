// 동료 선인 4명 (기획서 4번, 오리지널). 처음엔 서하만, 나머지는 봉인 성공 횟수로 만난다 (balance companion.unlockClears)
// skill: 지원 법술 이름 · skillDesc: 설명 · synergy: 궁합 법술 (카드에 '인연' 표시, 함께일 때 효과 +20%)
// color: 동료 법술·카드 색 (연하게) · texture / portrait: scenes/companionTextures*.js
export const COMPANIONS = {
  seoha: {
    name: '서하', title: '냉정한 검선', skill: '천검결', skillDesc: '둘레 요괴에게 검비를 내린다', synergy: 'flyingSword',
    color: 0xc8d4ff, texture: 'seoha', portrait: 'seohaPortrait',
  },
  ungyeol: {
    name: '운결', title: '장난스러운 요괴 출신', skill: '여우불', skillDesc: '곁을 도는 불꽃이 요괴를 태운다', synergy: 'blueFlame',
    color: 0xffb98a, texture: 'ungyeol', portrait: 'ungyeolPortrait',
  },
  cheongran: {
    name: '청란', title: '다정한 의선', skill: '회춘진', skillDesc: '발밑에 회복 장판을 편다', synergy: 'lotus',
    color: 0xa8f0c8, texture: 'cheongran', portrait: 'cheongranPortrait',
  },
  mukjin: {
    name: '묵진', title: '과묵한 봉인사', skill: '봉마인', skillDesc: '둘레 요괴를 잠시 멈춘다', synergy: 'talisman',
    color: 0xf0dc9a, texture: 'mukjin', portrait: 'mukjinPortrait',
  },
};

export const COMPANION_KEYS = Object.keys(COMPANIONS);

// 소리 경로를 한곳에 모은다. 지금은 합성음(src/systems/audio.js)을 쓴다.
// 그림: 주인공·동료·요괴는 src/sprites(3D 모형을 찍은 것, systems/sheets.js), 나머지는 코드로 그린다(scenes/*Textures.js)

/** 효과음 목록. null이면 합성음을 쓴다. */
export const SOUNDS = {
  shoot: null,    // 비검 발사
  hit: null,      // 요괴 맞음
  kill: null,     // 요괴 처치
  hurt: null,     // 플레이어 맞음
  gameover: null, // 쓰러짐
  pickup: null,   // 영기 구슬 먹음
  levelup: null,  // 레벨 업
  pick: null,     // 카드 고름
  thunder: null,  // 뇌부 낙뢰
  lotus: null,    // 연화진 펼침
  annihilate: null, // 멸요인 발동 (월하봉마진도)
  frost: null,    // 빙결
  flame: null,    // 청염
  boom: null,     // 부적 폭발·폭귀 폭발
  breakthrough: null, // 경지 돌파
  travel: null,   // 다음 장소로
  jump: null,     // 점프
  veil: null,     // 은형부
};

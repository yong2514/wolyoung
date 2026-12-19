// 설정값. 저장(save.settings)에서 읽어 오고, 설정 화면에서 바꾸면 applySettings로 다시 맞춘다.
export const settings = {
  sound: true,      // 효과음
  music: true,      // 배경음
  vibration: true,  // 진동
  shake: true,      // 화면 흔들림
  leftHand: false,  // 왼손 모드 (버튼 좌우 반전)
};

export const SETTING_NAMES = { sound: '효과음', music: '배경음', vibration: '진동', shake: '화면 흔들림', leftHand: '왼손 모드' };

/** 저장된 설정을 지금 설정으로 */
export function applySettings(save) {
  for (const k of Object.keys(settings)) settings[k] = !!save.settings[k];
}

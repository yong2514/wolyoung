import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, RENDER_SCALE, COLORS } from './config/display.js';
import { BootScene } from './scenes/BootScene.js';
import { GameScene } from './scenes/GameScene.js';
import { ReviveScene } from './scenes/ReviveScene.js';
import { DialogScene } from './scenes/DialogScene.js';
import { MainScene } from './scenes/MainScene.js';
import { UpgradeScene } from './scenes/UpgradeScene.js';
import { SettingsScene } from './scenes/SettingsScene.js';
import { CompanionScene } from './scenes/CompanionScene.js';
import { RegionScene } from './scenes/RegionScene.js';
import { MemoryScene } from './scenes/MemoryScene.js';
import { TodayScene } from './scenes/TodayScene.js';
import { AchievementScene } from './scenes/AchievementScene.js';
import { ShareScene } from './scenes/ShareScene.js';
import { RankScene } from './scenes/RankScene.js';
import { loadSave, writeSave, exportCode, importCode } from './systems/save.js';
import { sfx } from './systems/audio.js';
import { installHiDpi } from './systems/hidpi.js';
import { registerApp } from './systems/app.js';

// 자동 점검(scripts/check.mjs)이 읽는 값
window.__wolyoung = { errors: 0, ready: false, result: null, music: sfx.music };
// 저장 점검용 (scripts/check.mjs): 저장 코드 만들기·넣기, 지금 저장 읽기
window.__wolyoung.save = {
  load: () => loadSave(),
  code: () => exportCode(loadSave()),
  write: (s) => writeSave(s),
  put: (code) => { const s = importCode(code); if (!s) return false; writeSave(s); return true; },
};
window.addEventListener('error', () => { window.__wolyoung.errors += 1; });
window.addEventListener('unhandledrejection', () => { window.__wolyoung.errors += 1; });

// 길게 누르기 메뉴·두 손가락 확대를 한 번 더 막는다 (CSS만으로 안 막히는 브라우저용)
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('gesturestart', (e) => e.preventDefault());

installHiDpi();
registerApp();

// 소리는 첫 터치 때 켠다 (모바일 자동 재생 제한). 돌아온 뒤에도 터치하면 다시 켠다.
const unlock = () => sfx.unlock();
window.addEventListener('pointerdown', unlock, { passive: true });
window.addEventListener('touchend', unlock, { passive: true });

window.__wolyoung.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: COLORS.night,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: Math.round(GAME_WIDTH * RENDER_SCALE),
    height: Math.round(GAME_HEIGHT * RENDER_SCALE),
  },
  physics: { default: 'arcade', arcade: { debug: false } },
  audio: { noAudio: true }, // 소리는 systems/audio.js가 직접 만든다
  input: { activePointers: 2 },
  banner: false,
  scene: [BootScene, MainScene, UpgradeScene, SettingsScene, CompanionScene, RegionScene, MemoryScene, TodayScene, AchievementScene, GameScene, ReviveScene, DialogScene, ShareScene, RankScene],
});

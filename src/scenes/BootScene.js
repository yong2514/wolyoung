import Phaser from 'phaser';
import { TILE_SCALE } from '../systems/hidpi.js';
import { makeNumberFont } from './numberFont.js';
import { makeEnemyTextures } from './enemyTextures.js';
import { makePlayerTexture } from './playerTexture.js';
import { makeBossTextures } from './bossTextures.js';
import { makeGroundTextures } from './groundTextures.js';
import { makeCompanionTextures } from './companionTextures.js';
import { makeEffectTextures } from './effectTextures.js';
import { makeMenuTextures } from './menuTextures.js';
import { PARAMS } from '../systems/params.js';
import { loadSave, writeSave } from '../systems/save.js';
import { applySettings } from '../systems/settings.js';
import { noteVisit } from '../systems/stats.js';
import { hasDuelLink } from '../systems/duel.js';

// 모든 그림을 코드로 미리 그려 둔다 (systems/paint.js) (나중에 그림 파일로 바꿀 때: config/assets.js)
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  create() {
    makeNumberFont(this);       // 피해 숫자
    makePlayerTexture(this);    // 월영: 여자 도사 (사용자 요청)
    makeEnemyTextures(this);    // 요괴
    makeBossTextures(this);     // 요장·요황
    makeEffectTextures(this);   // 법술·구슬·카드·상자
    makeGroundTextures(this, TILE_SCALE); // 바닥·장식·그림자·화면 가장자리
    makeCompanionTextures(this); // 동료 4명·손가락 안내·붉은 가장자리
    makeMenuTextures(this);     // 메뉴 밤하늘

    // 설정 불러오기 · 접속 기록 → 첫 판(각본)·도전장·디버그는 바로 게임, 아니면 메인 화면
    const save = loadSave();
    applySettings(save);
    if (!PARAMS.debug) { noteVisit(save); writeSave(save); }
    this.scene.start(PARAMS.debug || !save.firstRunDone || hasDuelLink() ? 'Game' : 'Main');
  }
}

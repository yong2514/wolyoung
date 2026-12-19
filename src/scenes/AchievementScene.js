import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { loadSave } from '../systems/save.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label } from '../ui/menu.js';

const TOP = 78;
const ROW_H = 34;

// 업적 20개: 이룬 것은 밝게, 아직인 것은 조건과 받을 선옥
export class AchievementScene extends Phaser.Scene {
  constructor() { super('Achievements'); }

  create() {
    const save = loadSave();
    menuBackground(this, false);
    label(this, W / 2, 28, '업적', '26px', '#eef0ff');
    label(this, W / 2, 58, `${save.ach.length} / ${ACHIEVEMENTS.length}`, '15px', '#ffd36a');
    ACHIEVEMENTS.forEach((a, i) => {
      const have = save.ach.includes(a.key);
      const y = TOP + i * ROW_H + ROW_H / 2;
      this.add.rectangle(W / 2, y, W - 16, ROW_H - 3, have ? 0x33286a : 0x10142c, 0.96).setStrokeStyle(1, have ? 0xffd36a : 0x3a4060, 0.7);
      label(this, 16, y - 7, a.name, '13px', have ? '#ffe7a8' : '#b9a6e8', { ox: 0 });
      label(this, 16, y + 8, a.desc, '11px', have ? '#dfe4f2' : '#8a90b0', { ox: 0, bold: false });
      label(this, W - 16, y, have ? '이룸' : `선옥 ${a.seonok}`, '13px', have ? '#ffd36a' : '#9fe8c8', { ox: 1 });
    });
    makeButton(this, W / 2, H - 46, W - 60, 58, '돌아가기', () => this.scene.start('Today'), { fontSize: '21px' });
    window.__wolyoung.screen = 'achievements';
  }
}

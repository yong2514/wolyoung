import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { loadSave } from '../systems/save.js';
import { lampMax, nextGoal } from '../systems/meta.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label } from '../ui/menu.js';

// 메인 화면 (기획서 10번): 「시작」이 가장 크고 엄지 자리. 그 아래 「수련」·「설정」.
// 위에는 선옥·혼등·최고 기록과 다음 목표 한 줄
export class MainScene extends Phaser.Scene {
  constructor() { super('Main'); }

  create() {
    const save = loadSave();
    menuBackground(this);
    label(this, W / 2, H * 0.27, '월영', '72px', '#eef0ff').setStroke('#4a3590', 8);
    label(this, W / 2, H * 0.27 + 58, '달그림자 아래, 봉인을 지켜라', '16px', '#b9a6e8', { bold: false });

    // 재화·기록 판
    const y = H * 0.47;
    this.add.rectangle(W / 2, y + 30, W - 40, 112, 0x141a3a, 0.92).setStrokeStyle(1, 0xb9a6e8, 0.6);
    label(this, W * 0.27, y, `선옥 ${save.seonok}`, '22px', '#9fe8c8');
    label(this, W * 0.73, y, `혼등 ${save.lamps} / ${lampMax(save)}`, '22px', '#ffd36a');
    const best = save.records[0]?.score ?? 0;
    label(this, W / 2, y + 36, best ? `최고 기록 ${best.toLocaleString('ko-KR')}점` : '아직 기록이 없어요', '16px', '#dfe4f2', { bold: false });
    label(this, W / 2, y + 66, nextGoal(save), '15px', '#ffe7a8');

    makeButton(this, W / 2, H - 205, W - 60, 104, '시작', () => this.scene.start('Game'), { fontSize: '40px', fill: 0x4a3590 });
    const half = (W - 75) / 2;
    makeButton(this, 30 + half / 2, H - 85, half, 64, '수련', () => this.scene.start('Upgrade'), { fontSize: '24px' });
    makeButton(this, W - 30 - half / 2, H - 85, half, 64, '설정', () => this.scene.start('Settings'), { fontSize: '24px' });
    window.__wolyoung.screen = 'main';
  }
}

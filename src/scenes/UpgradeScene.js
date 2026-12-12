import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { loadSave, writeSave } from '../systems/save.js';
import { UPGRADE_KEYS, upgradeLevel, upgradeCost, upgradeText, buyUpgrade } from '../systems/meta.js';
import { sfx } from '../systems/audio.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label, toast } from '../ui/menu.js';

const ROW_H = 98;

// 수련 화면 (기획서 9번): 선옥으로 영구 강화 6가지. 줄마다 지금 효과 → 다음 효과, 오른쪽에 비용 버튼
export class UpgradeScene extends Phaser.Scene {
  constructor() { super('Upgrade'); }

  create() {
    const save = loadSave();
    const U = BALANCE.meta.upgrades;
    menuBackground(this);
    label(this, W / 2, 44, '수련', '30px', '#eef0ff');
    label(this, W / 2, 82, `가진 선옥 ${save.seonok}`, '18px', '#9fe8c8');

    UPGRADE_KEYS.forEach((key, i) => {
      const u = U[key];
      const L = upgradeLevel(save, key);
      const cost = upgradeCost(save, key);
      const y = 120 + i * ROW_H + ROW_H / 2;
      this.add.rectangle(W / 2, y, W - 24, ROW_H - 8, 0x141a3a, 0.92).setStrokeStyle(1, 0xb9a6e8, 0.5);
      const nameText = label(this, 24, y - 26, `${u.name}`, '19px', '#eef0ff', { ox: 0 });
      label(this, 24 + nameText.width + 8, y - 25, `${L} / ${u.max}`, '14px', '#b9a6e8', { ox: 0 });
      label(this, 24, y + 2, u.unit, '12px', '#8a90b0', { ox: 0, bold: false });
      const now = upgradeText(save, key, L);
      const next = cost === null ? '최대' : upgradeText(save, key, L + 1);
      label(this, 24, y + 26, `${now} → ${next}`, '14px', '#ffe7a8', { ox: 0 });
      const can = cost !== null && save.seonok >= cost;
      makeButton(this, W - 70, y, 104, 56, cost === null ? '최대' : `선옥 ${cost}`, () => {
        if (cost === null) return;
        if (!buyUpgrade(save, key)) { toast(this, `선옥이 ${cost - save.seonok}개 모자라요`, '#ff9aa8'); return; }
        writeSave(save);
        sfx.play('levelup');
        this.scene.restart();
      }, { fontSize: '17px', fill: can ? 0x2f6a58 : 0x1b2148, depth: 10 });
    });

    makeButton(this, W / 2, H - 52, W - 60, 64, '메인으로', () => this.scene.start('Main'), { fontSize: '22px' });
  }
}

import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { COMPANIONS, COMPANION_KEYS } from '../data/companions.js';
import { SPELLS } from '../data/spells.js';
import { loadSave, writeSave } from '../systems/save.js';
import { bondLevel, bondToNext, bondReward, nextRewardLevel, isUnlocked, chosenCompanion } from '../systems/bonds.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label, toast } from '../ui/menu.js';

const ROW_H = 168;
const TOP = 72;
const hex = (c) => `#${c.toString(16).padStart(6, '0')}`;

// 동료 화면 (기획서 4·10번): 동료 4명 — 그림, 성격, 지원 법술, 궁합, 인연 단계와 다음 보상.
// 줄을 누르면 그 동료와 함께 간다. 아직 못 만난 동료는 그림자 + 만나는 조건 (봉인 성공 횟수)
export class CompanionScene extends Phaser.Scene {
  constructor() { super('Companions'); }

  create() {
    const save = loadSave();
    const chosen = chosenCompanion(save);
    menuBackground(this);
    label(this, W / 2, 38, '동료', '30px', '#eef0ff');

    COMPANION_KEYS.forEach((key, i) => {
      const def = COMPANIONS[key];
      const open = isUnlocked(save, key);
      const y = TOP + i * ROW_H + ROW_H / 2;
      const me = key === chosen;
      const box = this.add.rectangle(W / 2, y, W - 20, ROW_H - 10, 0x141a3a, 0.94)
        .setStrokeStyle(me ? 3 : 1, me ? 0xffd36a : 0xb9a6e8, me ? 1 : 0.5).setInteractive();
      const pic = this.add.image(62, y + 4, def.portrait).setScale(0.5);
      if (!open) {
        pic.setTint(0x000000).setAlpha(0.6);
        label(this, 124, y - 40, '???', '20px', '#8a90b0', { ox: 0 });
        const need = BALANCE.companion.unlockClears[key];
        label(this, 124, y - 6, `봉인 성공 ${need}번이면 만나요`, '15px', '#dfe4f2', { ox: 0 });
        label(this, 124, y + 20, `(지금 ${save.clears}번 · 첫 판은 빼고)`, '13px', '#8a90b0', { ox: 0, bold: false });
        box.on('pointerup', () => toast(this, `봉인 성공 ${need - save.clears}번 더!`, '#d9ccff'));
        return;
      }
      const name = label(this, 124, y - 56, def.name, '22px', hex(def.color), { ox: 0 });
      label(this, 124 + name.width + 8, y - 54, def.title, '13px', '#b9a6e8', { ox: 0, bold: false });
      if (me) label(this, 62, y + 70, '함께하는 중', '12px', '#ffd36a').setStroke('#0b0f26', 4);
      label(this, 124, y - 30, `${def.skill}: ${def.skillDesc}`, '12px', '#dfe4f2', { ox: 0, bold: false, wrap: W - 150 });
      label(this, 124, y - 8, `궁합: ${SPELLS[def.synergy].name} (함께일 때 +20%)`, '12px', '#8a90b0', { ox: 0, bold: false });
      // 인연 단계 + 막대
      const L = bondLevel(save, key);
      const left = bondToNext(save, key);
      label(this, 124, y + 18, `인연 ${L}단계`, '16px', '#ffe7a8', { ox: 0 });
      const bx = 210;
      const bw = W - bx - 24;
      this.add.rectangle(bx, y + 18, bw, 8, 0x0b0f26).setOrigin(0, 0.5).setStrokeStyle(1, 0x5a6090);
      const B = BALANCE.bond;
      const k = left === null ? 1 : 1 - left / (B.need[L + 1] - B.need[L]);
      this.add.rectangle(bx, y + 18, Math.max(2, bw * k), 8, def.color).setOrigin(0, 0.5);
      const nr = nextRewardLevel(save, key);
      const owned = [B.skillBoostAt, B.reviveHpAt, B.soloCardAt, B.auraAt].filter((x) => x <= L).map(bondReward);
      label(this, 124, y + 42, nr ? `${nr}단계: ${bondReward(nr)}` : '모든 이야기를 함께했어요', '12px', '#d9ccff', { ox: 0 });
      if (owned.length) label(this, 124, y + 60, `받은 것: ${owned.join(' · ')}`, '11px', '#8a90b0', { ox: 0, bold: false, wrap: W - 150 });
      box.on('pointerup', () => {
        if (me) return;
        save.companion = key;
        writeSave(save);
        this.scene.restart();
      });
    });

    makeButton(this, W / 2, H - 46, W - 60, 60, '메인으로', () => this.scene.start('Main'), { fontSize: '22px' });
    window.__wolyoung.screen = 'companions';
  }
}

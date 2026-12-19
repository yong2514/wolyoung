import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { loadSave, writeSave } from '../systems/save.js';
import { chosenRegion, chosenSima, regionOpen, shardsNeeded, regionPlaces, runMults, shardText } from '../systems/regions.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label, toast } from '../ui/menu.js';
import { formatTime } from '../ui/overlays.js';

const TOP = 70;
const ROW_H = 142;
const pct = (m) => `+${Math.round((m - 1) * 100)}%`;

// 지역·심마 고르기 (기획서 7·9번): 지역 3곳(기억 조각 10개마다 열림), 심마 0~10(클리어하면 다음 단계), 무한 모드 기록
export class RegionScene extends Phaser.Scene {
  constructor() { super('Regions'); }

  create() {
    const save = loadSave();
    const chosen = chosenRegion(save);
    const sima = chosenSima(save);
    menuBackground(this);
    label(this, W / 2, 36, '지역 · 심마', '28px', '#eef0ff');

    BALANCE.regions.forEach((r, i) => {
      const y = TOP + i * ROW_H + ROW_H / 2;
      const open = regionOpen(save, i);
      const me = i === chosen;
      const box = this.add.rectangle(W / 2, y, W - 20, ROW_H - 10, 0x141a3a, 0.94)
        .setStrokeStyle(me ? 3 : 1, me ? 0xffd36a : 0xb9a6e8, me ? 1 : 0.5).setInteractive();
      // 네 장소의 색을 작은 풍경처럼
      regionPlaces(r).forEach((p, k) => {
        this.add.rectangle(24, y - 48 + k * 25, 46, 23, open ? p.bg : 0x1a1e34).setOrigin(0, 0.5)
          .setStrokeStyle(1, open ? p.wall : 0x3a4060, 0.8);
      });
      const x = 84;
      if (!open) {
        label(this, x, y - 32, r.name, '21px', '#8a90b0', { ox: 0 });
        label(this, x, y + 2, `기억 조각 ${shardsNeeded(i)}개를 모으면 열려요`, '15px', '#dfe4f2', { ox: 0 });
        label(this, x, y + 28, `(지금 ${save.clears}개)`, '13px', '#8a90b0', { ox: 0, bold: false });
        box.on('pointerup', () => toast(this, `기억 조각이 ${shardsNeeded(i) - save.clears}개 더 필요해요`, '#d9ccff'));
        return;
      }
      label(this, x, y - 46, r.name, '21px', `#${r.color.toString(16).padStart(6, '0')}`, { ox: 0 });
      if (me) label(this, W - 24, y - 46, '고른 지역', '13px', '#ffd36a', { ox: 1 });
      label(this, x, y - 20, r.desc, '13px', '#dfe4f2', { ox: 0, bold: false });
      label(this, x, y + 2, `요괴: ${r.enemyText}`, '13px', '#b9a6e8', { ox: 0, bold: false });
      label(this, x, y + 23, `요황: ${r.patternText}`, '13px', '#b9a6e8', { ox: 0, bold: false });
      label(this, x, y + 46, i ? `요괴 체력 ${pct(r.enemyHp)} · 선옥 ${pct(r.seonok)}` : '기본 난이도', '13px', '#9fe8c8', { ox: 0 });
      box.on('pointerup', () => { if (!me) { save.region = i; writeSave(save); this.scene.restart(); } });
    });

    // 심마
    const y = TOP + 3 * ROW_H + 62;
    this.add.rectangle(W / 2, y + 12, W - 20, 138, 0x141a3a, 0.94).setStrokeStyle(1, 0xff9a8a, 0.6);
    label(this, W / 2, y - 30, sima ? `심마 ${sima}단계` : '심마 없음', '22px', sima ? '#ffb0a0' : '#dfe4f2');
    const set = (n) => { save.sima = n; writeSave(save); this.scene.restart(); };
    makeButton(this, 48, y - 20, 56, 52, '−', () => { if (sima > 0) set(sima - 1); }, { fontSize: '28px', depth: 10, fill: sima > 0 ? 0x2a3370 : 0x1b2148 });
    makeButton(this, W - 48, y - 20, 56, 52, '+', () => {
      if (sima < save.simaMax) set(sima + 1);
      else toast(this, sima >= BALANCE.sima.max ? '가장 높은 단계예요' : sima ? `심마 ${sima}단계를 클리어하면 열려요` : '봉인에 한 번 성공하면 열려요', '#d9ccff');
    }, { fontSize: '28px', depth: 10, fill: sima < save.simaMax ? 0x2a3370 : 0x1b2148 });
    const m = runMults({ enemyHp: 1, enemyDamage: 1, seonok: 1 }, sima);
    label(this, W / 2, y + 2, `열린 단계 ${save.simaMax} / ${BALANCE.sima.max}`, '13px', '#8a90b0', { bold: false });
    label(this, W / 2, y + 28, sima ? `요괴 체력·공격 ${pct(m.hp)} · 수 ${pct(m.count)}` : '마음이 고요하다', '14px', '#ffb0a0', { bold: false });
    label(this, W / 2, y + 52, sima ? `점수 ${pct(m.score)} · 선옥 ${pct(m.seonok)}` : '단계를 올리면 점수와 선옥이 늘어요', '14px', '#9fe8c8');

    label(this, W / 2, y + 104, save.endlessBest ? `무한 모드 최고 ${formatTime(save.endlessBest * 1000)}` : '무한 모드: 요황을 쓰러뜨린 뒤 고를 수 있어요', '14px', '#ffd36a');
    label(this, W / 2, y + 126, shardText(save), '14px', '#d9ccff', { bold: false });

    const half = (W - 70) / 2;
    makeButton(this, 30 + half / 2, H - 50, half, 60, '기억 조각 보기', () => this.scene.start('Memories', {}), { fontSize: '18px' });
    makeButton(this, W - 30 - half / 2, H - 50, half, 60, '메인으로', () => this.scene.start('Main'), { fontSize: '20px' });
    window.__wolyoung.screen = 'regions';
  }
}

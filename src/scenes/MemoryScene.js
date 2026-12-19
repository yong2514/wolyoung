import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { MEMORIES } from '../data/memories.js';
import { loadSave } from '../systems/save.js';
import { shardCount } from '../systems/regions.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label } from '../ui/menu.js';

const TOP = 108;
const ROW_H = 62;

// 기억 조각 보기 (기획서 9번): 클리어마다 하나씩 되찾은 월영의 기억. 지역마다 한 쪽(10개)
export class MemoryScene extends Phaser.Scene {
  constructor() { super('Memories'); }

  create(data) {
    const n = shardCount(loadSave());
    const per = BALANCE.shard.perRegion;
    const pages = BALANCE.regions.length;
    const page = data?.page ?? Math.min(pages - 1, Math.floor(Math.max(0, n - 1) / per)); // 처음엔 가장 최근 조각이 있는 쪽
    const r = BALANCE.regions[page];
    menuBackground(this);
    label(this, W / 2, 36, '기억 조각', '28px', '#eef0ff');
    label(this, W / 2, 76, `${r.name}의 기억 ${Math.min(per, Math.max(0, n - page * per))} / ${per}`, '16px', `#${r.color.toString(16).padStart(6, '0')}`);

    for (let i = 0; i < per; i++) {
      const id = page * per + i;
      const have = id < n;
      const y = TOP + i * ROW_H + ROW_H / 2;
      this.add.rectangle(W / 2, y, W - 24, ROW_H - 6, have ? 0x1c2450 : 0x10142c, 0.94).setStrokeStyle(1, have ? r.color : 0x3a4060, 0.6);
      label(this, 34, y, `${id + 1}`, '14px', have ? '#ffd36a' : '#5a6090');
      label(this, 58, y, have ? MEMORIES[id] : '아직 되찾지 못한 기억', '14px', have ? '#eef0ff' : '#5a6090', { ox: 0, bold: false, wrap: W - 88, lineSpacing: 2 });
    }

    const go = (p) => this.scene.restart({ page: p });
    makeButton(this, 64, H - 50, 72, 60, '◀', () => { if (page > 0) go(page - 1); }, { fontSize: '22px', fill: page > 0 ? 0x2a3370 : 0x141a3a });
    makeButton(this, W / 2, H - 50, 150, 60, '돌아가기', () => this.scene.start('Regions'), { fontSize: '20px' });
    makeButton(this, W - 64, H - 50, 72, 60, '▶', () => { if (page < pages - 1) go(page + 1); }, { fontSize: '22px', fill: page < pages - 1 ? 0x2a3370 : 0x141a3a });
    window.__wolyoung.screen = 'memories';
  }
}

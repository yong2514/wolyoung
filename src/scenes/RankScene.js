import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { loadSave, writeSave } from '../systems/save.js';
import { fetchTop, fetchRank, rankWeek, sendBest } from '../systems/ranking.js';
import { askNickname } from '../ui/nickname.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label } from '../ui/menu.js';

const ROW = 25;
const TOP = 118;

// 「순위」 화면 (기획서 10번): 이번 주 순위표 · 내 기록 올리기(처음 한 번만 이름을 묻고, 그 뒤로는 저절로) · 멈추기
export class RankScene extends Phaser.Scene {
  constructor() { super('Rank'); }

  create() {
    const save = loadSave();
    const r = rankWeek(save);
    menuBackground(this, false);
    label(this, W / 2, 34, '주간 순위', '28px', '#eef0ff');
    label(this, W / 2, 66, '월요일 새벽 4시에 새로 시작해요', '13px', '#8a90b0', { bold: false });
    this.add.rectangle(W / 2, 92 + 276, W - 20, 552, 0x141a3a, 0.94).setStrokeStyle(1, 0xb9a6e8, 0.6);
    this.note = label(this, W / 2, 360, '순위를 불러오는 중…', '17px', '#b9a6e8', { align: 'center', wrap: W - 80, lineSpacing: 8 });

    const mine = r.best ? `내 이번 주 최고 ${r.best.score.toLocaleString('ko-KR')}점` : '이번 주 기록이 아직 없어요. 한 판 해 보세요!';
    this.mine = label(this, W / 2, 666, mine, '17px', '#ffe7a8');
    label(this, W / 2, 692, r.on ? `「${save.nick}」 이름으로 저절로 올라가요` : '올리면 이름과 판 기록을 누구나 볼 수 있어요', '13px', '#8a90b0', { bold: false });
    makeButton(this, W / 2, 736, W - 60, 56, r.on ? '올리기 멈추기' : '내 기록 올리기', () => (r.on ? this.leave(save) : this.join(save)),
      { fontSize: '21px', fill: r.on ? 0x1b2148 : 0x4a3590 });
    makeButton(this, W / 2, H - 42, W - 60, 56, '메인으로', () => this.scene.start('Main'), { fontSize: '21px' });
    window.__wolyoung.screen = 'rank';
    this.refresh(save);
  }

  /** 밀린 기록을 먼저 올리고 순위표를 받는다 */
  async refresh(save) {
    const alive = () => this.sys.isActive() && this.note.active;
    const r = save.rank;
    let fail = false;
    if (r.on) await sendBest(save).catch(() => { fail = true; });
    try {
      const list = await fetchTop();
      const rank = r.on && r.best && r.sent >= r.best.score ? await fetchRank(r.best.score) : null;
      if (!alive()) return;
      this.note.setText(list.length ? '' : '아직 아무도 없어요.\n첫 번째가 되어 보세요!');
      this.draw(list, save);
      if (rank) this.mine.setText(`내 이번 주 ${rank}위 · ${r.best.score.toLocaleString('ko-KR')}점`);
      else if (fail) this.mine.setText('내 기록을 올리지 못했어요. 나중에 다시 해 볼게요');
    } catch {
      if (alive()) this.note.setText('순위를 불러오지 못했어요.\n인터넷을 확인하고 다시 들어와 주세요.');
    }
  }

  draw(list, save) {
    list.forEach((x, i) => {
      const y = TOP + i * ROW + 4;
      const me = save.rank.on && x.nick === save.nick;
      if (me) this.add.rectangle(W / 2, y, W - 30, ROW - 2, 0x4a3590, 0.9);
      const c = me ? '#ffe7a8' : ['#ffd36a', '#dfe8ff', '#e8b890'][i] ?? '#dfe4f2';
      label(this, 24, y, `${i + 1}`, '15px', c, { ox: 0 });
      label(this, 58, y, x.nick, '15px', c, { ox: 0, bold: me || i < 3 });
      label(this, 262, y, x.score.toLocaleString('ko-KR'), '15px', c, { ox: 1 });
      label(this, W - 22, y, [BALANCE.realms.list[x.realm].name, x.sima ? `심마${x.sima}` : '', x.clear ? '봉인' : ''].filter(Boolean).join('·'), '11px', me ? c : '#b9a6e8', { ox: 1, bold: false });
    });
  }

  join(save) {
    askNickname(save, () => {
      save.rank.on = true;
      writeSave(save);
      this.scene.restart();
    }, true, '순위표에 보일 이름');
  }

  leave(save) {
    save.rank.on = false;
    writeSave(save);
    this.scene.restart();
  }
}

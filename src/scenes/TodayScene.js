import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { COMPANIONS } from '../data/companions.js';
import { SPELLS } from '../data/spells.js';
import { loadSave, writeSave } from '../systems/save.js';
import { today, missionsOf, challengeOf, setChallenge, weekNumber, skyOfWeek, chosenSky, skyRule } from '../systems/daily.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label } from '../ui/menu.js';

const rewardText = (r) => (r.lamps ? `혼등 ${r.lamps}` : `선옥 ${r.seonok}`);

// 「오늘」 화면 (기획서 9번): 출석 7칸 · 일일 임무 3개 · 오늘의 도전 · 이번 주 천기(켜고 끄기) · 업적으로 가기
export class TodayScene extends Phaser.Scene {
  constructor() { super('Today'); }

  create() {
    const save = loadSave();
    const d = today(save);
    const B = BALANCE.daily;
    menuBackground(this, false);
    label(this, W / 2, 32, '오늘', '28px', '#eef0ff');
    const panel = (top, h, color = 0xb9a6e8) => this.add.rectangle(W / 2, top + h / 2, W - 20, h, 0x141a3a, 0.94).setStrokeStyle(1, color, 0.6);
    const line = (x, y, s, size, color, ox = 0, bold = true) => label(this, x, y, s, size, color, { ox, bold });

    // 출석
    panel(60, 96);
    const n = save.attend.n;
    const inWeek = n ? ((n - 1) % B.attend.length) + 1 : 0; // 이번 바퀴에서 받은 칸
    line(24, 78, '출석', '17px', '#eef0ff');
    line(W - 24, 78, '하루 쉬어도 이어져요', '12px', '#8a90b0', 1, false);
    B.attend.forEach((r, i) => {
      const x = 44 + i * 50.5;
      const got = i < inWeek;
      const last = i === inWeek - 1;
      this.add.rectangle(x, 122, 46, 50, got ? 0x4a3590 : 0x10142c).setStrokeStyle(last ? 2 : 1, last ? 0xffd36a : 0x5a6090);
      line(x, 111, got ? '받음' : `${i + 1}일`, '12px', got ? '#d9ccff' : '#8a90b0', 0.5);
      line(x, 131, rewardText(r), '10px', r.lamps ? '#ffd36a' : '#9fe8c8', 0.5);
    });

    // 일일 임무
    panel(166, 168);
    line(24, 186, '오늘의 임무', '17px', '#eef0ff');
    line(W - 24, 186, '새벽 4시에 바뀌어요', '12px', '#8a90b0', 1, false);
    missionsOf(d.day).forEach((m, i) => {
      const y = 217 + i * 31;
      const p = d.progress[i];
      const ok = p >= m.goal;
      line(24, y, m.text, '15px', ok ? '#9fe8c8' : '#dfe4f2', 0, false);
      const count = m.yesNo ? '아직' : `${Math.floor(p).toLocaleString('ko-KR')} / ${m.goal.toLocaleString('ko-KR')}`;
      line(W - 24, y, ok ? '완료' : count, '14px', ok ? '#9fe8c8' : '#ffe7a8', 1);
    });
    line(W / 2, 314, d.bonus ? '모두 끝냈어요!' : `하나마다 선옥 ${B.missionSeonok} · 모두 끝내면 혼등 ${B.missionLamps}`, '13px', '#ffd36a', 0.5);

    // 오늘의 도전
    panel(344, 182, 0xffd36a);
    const c = challengeOf(d.day);
    const C = B.challenge;
    line(24, 365, '오늘의 도전', '17px', '#ffe7a8');
    line(W - 24, 365, '모두가 같은 판', '12px', '#8a90b0', 1, false);
    line(24, 394, `${COMPANIONS[c.comp].name} · ${c.spells.map((k) => SPELLS[k].name).join(' · ')}`, '17px', '#ffffff');
    line(24, 420, `수련 효과 없이 겨뤄요${d.best ? ` · 오늘 최고 ${d.best.toLocaleString('ko-KR')}점` : ''}`, '13px', '#b9a6e8', 0, false);
    line(24, 443, `${d.played ? '✓ ' : ''}한 판 하면 선옥 ${C.playSeonok}     ${d.cleared ? '✓ ' : ''}봉인하면 혼등 ${C.clearLamps}`, '13px', '#9fe8c8');
    makeButton(this, W / 2, 488, W - 60, 54, '도전하기', () => { setChallenge(true); this.scene.start('Game'); }, { fontSize: '21px', fill: 0x4a3590 });

    // 이번 주 천기
    panel(536, 168, 0x7fe0ff);
    const on = chosenSky(save) > 0;
    const rule = skyRule(skyOfWeek());
    line(24, 557, '이번 주 천기', '17px', '#bff0ff');
    line(W - 24, 557, '월요일에 바뀌어요', '12px', '#8a90b0', 1, false);
    line(24, 586, rule.name, '17px', '#ffffff');
    line(24, 612, rule.desc, '13px', '#dfe4f2', 0, false);
    makeButton(this, W / 2, 662, W - 60, 54, on ? '천기 켜짐 (누르면 끄기)' : '천기 켜기', () => {
      save.skyWeek = on ? 0 : weekNumber();
      writeSave(save);
      this.scene.restart();
    }, { fontSize: '19px', fill: on ? 0x1f6a7a : 0x1b2148 });

    const half = (W - 70) / 2;
    makeButton(this, 30 + half / 2, H - 52, half, 64, '업적', () => this.scene.start('Achievements'), { fontSize: '21px' });
    makeButton(this, W - 30 - half / 2, H - 52, half, 64, '메인으로', () => this.scene.start('Main'), { fontSize: '21px' });
    window.__wolyoung.screen = 'today';
  }
}

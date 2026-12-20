import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { COMPANIONS } from '../data/companions.js';
import { greetLine } from '../data/story.js';
import { loadSave, writeSave } from '../systems/save.js';
import { lampMax, nextGoal } from '../systems/meta.js';
import { chosenCompanion, bondLevel } from '../systems/bonds.js';
import { dayKey } from '../systems/stats.js';
import { chosenRegion, chosenSima, shardText } from '../systems/regions.js';
import { BALANCE } from '../config/balance.js';
import { leaveDuel } from '../systems/duel.js';
import { setChallenge, chosenSky } from '../systems/daily.js';
import { attend, checkAchievements, achievementText, todayLeft } from '../systems/progress.js';
import { keepStorage, isApp } from '../systems/app.js';
import { rankingOn } from '../systems/ranking.js';
import { showInstallGuide } from '../ui/installGuide.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label, toast } from '../ui/menu.js';

// 메인 화면 (기획서 10번): 「시작」이 가장 크고 엄지 자리. 그 아래 「수련」·「동료」·「설정」.
// 위에는 고른 동료와 (하루 첫 접속이면) 인사 한 줄, 선옥·혼등·최고 기록, 다음 목표 한 줄
export class MainScene extends Phaser.Scene {
  constructor() { super('Main'); }

  create() {
    leaveDuel(); // 메인으로 나오면 도전장·오늘의 도전은 끝
    setChallenge(false);
    const save = loadSave();
    // 출석(하루 한 번)과 판 밖에서 이룬 업적
    const news = [attend(save), achievementText(checkAchievements(save))].filter(Boolean);
    if (news.length) writeSave(save);
    menuBackground(this);
    label(this, W / 2, H * 0.1, '월영', '60px', '#eef0ff').setStroke('#4a3590', 8);
    label(this, W / 2, H * 0.1 + 48, '달그림자 아래, 봉인을 지켜라', '15px', '#b9a6e8', { bold: false });

    // 고른 동료
    const key = chosenCompanion(save);
    const def = COMPANIONS[key];
    const bond = bondLevel(save, key);
    // 동료(왼쪽)와 월영(오른쪽)이 마주 본다
    const pics = [this.add.image(W * 0.29, H * 0.32, def.portrait).setFlipX(true), this.add.image(W * 0.71, H * 0.32, 'playerPortrait')];
    for (const p of pics) p.setScale(0.64).setAlpha(0);
    this.tweens.add({ targets: pics, alpha: 1, y: H * 0.315, duration: 500, ease: 'Cubic.easeOut' });
    label(this, W / 2, H * 0.32 + 86, `${def.name} · 인연 ${bond}단계`, '15px', `#${def.color.toString(16).padStart(6, '0')}`);

    // 하루 첫 접속 인사 (새벽 4시 기준). 같은 날 다시 와도 한 번만
    const day = dayKey();
    if (save.greetDay !== day) {
      const line = greetLine(key, bond, Math.floor(Date.parse(day) / 86400000));
      const t = label(this, W / 2, H * 0.32 - 96, `“${line}”`, '15px', '#0b0f26', { depth: 8, align: 'center', wrap: W - 80 });
      t.setBackgroundColor('#dfe4f2').setPadding(10, 6, 10, 6).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, delay: 400, duration: 400 });
      save.greetDay = day;
      writeSave(save);
    }

    // 재화·기록 판
    const y = H * 0.48;
    this.add.rectangle(W / 2, y + 30, W - 40, 112, 0x141a3a, 0.92).setStrokeStyle(1, 0xb9a6e8, 0.6);
    label(this, W * 0.27, y, `선옥 ${save.seonok}`, '22px', '#9fe8c8');
    label(this, W * 0.73, y, `혼등 ${save.lamps} / ${lampMax(save)}`, '22px', '#ffd36a');
    const best = save.records[0]?.score ?? 0;
    label(this, W / 2, y + 36, `${best ? `최고 ${best.toLocaleString('ko-KR')}점` : '아직 기록이 없어요'}  ·  ${shardText(save)}`, '15px', '#dfe4f2', { bold: false });
    label(this, W / 2, y + 66, nextGoal(save), '15px', '#ffe7a8');

    // 지역·심마 고르기
    const region = BALANCE.regions[chosenRegion(save)];
    const sima = chosenSima(save);
    makeButton(this, W / 2, H * 0.48 + 136, W - 60, 48, `${region.name} · ${sima ? `심마 ${sima}단계` : '심마 없음'}${chosenSky(save) ? ' · 천기' : ''}  ▸`,
      () => this.scene.start('Regions'), { fontSize: '18px', fill: 0x1b2148 });

    makeButton(this, W / 2, H - 200, W - 60, 104, '시작', () => this.scene.start('Game'), { fontSize: '40px', fill: 0x4a3590 });
    const menu = [['오늘', 'Today'], ['수련', 'Upgrade'], ['동료', 'Companions'], ...(rankingOn() ? [['순위', 'Rank']] : []), ['설정', 'Settings']];
    const w = (W - 60 - 8 * (menu.length - 1)) / menu.length;
    menu.forEach(([text, scene], i) => {
      makeButton(this, 30 + w / 2 + i * (w + 8), H - 82, w, 64, text, () => this.scene.start(scene), { fontSize: '21px' });
    });
    if (todayLeft(save)) this.add.circle(30 + w - 9, H - 105, 5, 0xffd36a).setDepth(320); // 오늘 할 일이 남았다는 작은 점
    if (news.length) toast(this, news.join('\n'), '#ffe7a8', 490, 2600);
    if (save.firstRunDone) keepStorage(); // 기록을 지우지 말아 달라고 요청
    // 첫 클리어 뒤 한 번: 홈 화면에 추가하면 기록이 안전하다는 안내 (다른 알림이 떠 있으면 다음에)
    if (!save.installSeen && !isApp() && !news.length && (save.clears || save.records.some((r) => r.clear))) {
      save.installSeen = true;
      writeSave(save);
      showInstallGuide(this);
    }
    window.__wolyoung.screen = 'main';
  }
}

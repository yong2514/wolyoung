import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { loadSave, writeSave, resetSave, exportCode, importCode } from '../systems/save.js';
import { SETTING_NAMES, applySettings } from '../systems/settings.js';
import { statsLines } from '../systems/stats.js';
import { sfx } from '../systems/audio.js';
import { showInstallGuide } from '../ui/installGuide.js';
import { makeButton } from '../ui/button.js';
import { menuBackground, label, toast, copyText } from '../ui/menu.js';

const RESET_ARM_MS = 4000; // 초기화: 이 시간 안에 한 번 더 눌러야 지워진다

// 설정 화면 (기획서 10번): 효과음·배경음·진동·흔들림·왼손 모드, 저장 코드 복사/붙여넣기, 초기화(두 번 확인), 개발자 통계
export class SettingsScene extends Phaser.Scene {
  constructor() { super('Settings'); }

  create() {
    const save = loadSave();
    menuBackground(this, false);
    label(this, W / 2, 40, '설정', '30px', '#eef0ff');

    // 켜기·끄기 5가지 + 홈 화면 안내 (두 줄 세 칸)
    const cw = (W - 36) / 3;
    const cx = (i) => 12 + cw / 2 + (i % 3) * (cw + 6);
    Object.keys(SETTING_NAMES).forEach((k, i) => {
      const y = 100 + Math.floor(i / 3) * 64;
      const text = () => `${SETTING_NAMES[k]} ${save.settings[k] ? '켜짐' : '꺼짐'}`;
      const b = makeButton(this, cx(i), y, cw, 52, text(), () => {
        save.settings[k] = !save.settings[k];
        writeSave(save);
        applySettings(save);
        sfx.music.refresh();
        b.text.setText(text());
        b.bg.setStrokeStyle(2, save.settings[k] ? 0x9fe8c8 : 0x5a6090, 0.9);
      }, { fontSize: '14px', depth: 10 });
      b.bg.setStrokeStyle(2, save.settings[k] ? 0x9fe8c8 : 0x5a6090, 0.9);
    });
    makeButton(this, cx(5), 164, cw, 52, '홈 화면에 추가', () => showInstallGuide(this), { fontSize: '14px', depth: 10 });

    // 저장 코드: 다른 브라우저·폰으로 기록 옮기기
    label(this, W / 2, 236, '기록 옮기기 (저장 코드)', '16px', '#b9a6e8');
    const half = W / 2 - 24;
    makeButton(this, W * 0.25, 276, half, 52, '저장 코드 복사', () => copyText(this, exportCode(loadSave()), '저장 코드를 복사했어요'),
      { fontSize: '17px', depth: 10 });
    makeButton(this, W * 0.75, 276, half, 52, '저장 코드 넣기', () => this.paste(), { fontSize: '17px', depth: 10 });

    // 초기화: 두 번 눌러야 지워진다
    let armedUntil = 0;
    const reset = makeButton(this, W / 2, 344, W - 48, 50, '기록 모두 지우기', () => {
      if (this.time.now > armedUntil) {
        armedUntil = this.time.now + RESET_ARM_MS;
        reset.text.setText('정말 지울까요? 한 번 더 누르기').setColor('#ff9aa8');
        this.time.delayedCall(RESET_ARM_MS, () => { if (reset.text.active) reset.text.setText('기록 모두 지우기').setColor('#dfe4f2'); });
        return;
      }
      resetSave();
      applySettings(loadSave());
      this.scene.start('Game'); // 처음부터 (첫 판 각본)
    }, { fontSize: '17px', fill: 0x4a1f30, depth: 10 });

    // 개발자 통계
    label(this, W / 2, 400, '개발자 통계', '16px', '#b9a6e8');
    this.add.rectangle(W / 2, 400 + 160, W - 24, 296, 0x141a3a, 0.92).setStrokeStyle(1, 0xb9a6e8, 0.5);
    const lines = statsLines(save);
    label(this, 22, 422, lines.join('\n'), '12px', '#dfe4f2', { ox: 0, oy: 0, bold: false, wrap: W - 44, lineSpacing: 6 });
    makeButton(this, W * 0.25, H - 52, half, 60, '통계 복사', () => copyText(this, lines.join('\n'), '통계를 복사했어요'),
      { fontSize: '18px', depth: 10 });
    makeButton(this, W * 0.75, H - 52, half, 60, '메인으로', () => this.scene.start('Main'), { fontSize: '20px', depth: 10 });
    window.__wolyoung.screen = 'settings';
  }

  /** 저장 코드 붙여넣기 → 형식·검사값이 맞으면 확인 후 덮어쓰기 */
  paste() {
    const code = window.prompt('다른 기기에서 복사한 저장 코드를 붙여넣으세요');
    if (code === null || !code.trim()) return;
    const s = importCode(code);
    if (!s) { toast(this, '저장 코드가 맞지 않아요', '#ff9aa8'); return; }
    if (!window.confirm(`선옥 ${s.seonok} · 기록 ${s.records.length}개인 저장으로 바꿀까요?\n지금 기기의 기록은 사라져요.`)) return;
    writeSave(s);
    applySettings(s);
    toast(this, '기록을 옮겼어요');
    this.time.delayedCall(900, () => this.scene.restart());
  }
}


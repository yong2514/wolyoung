import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';
import { COMPANIONS } from '../data/companions.js';
import { encodeDuel, duelUrl, markDuel } from '../systems/duel.js';
import { writeSave } from '../systems/save.js';
import { PARAMS } from '../systems/params.js';
import { drawRecordCard } from '../ui/recordCard.js';
import { makeButton } from '../ui/button.js';
import { label, toast, copyText } from '../ui/menu.js';

const TOAST_Y = H - 212; // 「보내기」 바로 위
const CARD_KEY = 'recordCard';

// 공유 화면 (결과 화면 위에 겹쳐 뜬다). data: { mode: 'card' | 'duel', record, nick, save }
//  휴대폰 공유 창은 '누른 순간'에만 열 수 있어서, 그림·주소를 먼저 만들어 두고 「보내기」를 누르면 바로 연다
export class ShareScene extends Phaser.Scene {
  constructor() { super('Share'); }

  create(data) {
    this.add.rectangle(0, 0, W, H, 0x0b0f26, 0.97).setOrigin(0).setInteractive(); // 아래 결과 화면이 눌리지 않게
    if (data.mode === 'card') this.card(data); else this.duel(data);
  }

  bottom(main, onMain, side, onSide) {
    makeButton(this, W / 2, H - 150, W - 60, 74, main, onMain, { fontSize: '26px', fill: 0x4a3590 });
    const half = (W - 70) / 2;
    if (side) makeButton(this, 30 + half / 2, H - 60, half, 56, side, onSide, { fontSize: '19px' });
    makeButton(this, side ? W - 30 - half / 2 : W / 2, H - 60, half, 56, '닫기', () => this.scene.stop(), { fontSize: '19px', fill: 0x1b2148 });
  }

  card({ record, nick }) {
    const canvas = drawRecordCard(this, record, nick);
    if (this.textures.exists(CARD_KEY)) this.textures.remove(CARD_KEY);
    this.textures.addCanvas(CARD_KEY, canvas);
    this.add.image(W / 2, 24 + 312, CARD_KEY).setDisplaySize(351, 624);

    let file = null;
    canvas.toBlob((blob) => {
      if (!blob || !this.scene.isActive()) return;
      file = new File([blob], `월영_${record.score}점.png`, { type: 'image/png' });
      window.__wolyoung.share = { type: 'card', bytes: blob.size };
      const canSend = !!navigator.share && !!navigator.canShare?.({ files: [file] }); // 그림 공유가 되는 기기인지
      if (canSend) this.bottom('보내기', () => this.send({ files: [file] }, () => this.saveFile(file)), '그림 저장', () => this.saveFile(file));
      else this.bottom('그림 저장', () => this.saveFile(file));
    }, 'image/png');
  }

  duel({ record: r, nick, save }) {
    const code = encodeDuel({ ...r, nick });
    markDuel(save, code.slice(-14)); // 내가 만든 도전장으로는 혼등을 받지 않는다
    if (!PARAMS.debug) writeSave(save);
    const url = duelUrl(code);
    window.__wolyoung.share = { type: 'duel', url };
    const score = `${r.score.toLocaleString('ko-KR')}점`;
    const realm = BALANCE.realms.list[r.realm].name;
    label(this, W / 2, 60, '친구에게 도전장', '28px', '#eef0ff');
    this.add.image(W / 2, 250, COMPANIONS[r.comp].portrait);
    this.add.rectangle(W / 2, 450, W - 50, 150, 0x141a3a, 0.96).setStrokeStyle(2, 0xffd36a, 0.8);
    label(this, W / 2, 404, `${nick}님의 기록`, '17px', '#d9ccff');
    label(this, W / 2, 446, `${score} · ${realm} 경지`, '26px', '#ffe7a8');
    label(this, W / 2, 490, '넘어볼래?', '20px', '#ffffff');
    label(this, W / 2, 572, '주소를 받은 친구가 같은 판에 도전해요.\n친구가 이기면 혼등 1개를 받아요.', '15px', '#b9a6e8',
      { bold: false, align: 'center', lineSpacing: 6 });
    const msg = `월영 · ${nick}님의 기록: ${score}, ${realm} 경지. 넘어볼래?`;
    const copy = () => copyText(this, `${msg}\n${url}`, '도전장을 복사했어요', TOAST_Y);
    if (navigator.share) this.bottom('보내기', () => this.send({ text: msg, url }, copy), '주소 복사', copy);
    else this.bottom('도전장 복사', copy);
  }

  /** 휴대폰 공유 창. 사용자가 닫은 것은 그대로 두고, 안 되면 다른 방법으로 */
  send(what, fallback) {
    navigator.share(what).then(() => { if (this.scene.isActive()) toast(this, '보냈어요', undefined, TOAST_Y); },
      (e) => { if (e?.name !== 'AbortError' && this.scene.isActive()) fallback(); });
  }

  saveFile(file) {
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    document.body.append(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    toast(this, '그림을 저장했어요', undefined, TOAST_Y);
  }
}

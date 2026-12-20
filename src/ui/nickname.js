import { NICK_RE } from '../systems/duel.js';
import { writeSave } from '../systems/save.js';

// 닉네임 묻기: 첫 공유 때 한 번만 (기획서 10번). 한글·영문·숫자 2~8자. 한글 입력을 위해 이 창만 HTML 입력 칸을 쓴다
export function askNickname(save, done, persist = true, title = '친구에게 보일 이름') {
  if (NICK_RE.test(save.nick)) { done(save.nick); return; }
  const el = (tag, css, text = '') => {
    const e = document.createElement(tag);
    e.style.cssText = css;
    e.textContent = text;
    return e;
  };
  const font = 'font-family:system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;';
  const back = el('div', 'position:fixed;inset:0;z-index:50;background:rgba(11,15,38,.85);display:flex;justify-content:center;align-items:flex-start;padding-top:18vh;');
  back.id = 'nickname';
  const box = el('form', `${font}width:min(310px,84vw);background:#141a3a;border:2px solid #b9a6e8;border-radius:10px;padding:20px;color:#dfe4f2;text-align:center;box-sizing:border-box;`);
  box.noValidate = true;
  const input = el('input', `${font}width:100%;box-sizing:border-box;height:52px;margin:14px 0 6px;font-size:22px;text-align:center;border-radius:8px;border:1px solid #b9a6e8;background:#0b0f26;color:#fff;-webkit-user-select:text;user-select:text;`);
  input.maxLength = 8;
  input.autocomplete = 'off';
  input.setAttribute('aria-label', '닉네임');
  const msg = el('div', 'font-size:14px;min-height:22px;color:#b9a6e8;', '한글·영문·숫자 2~8자');
  const btn = (text, bg, type) => {
    const b = el('button', `${font}flex:1;height:52px;font-size:18px;font-weight:bold;border-radius:8px;border:1px solid #b9a6e8;background:${bg};color:#fff;`, text);
    b.type = type;
    return b;
  };
  const row = el('div', 'display:flex;gap:10px;margin-top:12px;');
  const cancel = btn('취소', '#1b2148', 'button');
  row.append(cancel, btn('확인', '#4a3590', 'submit'));
  box.append(el('div', 'font-size:20px;font-weight:bold;', title), input, msg, row);
  back.append(box);
  cancel.addEventListener('click', () => back.remove());
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    const nick = input.value.trim().normalize('NFC');
    if (!NICK_RE.test(nick)) { msg.textContent = '한글·영문·숫자로 2~8자만 쓸 수 있어요'; msg.style.color = '#ff9aa8'; return; }
    back.remove();
    save.nick = nick;
    if (persist) writeSave(save);
    done(nick);
  });
  document.body.append(back);
  input.focus();
}

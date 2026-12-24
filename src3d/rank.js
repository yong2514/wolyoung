import { rankingOn, fetchTop, fetchRank, postScore } from '../src/systems/ranking.js';
import { weekNumber } from '../src/systems/daily.js';
import { NICK_RE } from '../src/systems/duel.js';
import { askNickname } from '../src/ui/nickname.js';
import { BALANCE } from '../src/config/balance.js';
import { loadSave, writeSave } from './save.js';

// 주간 순위 (2D와 같은 서버·같은 순위표: supabase/ranking.sql, 주소·공개 키는 src/config/online.js). 로그인 없이 닉네임만.
// 서버 주소가 비어 있으면 이 기능은 화면에 나오지 않는다. 올리기는 「내 기록 올리기」를 누른 사람만 (그 뒤로는 저절로).
// 닉네임·점수는 글자로만 보여 준다 (textContent). 이상한 점수는 서버가 거른다.
const $ = (id) => document.getElementById(id);
export { rankingOn };

/** 저장의 이번 주 칸 (주가 바뀌었으면 새로. 올리기 선택은 그대로) */
function week(s) {
  const w = weekNumber();
  if (s.rank.week !== w) s.rank = { on: s.rank.on, week: w, best: null, sent: 0 };
  return s.rank;
}

/** 이번 주 최고 기록을 올린다. 보낼 것이 없으면 false */
async function sendBest() {
  const s = loadSave();
  const r = week(s);
  if (!r.best || r.best.score <= r.sent || !NICK_RE.test(s.nick)) return false;
  const { best } = r;
  await postScore(s.nick, best);
  const now = loadSave(); // 기다리는 동안 저장이 바뀌었을 수 있다 → 새로 읽어 그 칸만
  if (week(now).week === r.week) { now.rank.sent = Math.max(now.rank.sent, best.score); writeSave(now); }
  return true;
}

/** 판의 끝: 이번 주 최고면 적어 두고, 올리기로 한 사람이면 서버에 보낸다 (안 되면 다음에 다시) */
export function noteRank(g, win) {
  if (!rankingOn()) return;
  const sec = Math.floor(g.clock.now / 1000);
  if (sec < 1 || sec > 1800) return; // 서버가 받는 범위
  const s = loadSave();
  const r = week(s);
  const rec = { score: g.score, realm: g.realm.index, kills: g.stats.kills, sec, clear: win, sima: 0 };
  if (!r.best || rec.score > r.best.score) r.best = rec;
  writeSave(s);
  if (r.on) sendBest().catch(() => {});
}

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

/** 순위 화면 */
export function openRank() {
  const list = $('rankList');
  const note = $('rankNote');
  const send = $('rankSend');
  let open = true;
  const draw = async () => {
    const s = loadSave();
    const r = week(s);
    list.replaceChildren(el('p', 'wait', '순위를 불러오는 중…'));
    send.hidden = r.on;
    note.textContent = r.best ? `이번 주 내 최고 ${r.best.score}점${r.on ? ` · ${s.nick}` : ''}` : '이번 주에 한 판을 끝내면 기록이 생겨요.';
    try {
      if (r.on) await sendBest();
      const [top, mine] = await Promise.all([fetchTop(), r.best ? fetchRank(r.best.score) : null]);
      if (!open) return;
      list.replaceChildren();
      if (!top.length) list.append(el('p', 'wait', '아직 기록이 없어요. 첫 번째가 되어 보세요!'));
      top.forEach((t, i) => {
        const row = el('div', 'row');
        if (r.on && t.nick === s.nick) row.classList.add('done');
        const info = el('div', 'info');
        info.append(el('b', '', `${i + 1}위 ${t.nick}`), el('span', '', `${BALANCE.realms.list[t.realm].name}${t.clear ? ' · 요황 봉인' : ''}`));
        row.append(info, el('b', 'mark', `${t.score}`));
        list.append(row);
      });
      if (mine) note.textContent += `\n이 점수면 이번 주 ${mine}위${r.on ? '' : ' (아직 올리지 않았어요)'}`;
    } catch {
      if (open) list.replaceChildren(el('p', 'wait', '순위를 불러오지 못했어요.\n인터넷을 확인하고 다시 열어 주세요.'));
    }
  };
  send.onclick = () => {
    const s = loadSave();
    askNickname(s, (nick) => { // 닉네임은 형식(한글·영문·숫자 2~8자)을 지킨 것만 온다
      const now = loadSave();
      now.nick = nick;
      week(now).on = true;
      writeSave(now);
      draw();
    }, false, '순위에 보일 이름');
  };
  $('rankClose').onclick = () => { open = false; $('rank').hidden = true; };
  $('rank').hidden = false;
  draw();
}

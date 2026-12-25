import { newSeed } from '../src/systems/rng.js';
import { loadModels } from './assets.js';
import { loadPhysics } from './physics.js';
import { loadNav } from './nav.js';
import { View } from './view.js';
import { Input } from './input.js';
import { Game } from './game.js';
import { C3D } from './config.js';
import { SPELLS } from '../src/data/spells.js';
import { loadSave, recordRun, writeSave } from './save.js';
import { settings } from '../src/systems/settings.js';
import { sfx } from '../src/systems/audio.js';
import { runSeonok, nextGoal, openTraining } from './training.js';
import { drawRoster, chosen, chosenRegion, chosenSima, newlyMet } from './roster.js';
import { attend, noteRun, dailyLabel, openDaily, activeSky } from './daily.js';
import { rankingOn, noteRank, openRank } from './rank.js';
import { currentDuel, leaveDuel, duelLine, duelIntro, sendDuel } from './duel.js';
import { startEndless, endEndless } from './endless.js';
import { noteProgress, showTalks, achLabel, openAch, memLabel, openMem } from './progress.js';
import { BALANCE } from '../src/config/balance.js';
import { COMPANION_KEYS } from '../src/data/companions.js';

// 월영 3D: 받기(모형·물리·길 찾기) → 시작 → 한 판 → 결과 → 다시
const $ = (id) => document.getElementById(id);
const q = new URLSearchParams(location.search);
if (q.has('d')) location.replace(`${import.meta.env.BASE_URL}2d/${location.search}`); // 예전에 보낸 도전장 주소 → 2D 월영이 받아서 형식을 검사한다
const debug = q.get('debug') === '1';
const opts = { auto: debug && q.get('auto') === '1', god: debug && q.get('god') === '1', speed: debug ? Math.min(8, Number(q.get('speed')) || 1) : 1, seed: debug && /^\d{1,9}$/.test(q.get('seed') ?? '') ? Number(q.get('seed')) : null };
// 점검용: learn=법술:단계,법술:단계 (정해진 모양·아는 법술만 받는다)
if (debug && /^[a-zA-Z]{1,14}:[1-5](,[a-zA-Z]{1,14}:[1-5]){0,12}$/.test(q.get('learn') ?? '')) {
  opts.learn = q.get('learn').split(',').map((s) => s.split(':')).filter(([k]) => Object.hasOwn(SPELLS, k)).map(([k, l]) => [k, Number(l)]);
}
if (debug && COMPANION_KEYS.includes(q.get('comp'))) opts.companion = q.get('comp'); // 점검용: 이 동료와
if (debug && /^[0-3]$/.test(q.get('place') ?? '')) opts.place = Number(q.get('place'));
if (debug && /^[0-2]$/.test(q.get('region') ?? '')) opts.region = Number(q.get('region'));
if (debug && /^([0-9]|10)$/.test(q.get('sima') ?? '')) opts.sima = Number(q.get('sima')); // 점검용: 이 지역에서 // 점검용: 이 장소에서 시작
const hook = (window.__w3d = { ready: false, errors: [], game: null, fps: 0, C3D });
addEventListener('error', (e) => hook.errors.push(String(e.message)));
addEventListener('unhandledrejection', (e) => hook.errors.push(String(e.reason)));

const records = (s) => `최고 점수 ${s.best}${s.clears ? ` · 요황 봉인 ${s.clears}번` : ''}${s.lamps ? ` · 혼등 ${s.lamps}개` : ''}`;
/** 이 기기 순위: 위 3개 + 이번 판 */
const ranks = (s) => {
  const line = (r, i) => `${i + 1}위 ${r.score}점${r.win ? ' · 봉인' : ''}${i + 1 === s.rank ? ' ◀ 이번 판' : ''}`;
  const top = s.records.slice(0, 3).map(line);
  if (s.rank > 3) top.push(line(s.records[s.rank - 1], s.rank - 1));
  return top.length ? `\n\n순위 (이 기기)\n${top.join('\n')}${s.rank ? '' : '\n이번 판은 10위 밖'}` : '';
};

async function boot() {
  const say = (t) => { $('coverText').textContent = t; };
  let models;
  try {
    [models] = await Promise.all([loadModels((k) => { $('barFill').style.width = `${Math.round(k * 100)}%`; }), loadPhysics(), loadNav()]);
  } catch (e) {
    hook.errors.push(String(e));
    say('받지 못했어요.\n인터넷을 확인하고 화면을 눌러 주세요.');
    addEventListener('pointerup', () => location.reload(), { once: true });
    return;
  }
  const view = new View($('view'));
  const input = new Input($('view'));
  let game = null;
  let challenge = null;
  const start = () => {
    sfx.unlock(); // 소리는 첫 터치 뒤부터 낼 수 있다
    game?.dispose();
    const ch = challenge; // 오늘의 도전 (이번 한 판만)
    challenge = null;
    const duel = ch ? null : currentDuel(); // 친구 도전장: 같은 시드·같은 동료로
    const test = opts.auto || opts.god; // 점검용 판: 수련을 쓰지 않고 기록도 적지 않는다
    const region = opts.region ?? (ch ? 0 : duel ? duel.region : chosenRegion(loadSave())); // 지역 (오늘의 도전은 요괴 숲, 도전장은 보낸 사람과 같은 곳)
    const sima = opts.sima ?? (ch ? 0 : duel ? duel.sima : chosenSima(loadSave())); // 심마 단계
    const comp = opts.companion ?? ch?.comp ?? duel?.comp ?? chosen(loadSave());
    const bond = test ? 1 : ch ? BALANCE.daily.challenge.bond : loadSave().bonds[comp]; // 인연 단계 (오늘의 도전은 모두 같게)
    game = hook.game = new Game(view, models, input, { ...opts, bond, region, sima, seed: opts.seed ?? ch?.seed ?? duel?.seed ?? newSeed(), save: test || ch ? null : loadSave(), companion: comp, duel,
      challenge: ch, sky: test || ch || duel ? null : activeSky() }); // 천기는 보통 판에서만
    if (ch) game.hud.banner('오늘의 도전', '누구나 같은 판'); else if (game.sky.name) game.hud.banner(game.sky.name, game.sky.desc);
    const before = loadSave().clears;
    const metBefore = loadSave().met;
    game.onOver = (g) => {
      const R = g.result;
      const S = test ? { ...loadSave(), isBest: false, gained: 0, lampGain: 0, rank: 0, records: [] } : recordRun(g.score, R.win, runSeonok(g, R.win, loadSave().runs === 0), Math.floor(g.clock.now / 1000), g.placeIndex);
      const daily = test ? [] : noteRun(g, R.win); // 임무 (보상은 저절로)
      if (!test) noteRank(g, R.win); // 주간 순위 (켜져 있을 때만)
      const prog = test ? { lines: [], talks: [] } : noteProgress(g, R.win, metBefore, before); // 인연·업적
      daily.push(...prog.lines);
      const have = loadSave();
      say(`${R.win ? '요황을 봉인했다!' : R.reason}\n\n${g.regionIndex ? `${g.region.name} · ` : ''}${g.place.name} (${g.placeIndex + 1}/4)${g.sima ? ` · 심마 ${g.sima}단계` : ''} · ${Math.floor(g.clock.now / 1000)}초\n처치 ${g.stats.kills} · 대형 요괴 ${g.stats.bosses - (R.win ? 0 : g.bosses.current ? 1 : 0)}\n점수 ${g.score}${S.isBest ? ' · 신기록!' : ''}${g.duel ? `\n${duelLine(g)}` : ''}\n\n${records(S)}\n선옥 +${S.gained}${S.lampGain ? ` · 혼등 +${S.lampGain}` : ''}${daily.map((t) => `\n${t}`).join('')}\n가진 선옥 ${have.seonok}\n${nextGoal(have)}${newlyMet(before, S.clears).map((n) => `\n새 동료 ${n}을(를) 만났어요!`).join('')}${ranks(S)}`);
      drawRoster();
      $('trainOpen').hidden = $('dailyOpen').hidden = $('achOpen').hidden = $('memOpen').hidden = false;
      $('achOpen').textContent = achLabel();
      $('memOpen').textContent = memLabel();
      if (prog.talks.length) showTalks(prog.talks);
      $('rankOpen').hidden = !rankingOn();
      shareRec = test || g.score <= 0 ? null : { score: g.score, realm: g.realm.index, comp: g.companion.key, region: g.regionIndex, sima: g.sima, seed: g.seed };
      $('duelSend').hidden = !shareRec;
      $('duelLeave').hidden = !currentDuel();
      $('endlessGo').hidden = !R.win; // 요황을 봉인했으면 이어서 무한 모드
      $('dailyOpen').textContent = dailyLabel();
      $('start').textContent = '다시 하기';
      $('start').hidden = false;
      $('cover').style.display = 'flex';
      hook.over = { sec: Math.floor(g.clock.now / 1000), kills: g.stats.kills, level: g.leveling.level, place: g.placeIndex, win: R.win, reason: R.reason, score: g.score, revives: g.revive.used + g.revive.lampUsed, save: S };
    };
    game.onEndless = (g) => { // 무한 모드에서 쓰러짐
      const r = endEndless(g, !test);
      say(r.text);
      drawRoster();
      $('achOpen').textContent = achLabel();
      $('endlessGo').hidden = true;
      $('cover').style.display = 'flex';
      hook.endless = { sec: r.sec, level: r.level, kills: r.kills };
    };
    input.reset();
    $('cover').style.display = 'none';
    $('shareNote').textContent = '';
  };
  let shareRec = null; // 방금 끝난 판 (도전장으로 보낼 기록)
  $('endlessGo').addEventListener('click', () => { if (!game?.result?.win || game.endless) return; $('cover').style.display = 'none'; $('endlessGo').hidden = true; input.reset(); startEndless(game); });
  $('duelSend').addEventListener('click', () => { if (shareRec) sendDuel(shareRec, (t) => { $('shareNote').textContent = t; }); });
  $('duelLeave').addEventListener('click', () => { leaveDuel(); $('duelLeave').hidden = true; $('shareNote').textContent = '다음 판부터 보통 판이에요'; });
  $('duelLeave').hidden = !currentDuel();
  const intro = duelIntro();
  const first = loadSave();
  $('achOpen').textContent = achLabel();
  $('achOpen').addEventListener('click', openAch);
  $('memOpen').textContent = memLabel();
  $('memOpen').addEventListener('click', openMem);
  $('trainOpen').hidden = $('dailyOpen').hidden = $('achOpen').hidden = $('memOpen').hidden = first.runs === 0; // 첫 판이 끝날 때까지는 메뉴를 보이지 않는다
  $('dailyOpen').textContent = dailyLabel();
  $('dailyOpen').addEventListener('click', () => openDaily(() => {}, (ch) => { challenge = ch; start(); }));
  $('rankOpen').hidden = first.runs === 0 || !rankingOn(); // 서버 주소가 없으면 순위는 나오지 않는다
  $('rankOpen').addEventListener('click', openRank);
  const came = first.runs > 0 ? attend() : null; // 출석 (첫 판 뒤부터)
  $('trainOpen').addEventListener('click', () => openTraining(() => {}));
  drawRoster();
  const sound = (on) => { settings.sound = settings.music = on; sfx.music.refresh(); $('soundBtn').textContent = on ? '소리 켬' : '소리 끔'; };
  sound(first.sound);
  $('soundBtn').addEventListener('click', () => { const s = loadSave(); s.sound = !s.sound; writeSave(s); sound(s.sound); });
  $('bar').style.display = 'none';
  say(`손가락을 끌어 월영을 움직여요.\n법술은 저절로 나가요.\n레벨이 오르면 빛기둥의 카드를 주워요.\n30초를 버티면 대형 요괴가 나와요.${first.runs ? `\n\n${records(loadSave())}` : ''}${came ? `\n${came}` : ''}${intro ? `\n\n${intro}` : ''}`);
  $('start').hidden = false;
  $('start').addEventListener('click', start);
  if (opts.auto) start();
  hook.ready = true;

  let last = performance.now();
  let acc = 0;
  let n = 0;
  let slow = 0;
  const loop = (t) => {
    const d = t - last;
    last = t;
    acc += d; n++;
    if (acc >= 1000) {
      hook.fps = Math.round((n * 1000) / acc); acc = 0; n = 0;
      slow = game?.state === 'play' && hook.fps < C3D.perf.lowFps ? slow + 1 : 0; // 느린 기기: 그림자 → 또렷함 순서로 낮춘다
      if (slow >= C3D.perf.sec) { slow = 0; view.degrade(); hook.quality = view.quality; }
    }
    if (game) game.frame(d, t); else view.render();
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
boot();

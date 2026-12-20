import { BALANCE } from '../config/balance.js';
import { STORY, reviveLine } from '../data/story.js';
import { sfx } from '../systems/audio.js';
import { writeSave } from '../systems/save.js';
import { PARAMS } from '../systems/params.js';
import { runScore, addRecord, shortDate } from '../systems/score.js';
import { showResult } from '../ui/result.js';
import { victoryBurst } from '../systems/victory.js';
import { runRewards, addRewards, nextGoal } from '../systems/meta.js';
import { noteRunEnd, noteChoice } from '../systems/stats.js';
import { afterRun } from '../systems/bonds.js';
import { afterClear } from '../systems/regions.js';
import { checkDuel, duelLine } from '../systems/duel.js';
import { afterRunProgress } from '../systems/progress.js';
import { takeRecord } from '../ui/recordCard.js';
import { askNickname } from '../ui/nickname.js';
import { noteRank } from '../systems/ranking.js';
import { adsOn } from '../systems/ads.js';
import { startEndless, endEndless, endlessTime } from './endless.js';

const LAMP_LINE = '혼등이 아직 꺼지지 않았어요. 한 번 더 일어나요.';

// 판의 끝 흐름: 쓰러짐 → 인연 부활 → 혼등 부활(또는 끝) · 봉인 성공 · 봉인석 붕괴 · 결과 화면 · 자동 점검 결과
// sc = GameScene

/** 체력 0: 흑백 + 시간 멈춤 → 동료가 달려와 인연 부활 장면 (부활할 수 없으면 끝) */
export function onDeath(sc) {
  if (sc.state !== 'play') return;
  sc.state = 'dying';
  sc.joystick.reset();
  sc.effects.setGray(true);
  sfx.play('gameover');
  sc.effects.vibrate(200);
  const scripted = sc.firstRun.sealStruck && !sc.firstRun.scriptRevived; // 첫 판 각본 부활 (횟수에 안 셈)
  // 인연 부활을 썼으면 혼등을 하나 태워 한 번 더 (판당 최대 2번, 혼등이 있을 때만)
  const lamp = !scripted && sc.run.revivesLeft <= 0 && sc.run.lampsLeft > 0 && sc.save.lamps > 0;
  // 혼등이 없으면 광고 부활 (켜 두었을 때만. 혼등 부활과 합쳐 판에 한 번)
  const ad = !scripted && !lamp && sc.run.revivesLeft <= 0 && sc.run.lampsLeft > 0 && adsOn();
  if (!scripted && sc.run.revivesLeft <= 0 && !lamp && !ad) {
    sc.time.delayedCall(900, () => endRun(sc, 'dead'));
    return;
  }
  // 동료가 달려온다 (부르지 않았어도 쓰러지면 나타난다)
  const c = sc.companion;
  if (!c.active) c.appear();
  sc.tweens.add({ targets: c, x: sc.player.x - 30, y: sc.player.y, duration: 500, ease: 'Cubic.easeOut',
    onUpdate: () => { c.sprite.setPosition(c.x, c.y); c.shadow.setPosition(c.x, c.y + 20); } });
  const line = scripted ? STORY.seoha.scriptRevive : lamp ? LAMP_LINE : reviveLine(c.key, c.bond, sc.fxRng);
  sc.time.delayedCall(700, () => sc.scene.launch('Revive', {
    companion: c.key, line, scripted, auto: !!sc.auto, lamps: lamp ? sc.save.lamps : 0, ad,
    onRevive: () => revive(sc, scripted, lamp, ad),
    onGiveUp: () => endRun(sc, 'dead'),
  }));
}

/** 인연 부활(혼등 부활): 체력 50%(인연 5단계부터 70%), 3초 무적, 동료 법술이 크게 터져 주변을 쓸어낸다 */
function revive(sc, scripted, lamp, ad) {
  const R = BALANCE.revive;
  const p = sc.player;
  const now = sc.clock.now;
  sc.effects.setGray(false);
  const B = BALANCE.bond;
  p.hp = p.maxHp * (lamp || ad ? BALANCE.meta.lamp.reviveHpRatio : sc.companion.bond >= B.reviveHpAt ? B.reviveHpRatio : R.hpRatio);
  p.invulnUntil = now + R.invulnMs;
  sc.companion.burst(now);
  if (!sc.companion.active) sc.time.delayedCall(900, () => { if (!sc.companion.active) sc.companion.leave(); }); // 살려 주고 떠남
  if (scripted) sc.firstRun.afterScriptRevive(now);
  else if (lamp) { // 혼등은 바로 줄여 저장 (판 중간에 꺼도 다시 생기지 않게)
    sc.run.lampsLeft--; sc.stats.revives++; sc.stats.lampRevives++;
    sc.save.lamps--;
    if (!PARAMS.debug) writeSave(sc.save);
  } else if (ad) { sc.run.lampsLeft--; sc.stats.revives++;
  } else { sc.run.revivesLeft--; sc.stats.revives++; }
  sc.cameras.main.flash(300, 230, 220, 255);
  sc.state = 'play';
}

/** 요황 처치: 큰 폭발 연출 → 잠시 뒤 결과 (봉인 성공) */
export function clearRun(sc, x = sc.player.x, y = sc.player.y) {
  sc.state = 'over';
  sc.joystick.reset();
  victoryBurst(sc, x, y, '봉인 성공!');
  if (sc.auto) { endRun(sc, 'clear'); return; }
  sc.time.delayedCall(BALANCE.victory.resultDelayMs, () => endRun(sc, 'clear'));
}

/** 요황이 120초 안에 쓰러지지 않음 */
export function loseRun(sc) {
  sc.state = 'over';
  sc.joystick.reset();
  sfx.play('gameover');
  sc.cameras.main.shake(600, 0.02);
  endRun(sc, 'seal');
}

const ENDS = {
  clear: { title: '봉인 성공!', color: '#ffe7a8', sub: '요황을 다시 봉인했다', auto: '클리어' },
  seal: { title: '봉인석이 부서졌다…', sub: '요황이 봉인석을 부쉈다', auto: '봉인석 붕괴' },
  dead: { title: '쓰러졌다…', auto: '사망' },
};

/** 판의 끝: 점수·순위·재화·인연 저장 → 결과 화면 → (인연이 올랐거나 새 동료를 만났으면) 대화 → 새 판 또는 메인 */
function endRun(sc, kind) {
  sc.state = 'over';
  sc.effects.setGray(false);
  const leave = (which, dialogs) => playDialogs(sc, dialogs, false, () => (which === 'retry' ? sc.scene.restart() : sc.scene.start('Main')));
  if (sc.endless) { // 무한 모드의 끝: 버틴 시간만 따로
    if (sc.auto) finishAuto(sc, '무한 끝'); else endEndless(sc, leave);
    return;
  }
  const e = ENDS[kind];
  const first = sc.scripted;
  // 점수와 이 기기 순위표 (사용자 요청). 디버그 판은 저장하지 않는다
  const score = runScore(sc, kind === 'clear');
  const rec = { score, date: shortDate(), realm: BALANCE.realms.list[sc.realm.index].name,
    kills: sc.stats.kills, sec: Math.round(sc.clock.now / 1000), clear: kind === 'clear' };
  const { rank, list, prevBest } = addRecord(sc.save.records, rec);
  sc.stats.score = score;
  sc.stats.rank = rank;
  sc.lastRanking = { rank, list, prevBest };
  if (!PARAMS.debug) sc.save.records = list;
  if (first && !sc.isDebugFirst) { // 첫 판 각본은 기기당 한 번
    sc.save.firstRunDone = true;
  }
  checkDuel(sc, score); // 클리어 보너스까지 더한 점수로 친구 기록을 넘었나
  const record = takeRecord(sc, score, kind === 'clear'); // 기록 카드·도전장에 담을 것
  // 선옥·혼등 (이기든 지든) + 개발자 통계
  const reward = runRewards(sc, kind);
  const lampsGot = addRewards(sc.save, reward);
  noteRunEnd(sc.save, sc, kind);
  const bond = afterRun(sc, kind); // 인연 경험치·새 동료 (첫 판은 서하 인연 2단계)
  const won = kind === 'clear' && !first && (sc.save.firstRunDone || PARAMS.debug) ? afterClear(sc.save, sc.sima) : null; // 기억 조각·새 지역·다음 심마
  if (won) bond.dialogs.push(...won.dialogs);
  const news = afterRunProgress(sc, kind, score); // 임무·오늘의 도전·업적 (받은 것은 결과 화면에)
  if (!PARAMS.debug && !first) noteRank(sc.save, { score, realm: sc.realm.index, kills: rec.kills, sec: Math.floor(sc.clock.now / 1000), clear: rec.clear, sima: sc.sima });
  const goal = nextGoal(sc.save);
  if (!PARAMS.debug || (first && !sc.isDebugFirst)) writeSave(sc.save);

  const choose = (which) => { // 결과 화면 버튼: 다시 도전 · 메인
    noteChoice(sc.save, which);
    if (!PARAMS.debug) writeSave(sc.save);
    if (which === 'endless') startEndless(sc, bond.dialogs); else leave(which, bond.dialogs);
  };
  const share = (mode) => askNickname(sc.save, (nick) => { // 첫 공유 때만 이름을 묻는다
    noteChoice(sc.save, mode === 'card' ? 'shareCard' : 'shareDuel');
    if (!PARAMS.debug) writeSave(sc.save);
    sc.scene.launch('Share', { mode, record, nick, save: sc.save });
  }, !PARAMS.debug);
  if (won && PARAMS.endless) { startEndless(sc); return; }
  if (sc.auto) { finishAuto(sc, e.auto); if (first) playDialogs(sc, bond.dialogs, true, () => { window.__wolyoung.dialogDone = true; }); return; }
  showResult(sc, { title: e.title, color: e.color, sub: won?.line || (sc.daily ? '오늘의 도전' : e.sub), news, score, prevBest, rank, list,
    timeMs: sc.clock.now, kills: sc.stats.kills, button: first ? '계속' : '다시 도전',
    reward: { seonok: reward.seonok, lamps: lampsGot, totalSeonok: sc.save.seonok, totalLamps: sc.save.lamps }, goal, bond: bond.line,
    duel: duelLine(sc, score),
    share: first ? null : [{ label: '기록 카드', onTap: () => share('card') }, { label: '친구에게 도전장', onTap: () => share('duel') }].slice(0, sc.daily ? 1 : 2), // 오늘의 도전은 이미 모두 같은 판
    second: first ? null : { label: '메인', onTap: () => choose('toMain') },
    third: won ? { label: '무한 모드로 계속', onTap: () => choose('endless') } : null,
  }, () => (first ? playDialogs(sc, bond.dialogs, false, () => sc.scene.start('Main')) : choose('retry'))); // 첫 판: 대화 뒤 메인
}

/** 대화 장면을 차례로 (인연 단계가 오름·새 동료) → 다 보면 done */
function playDialogs(sc, list, auto, done) {
  if (!list.length) { done(); return; }
  const [d, ...rest] = list;
  sc.scene.launch('Dialog', { ...d, auto, onDone: () => sc.time.delayedCall(30, () => playDialogs(sc, rest, auto, done)) });
}

/** 자동 점검 결과 한 줄 */
export function finishAuto(sc, reason) {
  sc.state = 'over';
  const w = window.__wolyoung;
  const sec = (ms) => +(ms / 1000).toFixed(1);
  const r = {
    errors: w.errors,
    wave: sc.waves.index + 1,
    avgFps: Math.round(sc.perf.avg),
    maxEnemies: sc.stats.maxEnemies,
    timeSec: Math.round(sc.clock.now / 1000),
    kills: sc.stats.kills,
    elites: sc.stats.elites,
    chests: sc.stats.chests,
    level: sc.leveling.level,
    firstCardSec: sc.stats.firstCardMs === null ? null : sec(sc.stats.firstCardMs),
    firstCardRare: sc.stats.firstCardRare,
    realmSecs: sc.realm.times.slice(1).map(sec), // 축기·금단·원영·화신 돌파 시각(초)
    revives: sc.stats.revives,
    scripted: !!sc.scripted,
    sealStruck: sc.firstRun.sealStruck,
    scriptRevived: sc.firstRun.scriptRevived,
    kingSeen: !!sc.bosses.king,
    bossesSeen: sc.stats.bosses ?? 0,      // 나온 대형 요괴 수
    place: sc.arena.index + 1,             // 도달한 장소
    score: sc.stats.score ?? runScore(sc, reason === '클리어'),
    rank: sc.stats.rank ?? null,
    region: sc.region.key,
    sima: sc.sima,
    rule: sc.ruleIndex,
    daily: sc.daily?.day ?? null,
    endlessSec: sc.endless ? Math.round(endlessTime(sc) / 1000) : null, // 무한 모드로 버틴 시간
    endlessLevel: sc.endless?.level ?? 0,
    companion: sc.companion.key,
    compCasts: sc.stats.compCasts ?? 0,    // 동료 법술이 맞힌·쓴 횟수
    hp: Math.round(sc.player.hp),
    spells: sc.book.order.map((k) => `${k}${sc.book.level(k)}`).join(','),
    reason,
  };
  console.log(`[자동점검] 오류 ${r.errors}개, 도달 웨이브 ${r.wave}, 평균 프레임 ${r.avgFps}, 최대 요괴 ${r.maxEnemies}마리`
    + ` (${reason}, ${r.timeSec}초, ${sc.region.name}${r.sima ? ` 심마 ${r.sima}` : ''} 장소 ${r.place}, ${r.endlessSec === null ? '' : `무한 ${r.endlessSec}초(${r.endlessLevel}단계), `}대형 요괴 ${r.bossesSeen}, 점수 ${r.score}, 처치 ${r.kills}, 정예 ${r.elites}, 상자 ${r.chests}, Lv ${r.level}, 첫 카드 ${r.firstCardSec}초,`
    + ` 돌파 ${r.realmSecs.join('/')}초, 부활 ${r.revives}${r.scripted ? `, 첫 판 각본(봉인의 일격 ${r.sealStruck}, 각본 부활 ${r.scriptRevived})` : ''}, ${r.spells})`);
  w.result = r;
  if (!sc.scripted) {
    const { rank, list, prevBest } = sc.lastRanking
      ?? addRecord(sc.save.records, { score: r.score, date: shortDate(), realm: BALANCE.realms.list[sc.realm.index].name, clear: false });
    showResult(sc, { title: reason, score: r.score, prevBest, rank, list, timeMs: sc.clock.now, kills: sc.stats.kills },
      () => sc.scene.restart());
  }
}

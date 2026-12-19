import { BALANCE } from '../config/balance.js';
import { PARAMS } from '../systems/params.js';
import { writeSave } from '../systems/save.js';
import { noteChoice } from '../systems/stats.js';
import { showEndlessResult } from '../ui/result.js';

// 무한 모드 (기획서 7번): 요황을 쓰러뜨린 뒤 결과 화면에서 고른다. 그 판의 점수·보상은 이미 저장된 뒤.
//  30초마다 요괴가 강해지고 1분마다 요장. 쓰러지면 끝, 버틴 시간만 따로 기록한다 (save.endlessBest, 초)
//  sc.endless = { startAt, level, nextBossAt, kills0, base } (없으면 일반 판)

/** dialogs: 끝난 뒤에 보여 줄 대화 (인연·새 지역) */
export function startEndless(sc, dialogs = []) {
  const E = BALANCE.endless;
  const now = sc.clock.now;
  const en = sc.enemies;
  sc.endless = {
    startAt: now, level: 1, nextBossAt: now + E.bossEveryMs, kills0: sc.stats.kills, dialogs,
    seonok0: sc.stats.seonok, base: { hp: en.hpMult, dmg: en.dmgMult, count: sc.waves.countMult },
  };
  sc.bosses.current = null;
  sc.bosses.king = null;
  sc.bosses.enraged = false;
  const p = sc.player;
  p.heal(p.maxHp * E.startHeal);
  p.invulnUntil = now + E.startInvulnMs;
  sc.joystick.reset();
  sc.effects.setGray(false);
  sc.hud.banner('무한 모드', '30초마다 요괴가 강해진다');
  sc.state = 'play';
}

export function endlessTime(sc, now = sc.clock.now) { return now - sc.endless.startAt; }

/** 매 걸음: 단계 올리기 · 1분마다 요장 */
export function updateEndless(sc, now) {
  const E = BALANCE.endless;
  const s = sc.endless;
  const level = Math.floor(endlessTime(sc, now) / E.stepMs) + 1;
  if (level !== s.level) {
    s.level = level;
    const k = level - 1;
    sc.enemies.hpMult = s.base.hp * (1 + E.enemyHp * k);
    sc.enemies.dmgMult = s.base.dmg * (1 + E.enemyDamage * k);
    sc.waves.countMult = s.base.count * (1 + E.enemyCount * k);
    sc.hud.banner(`무한 ${level}단계`, '요괴가 더 강해졌다');
  }
  if (now >= s.nextBossAt && !sc.bosses.current) {
    s.nextBossAt = now + E.bossEveryMs;
    sc.bosses.spawnMid(now);
  }
}

/** 쓰러짐: 버틴 시간 기록 + 이어서 번 선옥 → 결과 → done('retry' | 'toMain') */
export function endEndless(sc, done) {
  const S = BALANCE.meta.seonok;
  const s = sc.endless;
  const sec = Math.floor(endlessTime(sc) / 1000);
  const kills = sc.stats.kills - s.kills0;
  const seonok = Math.round((sec / S.perSeconds + kills / S.perKills) * sc.mults.seonok) + sc.stats.seonok - s.seonok0;
  const prevBest = sc.save.endlessBest;
  sc.save.seonok += seonok;
  sc.save.endlessBest = Math.max(prevBest, sec);
  if (!PARAMS.debug) writeSave(sc.save);
  const go = (which) => {
    noteChoice(sc.save, which);
    if (!PARAMS.debug) writeSave(sc.save);
    done(which, s.dialogs);
  };
  showEndlessResult(sc, { sec, prevBest, level: s.level, kills, seonok, totalSeonok: sc.save.seonok },
    () => go('retry'), () => go('toMain'));
}

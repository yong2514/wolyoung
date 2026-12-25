import { BALANCE } from '../src/config/balance.js';
import { sfx } from '../src/systems/audio.js';
import { loadSave, writeSave } from './save.js';
import { ACH } from './progress.js';

// 무한 모드 (규칙·수치는 2D scenes/endless.js와 같다): 요황을 봉인한 뒤 결과 화면에서 고른다. 그 판의 점수·보상은 이미 저장된 뒤.
//  30초마다 요괴가 강해지고 1분마다 요장. 쓰러지면 끝, 버틴 시간만 따로 기록한다 (save.endlessBest, 초)
//  g.endless = { startAt, level, nextBossAt, kills0, seonok0, base, count, over } (없으면 보통 판)
const E = BALANCE.endless;
export const clockText = (sec) => `${Math.floor(sec / 60)}분 ${String(sec % 60).padStart(2, '0')}초`;

export function startEndless(g) {
  const now = g.clock.now;
  const en = g.enemies;
  g.endless = { startAt: now, level: 1, nextBossAt: now + E.bossEveryMs, kills0: g.stats.kills, seonok0: g.stats.seonok, base: { hp: en.hpMult, dmg: en.dmgMult }, count: 1, over: false };
  g.bosses.current = null;
  g.bosses.enraged = false;
  g.clock.scale = 1;
  const p = g.player;
  p.heal(p.maxHp * E.startHeal);
  p.invulnUntil = now + E.startInvulnMs;
  g.input.reset();
  g.waveIndex = -1;
  g.hud.banner('무한 모드', '30초마다 요괴가 강해진다');
  g.state = 'play';
}

export function endlessTime(g, now = g.clock.now) { return now - g.endless.startAt; }

/** 매 걸음: 단계 올리기 · 1분마다 요장 */
export function updateEndless(g, now) {
  const s = g.endless;
  const level = Math.floor(endlessTime(g, now) / E.stepMs) + 1;
  if (level !== s.level) {
    s.level = level;
    const k = level - 1;
    g.enemies.hpMult = s.base.hp * (1 + E.enemyHp * k);
    g.enemies.dmgMult = s.base.dmg * (1 + E.enemyDamage * k);
    s.count = 1 + E.enemyCount * k;
    g.hud.banner(`무한 ${level}단계`, '요괴가 더 강해졌다');
  }
  if (now >= s.nextBossAt && !g.bosses.current) {
    s.nextBossAt = now + E.bossEveryMs;
    g.bosses.scatterMinions();
    g.bosses.current = g.bosses.spawn('yojang', now);
  }
}

/** 쓰러짐: 버틴 시간 기록 + 이어서 번 선옥 → 결과 화면에 쓸 글 (keep: 저장에 적는 판인가) */
export function endEndless(g, keep) {
  const S = BALANCE.meta.seonok;
  const s = g.endless;
  const sec = Math.floor(endlessTime(g) / 1000);
  const kills = g.stats.kills - s.kills0;
  const seonok = Math.round((sec / S.perSeconds + kills / S.perKills) * g.region.seonok * (1 + BALANCE.sima.seonok * g.sima) * g.sky.seonok) + g.stats.seonok - s.seonok0;
  const save = loadSave();
  const prev = save.endlessBest;
  const lines = [`무한 모드 끝`, '', `버틴 시간 ${clockText(sec)}${keep && sec > prev ? ' · 신기록!' : ''}`, `무한 ${s.level}단계 · 처치 ${kills}`];
  if (keep) {
    save.seonok += seonok;
    save.endlessBest = Math.max(prev, sec);
    const got = ACH.filter((a) => !save.ach.includes(a.key) && a.test(save, null)); // '끝없는 밤' 등
    let bonus = 0;
    for (const a of got) { save.ach.push(a.key); bonus += a.seonok; }
    save.seonok += bonus;
    writeSave(save);
    lines.push('', `무한 모드 최고 ${clockText(save.endlessBest)}`, `선옥 +${seonok}`);
    if (got.length) lines.push(`업적 달성: ${got.map((a) => a.name).join(' · ')} · 선옥 +${bonus}`);
    lines.push(`가진 선옥 ${save.seonok}`);
  }
  sfx.play('gameover');
  return { sec, level: s.level, kills, seonok, text: lines.join('\n') };
}

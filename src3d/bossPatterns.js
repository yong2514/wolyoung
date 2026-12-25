import { sfx } from '../src/systems/audio.js';

// 지역마다 다른 요황 패턴 (규칙·수치는 2D bosses.js·bossZones.js와 같다). b = Bosses, e = 요황
const TAU = Math.PI * 2;

/** 천뢰 (천계 폐허): 요황에서 내 쪽으로 예고 원이 줄지어 → 차례로 폭발. 2단계는 세 줄 */
export function rain(b, e, c, ph, now) {
  const p = b.game.player;
  const aim = Math.atan2(p.z - e.z, p.x - e.x);
  const lines = c.lines[ph];
  for (let l = 0; l < lines; l++) {
    const a = aim + (l - (lines - 1) / 2) * c.spreadRad;
    for (let i = 1; i <= c.count; i++) b.putZone(e.x + Math.cos(a) * c.spacing * i, e.z + Math.sin(a) * c.spacing * i, c, c.warnMs + i * c.gapMs, now);
  }
}

/** 소용돌이 탄막 (봉인의 달): 빛을 모았다가 조금씩 돌면서 팔 여러 개로 탄을 흘린다. 끝나면 true */
export function spiral(b, e, v, ph, now) {
  const g = b.game;
  const ai = e.ai;
  const k = Math.min(1, 1 - (ai.t - now) / v.chargeMs);
  g.marks.sit(e.warn, e.x, e.z, e.radius * (2.2 - 1.2 * k));
  if (now < ai.t) return false;
  const cfg = { ...v, bulletDamage: v.bulletDamage * b.rageMult() };
  const arms = v.arms[ph];
  for (let i = 0; i < arms; i++) {
    const a = ai.ang + (i / arms) * TAU;
    g.bullets.fire(e.x, e.z, Math.cos(a), Math.sin(a), cfg, false);
  }
  if (ai.shots % 6 === 0) sfx.play('shoot');
  ai.ang += v.turnRad;
  ai.t = now + v.shotGapMs;
  return --ai.shots <= 0;
}

/** 지역 설명 한 줄 */
export function regionLine(r) {
  const x = (v) => (v === 1 ? '' : ` ×${v}`);
  return `${r.name} — ${r.desc}\n${r.enemyText} · 요황: ${r.patternText}${r.seonok === 1 ? '' : `\n요괴 체력${x(r.enemyHp)} · 공격력${x(r.enemyDamage)} · 선옥${x(r.seonok)}`}`;
}

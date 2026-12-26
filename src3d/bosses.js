import { BALANCE } from '../src/config/balance.js';
import { C3D } from './config.js';
import { rain, spiral } from './bossPatterns.js';
import { beginShowdown } from './showdown.js';

const WARN = 0xff9a2e;   // 예고 (주황)
const DANGER = 0xff5a3c; // 공격 (붉은)
const TAU = Math.PI * 2;

// 대형 요괴: 관문 안으로 들어가면 그 관문의 큰 요괴가 나온다 (mission.js). 첫 관문은 요장(돌진 + 부하 부르기), 마지막 관문은 요괴왕 결전(showdown.js).
//  마지막 장소의 마지막 관문은 요황(돌진·탄막·내려찍기, 50%에서 2단계, 75초 광폭화, 120초 넘으면 패배).
//  등 뒤를 맞히면 피해가 크다(facing). 몸을 천천히 돌리고, 걸을 때·돌진할 때 몸을 기울인다(pose).
//  몸은 요괴 목록(enemies)에 들어 있어 법술이 그대로 맞는다. 쫓아오기는 길 찾기가, 돌진은 여기서 직접 옮긴다.
export class Bosses {
  constructor(game) {
    this.game = game;
    this.current = null;  // 지금 장소의 대형 요괴
    this.kingAt = 0;      // 요황이 나온 시각
    this.travelAt = 0;    // 이때 다음 장소로 (대형 요괴를 쓰러뜨린 뒤)
    this.slowEnd = 0;     // 승리 연출의 느려짐이 끝나는 시각
    this.phase2 = false;
    this.enraged = false;
    this.done = false;    // 요황 처치 또는 패배로 끝남
    this.zones = [];      // 내려찍기 예고 원
    this.zoneFree = [];
  }

  get king() { return this.current?.key === 'yohwang' ? this.current : null; }

  get cfgKing() { return this.current?.def.giant ? this.current.def : BALANCE.boss.yohwang; } // 결전의 초대형 요괴는 제 수치

  rageMult() { return this.enraged ? this.cfgKing.enrageMult : 1; }

  /** 남은 시간 (봉인석 붕괴까지, ms) */
  kingTimeLeft(now) { return this.cfgKing.defeatSec * 1000 - (now - this.kingAt); }

  /** at: 나올 자리 { x, z } (없으면 주인공 둘레 먼 곳) */
  spawn(key, now, at = null) {
    const g = this.game;
    const a = g.rng.next() * TAU;
    const e = g.enemies.spawnAt(key, at?.x ?? g.player.x + Math.cos(a) * C3D.boss.spawnDist, at?.z ?? g.player.z + Math.sin(a) * C3D.boss.spawnDist, now, false, true);
    e.ai.next = now + 1500; // 처음 패턴까지
    e.ai.summonAt = now + (BALANCE.boss[key].summonEveryMs ?? 1e9);
    g.stats.bosses++;
    g.fx.shake(12);
    g.hud.banner(`${BALANCE.boss[key].name} 출현!`, key === 'yohwang' ? '봉인석을 지켜라' : '관문의 큰 요괴 · 등 뒤가 급소다');
    return e;
  }

  update(dt, now) {
    const g = this.game;
    // 마지막 관문 안으로 들어가면 그 장소의 요괴왕: 장소 1~3은 결전장으로, 마지막 장소는 요황이 나온다
    if (!this.current && !this.done && !this.travelAt && g.mission.ready(now)) {
      if (beginShowdown(g)) return;
      this.scatterMinions();
      this.current = this.spawn(g.place.boss, now);
      if (this.king) this.kingAt = now;
    }
    if (this.slowEnd && now >= this.slowEnd) { this.slowEnd = 0; g.clock.scale = 1; }
    if (this.travelAt && now >= this.travelAt) { this.travelAt = 0; if (!beginShowdown(g)) g.mission.report(); return; } // 결전이 남았으면 결전장으로
    this.stepZones(now);
    if (this.king && !this.done) { // 요황: 광폭화 · 120초 제한
      const t = now - this.kingAt;
      if (!this.enraged && t >= this.cfgKing.enrageSec * 1000) {
        this.enraged = true;
        g.hud.banner('광폭화!', '요황이 미쳐 날뛴다');
        g.fx.shake(12);
      }
      if (t >= this.cfgKing.defeatSec * 1000) { this.done = true; g.finish(false, '요황이 봉인석을 부쉈다'); }
    }
  }

  /** 대형 요괴 등장: 그 기운에 남은 요괴들이 흩어져 사라진다 (보스전에 집중. 처치로 세지 않음) */
  scatterMinions() {
    const g = this.game;
    for (const e of g.enemies.list.slice()) {
      g.fx.burst(e.x, e.y + e.radius, e.z, 3, 0x6a4a86, 160);
      g.enemies.remove(e);
    }
    g.bullets.list.length = 0;
  }

  /** 한 걸음 (enemies.update가 부른다). (dx, dz, d): 주인공 쪽 */
  step(e, s, now, dx, dz, d) {
    const B = BALANCE.boss;
    const ai = e.ai;
    if (ai.st === 'walk') ai.st = 'chase';
    // 멀어지면 빠르게 따라와서 화면 안에 머문다
    ai.run = (ai.run ?? 1) + ((d > B.catchUpRange ? C3D.boss.catchUp : 1) - (ai.run ?? 1)) * 0.04; // 갑자기 빨라지지 않고 서서히
    e.boost = ai.run * this.rageMult() * (this.phase2 ? this.cfgKing.phase2SpeedMult : 1);
    if (e.key === 'yojang') this.stepMid(e, s, now, dx, dz, d); else this.stepKing(e, s, now, dx, dz, d);
  }

  /** 맞은 쪽에 따른 피해 배율: 앞 · 옆 · 등 뒤. (dx, dz): 때린 곳에서 요괴 쪽 (없으면 1) */
  facing(e, dx, dz) {
    const d = Math.hypot(dx, dz);
    if (d < 1) return 1;
    const dot = -(Math.sin(e.angle) * dx + Math.cos(e.angle) * dz) / d; // 1 = 정면에서 맞음
    return dot > 0.35 ? C3D.boss.front : dot < -0.35 ? C3D.boss.back : C3D.boss.side;
  }

  /** 몸짓 (그릴 때): 걸을 때 쿵쿵 흔들리고, 돌진을 준비할 때 웅크렸다가 앞으로 쏠린다. [앞으로 기운 정도, 키 배율, 뜬 높이] */
  pose(e, t) {
    const st = e.ai.st;
    const [lean, tall] = st === 'dash' ? [0.42, 1.06] : st === 'windup' ? [-0.2, 0.86] : st === 'chase' ? [0.07 + 0.05 * Math.sin(t / 230), 1] : [0, 1.04];
    e.lean = (e.lean ?? 0) + (lean - (e.lean ?? 0)) * 0.14;
    e.tall = (e.tall ?? 1) + (tall - (e.tall ?? 1)) * 0.14;
    return [e.lean, e.tall, st === 'chase' ? Math.abs(Math.sin(t / 230)) * 5 * e.scale : 0];
  }

  /** 돌진: 예고선 → 돌진. 돌진이 끝나면 true */
  dash(e, c, s, now, dx, dz, d) {
    const g = this.game;
    const ai = e.ai;
    const en = g.enemies;
    if (ai.st === 'chase') {
      Object.assign(ai, { st: 'windup', t: now + c.windupMs, dx: dx / d, dz: dz / d, sx: e.x, sz: e.z, len: (c.dashSpeed * c.dashMs) / 1000 + e.radius });
      e.hold = true;
      en.warnTake(e, 'line', WARN);
    }
    if (ai.st === 'windup') {
      e.warn.material.opacity = 0.25 + 0.55 * (1 - (ai.t - now) / c.windupMs);
      g.marks.line(e.warn, ai.sx, ai.sz, ai.dx, ai.dz, ai.len, e.radius * 2);
      if (now >= ai.t) { ai.st = 'dash'; ai.t = now + c.dashMs; e.warn.material.color.set(DANGER); }
      return false;
    }
    const v = c.dashSpeed * s * this.rageMult();
    e.x += ai.dx * v; e.z += ai.dz * v;
    g.world.clamp(e, e.radius);
    en.place(e);
    e.warn.material.opacity = 0.5 * Math.max(0, (ai.t - now) / c.dashMs);
    if (now < ai.t) return false;
    e.hold = false;
    en.warnFree(e);
    return true;
  }

  summon(e, count, now) {
    const g = this.game;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU;
      g.enemies.spawnAt(g.enemies.chaserKey(), e.x + Math.cos(a) * (e.radius + 30), e.z + Math.sin(a) * (e.radius + 30), now);
    }
    g.marks.flash('ring', e.x, e.z, { r0: e.radius, r1: e.radius + 90, life: 420, color: WARN });
  }

  /** 요장: 쫓아오다 주기적으로 돌진, 잡귀 부르기 */
  stepMid(e, s, now, dx, dz, d) {
    const c = BALANCE.boss.yojang;
    const ai = e.ai;
    if (ai.st !== 'chase' || now >= ai.next) {
      if (this.dash(e, c, s, now, dx, dz, d)) { ai.st = 'chase'; ai.next = now + c.chargeEveryMs; }
    }
    if (now >= ai.summonAt) { this.summon(e, c.summonCount, now); ai.summonAt = now + c.summonEveryMs; }
  }

  /** 요황: 쫓아오다 패턴(돌진·탄막·내려찍기)을 번갈아. 2단계·광폭화 */
  stepKing(e, s, now, dx, dz, d) {
    const g = this.game;
    const c = this.cfgKing;
    const ai = e.ai;
    const ph = this.phase2 ? 1 : 0;
    if (!this.phase2 && e.hp <= e.maxHp * c.phase2At) {
      this.phase2 = true;
      e.swell = 1.12;
      g.hud.banner(`${e.def.name}의 분노`, '2단계');
      g.fx.shake(12);
      ai.summonAt = now;
    }
    const gap = c.patternGapMs[ph] / this.rageMult();
    if (ai.st === 'chase') {
      if (now >= ai.next) {
        const list = e.def.patterns ?? g.region.patterns; // 지역마다 패턴 하나가 다르다 (초대형 요괴는 제 패턴)
        const pick = list[Math.floor(g.rng.next() * list.length)];
        if (pick === 'charge') this.dash(e, c.charge, s, now, dx, dz, d);
        else if (pick === 'volley') {
          Object.assign(ai, { st: 'volley', t: now + c.volley.chargeMs, waves: c.volley.waves[ph] });
          e.hold = true;
          g.enemies.warnTake(e, 'ring', WARN);
          e.warn.material.opacity = 0.9;
        } else if (pick === 'spiral') {
          Object.assign(ai, { st: 'spiral', t: now + c.spiral.chargeMs, shots: c.spiral.shots[ph], ang: g.rng.next() * TAU });
          g.enemies.warnTake(e, 'ring', WARN);
          e.warn.material.opacity = 0.9;
        } else if (pick === 'rain') { rain(this, e, c.rain, ph, now); ai.next = now + gap; }
        else { this.slam(c.slam, ph, now); ai.next = now + gap; }
      }
    } else if (ai.st === 'volley') {
      const k = Math.min(1, 1 - (ai.t - now) / c.volley.chargeMs);
      g.marks.sit(e.warn, e.x, e.z, e.radius * (2.4 - 1.3 * k)); // 빛이 모인다
      if (now >= ai.t) {
        this.fireRing(e, c.volley, ph);
        if (--ai.waves > 0) ai.t = now + c.volley.waveGapMs;
        else { ai.st = 'chase'; ai.next = now + gap; e.hold = false; g.enemies.warnFree(e); }
      }
    } else if (ai.st === 'spiral') {
      if (spiral(this, e, c.spiral, ph, now)) { ai.st = 'chase'; ai.next = now + gap; g.enemies.warnFree(e); }
    } else if (this.dash(e, c.charge, s, now, dx, dz, d)) { ai.st = 'chase'; ai.next = now + gap; }
    if (this.phase2 && now >= ai.summonAt) { this.summon(e, c.summonCount, now); ai.summonAt = now + c.summonEveryMs; }
  }

  /** 탄막: 둥글게 퍼지는 탄 */
  fireRing(e, v, ph) {
    const g = this.game;
    const n = v.count[ph];
    const off = g.rng.next() * TAU;
    const cfg = { ...v, bulletDamage: v.bulletDamage * this.rageMult() };
    for (let i = 0; i < n; i++) g.bullets.fire(e.x, e.z, Math.cos(off + (i / n) * TAU), Math.sin(off + (i / n) * TAU), cfg, false);
    g.fx.shake(4);
  }

  /** 내려찍기: 내 자리 + 둘레에 예고 원 → warnMs 뒤 폭발 */
  slam(sl, ph, now) {
    const g = this.game;
    const p = g.player;
    for (let i = 0; i < sl.count[ph]; i++) {
      const a = g.rng.next() * TAU;
      const d = i === 0 ? 0 : g.rng.range(sl.radius, sl.spread);
      this.putZone(p.x + Math.cos(a) * d, p.z + Math.sin(a) * d, sl, sl.warnMs, now);
    }
  }

  /** 예고 원 하나: warnMs 뒤 폭발 (c: radius·damage) */
  putZone(x, zz, c, warnMs, now) {
    const g = this.game;
    const z = this.zoneFree.pop() ?? { fill: g.marks.plane('white', WARN, 0.15), ring: g.marks.plane('white', WARN, 0.8, true) };
    Object.assign(z, { x, z: zz, r: c.radius, warn: warnMs, at: now + warnMs, damage: c.damage * this.rageMult() * g.enemies.dmgMult * BALANCE.enemies.damageMult });
    z.fill.visible = z.ring.visible = true;
    g.marks.sit(z.fill, z.x, z.z, z.r);
    g.marks.sit(z.ring, z.x, z.z, z.r);
    this.zones.push(z);
  }

  stepZones(now) {
    const g = this.game;
    const p = g.player;
    for (let i = this.zones.length - 1; i >= 0; i--) {
      const z = this.zones[i];
      const k = 1 - (z.at - now) / z.warn; // 0 → 1
      z.fill.material.color.set(k > 0.75 ? DANGER : WARN);
      z.fill.material.opacity = 0.15 + 0.35 * k;
      if (now < z.at) continue;
      g.marks.flash('ring', z.x, z.z, { r0: z.r * 0.5, r1: z.r, life: 300, color: DANGER });
      g.marks.flash('disc', z.x, z.z, { r0: z.r * 0.6, r1: z.r * 1.3, life: 260, color: 0xffb070, alpha: 1 });
      g.marks.bolt(z.x, z.z, 0xffb070);
      g.fx.burst(z.x, g.terrain.heightAt(z.x, z.z) + 12, z.z, 10, DANGER, 300);
      if (Math.hypot(p.x - z.x, p.z - z.z) <= z.r + p.radius) p.hurt(z.damage, now);
      this.freeZone(i);
    }
  }

  freeZone(i) {
    const z = this.zones[i];
    z.fill.visible = z.ring.visible = false;
    this.zones.splice(i, 1);
    this.zoneFree.push(z);
  }

  clearZones() { for (let i = this.zones.length - 1; i >= 0; i--) this.freeZone(i); }

  onKilled(e) {
    const g = this.game;
    const now = g.clock.now;
    this.clearZones();
    this.current = null;
    this.phase2 = false;
    if (e.def.giant) { g.player.heal(g.player.maxHp * C3D.duel.winHeal); g.hud.toast('결전 승리! 체력 회복', '#ffc070'); }
    this.victory(e.x, e.z, `${e.def.name} 격파!`);
    if (e.key === 'yohwang') { this.done = true; g.finish(true, '요황을 봉인했다'); return; }
    if (g.endless) { g.cards.dropGroup(now); return; } // 무한 모드: 보상 카드만, 장소는 옮기지 않는다
    if (g.mission.bossDown(now)) return; // 관문의 큰 요괴: 다음 관문으로
    g.cards.dropGroup(now); // 이 장소의 싸움 끝 → 보상 카드 → 잠시 뒤 다음 장소로
    this.travelAt = now + BALANCE.arena.travelDelayMs;
  }

  /** 대형 요괴를 이겼을 때 큰 폭발 연출 (사용자 요청: 이겼다는 것을 크게) */
  victory(x, z, title) {
    const g = this.game;
    const V = BALANCE.victory;
    const B = C3D.boss;
    [0xffd36a, 0xffffff, 0xd9ccff, 0xffd36a, 0xbff0ff].forEach((c, i) => {
      g.marks.flash('ring', x, z, { r0: 20, r1: B.blast * (0.5 + i * 0.25), life: 700 + i * 160, color: c, alpha: 1 });
    });
    g.marks.flash('disc', x, z, { r0: 60, r1: B.blast, life: 650, color: 0xfff4d0, alpha: 1 });
    const y = g.terrain.heightAt(x, z) + 40;
    for (let k = 0; k < 4; k++) g.fx.burst(x, y, z, 26, k % 2 ? 0xffffff : 0xffd36a, 520);
    for (let k = 0; k < B.bolts; k++) g.marks.bolt(x + Math.cos((k / B.bolts) * TAU) * 60, z + Math.sin((k / B.bolts) * TAU) * 60, 0xffe9a8);
    g.fx.shake(22);
    if (navigator.vibrate) navigator.vibrate(V.vibrateMs);
    for (const m of g.enemies.list.slice()) { // 남은 잡몹이 줄줄이 터짐 (영기는 받는다)
      g.marks.flash('ring', m.x, m.z, { r0: 8, r1: 50, life: 320, color: 0xffd36a });
      g.enemies.kill(m, m.x - x, m.z - z, g.clock.now);
    }
    g.bullets.list.length = 0;
    g.clock.scale = V.slowScale; // 잠깐 느려짐 (게임 시간으로 끝을 잰다)
    this.slowEnd = g.clock.now + V.slowMs * V.slowScale;
    g.hud.banner(title, '');
  }
}

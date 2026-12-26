import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { poseKeeper, guardFacing, keeperAI } from './keepers.js';
import { C3D } from './config.js';
import { modelMaterial } from './assets.js';
import { M } from './physics.js';
import { AI, aiGoal } from './enemyAI.js';
import { Corpses } from './corpses.js';
import { sfx } from '../src/systems/audio.js';

// 요괴: 길 찾기 무리(Recast)가 움직이고, 종류·걸음마다 한 번에 그린다(InstancedMesh).
// 쓰러지면 물리(Jolt)로 날아가 구른다.
const FRAMES = 4;
const WHITE = new THREE.Color(1, 1, 1);
const FLASH = new THREE.Color(3.2, 3.2, 3.2);
const GOLD = new THREE.Color(1.5, 1.25, 0.7);
const ICE = new THREE.Color(0.55, 0.95, 1.7);
const SEAL = new THREE.Color(1.6, 1.45, 0.9);

export class Enemies {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.cap = C3D.enemyCap;
    this.nextId = 0;
    this.cursor = 0;
    this.hpMult = 1;   // 장소마다 강해짐 (game.powerUp)
    this.dmgMult = 1;
    this.orbMult = 1;
    this.mat = modelMaterial();
    this.sets = {}; // 종류 → 걸음마다 InstancedMesh
    this.defs = { ...Object.fromEntries(BALANCE.enemies.tiers.map((t) => [t.key, t])), ...BALANCE.enemies.types,
      ...Object.fromEntries(['yojang', 'yohwang'].map((k) => [k, { ...BALANCE.boss[k], boss: true }])),
      ...Object.fromEntries(C3D.duel.giants.map((d) => [d.key, { ...BALANCE.boss.yohwang, ...d, boss: true, giant: true, tint: new THREE.Color(...d.tint) }])) }; // 결전의 초대형 요괴
    this.m4 = new THREE.Matrix4();
    this.goal = { x: 0, z: 0 };
    this.at = { x: 0, z: 0 };
    this.walked = 0;
    this.warns = []; // 쉬는 예고 그림 (돌진선·탄 모으기·폭발 원)
    game.corpses = new Corpses(game, this.mat); // 쓰러진 요괴 (물리로 구르는 몸)
  }

  set(key) {
    if (this.sets[key]) return this.sets[key];
    const frames = this.game.models[this.defs[key].model ?? key].map((geo) => {
      const im = new THREE.InstancedMesh(geo, this.mat, this.cap);
      im.count = 0;
      im.frustumCulled = false;
      im.castShadow = true;
      im.setColorAt(0, WHITE);
      this.game.view.scene.add(im);
      return im;
    });
    return (this.sets[key] = frames);
  }

  /** 내 레벨에 맞는 쫓아오는 요괴 (가끔 한 단계 아래) */
  chaserKey() {
    const g = this.game;
    const tiers = BALANCE.enemies.tiers;
    let i = 0;
    while (i + 1 < tiers.length && g.leveling.level >= tiers[i + 1].fromLevel) i++;
    if (i > 0 && g.rng.chance(BALANCE.enemies.lowerTierChance)) i--;
    return tiers[i].key;
  }

  /** 길 앞쪽 먼 곳에서 나온다 */
  spawnRing(key, now, elite = false) {
    if (this.list.length >= this.cap) return;
    const g = this.game;
    const [r, s] = [g.rng.next(), g.rng.next()]; // 길 앞쪽(관문 쪽)에서 주로 나와 길을 막는다. 가끔 뒤에서
    this.spawnAt(key, (s * 2 - 1) * (g.world.laneW || C3D.spawnDist), g.player.z + (g.world.laneW ? (r < C3D.road.ahead ? -1 : 1) : Math.sin(r * 6.28)) * C3D.spawnDist, now, elite);
  }

  spawnAt(key, x, z, now, elite = false, boss = false) {
    if (this.list.length >= this.cap + (boss ? 6 : 4)) return null; // (분열귀가 나뉠 자리 4개 + 대형 요괴 자리는 남겨 둔다)
    const g = this.game;
    const pt = { x, z };
    g.world.clamp(pt, 40);
    g.world.block(pt, 30);
    const def = this.defs[key];
    const E = BALANCE.enemies;
    const grow = def.noGrowth ? 1 : 1 + E.hpGrowthPerMin * (now / 60000);
    const k = elite ? E.elite : { hpMult: 1, damageMult: 1, scale: 1, orbMult: 1 };
    const S = g.sky; // 이번 주 천기
    const speed = def.speed * S.speed * (boss ? 1 : 1 + (g.rng.next() - 0.5) * E.speedJitter);
    const e = {
      id: this.nextId++, key, def, elite, x: pt.x, z: pt.z, y: 0, angle: 0, born: now, flashUntil: 0,
      hp: def.hp * (boss ? 1 : grow) * this.hpMult * k.hpMult * S.hp, damage: def.damage * E.damageMult * this.dmgMult * k.damageMult * S.damage,
      radius: def.radius * k.scale, scale: k.scale * (def.scale ?? 1), orb: Math.round(def.orb * k.orbMult * this.orbMult * S.orb),
      speed, speedK: 1, slowMult: 1, slowUntil: 0, stunUntil: 0, dead: false,
      ai: { st: 'walk', t: 0, nextFire: 0 }, hold: false, swell: 1, warn: null,
    };
    e.agent = g.nav.add(e.x, e.z, e.radius, speed);
    e.maxHp = e.hp;
    g.nav.goto(e.agent, g.player.x, g.player.z);
    this.list.push(e);
    return e;
  }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    const list = this.list;
    // 한 걸음에 몇 마리씩만 길을 다시 묻는다 (주인공이 움직이므로)
    for (let i = 0; i < C3D.nav.retarget && list.length; i++) {
      this.cursor = (this.cursor + 1) % list.length;
      const e = list[this.cursor];
      if (e.post) continue; // 관문을 지키는 문지기는 제자리
      if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 > C3D.farDist ** 2) { this.relocate(e, now); continue; }
      const to = aiGoal(e, p, this.goal);
      g.nav.goto(e.agent, to.x, to.z);
    }
    g.nav.step(dt / 1000);
    for (let i = list.length - 1; i >= 0; i--) { // 뒤에서부터: 폭귀가 스스로 사라져도 안전
      const e = list[i];
      const k = now < e.stunUntil || e.hold ? 0.01 : (now < e.slowUntil ? e.slowMult : 1) * (e.boost ?? 1); // 멈춤(봉인)·느려짐(빙결)·대형 요괴의 따라붙기
      if (k !== e.speedK) { e.speedK = k; e.agent.maxSpeed = (e.speed * k) / M; }
      const pos = g.nav.read(e.agent, this.at);
      const [nx, nz] = [pos.x, pos.z];
      const [vx, vz] = [nx - e.x, nz - e.z];
      e.x = nx; e.z = nz;
      this.walked += Math.abs(vx) + Math.abs(vz); // 점검용: 요괴들이 걸은 거리
      const [dx, dz] = [p.x - e.x, p.z - e.z];
      const d2 = dx * dx + dz * dz;
      // 가까우면 주인공을, 멀면 가는 쪽을 본다
      let want = e.hold && e.ai.dx !== undefined ? Math.atan2(e.ai.dx, e.ai.dz) : d2 < 200 * 200 || vx * vx + vz * vz < 0.01 ? Math.atan2(dx, dz) : Math.atan2(vx, vz);
      want -= e.angle;
      e.angle += Math.atan2(Math.sin(want), Math.cos(want)) * (e.def.boss ? C3D.boss.turn : e.turn ?? 0.2); // 대형 요괴·방패 문지기는 굼뜨게 돈다
      const r = e.radius + p.radius;
      if (now - e.born <= C3D.spawnRiseMs || now < e.stunUntil || e.post) continue;
      if (d2 < r * r) p.hurt(e.damage, now);
      if (e.def.boss) g.bosses.step(e, dt / 1000, now, dx, dz, Math.sqrt(d2) || 1);
      else (e.keeper ? keeperAI : AI[e.key])?.(this, e, dt / 1000, now, dx, dz, Math.sqrt(d2) || 1); // 수문장은 모양마다 다른 공격
    }
    g.corpses.update(now);
  }

  /** (x, z) 둘레 r 안(몸 크기 포함)의 요괴를 out에 담아 돌려준다 (법술이 씀. 담은 뒤 쓰러져도 안전하게 e.dead를 본다) */
  within(x, z, r, out) {
    out.length = 0;
    for (const e of this.list) { const rr = r + e.radius; if ((e.x - x) ** 2 + (e.z - z) ** 2 <= rr * rr) out.push(e); }
    return out;
  }

  nearest(x, z, range) {
    let best = null;
    let bd = range * range;
    for (const e of this.list) { const d = (e.x - x) ** 2 + (e.z - z) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  }

  /** 법술로 때림. (fx, fz): 맞은 쪽 (없으면 주인공 쪽에서). blockable: 날아온 공격 — 방패귀가 앞에서 막는다 */
  hit(e, dmg, now, fx = this.game.player.x, fz = this.game.player.z, blockable = false) {
    if (e.dead) return;
    if (blockable && e.def.blockArcDeg) {
      const p = this.game.player;
      let da = Math.atan2(fz - e.z, fx - e.x) - Math.atan2(p.z - e.z, p.x - e.x);
      da = Math.atan2(Math.sin(da), Math.cos(da));
      if (Math.abs(da) <= (e.def.blockArcDeg * Math.PI) / 360) {
        dmg *= e.def.blockMult;
        this.game.fx.burst(e.x, e.y + e.radius * 1.5, e.z, 4, 0xdfe4f2, 160);
      }
    }
    this.damage(e, dmg, e.x - fx, e.z - fz, now);
  }

  /** 예고 그림 빌리기·돌려주기. kind: line·ring·disc */
  warnTake(e, kind, color) {
    const mk = this.game.marks;
    const m = e.warn = this.warns.pop() ?? mk.plane('white', color, 0.3);
    m.geometry = kind === 'line' ? mk.lineGeo : kind === 'ring' ? mk.ringGeo : mk.discGeo;
    m.material.color.set(color);
    m.material.opacity = 0.3;
    m.visible = true;
  }

  warnFree(e) {
    if (!e.warn) return;
    e.warn.visible = false;
    this.warns.push(e.warn);
    e.warn = null;
  }

  /** 요괴를 지금 자리(e.x, e.z)로 옮긴다 (돌진·밀려남) */
  place(e) { this.game.nav.teleport(e.agent, e.x, e.z); }

  /** 너무 멀어진 요괴는 주인공 둘레에 다시 나타난다 (공간에 끝이 없어 따돌릴 수 있으므로) */
  relocate(e, now) {
    const g = this.game;
    const a = g.rng.next() * Math.PI * 2;
    e.x = g.player.x + Math.cos(a) * C3D.spawnDist; e.z = g.player.z + Math.sin(a) * C3D.spawnDist;
    g.world.block(e, e.radius + 14);
    this.warnFree(e);
    Object.assign(e, { hold: false, born: now, swell: e.def.boss ? e.swell : 1 });
    e.ai.st = 'walk';
    this.place(e);
    g.nav.goto(e.agent, g.player.x, g.player.z);
  }

  /** 없애기 (처치 아님: 자폭) */
  remove(e) {
    e.dead = true;
    e.custom?.removeFromParent();
    this.warnFree(e);
    this.list.splice(this.list.indexOf(e), 1);
    this.game.nav.remove(e.agent);
  }

  slow(e, mult, ms, now) {
    if (e.def.boss) mult = Math.max(mult, BALANCE.boss.slowFloor); // 대형 요괴는 조금만 느려진다
    e.slowMult = Math.min(now < e.slowUntil ? e.slowMult : 1, mult);
    e.slowUntil = Math.max(e.slowUntil, now + ms);
  }

  stun(e, ms, now) { if (!e.def.boss) e.stunUntil = Math.max(e.stunUntil, now + ms); } // 대형 요괴는 멈추지 않는다

  /** 밀어내기 (호신강기) */
  push(e, dx, dz) {
    if (e.def.boss) return;
    e.x += dx; e.z += dz;
    this.game.world.clamp(e, e.radius);
    this.place(e);
    if (!e.hold) this.game.nav.goto(e.agent, this.game.player.x, this.game.player.z);
  }

  /** 맞음. (dx, dz): 맞은 방향 */
  damage(e, dmg, dx, dz, now) {
    const g = this.game;
    const k = e.def.boss ? g.bosses.facing(e, dx, dz) : e.shield ? guardFacing(e, dx, dz, now) : 1; // 대형 요괴·방패 문지기: 등 뒤를 맞히면 크게, 앞은 작게
    dmg *= k;
    if (g.book.lifesteal) g.player.heal(Math.min(dmg, e.hp) * g.book.lifesteal); // 흡혈공
    e.hp -= dmg;
    e.flashUntil = now + 90;
    g.hud.number(e.x, e.y + e.radius * 2.6, e.z, k > 1 ? `급소 ${Math.round(dmg)}` : Math.round(dmg), k > 1 ? '#ffd36a' : k < 1 ? '#9aa0b8' : '#ffffff');
    g.fx.burst(e.x, e.y + e.radius, e.z, 6, 0xe6dcff, 190);
    g.impact.pop(e.x, e.y + e.radius * 1.2, e.z, Math.min(130, 50 + dmg), 0xffffff, 130); // 맞는 순간 번쩍
    if (e.def.boss) { // 대형 요괴: 체력을 잃을 때마다 영기 구슬을 흘린다 → 보스전에도 카드가 나온다
      const step = e.maxHp * BALANCE.boss.shedEveryRatio;
      for (e.shed ??= step; e.maxHp - Math.max(0, e.hp) >= e.shed; e.shed += step) {
        const a = g.rng.next() * Math.PI * 2;
        g.orbs.drop(e.x + Math.cos(a) * (e.radius + 20), e.z + Math.sin(a) * (e.radius + 20), Math.max(1, Math.round(BALANCE.boss.shedOrb * C3D.boss.shedK)), true);
      }
    }
    if (e.hp <= 0) this.kill(e, dx, dz, now);
  }

  kill(e, dx, dz, now) {
    const g = this.game;
    this.remove(e);
    g.stats.kills++;
    if (e.def.boss) { g.bosses.onKilled(e); return; } // 대형 요괴: 큰 폭발 연출 (bosses.js)
    for (let k = 0; k < (e.def.splitCount ?? 0); k++) { // 분열귀: 작은 분열귀로 나뉜다
      const a = (k / e.def.splitCount) * Math.PI * 2 + g.rng.next();
      this.spawnAt('splitling', e.x + Math.cos(a) * 14, e.z + Math.sin(a) * 14, now);
    }
    if (e.elite) { g.stats.elites++; g.chests.drop(e.x, e.z); } // 정예는 보물상자를 떨어뜨린다
    sfx.play('kill');
    g.orbs.drop(e.x, e.z, e.orb);
    g.fx.burst(e.x, e.y + e.radius, e.z, e.elite ? 26 : 14, 0xb98cff, 300);
    g.impact.pop(e.x, e.y + e.radius, e.z, e.elite ? 240 : 150, 0xc9a6ff, 220);
    g.fx.shake(e.elite ? 6 : 1.5);
    g.corpses.toss(e, dx, dz, now);
  }

  /** 그리기: 종류·걸음마다 자리를 채운다 */
  draw(now, t) {
    const g = this.game;
    for (const frames of Object.values(this.sets)) for (const im of frames) im.count = 0;
    const el = this.m4.elements;
    const A = BALANCE.feel;
    for (const e of this.list) {
      const frames = this.set(e.key);
      const im = frames[(Math.floor(now / A.anim.demonMs) + e.id) % FRAMES];
      const top = g.terrain.heightAt(e.x, e.z);
      e.y = e.seen ? e.y + (top - e.y) * C3D.roof.enemyEase : top; // 지붕으로 날아오른다
      e.seen = true;
      if (e.custom) { poseKeeper(e, now, t, Math.min(1, (now - e.born) / C3D.spawnRiseMs)); continue; } // 수문장은 제 모양으로
      const rise = Math.min(1, (now - e.born) / C3D.spawnRiseMs); // 땅에서 솟아오름
      const w = Math.sin(t * A.enemyBobSpeed + e.id * 1.7) * A.enemyBob;
      const s = e.scale * e.swell * (0.3 + 0.7 * rise);
      const [c, sn] = [Math.cos(e.angle), Math.sin(e.angle)];
      const [lean, tall, hop] = e.def.boss ? g.bosses.pose(e, t) : [0, 1, 0];
      el[0] = c * s * (1 + w); el[1] = 0; el[2] = -sn * s * (1 + w); el[3] = 0;
      el[4] = sn * lean * s; el[5] = s * (1 - w) * tall; el[6] = c * lean * s; el[7] = 0;
      el[8] = sn * s * (1 + w); el[9] = 0; el[10] = c * s * (1 + w); el[11] = 0;
      el[12] = e.x; el[13] = e.y + hop - (1 - rise) * e.radius * 2; el[14] = e.z; el[15] = 1;
      const i = im.count++;
      im.setMatrixAt(i, this.m4);
      im.setColorAt(i, now < e.flashUntil ? FLASH : now < e.stunUntil ? SEAL : now < e.slowUntil ? ICE : e.elite ? GOLD : e.def.tint ?? WHITE);
    }
    for (const frames of Object.values(this.sets)) for (const im of frames) {
      im.instanceMatrix.needsUpdate = true;
      im.instanceColor.needsUpdate = true;
    }
  }
}

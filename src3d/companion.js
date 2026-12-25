import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { COMPANIONS } from '../src/data/companions.js';
import { STORY } from '../src/data/story.js';
import { modelMaterial } from './assets.js';
import { C3D } from './config.js';
import { SKILLS } from './companionSkills.js';

// 동료: 동료 카드를 주우면 summon.durationMs 동안 함께 싸운다. 3D판에서는 주인공 뒤만 따라다니지 않고 스스로 요괴를 찾아가 벤다 (사용자 요청, C3D.companion.fight).
// 요괴가 없으면 주인공 곁으로 돌아오고, 너무 멀어지면 곁으로 순간이동한다. 피해를 받지 않는다. 함께 있을 때 또 주우면 시간이 늘어난다. 지원 법술은 2D와 같다.
// 판마다 고른 동료 한 명(서하·운결·청란·묵진)이 나온다. 지원 법술은 companionSkills.js. 모형은 걸음 4장 + 서 있기 1장.
export class Companion {
  constructor(game, key = 'seoha', bond = 1) {
    this.game = game;
    this.bond = bond; // 인연 단계
    this.boost = bond >= BALANCE.bond.skillBoostAt ? BALANCE.bond.skillBoost : 1; // 3단계부터 지원 법술 강화 (피해·회복·멈춤 × boost, 검·불꽃 +1)
    this.soloUntil = 0; // 전용 법술 카드(7단계): 동료 없이도 이때까지 지원 법술이 나간다
    this.key = key;
    this.def = COMPANIONS[key];
    this.cfg = BALANCE.companion;
    this.skillCfg = BALANCE.companion[key];
    this.lines = STORY[key];
    this.frames = game.models[key];
    this.mesh = new THREE.Mesh(this.frames[4], modelMaterial({ rimK: 0.7 }));
    this.mesh.castShadow = true;
    this.mesh.visible = false;
    game.view.scene.add(this.mesh);
    this.x = 0; this.z = 0; this.angle = 0;
    this.walkT = 0;
    this.active = false; // 지금 함께 있나
    this.until = 0;      // 이때 떠남
    this.next = 0;       // 다음 지원 법술
    this.hitAt = 0;      // 다음 베기
    this.foe = null;     // 지금 노리는 요괴
    this.near = [];
    this.swords = [];    // 떨어지는 검
    this.free = [];
    this.geo = new THREE.ConeGeometry(4.5, 46, 4).rotateX(Math.PI); // 끝이 아래로
    this.mat = new THREE.MeshBasicMaterial({ color: this.def.color, transparent: true, opacity: 0.85, toneMapped: false });
    this.bubble = game.hud.tag();
    this.bubble.classList.add('bubble');
    this.bubbleUntil = 0;
    this.v = new THREE.Vector3();
    this.skill = SKILLS[key];
    this.skill.init?.(this);
  }

  /** 카드에 넣을 동료 정보 (systems/cards.js rollCards의 opts.companion) */
  get card() { return { key: this.key, name: this.def.name, skill: this.def.skill, color: this.def.color, solo: this.bond >= BALANCE.bond.soloCardAt }; }

  /** 전용 법술 카드를 주움: ms 동안 동료의 지원 법술을 내가 직접 쓴다 */
  solo(now, ms) { this.soloUntil = Math.max(this.soloUntil, now) + ms; this.next = Math.max(this.next, now + 300); }

  /** 궁합 법술 (함께 있을 때 그 법술 효과 +20%) */
  get synergy() { return this.active ? this.def.synergy : null; }

  /** 함께 있는 남은 시간 (ms, 없으면 0) */
  timeLeft(now) { return this.active ? Math.max(0, this.until - now) : 0; }

  /** 주인공 뒤쪽 자리 */
  spot(out) {
    const p = this.game.player;
    out.x = p.x - Math.sin(p.angle) * this.cfg.followDist;
    out.z = p.z - Math.cos(p.angle) * this.cfg.followDist;
    return out;
  }

  ring(r0, r1, life = 350) { this.game.marks.flash('ring', this.x, this.z, { r0, r1, life, color: this.def.color, alpha: 0.8 }); }

  /** 동료 카드를 주움: 함께 싸우기 (이미 있으면 시간이 늘어남) */
  summon(now) {
    const S = this.cfg.summon;
    this.game.stats.summons++;
    if (this.active) { this.until += S.durationMs; this.say(this.lines.summon.more); return; }
    this.active = true;
    this.until = now + S.durationMs;
    this.next = Math.max(this.next, now + 400);
    this.spot(this);
    this.angle = this.game.player.angle;
    this.mesh.visible = true;
    this.ring(6, 60);
    this.game.fx.burst(this.x, this.game.terrain.heightAt(this.x, this.z) + 40, this.z, 16, this.def.color, 260);
    this.say(this.lines.summon.come);
  }

  leave() {
    this.active = false;
    this.mesh.visible = false;
    if (this.game.clock.now >= this.soloUntil) this.skill.off?.(this);
    this.ring(60, 6, 400);
  }

  update(dt, now) {
    const g = this.game;
    if (this.active && now >= this.until) this.leave();
    this.stepSwords(dt, now);
    if (!this.active) { // 전용 법술 카드: 동료 없이 법술만
      if (now < this.soloUntil) this.cast(dt, now); else if (this.soloUntil) { this.soloUntil = 0; this.skill.off?.(this); }
      return;
    }
    const F = C3D.companion.fight;
    const p = g.player;
    const e = this.foe = this.pickFoe(F);
    const to = this.spot(this.v);
    let stop = 2;
    if (e) { to.x = e.x; to.z = e.z; stop = e.radius + F.reach; } // 요괴에게 다가가 그 앞에서 멈춘다
    const [dx, dz] = [to.x - this.x, to.z - this.z];
    const d = Math.hypot(dx, dz);
    if (Math.hypot(p.x - this.x, p.z - this.z) > F.teleport) { // 너무 멀면 곁으로 순간이동
      this.spot(this);
      this.ring(6, 40, 300);
    } else if (d > stop) {
      const k = Math.min(1 - stop / d, (Math.max(F.speed, e ? 0 : d * 5) * dt) / 1000 / d);
      this.x += dx * k; this.z += dz * k;
      let a = Math.atan2(dx, dz) - this.angle;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      this.angle += a * BALANCE.feel.anim.turn;
      this.walkT += dt;
    } else this.walkT = 0;
    if (e && d <= stop + F.range * 0.5 && now >= this.hitAt) this.strike(e, F, now);
    this.cast(dt, now);
  }

  /** 노릴 요괴: 주인공 둘레(leash) 안에서 나와 가장 가까운 요괴. 노리던 요괴가 살아 있고 범위 안이면 그대로 */
  pickFoe(F) {
    const g = this.game;
    const p = g.player;
    const f = this.foe;
    if (f && !f.dead && Math.hypot(f.x - p.x, f.z - p.z) <= F.leash + f.radius) return f;
    let best = null;
    let bd = Infinity;
    for (const e of g.enemies.within(p.x, p.z, F.leash, this.near)) { const d = (e.x - this.x) ** 2 + (e.z - this.z) ** 2; if (d < bd) { bd = d; best = e; } }
    return best;
  }

  /** 앞의 요괴들을 벤다 */
  strike(e, F, now) {
    const g = this.game;
    const a0 = Math.atan2(e.z - this.z, e.x - this.x);
    const dmg = (F.damage + F.perLevel * (g.leveling.level - 1)) * this.boost * g.book.damageMult;
    this.hitAt = now + F.attackMs;
    this.angle = Math.atan2(e.x - this.x, e.z - this.z);
    for (const o of g.enemies.within(this.x, this.z, F.range, this.near).slice()) {
      if (o.dead) continue;
      let d = Math.atan2(o.z - this.z, o.x - this.x) - a0;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      if (o === e || Math.abs(d) <= (F.arcDeg * Math.PI) / 360) g.enemies.hit(o, dmg, now, this.x, this.z);
    }
    g.marks.flash('fan', this.x, this.z, { r0: F.range * 0.4, r1: F.range, life: 200, color: this.def.color, alpha: 0.75, tex: 'glow', dir: a0, angleDeg: F.arcDeg });
    g.impact.pop(this.x + Math.cos(a0) * 26, g.terrain.heightAt(this.x, this.z) + 34, this.z + Math.sin(a0) * 26, 120, this.def.color, 170);
  }

  /** 지원 법술 */
  cast(dt, now) {
    const g = this.game;
    this.skill.step?.(this, dt, now);
    if (!this.skill.cast || now < this.next) return;
    this.next = now + this.skillCfg.cooldownMs;
    this.skill.cast(this, now);
    g.stats.compCasts++;
  }

  /** 검 한 자루가 (x, z)에 떨어진다 (그림만) */
  drop(x, z, now) {
    const s = this.free.pop() ?? this.newSword();
    if (!s) return;
    Object.assign(s, { x, z, at: now + C3D.companion.dropMs });
    s.mesh.visible = true;
    this.swords.push(s);
  }

  newSword() {
    if (this.swords.length >= C3D.companion.swords) return null;
    const mesh = new THREE.Mesh(this.geo, this.mat);
    this.game.view.scene.add(mesh);
    return { mesh };
  }

  stepSwords(dt, now) {
    const g = this.game;
    const K = C3D.companion;
    for (let i = this.swords.length - 1; i >= 0; i--) {
      const s = this.swords[i];
      const left = Math.max(0, (s.at - now) / K.dropMs);
      s.mesh.position.set(s.x, g.terrain.heightAt(s.x, s.z) + 23 + K.dropHeight * left * left, s.z);
      if (left > 0) continue;
      g.marks.flash('ring', s.x, s.z, { r0: 6, r1: 36, life: 220, color: this.def.color, alpha: 0.7 });
      s.mesh.visible = false;
      this.swords.splice(i, 1);
      this.free.push(s);
    }
  }

  /** 말풍선 한 줄 (실제 시간 ms) */
  say(text, ms = 1800) {
    this.game.hud.tagSet(this.bubble, text, '#0b0f26');
    this.bubbleUntil = performance.now() + ms;
  }

  draw(now) {
    const g = this.game;
    if (this.bubbleUntil && performance.now() >= this.bubbleUntil) { this.bubbleUntil = 0; g.hud.tagSet(this.bubble, ''); }
    if (!this.active) return;
    const y = g.terrain.heightAt(this.x, this.z);
    this.mesh.geometry = this.frames[this.walkT > 0 ? Math.floor(this.walkT / (BALANCE.feel.anim.walkMs * 2)) % 4 : 4];
    this.mesh.position.set(this.x, y, this.z);
    this.mesh.rotation.y = this.angle;
    if (this.bubbleUntil) g.hud.tagAt(this.bubble, this.v.set(this.x, y + C3D.companion.bubbleY, this.z));
  }
}

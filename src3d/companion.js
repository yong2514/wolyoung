import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { COMPANIONS } from '../src/data/companions.js';
import { STORY } from '../src/data/story.js';
import { modelMaterial } from './assets.js';
import { C3D } from './config.js';

// 동료 (규칙·수치는 2D와 같다): 동료 카드를 주우면 summon.durationMs 동안 주인공 뒤를 따라다니며 지원 법술을 쓴다.
// 멀어지면 곁으로 순간이동, 피해를 받지 않는다. 함께 있을 때 또 주우면 시간이 늘어난다.
// 지금 3D에는 서하(천검결: 둘레 요괴에게 검비)만 있다. 걸음 4장 + 서 있기 1장.
export class Companion {
  constructor(game, key = 'seoha') {
    this.game = game;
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
    this.near = [];
    this.swords = [];    // 떨어지는 검
    this.free = [];
    this.geo = new THREE.ConeGeometry(4.5, 46, 4).rotateX(Math.PI); // 끝이 아래로
    this.mat = new THREE.MeshBasicMaterial({ color: this.def.color, transparent: true, opacity: 0.85, toneMapped: false });
    this.bubble = game.hud.tag();
    this.bubble.classList.add('bubble');
    this.bubbleUntil = 0;
    this.v = new THREE.Vector3();
  }

  /** 카드에 넣을 동료 정보 (systems/cards.js rollCards의 opts.companion) */
  get card() { return { key: this.key, name: this.def.name, skill: this.def.skill, color: this.def.color, solo: false }; }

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
    this.ring(60, 6, 400);
  }

  update(dt, now) {
    const g = this.game;
    if (this.active && now >= this.until) this.leave();
    this.stepSwords(dt, now);
    if (!this.active) return;
    const to = this.spot(this.v);
    const [dx, dz] = [to.x - this.x, to.z - this.z];
    const d = Math.hypot(dx, dz);
    if (d > this.cfg.teleportDist) { // 너무 멀면 곁으로 순간이동
      this.ring(30, 6, 250);
      this.x = to.x; this.z = to.z;
      this.ring(6, 40, 300);
    } else if (d > 2) {
      const k = Math.min(1, (Math.max(BALANCE.player.speed * 1.1, d * 5) * dt) / 1000 / d);
      this.x += dx * k; this.z += dz * k;
      let a = Math.atan2(dx, dz) - this.angle;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      this.angle += a * BALANCE.feel.anim.turn;
      this.walkT += dt;
    } else this.walkT = 0;
    // 서하 · 천검결: 주인공 둘레 요괴 여러 마리에게 검이 떨어진다
    if (now < this.next) return;
    const c = this.skillCfg;
    this.next = now + c.cooldownMs;
    const p = g.player;
    const targets = g.enemies.within(p.x, p.z, c.radius, this.near);
    for (let k = 0; k < c.swords && targets.length; k++) {
      const e = targets.splice(Math.floor(g.rng.next() * targets.length), 1)[0];
      this.drop(e.x, e.z, now);
      g.enemies.hit(e, c.damage * g.book.damageMult, now);
      g.stats.compCasts++;
    }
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

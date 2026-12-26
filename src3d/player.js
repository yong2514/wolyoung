import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { modelMaterial } from './assets.js';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';
import { Dash } from './dash.js';

// 월영: 손가락을 따라 움직이고, 걷는 쪽을 바라본다. 걸음 8장 + 숨쉬기 4장을 바꿔 끼운다
export class Player {
  constructor(game) {
    const cfg = BALANCE.player;
    this.game = game;
    this.x = 0; this.z = 0; this.y = 0;
    this.radius = cfg.radius;
    this.speed = cfg.speed;
    this.maxHp = cfg.maxHp;
    this.hp = cfg.maxHp;
    this.invulnUntil = 0;
    this.veilUntil = 0;  // 은형부: 이때까지 투명 (요괴와 부딪쳐도 괜찮음)
    this.veiled = false;
    this.angle = 0;      // 바라보는 쪽 (0 = 화면 앞쪽)
    this.look = 0; this.lookUntil = 0; // 공격할 때 바라보는 쪽 · 그때까지
    this.lift = 0; this.lean = 0; // 문을 내리칠 때 뜨는 높이 · 앞뒤로 기우는 정도 (doorSmash.js)
    this.walkT = 0;
    this.stillT = 0;
    this.frames = game.models.player;
    this.mesh = new THREE.Mesh(this.frames[8], modelMaterial({ rimK: 0.7 }));
    this.mesh.castShadow = true;
    game.view.scene.add(this.mesh);
    // 발밑에 번지는 기운 (땅 위에 깔리는 빛)
    const L = C3D.light;
    this.aura = new THREE.Mesh(new THREE.PlaneGeometry(L.auraSize, L.auraSize).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: game.fx.glowTex, color: L.aura, transparent: true, opacity: L.auraAlpha, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.aura.renderOrder = 1;
    game.view.scene.add(this.aura);
    this.dash = new Dash(game, this); // 섬광보 (누르는 기술)
  }

  turn(to, k) {
    const d = to - this.angle;
    this.angle += Math.atan2(Math.sin(d), Math.cos(d)) * k;
  }

  /** 공격이 나가는 쪽(dir = atan2(dz, dx))을 바라본다 (사용자 요청: 공격은 바라보는 쪽으로) */
  face(dir, now) { this.look = Math.atan2(Math.cos(dir), Math.sin(dir)); this.lookUntil = now + C3D.lookMs; }

  /** move: { x, z } 이번 걸음에 움직일 거리 */
  update(dt, move, now) {
    const g = this.game;
    const R = C3D.roof;
    move = this.dash.step(dt, move, now);
    const m = Math.hypot(move.x, move.z);
    if (m > 0.05) {
      this.x += move.x;
      this.z += move.z;
      if (now >= this.lookUntil) this.turn(Math.atan2(move.x, move.z), BALANCE.feel.anim.turn);
      this.walkT += dt;
      this.stillT = 0;
    } else if ((this.stillT += dt) > 80) this.walkT = 0;
    if (now < this.lookUntil) this.turn(this.look, C3D.lookTurn); // 공격하는 동안은 걷는 쪽이 아니라 쏘는 쪽을 본다
    g.world.block(this, this.radius);
    g.world.clamp(this, this.radius);
    const top = g.terrain.heightAt(this.x, this.z); // 지붕이 있으면 그 위로 날아오른다
    if (Math.abs(top - this.y) > R.leap && !this.leaping) { this.leaping = true; sfx.play('veil'); g.fx.burst(this.x, this.y + 10, this.z, 12, 0xd9ccff, 260); }
    this.y += (top - this.y) * R.ease;
    if (Math.abs(top - this.y) < 2) { this.y = top; this.leaping = false; }
    const A = BALANCE.feel.anim;
    this.frame = this.walkT > 0 ? Math.floor(this.walkT / A.walkMs) % 8 : 8 + (Math.floor(now / A.idleMs) % 4);
  }

  draw(now) {
    this.mesh.geometry = this.frames[this.frame ?? 8];
    this.mesh.position.set(this.x, this.y + this.lift, this.z);
    this.mesh.rotation.set(this.lean, this.angle, 0, 'YXZ');
    this.aura.position.set(this.x, this.y + 4, this.z);
    this.dash.draw(now);
    const veil = now < this.veilUntil;
    if (veil !== this.veiled) {
      const m = this.mesh.material;
      this.veiled = veil; m.transparent = veil; m.opacity = veil ? C3D.veilAlpha : 1; m.needsUpdate = true;
    }
    this.mesh.visible = !(now < this.invulnUntil && Math.floor(now / 70) % 2); // 맞은 뒤 깜빡임
  }

  hurt(dmg, now) {
    const g = this.game;
    if (g.god || now < this.invulnUntil || now < this.dash.safeUntil || now < this.veilUntil || this.hp <= 0) return;
    this.hp = Math.max(0, this.hp - dmg);
    this.invulnUntil = now + BALANCE.player.hurtInvulnMs;
    g.hud.number(this.x, this.y + 70, this.z, Math.round(dmg), '#ff6b4a');
    g.fx.shake(10);
    sfx.play('hurt');
    if (navigator.vibrate) navigator.vibrate(BALANCE.feel.vibrateHurtMs);
  }

  heal(v) { if (this.hp > 0) this.hp = Math.min(this.maxHp, this.hp + v); }
}

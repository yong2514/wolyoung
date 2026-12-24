import * as THREE from 'three';
import { C3D } from './config.js';
import { sfx } from '../src/systems/audio.js';

// 폭발 항아리 (물리 장난감): 주인공 둘레에 가끔 놓인다. 주인공이 부딪치면 잠깐 뒤 터져서 둘레 요괴를 날려 버린다 (주인공은 안 다침).
// 요괴를 항아리 쪽으로 끌고 와서 터뜨리면 한꺼번에 쓸어낼 수 있다. 조각과 쓰러진 요괴는 물리(Jolt)로 날아간다.
const K = C3D.jar;
const profile = [[0, 0], [9, 0], [13, 6], [14.5, 14], [12, 23], [7, 28], [7.5, 31], [9.5, 33], [0, 33]].map(([x, y]) => new THREE.Vector2(x, y));

export class Jars {
  constructor(game) {
    this.game = game;
    this.rng = game.rng.fork('jars');
    this.list = [];
    this.pool = [];
    this.nextAt = K.firstMs;
    this.told = false;
    this.near = [];
    this.bodyGeo = new THREE.LatheGeometry(profile, 12);
    this.bodyMat = new THREE.MeshLambertMaterial({ color: 0x9a4a3c, flatShading: true });
    this.sealGeo = new THREE.CylinderGeometry(14.9, 14.9, 7, 12, 1, true).translate(0, 14, 0); // 몸통의 빛나는 띠
    this.sealMat = new THREE.MeshBasicMaterial({ color: 0xffb060, toneMapped: false, side: THREE.DoubleSide });
    this.shardGeo = new THREE.TetrahedronGeometry(7);
    this.shards = [];
    this.shardPool = [];
  }

  make() {
    const mesh = new THREE.Mesh(this.bodyGeo, this.bodyMat);
    mesh.castShadow = true;
    const seal = new THREE.Mesh(this.sealGeo, this.sealMat.clone());
    mesh.add(seal);
    this.game.view.scene.add(mesh);
    return { mesh, seal, x: 0, z: 0, born: 0, boomAt: 0 };
  }

  spawn(now) {
    const g = this.game;
    const p = g.player;
    const j = this.pool.pop() ?? this.make();
    const a = this.rng.next() * Math.PI * 2;
    const d = this.rng.range(K.minDist, K.maxDist);
    j.x = p.x + Math.cos(a) * d; j.z = p.z + Math.sin(a) * d;
    g.world.block(j, K.radius + 10);
    j.born = now; j.boomAt = 0;
    j.mesh.visible = true;
    this.list.push(j);
    if (!this.told) { this.told = true; g.hud.toast('폭발 항아리! 부딪치면 터져요', '#ffb060'); }
  }

  drop(j) {
    j.mesh.visible = false;
    this.list.splice(this.list.indexOf(j), 1);
    this.pool.push(j);
  }

  update(dt, now) {
    const g = this.game;
    const p = g.player;
    if (now >= this.nextAt) {
      this.nextAt = now + K.everyMs;
      if (this.list.length < K.count) this.spawn(now);
    }
    for (let i = this.list.length - 1; i >= 0; i--) {
      const j = this.list[i];
      const d2 = (j.x - p.x) ** 2 + (j.z - p.z) ** 2;
      if (j.boomAt) { if (now >= j.boomAt) this.explode(j, now); continue; }
      if (d2 > K.farDist ** 2) { this.drop(j); continue; } // 멀리 두고 온 항아리는 치운다
      if (d2 < (K.radius + p.radius) ** 2) { // 부딪침 → 불이 붙는다
        j.boomAt = now + K.fuseMs;
        g.marks.flash('ring', j.x, j.z, { r0: K.radius, r1: K.blast, life: K.fuseMs, color: 0xff8040, alpha: 0.9 });
      }
    }
    for (let i = this.shards.length - 1; i >= 0; i--) {
      const s = this.shards[i];
      const left = s.until - now;
      if (left <= 0) { g.physics.release(s.body); s.mesh.visible = false; this.shards.splice(i, 1); this.shardPool.push(s); continue; }
      s.mesh.position.fromArray(s.body.pos);
      s.mesh.quaternion.fromArray(s.body.quat);
      s.mesh.scale.setScalar(Math.min(1, left / 300));
    }
  }

  explode(j, now) {
    const g = this.game;
    const y = g.terrain.heightAt(j.x, j.z);
    this.drop(j);
    g.stats.jars++;
    g.marks.flash('disc', j.x, j.z, { r0: 30, r1: K.blast, life: 380, color: 0xffe0a0, alpha: 1 });
    g.marks.flash('ring', j.x, j.z, { r0: 20, r1: K.blast * 1.15, life: 520, color: 0xff7030, alpha: 1 });
    g.fx.burst(j.x, y + 20, j.z, 46, 0xffa050, 420);
    g.fx.shake(16);
    sfx.play('boom');
    if (navigator.vibrate) navigator.vibrate(30);
    for (const e of g.enemies.within(j.x, j.z, K.blast, this.near).slice()) {
      const dmg = e.def.boss ? e.maxHp * K.bossRatio : e.elite ? e.maxHp * K.eliteRatio : e.hp; // 보통 요괴는 한 번에
      e.tossK = K.tossK; // 멀리 날아간다
      g.enemies.damage(e, dmg, e.x - j.x, e.z - j.z, now);
      e.tossK = 1;
    }
    const f = g.fxRng;
    for (let k = 0; k < K.shards; k++) { // 깨진 조각
      const s = this.shardPool.pop() ?? this.newShard();
      if (!s) break;
      const a = (k / K.shards) * Math.PI * 2 + f.range(0, 1);
      const v = f.range(180, 380);
      s.body = g.physics.toss(j.x, y + 20, j.z, Math.cos(a) * v, f.range(300, 520), Math.sin(a) * v, [f.range(-9, 9), f.range(-9, 9), f.range(-9, 9)]);
      s.until = now + K.shardMs;
      s.mesh.visible = true;
      this.shards.push(s);
    }
  }

  newShard() {
    if (this.shards.length + this.shardPool.length >= K.shardCap) return null;
    const mesh = new THREE.Mesh(this.shardGeo, this.bodyMat);
    this.game.view.scene.add(mesh);
    return { mesh, body: null, until: 0 };
  }

  /** 모두 치운다. 장소를 옮길 때 · 물리 판의 가운데를 옮길 때(release: 조각의 몸도 돌려준다. 항아리는 그대로) */
  clear(release = false) {
    for (const s of this.shards) { if (release) this.game.physics.release(s.body); s.mesh.visible = false; this.shardPool.push(s); }
    this.shards.length = 0;
    if (release) return;
    for (const j of this.list) { j.mesh.visible = false; this.pool.push(j); }
    this.list.length = 0;
  }

  draw(now, t) {
    const g = this.game;
    for (const j of this.list) {
      const lit = j.boomAt > 0;
      const grow = Math.min(1, (now - j.born) / 250);
      const k = lit ? 1 + 0.18 * Math.abs(Math.sin(t / 45)) : 1;
      j.mesh.position.set(j.x, g.terrain.heightAt(j.x, j.z), j.z);
      j.mesh.scale.set(grow * k, grow * (lit ? 2 - k : 1), grow * k);
      j.seal.material.color.setHex(lit && Math.floor(t / 70) % 2 ? 0xffffff : 0xffb060);
      j.seal.material.opacity = 1;
    }
  }
}

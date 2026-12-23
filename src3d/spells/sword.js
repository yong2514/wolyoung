import * as THREE from 'three';
import { AttackSpell } from '../../src/systems/spells/base.js';
import { C3D } from '../config.js';

let bladeGeo = null;

// 비검: 가장 가까운 요괴에게 날아가 꿰뚫는 검. 연사결(수 +, 속도 +) 적용. 수치는 2D와 같은 balance
export class FlyingSword extends AttackSpell {
  constructor(game, book, key = 'flyingSword', color = 0x8fc8ff) {
    super(game, book, key);
    this.nextAt = game.clock.now + 300;
    this.list = [];
    this.pool = [];
    this.near = [];
    this.made = 0;
    if (!bladeGeo) { bladeGeo = new THREE.ConeGeometry(3.2, 34, 4); bladeGeo.rotateX(Math.PI / 2); bladeGeo.scale(1, 0.35, 1); }
    this.mat = new THREE.MeshBasicMaterial({ color: 0xdff2ff, toneMapped: false });
    this.glow = new THREE.SpriteMaterial({ map: game.fx.glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.8 });
  }

  take() {
    if (this.pool.length) return this.pool.pop();
    if (this.made >= C3D.sword.cap) return null;
    this.made++;
    const mesh = new THREE.Mesh(bladeGeo, this.mat);
    const s = new THREE.Sprite(this.glow);
    s.scale.set(46, 46, 1);
    mesh.add(s);
    this.scene.view.scene.add(mesh);
    return { mesh, hit: new Set() };
  }

  /** 맞혔을 때 (뇌정만검이 낙뢰를 더한다) */
  onHit() {}

  update(dt, now) {
    const g = this.scene;
    const p = g.player;
    if (this.ready(now)) {
      const best = g.enemies.nearest(p.x, p.z, this.stat('range'));
      if (best) {
        this.nextAt = now + this.cooldown();
        const n = this.stat('count') + this.book.extraShots;
        const a0 = Math.atan2(best.z - p.z, best.x - p.x);
        for (let i = 0; i < n; i++) {
          const s = this.take();
          if (!s) break;
          const a = a0 + (i - (n - 1) / 2) * this.stat('spread');
          Object.assign(s, { x: p.x, z: p.z, vx: Math.cos(a), vz: Math.sin(a), pierce: this.stat('pierce'), dieAt: now + this.stat('lifeMs'), damage: this.damage() });
          s.hit.clear();
          s.mesh.visible = true;
          s.mesh.rotation.y = Math.atan2(s.vx, s.vz);
          this.list.push(s);
        }
      } else this.nextAt = now + 120;
    }
    const step = (this.stat('speed') * this.book.shotSpeedMult * dt) / 1000;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.x += s.vx * step; s.z += s.vz * step;
      let dead = now >= s.dieAt;
      for (const e of g.enemies.within(s.x, s.z, C3D.sword.hitPad, this.near)) {
        if (dead) break;
        if (e.dead || s.hit.has(e.id)) continue;
        s.hit.add(e.id);
        g.enemies.hit(e, s.damage, now, s.x - s.vx, s.z - s.vz, true);
        this.onHit(e, now);
        if (s.pierce-- <= 0) dead = true;
      }
      if (dead) { s.mesh.visible = false; this.list.splice(i, 1); this.pool.push(s); } else s.mesh.position.set(s.x, g.terrain.heightAt(s.x, s.z) + C3D.sword.height, s.z);
    }
  }

  destroy() {
    for (const s of [...this.list, ...this.pool]) this.scene.view.scene.remove(s.mesh);
    this.list.length = 0; this.pool.length = 0;
  }
}

/** 뇌정만검 = 비검 + 뇌부: 검 다섯 자루, 맞힐 때 확률로 낙뢰 */
export class ThunderSword extends FlyingSword {
  constructor(game, book) {
    super(game, book, 'thunderSword', 0xffe08a);
    this.boltNear = [];
  }

  onHit(e, now) {
    const g = this.scene;
    if (g.rng.next() >= this.stat('boltChance')) return;
    const [x, z, r] = [e.x, e.z, this.stat('boltRadius')];
    g.marks.bolt(x, z, 0xffe9b0);
    g.marks.flash('ring', x, z, { r0: r * 0.4, r1: r, life: 220, color: 0xbcd4ff });
    const dmg = this.stat('boltDamage') * this.book.damageMult;
    for (const o of g.enemies.within(x, z, r, this.boltNear)) g.enemies.hit(o, dmg, now, x, z);
  }
}

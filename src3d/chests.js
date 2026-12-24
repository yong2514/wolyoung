import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { SPELLS } from '../src/data/spells.js';
import { sfx } from '../src/systems/audio.js';
import { C3D } from './config.js';

// 보물상자 (규칙은 2D와 같다): 정예가 떨어뜨리거나 숨 고르기 웨이브에 놓인다. 닿으면 열린다.
//   가진 법술 중 올릴 수 있는 것 하나가 카드처럼 +1단계. 올릴 것이 없으면 선옥.
export class Chests {
  constructor(game) {
    this.game = game;
    this.list = [];
    this.pool = [];
    this.box = new THREE.BoxGeometry(26, 16, 18).translate(0, 8, 0);
    this.lid = new THREE.BoxGeometry(28, 6, 20).translate(0, 19, 0);
    this.band = new THREE.BoxGeometry(5, 22.6, 20.6).translate(0, 11.2, 0); // 금빛 띠
    this.wood = new THREE.MeshLambertMaterial({ color: 0x8a5a2c, flatShading: true });
    this.gold = new THREE.MeshBasicMaterial({ color: 0xffd36a, toneMapped: false });
  }

  drop(x, z) {
    const g = this.game;
    if (this.list.length >= C3D.chest.cap) return;
    let c = this.pool.pop();
    if (!c) {
      const mesh = new THREE.Mesh(this.box, this.wood);
      mesh.castShadow = true;
      mesh.add(new THREE.Mesh(this.lid, this.wood), new THREE.Mesh(this.band, this.gold));
      g.view.scene.add(mesh);
      c = { mesh, x: 0, z: 0 };
    }
    c.x = x; c.z = z;
    g.world.block(c, BALANCE.chest.radius + 8);
    c.mesh.visible = true;
    this.list.push(c);
  }

  /** 주인공 가까이에 놓기 (숨 고르기 웨이브) */
  dropNear() {
    const g = this.game;
    const a = g.rng.next() * Math.PI * 2;
    const d = g.rng.range(C3D.chest.minDist, C3D.chest.maxDist);
    this.drop(g.player.x + Math.cos(a) * d, g.player.z + Math.sin(a) * d);
  }

  update(now) {
    const p = this.game.player;
    const r = BALANCE.chest.radius + p.radius;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if ((p.x - c.x) ** 2 + (p.z - c.z) ** 2 < r * r) { this.list.splice(i, 1); this.open(c, now); }
    }
  }

  open(c, now) {
    const g = this.game;
    const book = g.book;
    const ups = book.order.filter((k) => !SPELLS[k].fusion && book.level(k) < book.maxLevel(k));
    if (ups.length) {
      const key = ups[Math.floor(g.rng.next() * ups.length)];
      book.addTimed(key, 1, now); // 카드처럼 효과 시간 동안
      g.hud.toast(`보물상자: ${SPELLS[key].name} ${book.level(key)}단계! (${Math.round(book.effectMs() / 1000)}초)`, '#ffe7a8');
    } else {
      g.stats.seonok += BALANCE.chest.seonok;
      g.hud.toast(`보물상자: 선옥 +${BALANCE.chest.seonok}`, '#ffe7a8');
    }
    g.stats.chests++;
    sfx.play('levelup');
    g.marks.flash('ring', c.x, c.z, { r0: 10, r1: 80, life: 450, color: 0xffd36a, alpha: 1 });
    g.fx.burst(c.x, g.terrain.heightAt(c.x, c.z) + 14, c.z, 18, 0xffd36a, 240);
    c.mesh.visible = false;
    this.pool.push(c);
  }

  /** 장소를 옮길 때: 남은 상자는 사라진다 */
  clear() {
    for (const c of this.list) { c.mesh.visible = false; this.pool.push(c); }
    this.list.length = 0;
  }

  draw(t) {
    const g = this.game;
    for (const c of this.list) {
      c.mesh.position.set(c.x, g.terrain.heightAt(c.x, c.z), c.z);
      c.mesh.scale.setScalar(1 + 0.06 * Math.sin(t / 150));
      c.mesh.rotation.y = 0.4;
    }
  }
}

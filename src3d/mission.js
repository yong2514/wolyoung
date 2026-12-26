import * as THREE from 'three';
import { C3D } from './config.js';
import { modelMaterial } from './assets.js';
import { buildingGeo } from './buildings.js';
import { sfx } from '../src/systems/audio.js';

// 장소의 길 (사용자 요청 '앞으로 나아가며 판의 끝이 있게'): 앞(화면 위쪽)으로 나아가며 관문을 차례로 돌파한다.
//  · 관문은 빛의 장벽으로 막혀 있다. 가까이 가면 문지기들이 나타나고, 모두 쓰러뜨리면 장벽이 터지며 길이 열린다
//  · 마지막 관문을 돌파하면 그 장소의 요괴왕과 결전 (bosses.js → showdown.js). 시간 제한은 없다
// 수치는 C3D.mission. 관문·장벽 그림은 처음 그릴 때 만든다 (장소가 바뀌면 world.group과 함께 치워진다)
const M = C3D.mission;
const $ = (id) => document.getElementById(id);

function wallTex() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const c = cv.getContext('2d');
  const g = c.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.5)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  c.fillStyle = g; c.fillRect(0, 0, 256, 64);
  c.fillStyle = 'rgba(255,255,255,.75)';
  for (let i = 0; i < 8; i++) { c.fillRect(i * 32 + 14, 8, 4, 50); c.fillRect(i * 32 + 6, 22 + (i % 2) * 14, 20, 3); } // 부적 무늬
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.x = 6;
  return t;
}

export class Mission {
  constructor(game) {
    this.game = game;
    this.start();
  }

  /** 새 장소의 길 */
  start() {
    const g = this.game;
    const list = g.endless ? [] : M.guards[g.placeIndex] ?? [];
    this.gates = list.map((need, k) => ({ k, z: -(M.first + k * M.every), need, state: 'far', total: 0, left: 0, x: null, mesh: null }));
    this.i = 0;
    this.done = !this.gates.length;
    this.doneAt = 0;
    this.length = M.first + (this.gates.length - 1) * M.every;
    if (g.world) g.world.wallZ = this.gates[0] ? this.gates[0].z + M.pad : null;
  }

  /** 지금 막고 있는 관문 */
  get gate() { return this.done ? null : this.gates[this.i]; }

  /** 관문으로 걸어가는 중인가 (자동 플레이가 앞으로 가게) */
  get marching() { return this.gate?.state === 'far'; }

  /** 문지기 등장 */
  wake(gt, now) {
    const g = this.game;
    const p = g.player;
    const keys = [];
    for (const [k, n] of Object.entries(gt.need)) for (let j = 0; j < n; j++) keys.push(k);
    keys.forEach((k, j) => {
      const elite = k === 'elite';
      const key = elite ? g.enemies.chaserKey() : g.region.swap[k] ?? k;
      const e = g.enemies.spawnAt(key, p.x + ((j % 6) - 2.5) * 58, gt.z + 50 + Math.floor(j / 6) * 46 + (j % 2) * 16, now, elite);
      if (!e) return;
      e.guard = gt;
      gt.total++;
      g.fx.burst(e.x, g.terrain.heightAt(e.x, e.z) + 20, e.z, 8, M.color, 240);
    });
    gt.state = 'awake';
    gt.left = gt.total;
    g.marks.flash('ring', p.x, gt.z + 70, { r0: 40, r1: 300, life: 500, color: M.color, alpha: 0.9 });
    g.fx.shake(9);
    sfx.play('thunder');
    g.hud.banner(`관문 ${gt.k + 1}`, '문지기를 모두 쓰러뜨리면 길이 열린다');
  }

  /** 관문 돌파: 장벽이 터지며 둘레 요괴를 쓸어버린다 */
  open(gt, now) {
    const g = this.game;
    const p = g.player;
    const last = this.i === this.gates.length - 1;
    gt.state = 'open';
    this.i++;
    g.world.wallZ = this.gates[this.i] ? this.gates[this.i].z + M.pad : null;
    for (let k = -5; k <= 5; k++) {
      const x = p.x + k * 80;
      g.fx.burst(x, g.terrain.heightAt(x, gt.z) + 60, gt.z, 12, M.color, 460);
      if (k % 2 === 0) g.marks.bolt(x, gt.z, M.color);
    }
    g.marks.flash('ring', p.x, gt.z, { r0: 40, r1: M.blast, life: 520, color: 0xffffff, alpha: 1 });
    g.marks.flash('disc', p.x, gt.z, { r0: 80, r1: M.blast, life: 600, color: M.color, alpha: 0.9 });
    g.impact.pop(p.x, p.y + 60, gt.z, 520, 0xffffff, 320);
    g.fx.shake(22);
    g.crowd.flash(0.6);
    g.crowd.tally(now, 60);
    g.crowd.sweep(p.x, gt.z, M.blast, now);
    if (g.clock.scale === 1) { g.clock.scale = M.slowScale; g.crowd.slowEnd = now + M.slowMs; }
    sfx.play('annihilate');
    if (navigator.vibrate) navigator.vibrate(120);
    g.chests.drop(p.x, gt.z - 70);
    g.player.heal(g.player.maxHp * (last ? M.heal : M.gateHeal));
    if (!last) { g.hud.banner(`관문 ${gt.k + 1} 돌파!`, '길이 열렸다 · 앞으로!'); return; }
    this.done = true;
    this.doneAt = now;
    g.cards.dropGroup(now); // 보상 카드
    g.hud.banner('마지막 관문 돌파!', '체력 회복 · 이 장소의 요괴왕이 온다');
  }

  update(now) {
    const g = this.game;
    const gt = this.gate;
    if (!gt) return;
    if (gt.state === 'far' && g.player.z - gt.z < M.wake) this.wake(gt, now);
    if (gt.state !== 'awake') return;
    let n = 0;
    for (const e of g.enemies.list) if (e.guard === gt) n++;
    gt.left = n;
    if (!n) this.open(gt, now);
  }

  /** 마지막 관문을 돌파하고 요괴왕을 부를 때가 되었나 */
  ready(now) { return this.done && now >= this.doneAt + M.delayMs; }

  /** 길을 간 정도 (0~1, 돌파한 관문 수) */
  get ratio() { return this.gates.length ? this.i / this.gates.length : 1; }

  /** 화면 위 글 */
  text() {
    const gt = this.gate;
    if (!gt) return '';
    const of = `관문 ${gt.k + 1}/${this.gates.length}`;
    return gt.state === 'awake' ? `${of} · 문지기 ${gt.total - gt.left}/${gt.total}` : `▲ 앞으로! ${of}`;
  }

  /** 시간 자리에 쓰는 글: "1-2" (장소-구간) */
  stage() { return this.gate ? `${this.game.placeIndex + 1}-${this.i + 1}` : '요괴왕'; }

  build() {
    const g = this.game;
    this.world = g.world;
    this.wall = new THREE.Mesh(new THREE.PlaneGeometry(M.wallW, M.wallH),
      new THREE.MeshBasicMaterial({ map: (this.tex ??= wallTex()), color: M.color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
    this.wall.renderOrder = 2;
    g.world.group.add(this.wall);
    const mat = modelMaterial({ flat: true, rimK: 0.5 });
    for (const gt of this.gates) {
      gt.mesh = new THREE.Mesh(buildingGeo('gate').geo, mat);
      gt.mesh.visible = false;
      gt.mesh.castShadow = true;
      g.world.group.add(gt.mesh);
    }
    const bar = $('route');
    while (bar.children.length > 1) bar.lastChild.remove();
    this.gates.forEach((gt) => { const d = document.createElement('i'); d.style.left = `${(-gt.z / this.length) * 100}%`; gt.dot = d; bar.append(d); });
  }

  /** 그리기: 장벽 · 관문 · 화면 위 길 표시. t: 실제 시각 */
  draw(t) {
    const g = this.game;
    const p = g.player;
    const on = this.gates.length > 0 && !g.dueling && !g.endless;
    $('route').hidden = !on;
    if (!on) return;
    if (this.world !== g.world) this.build();
    const gt = this.gate;
    this.wall.visible = !!gt;
    if (gt) {
      this.wall.position.set(p.x, g.terrain.heightAt(p.x, gt.z) + M.wallH / 2 - 4, gt.z);
      this.wall.material.map.offset.x = (p.x / M.wallW) * 6;
      this.wall.material.opacity = (gt.state === 'awake' ? 0.95 : 0.7) + Math.sin(t / 220) * 0.12;
    }
    for (const o of this.gates) {
      if (o.x === null && p.z - o.z < M.showDist) { o.x = p.x; o.mesh.position.set(o.x, g.terrain.heightAt(o.x, o.z) - 1, o.z); o.mesh.visible = true; }
      o.dot.className = o.state === 'open' ? 'open' : '';
    }
    $('routeFill').style.width = `${Math.min(100, Math.max(0, (-p.z / this.length) * 100))}%`;
  }
}

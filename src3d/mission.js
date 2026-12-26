import * as THREE from 'three';
import { C3D } from './config.js';
import { modelMaterial } from './assets.js';
import { buildingGeo } from './buildings.js';
import { sfx } from '../src/systems/audio.js';

// 장소의 길 (사용자 요청): 앞(화면 위쪽)으로 나아가며 관문을 차례로 지난다. 관문 하나의 흐름:
//  ① 문지기들이 관문 앞을 지키고 서 있다 (다가가거나 때리면 덤벼든다)   … state 'guard'
//  ② 문지기를 모두 쓰러뜨리면 문의 봉인이 터진다. 문 안으로 걸어 들어간다  … state 'open'
//  ③ 문 안에서 그 관문의 큰 요괴와 싸운다 (bosses.js). 이기면 다음 관문으로 … state 'boss'
// 관문은 장소마다 하나 (사용자 요청). 문 안의 큰 요괴는 그 장소의 요괴왕(결전장, showdown.js)이고, 마지막 장소는 요황이다. 시간 제한은 없다.
// 양옆은 빛의 장벽이 막고 있어 문으로만 지나갈 수 있다 (world.wallZ·doorX). 수치는 C3D.mission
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
    this.gates = list.length ? [{ k: 0, z: -M.first, waves: list, wave: 0, state: 'guard', awake: false, posted: false, total: 0, left: 0, x: 0, mesh: null }] : []; // 관문은 장소마다 하나
    this.i = 0;
    this.done = !this.gates.length;
    this.doneAt = 0;
    this.length = M.first + (this.gates.length - 1) * M.every;
    this.from = { t: g.clock.now, kills: g.stats.kills, elites: g.stats.elites, level: g.leveling?.level ?? 1 }; // 이 관문을 시작할 때 (결과 화면용)
    $('report').hidden = true;
    this.block();
  }

  /** 지금 가야 할 관문 */
  get gate() { return this.done ? null : this.gates[this.i]; }

  /** 자동 플레이(점검용)가 걸어갈 곳: 문지기가 깨기 전에는 관문 앞, 문이 열리면 문 안 */
  get target() {
    const gt = this.gate;
    if (!gt || gt.state === 'boss' || (gt.state === 'guard' && gt.awake)) return null;
    return { x: gt.x, z: gt.z + (gt.state === 'open' ? -90 : 60) };
  }

  /** 장벽: 지금 관문의 줄 앞에서 막는다. 문이 열리면 문 자리(doorX)로만 지나간다 */
  block() {
    const w = this.game.world;
    const gt = this.gate;
    if (!w) return;
    w.wallZ = gt && gt.state !== 'boss' ? gt.z + M.pad : null;
    w.doorX = gt?.state === 'open' ? gt.x : null;
  }

  /** 문지기들을 관문 앞에 세운다 */
  post(gt, now) {
    gt.x = this.game.player.x;
    gt.posted = true;
    this.troop(gt, now, true);
    this.block();
  }

  /** 문지기 한 무리 (gt.waves[gt.wave]). still: 제자리에서 지킨다 (아니면 곧바로 덤빈다). 문지기는 보통 요괴보다 세고, 수문장은 훨씬 크고 단단하다 */
  troop(gt, now, still) {
    const g = this.game;
    const keys = [];
    for (const [k, n] of Object.entries(gt.waves[gt.wave])) for (let j = 0; j < n; j++) keys.push(k);
    keys.forEach((k, j) => {
      const boss = k === 'captain';
      const elite = boss || k === 'elite';
      const row = Math.floor(j / 5);
      const e = g.enemies.spawnAt(elite ? g.enemies.chaserKey() : g.region.swap[k] ?? k, gt.x + ((j % 5) - 2) * 62 + (row % 2) * 30, gt.z + 60 + row * 52, now, elite);
      if (!e) return;
      e.hp = e.maxHp = e.hp * M.guardHp * (boss ? M.captainHp : 1);
      e.damage *= M.guardDmg;
      if (boss) { e.scale *= M.captainScale; e.radius *= M.captainScale; }
      e.guard = gt;
      if (still) { e.post = e.hold = true; g.nav.goto(e.agent, e.x, e.z); }
      gt.total++;
      gt.left++;
    });
  }

  /** 한 무리를 다 쓰러뜨렸는데 아직 남은 무리가 있다: 문에서 증원이 쏟아져 나온다 */
  reinforce(gt, now) {
    const g = this.game;
    gt.wave++;
    this.troop(gt, now, false);
    g.marks.flash('ring', gt.x, gt.z + 60, { r0: 30, r1: 340, life: 520, color: M.sealColor, alpha: 1 });
    for (let k = -2; k <= 2; k++) g.marks.bolt(gt.x + k * 60, gt.z + 40, M.sealColor);
    g.fx.shake(12);
    sfx.play('thunder');
    g.hud.banner('증원!', gt.wave === gt.waves.length - 1 ? '수문장이 나타났다 · 마지막 무리' : '문에서 요괴가 쏟아져 나온다');
  }

  /** 문지기들이 덤벼든다 */
  wake(gt) {
    const g = this.game;
    gt.awake = true;
    for (const e of g.enemies.list) if (e.guard === gt) { e.post = false; e.hold = false; g.nav.goto(e.agent, g.player.x, g.player.z); }
    g.marks.flash('ring', gt.x, gt.z + 80, { r0: 40, r1: 320, life: 500, color: M.color, alpha: 0.9 });
    g.fx.shake(9);
    sfx.play('thunder');
    g.hud.banner('관문', '문지기를 모두 쓰러뜨리면 문이 열린다');
  }

  /** 문지기를 모두 쓰러뜨림: 문의 봉인이 터지며 둘레 요괴를 쓸어버린다 */
  open(gt, now) {
    const g = this.game;
    gt.state = 'open';
    this.block();
    for (let k = -2; k <= 2; k++) { g.fx.burst(gt.x + k * 40, g.terrain.heightAt(gt.x, gt.z) + 70, gt.z, 14, M.color, 460); g.marks.bolt(gt.x + k * 45, gt.z, M.color); }
    g.marks.flash('ring', gt.x, gt.z, { r0: 40, r1: M.blast, life: 520, color: 0xffffff, alpha: 1 });
    g.marks.flash('disc', gt.x, gt.z, { r0: 80, r1: M.blast, life: 600, color: M.color, alpha: 0.9 });
    g.impact.pop(gt.x, g.terrain.heightAt(gt.x, gt.z) + 80, gt.z, 520, 0xffffff, 320);
    g.fx.shake(20);
    g.crowd.flash(0.55);
    g.crowd.tally(now, 60);
    g.crowd.sweep(gt.x, gt.z, M.blast, now);
    if (g.clock.scale === 1) { g.clock.scale = M.slowScale; g.crowd.slowEnd = now + M.slowMs; }
    sfx.play('annihilate');
    if (navigator.vibrate) navigator.vibrate(120);
    g.player.heal(g.player.maxHp * M.gateHeal);
    g.hud.banner('문이 열렸다!', '문 안으로 들어가자 · 큰 요괴가 기다린다');
  }

  /** 문 안으로 들어섬: 그 관문의 큰 요괴 */
  enter(gt, now) {
    const g = this.game;
    gt.state = 'boss';
    this.block();
    if (this.i === this.gates.length - 1) { this.done = true; this.doneAt = now; return; } // 마지막 관문: 요괴왕 (bosses.update)
    g.bosses.scatterMinions();
    g.bosses.current = g.bosses.spawn(M.keeper, now, { x: gt.x, z: gt.z - M.keeperDist });
  }

  /** 관문의 큰 요괴를 쓰러뜨림 → 다음 관문으로. 이 길의 요괴가 아니면 false */
  bossDown(now) {
    const g = this.game;
    const gt = this.gate;
    if (!gt || gt.state !== 'boss') return false;
    this.i++;
    g.player.heal(g.player.maxHp * M.gateHeal);
    g.chests.drop(gt.x, gt.z - M.keeperDist);
    g.hud.toast(`관문 ${gt.k + 1} 통과! 다음 관문으로`, '#ffd36a');
    this.gate.posted = false; // 다음 관문의 문지기는 update에서 세운다
    return true;
  }

  /** 요괴왕을 쓰러뜨린 뒤 (사용자 요청): 이 관문의 결과를 보여 주고, 다음 관문으로 갈지 묻는다. 그동안 게임은 멈춘다 */
  report() {
    const g = this.game;
    if (g.autoRng) { g.travel(); return; } // 자동 플레이(점검용)는 묻지 않고 간다
    const F = this.from;
    const sec = Math.floor((g.clock.now - F.t) / 1000);
    const n = g.placeIndex + 1;
    const p = g.player;
    g.state = 'report';
    g.input.reset();
    $('reportTitle').textContent = `${n}관문 돌파!`;
    $('reportSub').textContent = `${g.place.name} · ${g.showdown ? C3D.duel.giants[g.placeIndex]?.name ?? '요괴왕' : '요괴왕'} 격파`;
    $('reportText').textContent = [
      `걸린 시간  ${Math.floor(sec / 60)}분 ${sec % 60}초`,
      `물리친 요괴  ${g.stats.kills - F.kills}마리 (정예 ${g.stats.elites - F.elites})`,
      `레벨  ${F.level} → ${g.leveling.level} · ${g.realm.name}`,
      `남은 체력  ${Math.ceil(p.hp)} / ${p.maxHp}`,
      `지금 점수  ${g.score}`,
    ].join('\n');
    $('reportNext').textContent = `${n + 1}관문으로`;
    const close = (go) => {
      $('report').hidden = true;
      if (g.disposed || g.state !== 'report') return;
      g.state = 'play';
      if (go) g.travel(); else g.finish(false, `${n}관문까지 돌파하고 멈췄다`);
    };
    $('reportNext').onclick = () => close(true);
    $('reportStop').onclick = () => close(false);
    $('report').hidden = false;
    sfx.play('levelup');
  }

  update(now) {
    const g = this.game;
    const p = g.player;
    const gt = this.gate;
    if (!gt) return;
    if (!gt.posted) this.post(gt, now);
    if (gt.state === 'guard') {
      let n = 0;
      let hurt = false;
      for (const e of g.enemies.list) if (e.guard === gt) { n++; hurt ||= e.hp < e.maxHp; }
      gt.left = n;
      if (!gt.awake && (hurt || n < gt.total || (p.z - gt.z < M.wake && Math.abs(p.x - gt.x) < M.wake * 1.5))) this.wake(gt);
      if (!n) { if (gt.wave < gt.waves.length - 1) this.reinforce(gt, now); else this.open(gt, now); }
    } else if (gt.state === 'open' && p.z < gt.z - M.inside) this.enter(gt, now);
  }

  /** 마지막 관문 안으로 들어가 요괴왕을 부를 때가 되었나 */
  ready(now) { return this.done && now >= this.doneAt + M.delayMs; }

  /** 길을 간 정도 (0~1): 문지기가 덤벼든 뒤로는 1 (두 번째 웨이브) */
  get ratio() { const gt = this.gate; return gt && gt.state === 'guard' && !gt.awake ? 0 : 1; }

  /** 화면 위 글 */
  text() {
    const gt = this.gate;
    if (!gt || gt.state === 'boss') return '';
    const of = this.gates.length > 1 ? `관문 ${gt.k + 1}/${this.gates.length}` : '관문';
    const dx = this.game.player.x - gt.x;
    const side = dx > 220 ? '◀ ' : dx < -220 ? '▶ ' : '▲ ';
    if (gt.state === 'open') return `${side}문이 열렸다 · 안으로!`;
    return gt.awake ? `${of} ${gt.wave + 1}/${gt.waves.length}진 · 문지기 ${gt.total - gt.left}/${gt.total}` : `${side}${of} · 문지기가 지키고 있다`;
  }

  /** 시간 자리에 쓰는 글: 몇 번째 관문(장소)인가 */
  stage() { return this.gate ? `${this.game.placeIndex + 1}관문` : '요괴왕'; }

  build() {
    const g = this.game;
    this.world = g.world;
    this.tex ??= wallTex();
    const plane = (w, color, rep) => {
      const tex = this.tex.clone();
      tex.repeat.x = rep; tex.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, M.wallH),
        new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
      m.renderOrder = 2;
      g.world.group.add(m);
      return m;
    };
    this.walls = [plane(M.wallW, M.color, M.wallW / 430), plane(M.wallW, M.color, M.wallW / 430)]; // 문 왼쪽·오른쪽 장벽
    this.seal = plane(M.door * 2, M.sealColor, 0.5); // 문을 막은 봉인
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
    const on = this.gates.length > 0 && !g.dueling && !g.endless;
    $('route').hidden = !on;
    if (!on) return;
    if (this.world !== g.world) this.build();
    const gt = this.gate;
    const show = !!gt && gt.posted && gt.state !== 'boss';
    this.walls[0].visible = this.walls[1].visible = show;
    this.seal.visible = show && gt.state === 'guard';
    if (show) {
      const y = g.terrain.groundAt(gt.x, gt.z) + M.wallH / 2 - 4;
      const off = M.door + M.wallW / 2;
      this.walls[0].position.set(gt.x - off, y, gt.z);
      this.walls[1].position.set(gt.x + off, y, gt.z);
      this.seal.position.set(gt.x, y, gt.z);
      const pulse = Math.sin(t / 220) * 0.12;
      for (const w of this.walls) w.material.opacity = 0.75 + pulse;
      this.seal.material.opacity = (gt.awake ? 1 : 0.8) + pulse;
    }
    for (const o of this.gates) {
      if (o.posted && !o.mesh.visible) { o.mesh.position.set(o.x, g.terrain.groundAt(o.x, o.z) - 1, o.z); o.mesh.visible = true; }
      o.dot.className = this.i > o.k || this.done ? 'open' : '';
    }
    $('routeFill').style.width = `${Math.min(100, Math.max(0, (-g.player.z / this.length) * 100))}%`;
  }
}

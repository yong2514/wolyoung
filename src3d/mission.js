import * as THREE from 'three';
import { C3D } from './config.js';
import { modelMaterial } from './assets.js';
import { buildingGeo } from './buildings.js';
import { attachKeeper, keeperKind, KEEPERS } from './keepers.js';
import { keeperDef, drawShields } from './guards.js';
import { sfx } from '../src/systems/audio.js';

// 장소의 길과 관문 (사용자 요청). 길(산길·계곡길·골목길·담장 길)을 따라 앞(화면 위쪽)으로 나아가면 요괴들이 길을 막고, 길 끝을 관문(성벽)이 가로막는다.
//  ① 문지기들이 관문 앞을 지킨다 (다가가거나 때리면 덤벼든다). 다 쓰러뜨리면 문에서 증원과 수문장이 나온다 … state 'guard'
//  ② 문지기를 모두 쓰러뜨리면 문의 봉인이 풀린다. 문 앞에 서면 월광검이 문짝을 내리쳐 부순다              … state 'door'
//  ③ 문이 부서지면 문 안으로 걸어 들어간다                                                              … state 'open'
//  ④ 문 안에서 그 장소의 요괴왕과 결전 (showdown.js. 마지막 장소는 요황)                                 … state 'boss'
// 관문은 장소마다 하나. 시간 제한은 없다. 수치는 C3D.mission
const M = C3D.mission;
const $ = (id) => document.getElementById(id);

export class Mission {
  constructor(game) {
    this.game = game;
    this.start();
  }

  /** 새 장소의 길 */
  start() {
    const g = this.game;
    const list = g.endless ? [] : M.guards[g.placeIndex] ?? [];
    this.gates = list.length ? [{ k: 0, x: 0, z: -M.first, waves: list, wave: 0, state: 'guard', awake: false, posted: false, total: 0, left: 0, hp: 0, maxHp: 0, hitAt: 0 }] : [];
    this.i = 0;
    this.done = !this.gates.length;
    this.doneAt = 0;
    this.length = M.first;
    this.from = { t: g.clock.now, kills: g.stats.kills, elites: g.stats.elites, level: g.leveling?.level ?? 1 }; // 이 관문을 시작할 때 (결과 화면용)
    $('report').hidden = true;
    this.block();
  }

  /** 지금 가야 할 관문 */
  get gate() { return this.done ? null : this.gates[this.i]; }

  /** 자동 플레이(점검용)가 걸어갈 곳: 문지기가 깨기 전에는 관문 앞, 문을 부술 때는 문 앞, 문이 열리면 문 안 */
  get target() {
    const gt = this.gate;
    if (!gt || gt.state === 'boss' || (gt.state === 'guard' && gt.awake)) return null;
    return { x: gt.x, z: gt.z + (gt.state === 'open' ? -90 : 70) };
  }

  /** 관문의 줄 앞에서 막는다. 문이 부서지면 문 자리(doorX)로만 지나간다 */
  block() {
    const w = this.game.world;
    const gt = this.gate;
    if (!w) return;
    w.wallZ = gt && gt.state !== 'boss' ? gt.z + M.pad : null;
    w.doorX = gt?.state === 'open' ? gt.x : null;
  }

  /** 문지기들을 관문 앞에 세운다 */
  post(gt, now) {
    gt.posted = true;
    this.troop(gt, now, true);
    this.block();
  }

  /** 문지기 한 무리 (gt.waves[gt.wave]). still: 제자리에서 지킨다 (아니면 곧바로 덤빈다). 문지기는 보통 요괴보다 세고, 수문장은 훨씬 크고 단단하며 관문마다 모양이 다르다 */
  troop(gt, now, still) {
    const g = this.game;
    const keys = [];
    for (const [k, n] of Object.entries(gt.waves[gt.wave])) for (let j = 0; j < n; j++) keys.push(k);
    keys.forEach((k, j) => {
      const boss = k === 'captain';
      const elite = boss || k === 'elite';
      const row = Math.floor(j / 5);
      const e = g.enemies.spawnAt(elite ? g.enemies.chaserKey() : g.region.swap[k] ?? k, gt.x + ((j % 5) - 2) * 52 + (row % 2) * 26, gt.z + 70 + row * 52, now, elite);
      if (!e) return;
      e.hp = e.maxHp = e.hp * M.guardHp[g.placeIndex] * (boss ? M.captainHp[g.placeIndex] : 1);
      e.damage *= M.guardDmg[g.placeIndex];
      if (boss) { e.scale *= M.captainScale; e.radius *= M.captainScale; attachKeeper(g, e, keeperKind(g.placeIndex, g.regionIndex)); keeperDef(e, e.keeper); }
      else if (elite) { e.shield = true; e.turn = C3D.guard.turn; } // 방패 문지기: 앞은 막고 등 뒤가 급소
      e.guard = gt;
      if (still) { e.post = e.hold = true; g.nav.goto(e.agent, e.x, e.z); }
      gt.total++;
      gt.left++;
    });
  }

  /** 문지기들이 덤벼든다 */
  wake(gt) {
    const g = this.game;
    gt.awake = true;
    for (const e of g.enemies.list) if (e.guard === gt) { e.post = false; e.hold = false; g.nav.goto(e.agent, g.player.x, g.player.z); }
    g.marks.flash('ring', gt.x, gt.z + 80, { r0: 40, r1: 320, life: 500, color: M.color, alpha: 0.9 });
    g.fx.shake(9);
    sfx.play('thunder');
    g.hud.banner('관문', '문지기를 모두 쓰러뜨리고 문을 부수자');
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
    g.hud.banner('증원!', gt.wave === gt.waves.length - 1 ? `${KEEPERS[keeperKind(g.placeIndex, g.regionIndex)]}이 나타났다` : '문에서 요괴가 쏟아져 나온다');
  }

  /** 문지기를 모두 쓰러뜨림: 봉인이 풀려 이제 문을 부술 수 있다 */
  unseal(gt) {
    const g = this.game;
    gt.state = 'door';
    gt.hp = gt.maxHp = (M.doorHp[g.placeIndex] ?? M.doorHp[0]) * g.enemies.hpMult;
    g.marks.flash('ring', gt.x, gt.z, { r0: 30, r1: 260, life: 500, color: 0xffffff, alpha: 0.9 });
    g.player.heal(g.player.maxHp * M.gateHeal);
    sfx.play('pick');
    g.hud.banner('봉인이 풀렸다!', '문 앞에 서서 칼로 문을 부수자');
  }

  /** 문 앞(reach 안)에 있으면 문 가운데 자리를 돌려준다 (월광검이 요괴가 없을 때 문을 벤다) */
  door(p, reach) {
    const gt = this.gate;
    return gt?.state === 'door' && Math.abs(p.x - gt.x) < M.door + reach * 0.4 && p.z - gt.z < reach + M.pad ? gt : null;
  }

  /** 월광검이 문을 내리쳤다 (blade.js). 닿았으면 true */
  hitDoor(dmg, p, reach, now) {
    const g = this.game;
    const gt = this.door(p, reach);
    if (!gt) return false;
    gt.hp -= dmg;
    gt.hitAt = now;
    const y = g.terrain.groundAt(gt.x, gt.z);
    g.hud.number(p.x, y + 110, gt.z, Math.round(dmg), '#ffd36a');
    g.fx.burst(p.x, y + 60, gt.z + 10, 10, 0xd9a060, 300); // 나뭇조각
    g.impact.pop(p.x, y + 60, gt.z + 14, 150, 0xffe9a0, 160);
    g.fx.shake(4);
    sfx.play('hit');
    if (gt.hp <= 0) this.open(gt, now);
    return true;
  }

  /** 문이 부서졌다: 터지는 기운이 둘레 요괴를 쓸어버린다 */
  open(gt, now) {
    const g = this.game;
    gt.state = 'open';
    this.block();
    const y = g.terrain.groundAt(gt.x, gt.z);
    for (let k = -2; k <= 2; k++) { g.fx.burst(gt.x + k * 34, y + 70, gt.z, 16, k % 2 ? 0xd9a060 : M.color, 520); g.marks.bolt(gt.x + k * 45, gt.z, M.color); }
    g.marks.flash('ring', gt.x, gt.z, { r0: 40, r1: M.blast, life: 520, color: 0xffffff, alpha: 1 });
    g.marks.flash('disc', gt.x, gt.z, { r0: 80, r1: M.blast, life: 600, color: M.color, alpha: 0.9 });
    g.impact.pop(gt.x, y + 80, gt.z, 520, 0xffffff, 320);
    g.fx.shake(22);
    g.crowd.flash(0.55);
    g.crowd.tally(now, 60);
    g.crowd.sweep(gt.x, gt.z, M.blast, now);
    if (g.clock.scale === 1) { g.clock.scale = M.slowScale; g.crowd.slowEnd = now + M.slowMs; }
    sfx.play('annihilate');
    if (navigator.vibrate) navigator.vibrate(120);
    g.hud.banner('문이 부서졌다!', '문 안으로 들어가자 · 요괴왕이 기다린다');
  }

  /** 문 안으로 들어섬: 이 장소의 요괴왕 (bosses.update가 ready를 보고 부른다) */
  enter(gt, now) {
    gt.state = 'boss';
    this.block();
    this.done = true;
    this.doneAt = now;
  }

  /** (예전 관문 가운데의 큰 요괴용) 지금은 관문이 하나라 쓰지 않는다 */
  bossDown() { return false; }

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
      if (!gt.awake && (hurt || n < gt.total || p.z - gt.z < M.wake)) this.wake(gt);
      if (!n) { if (gt.wave < gt.waves.length - 1) this.reinforce(gt, now); else this.unseal(gt); }
    } else if (gt.state === 'open' && p.z < gt.z - M.inside) this.enter(gt, now);
  }

  /** 문 안으로 들어가 요괴왕을 부를 때가 되었나 */
  ready(now) { return this.done && now >= this.doneAt + M.delayMs; }

  /** 길을 간 정도 (0~1): 문지기가 덤벼든 뒤로는 1 (두 번째 웨이브) */
  get ratio() { const gt = this.gate; return gt && gt.state === 'guard' && !gt.awake ? 0 : 1; }

  /** 화면 위 글 */
  text() {
    const gt = this.gate;
    if (!gt || gt.state === 'boss') return '';
    if (gt.state === 'open') return '▲ 문이 부서졌다 · 안으로!';
    if (gt.state === 'door') return `▲ 문 앞에 서면 월영이 문을 내리친다 · 문 ${Math.max(0, Math.ceil((gt.hp / gt.maxHp) * 100))}%`;
    return gt.awake ? `관문 ${gt.wave + 1}/${gt.waves.length}진 · 문지기 ${gt.total - gt.left}/${gt.total}` : `▲ ${C3D.road.kinds[this.game.placeIndex].name}을 따라 관문으로`;
  }

  /** 시간 자리에 쓰는 글: 몇 번째 관문(장소)인가 */
  stage() { return this.gate ? `${this.game.placeIndex + 1}관문` : '요괴왕'; }

  build() {
    const g = this.game;
    const gt = this.gates[0];
    const y = g.terrain.groundAt(gt.x, gt.z) - 1;
    const mat = modelMaterial({ flat: true, rimK: 0.5 });
    this.world = g.world;
    this.fort = new THREE.Mesh(buildingGeo('gate').geo, mat); // 성벽과 문루
    this.fort.position.set(gt.x, y, gt.z);
    this.fort.castShadow = true;
    this.doors = new THREE.Mesh(buildingGeo('doors').geo, mat.clone()); // 문짝
    this.doors.material.onBeforeCompile = mat.onBeforeCompile; this.doors.material.customProgramCacheKey = mat.customProgramCacheKey;
    this.doors.position.set(gt.x, y, gt.z);
    this.seal = new THREE.Mesh(new THREE.PlaneGeometry(M.door * 2, 132), // 문을 덮은 봉인의 빛
      new THREE.MeshBasicMaterial({ map: g.fx.glowTex, color: M.sealColor, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    this.seal.position.set(gt.x, y + 66, gt.z + 10);
    this.seal.renderOrder = 2;
    g.world.group.add(this.fort, this.doors, this.seal);
    const bar = $('route');
    while (bar.children.length > 1) bar.lastChild.remove();
    const d = document.createElement('i');
    d.style.left = '100%';
    gt.dot = d;
    bar.append(d);
  }

  /** 그리기: 관문 · 문짝 · 화면 위 길 표시. t: 실제 시각 */
  draw(t) {
    const g = this.game;
    drawShields(g, g.clock.now);
    const on = this.gates.length > 0 && !g.dueling && !g.endless;
    $('route').hidden = !on;
    if (!on) return;
    if (this.world !== g.world) this.build();
    const gt = this.gates[0];
    const shut = gt.state === 'guard' || gt.state === 'door';
    this.doors.visible = shut;
    this.seal.visible = gt.state === 'guard';
    this.seal.material.opacity = (gt.awake ? 0.9 : 0.6) + Math.sin(t / 220) * 0.15;
    if (shut) { // 맞으면 문짝이 흔들리고 번쩍인다
      const door = gt.state === 'door' ? 1 : 0;
      const k = Math.max(0, 1 - (g.clock.now - gt.hitAt) / 220) * door;
      this.doors.position.x = gt.x + Math.sin(t / 18) * 3 * k;
      this.doors.rotation.x = -0.14 * k - (door ? 0.2 * (1 - gt.hp / gt.maxHp) : 0); // 맞을수록 안쪽으로 기운다
      this.doors.material.color.setScalar(1 + 1.6 * k);
    }
    gt.dot.className = gt.state === 'open' || gt.state === 'boss' ? 'open' : '';
    $('routeFill').style.width = `${Math.min(100, Math.max(0, (-g.player.z / this.length) * 100))}%`;
  }
}

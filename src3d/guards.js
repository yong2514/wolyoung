import * as THREE from 'three';
import { C3D } from './config.js';
import { AI, hold } from './enemyAI.js';

// 문지기를 '단단하게'가 아니라 '다르게' (사용자 요청):
//  · 방패 문지기(정예): 앞에서 맞으면 방패가 막고, 등 뒤를 맞히면 급소. 몸을 굼뜨게 돌린다 → 섬광보로 뒤로 돌아가 벤다
//  · 수문장은 모양마다 공격이 다르다. 모두 땅에 예고가 먼저 보인다.
//     호랑이: 멀리서 빠르게 덮친다 · 황소: 길게 들이받고 멈추며 땅을 울린다
//     뱀: 독침을 부채꼴로 뿜는다 · 원혼: 사라졌다가 주인공 등 뒤에서 나타나 터진다
const G = C3D.guard;
const K = C3D.keeper;
const WARN = 0xff9a2e;
const DANGER = 0xff5a3c;

/** 방패 문지기가 받는 피해 배율. (dx, dz): 맞은 방향 */
export function guardFacing(e, dx, dz, now) {
  const d = Math.hypot(dx, dz);
  if (d < 1) return 1;
  const dot = -(Math.sin(e.angle) * dx + Math.cos(e.angle) * dz) / d; // 1 = 정면에서 맞음
  if (dot > 0.3) { e.blockAt = now; return G.front; }
  return dot < -0.3 ? G.back : 1;
}

/** 둘레 r 안을 울린다 */
function shock(g, e, r, now) {
  const p = g.player;
  g.marks.flash('ring', e.x, e.z, { r0: r * 0.5, r1: r, life: 320, color: DANGER });
  g.marks.flash('disc', e.x, e.z, { r0: r * 0.4, r1: r * 1.2, life: 280, color: 0xffb070, alpha: 1 });
  g.fx.burst(e.x, e.y + e.radius, e.z, 18, DANGER, 340);
  g.fx.shake(8);
  if (Math.hypot(p.x - e.x, p.z - e.z) <= r + p.radius) p.hurt(e.damage, now);
}

/** 수문장의 행동 (enemies.update가 부른다) */
export function keeperAI(sys, e, s, now, dx, dz, d) {
  const g = sys.game;
  const p = g.player;
  const ai = e.ai;
  const c = K[e.keeper];
  if (e.keeper === 'tiger' || e.keeper === 'ox') { // 돌진귀와 같은 방식, 수치만 다르다 (e.def에 넣어 둠)
    const was = ai.st;
    AI.charger(sys, e, s, now, dx, dz, d);
    if (c.shock && was === 'dash' && ai.st === 'walk') shock(g, e, c.shock, now);
    return;
  }
  if (ai.st === 'walk') {
    if (!ai.next) ai.next = now + c.everyMs * 0.6;
    if (now < ai.next || d > c.range) return;
    ai.st = 'cast'; ai.t = now + c.warnMs;
    hold(sys, e, true);
    if (e.keeper === 'snake') { sys.warnTake(e, 'ring', WARN); e.warn.material.opacity = 0.9; return; }
    ai.tx = p.x - Math.sin(p.angle) * c.behind; ai.tz = p.z - Math.cos(p.angle) * c.behind; // 원혼: 주인공 등 뒤
    sys.warnTake(e, 'disc', WARN);
    return;
  }
  const k = 1 - (ai.t - now) / c.warnMs;
  if (e.keeper === 'snake') {
    g.marks.sit(e.warn, e.x, e.z, e.radius * (2.8 - 1.9 * k)); // 독이 모인다
    if (now < ai.t) return;
    const a0 = Math.atan2(dz, dx);
    for (let j = 0; j < c.fan; j++) {
      const a = a0 + ((j - (c.fan - 1) / 2) * c.spreadDeg * Math.PI) / 180 / Math.max(1, c.fan - 1);
      g.bullets.fire(e.x, e.z, Math.cos(a), Math.sin(a), c, true);
    }
  } else {
    e.warn.material.opacity = 0.25 + 0.5 * k;
    e.warn.material.color.set(k > 0.7 ? DANGER : WARN);
    g.marks.sit(e.warn, ai.tx, ai.tz, c.blast);
    if (now < ai.t) return;
    g.fx.burst(e.x, e.y + e.radius, e.z, 12, 0xd9ccff, 300); // 사라진 자리
    e.x = ai.tx; e.z = ai.tz;
    g.world.clamp(e, e.radius);
    sys.place(e);
    shock(g, e, c.blast, now);
  }
  ai.st = 'walk'; ai.next = now + c.everyMs;
  hold(sys, e, false);
}

/** 수문장마다 다른 수치를 요괴 정의에 덧씌운다 (mission.troop) */
export function keeperDef(e, kind) { e.def = { ...e.def, ...K[kind] }; }

/** 방패 그림: 방패 문지기 앞에 뜬 육각 빛판 (mission.draw가 부른다) */
export function drawShields(game, now) {
  const S = (game.shields ??= (() => {
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 0.16, 6).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, toneMapped: false }), G.cap);
    im.frustumCulled = false;
    im.renderOrder = 2;
    game.view.scene.add(im);
    return { im, m4: new THREE.Matrix4(), q: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), base: new THREE.Color(G.color), hot: new THREE.Color(0xffffff) };
  })());
  let n = 0;
  for (const e of game.enemies.list) {
    if (!e.shield || n >= G.cap) continue;
    const r = e.radius * 1.05;
    const [sx, cz] = [Math.sin(e.angle), Math.cos(e.angle)];
    S.v.set(e.x + sx * (e.radius + 8), e.y + e.radius * 1.2, e.z + cz * (e.radius + 8));
    S.q.setFromAxisAngle(S.up, e.angle);
    S.m4.compose(S.v, S.q, S.s.set(r, r * 1.2, r));
    S.im.setMatrixAt(n, S.m4);
    S.im.setColorAt(n++, now - (e.blockAt ?? -1e9) < 120 ? S.hot : S.base); // 막으면 번쩍
  }
  S.im.count = n;
  S.im.instanceMatrix.needsUpdate = true;
  if (S.im.instanceColor) S.im.instanceColor.needsUpdate = true;
}

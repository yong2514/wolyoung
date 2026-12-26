import * as THREE from 'three';
import { Parts } from './buildings.js';
import { modelMaterial } from './assets.js';
export { guardFacing, keeperAI } from './guards.js';

// 수문장 (사용자 요청: 관문마다 모양이 다르게 — 열두 띠 짐승·귀신 모양). 상자·공·뿔을 이어 붙여 만든다 (앞 = +Z, 키는 60쯤).
// 몸은 요괴 목록(enemies)에 있는 정예 요괴이고, 그림만 이것으로 바꿔 그린다 (e.custom, enemies.draw가 pose를 부른다).
const EYE = 0xffe36a, RED = 0xff4a3a, DARK = 0x2a2430, BONE = 0xf2ead8;
const ball = (r) => new THREE.SphereGeometry(r, 8, 6);

/** 네 다리 짐승의 몸통·머리·다리 */
function beast(p, body, w, h, len, head) {
  p.box(w, h, len, 0, 16, 0, body).box(head, head * 0.86, head * 0.9, 0, 16 + h * 0.45, len / 2 + head * 0.3, body);
  for (const x of [-1, 1]) for (const z of [-1, 1]) p.box(w * 0.26, 18, w * 0.26, x * w * 0.34, 0, z * len * 0.36, body);
  for (const x of [-1, 1]) p.add(ball(2.6), x * head * 0.26, 16 + h * 0.45 + head * 0.56, len / 2 + head * 0.76, EYE, 1);
  return p;
}

const MAKE = {
  tiger() { // 호랑이: 주황 몸에 검은 줄무늬
    const p = beast(new Parts(), 0xe08a2a, 30, 26, 58, 26);
    for (const z of [-20, -6, 8, 22]) p.box(31, 27, 4, 0, 16, z, DARK);
    for (const x of [-1, 1]) p.box(7, 8, 4, x * 9, 54, 34, 0xe08a2a).box(5, 5, 3, x * 9, 55, 35, BONE);
    p.box(16, 8, 6, 0, 30, 50, BONE).box(18, 3, 3, 0, 29, 53, DARK).box(6, 6, 30, 0, 36, -40, 0xe08a2a).box(7, 7, 8, 0, 44, -56, DARK);
    return p;
  },
  ox() { // 황소: 우람한 몸에 큰 뿔과 코뚜레
    const p = beast(new Parts(), 0x5a4636, 42, 34, 60, 28);
    p.box(34, 14, 26, 0, 48, 10, 0x4a382c);
    for (const x of [-1, 1]) p.add(new THREE.ConeGeometry(4.5, 26, 6).rotateZ(x * -1.1), x * 22, 66, 40, BONE);
    p.box(18, 10, 6, 0, 34, 54, 0x8a6a56).add(new THREE.TorusGeometry(5, 1.4, 6, 10), 0, 32, 58, EYE, 0.8).box(5, 5, 22, 0, 40, -40, 0x4a382c);
    return p;
  },
  snake() { // 뱀: 똬리를 틀고 목을 세웠다
    const p = new Parts();
    p.add(new THREE.CylinderGeometry(28, 32, 14, 12), 0, 7, 0, 0x3f8a5a).add(new THREE.CylinderGeometry(21, 26, 13, 12), 0, 20, 0, 0x4a9a66).add(new THREE.CylinderGeometry(14, 19, 12, 12), 0, 32, 0, 0x3f8a5a);
    p.add(new THREE.CylinderGeometry(8, 11, 44, 8).rotateX(0.25), 0, 58, 6, 0x4a9a66).box(38, 34, 5, 0, 56, 6, 0x2e6a48).box(9, 30, 3, 0, 56, 13, 0xe8d890);
    p.box(20, 13, 28, 0, 78, 22, 0x3f8a5a).box(3, 2, 14, 0, 80, 40, RED, 1);
    for (const x of [-1, 1]) p.add(ball(2.6), x * 8, 90, 30, RED, 1);
    return p;
  },
  ghost() { // 원혼: 흰 옷에 긴 머리, 발이 없다
    const p = new Parts();
    p.add(new THREE.CylinderGeometry(13, 27, 58, 10), 0, 37, 0, 0xcfd8f0).add(new THREE.ConeGeometry(27, 14, 10).rotateX(Math.PI), 0, 2, 0, 0xaab4d8);
    p.add(ball(15), 0, 76, 0, 0xe6ecff).box(32, 40, 16, 0, 44, -10, DARK).box(30, 9, 26, 0, 82, -3, DARK);
    for (const x of [-1, 1]) p.box(7, 7, 30, x * 16, 50, 16, 0xcfd8f0).box(5, 12, 5, x * 16, 40, 30, 0xe6ecff).add(ball(3), x * 6, 78, 13, RED, 1);
    p.box(8, 5, 3, 0, 69, 14, DARK);
    return p;
  },
};
export const KEEPERS = { tiger: '호랑이 수문장', snake: '뱀 수문장', ghost: '원혼 수문장', ox: '황소 수문장' };
const ORDER = ['tiger', 'snake', 'ghost', 'ox'];
const cache = {};
let mat = null;

/** 이 장소(와 지역)의 수문장 종류 */
export function keeperKind(place, region = 0) { return ORDER[(place + region) % ORDER.length]; }

/** 수문장 그림을 요괴 e에 붙인다 */
export function attachKeeper(game, e, kind) {
  const geo = (cache[kind] ??= MAKE[kind]().done());
  mat ??= modelMaterial({ flat: true, rimK: 0.6 });
  const m = mat.clone();
  m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey;
  e.custom = new THREE.Mesh(geo, m);
  e.custom.castShadow = true;
  e.keeper = kind;
  e.size = (e.radius / 24) * 1.15;
  game.world.group.add(e.custom);
}

/** 그리기 (enemies.draw). rise: 솟아오르는 정도 0~1, t: 실제 시각 */
export function poseKeeper(e, now, t, rise) {
  const m = e.custom;
  const float = e.keeper === 'ghost' ? 12 + Math.sin(t / 300) * 5 : e.keeper === 'snake' ? 0 : Math.abs(Math.sin(t / 150 + e.id)) * (e.post ? 0 : 6);
  const s = e.size * (0.3 + 0.7 * rise);
  m.position.set(e.x, e.y + float * e.size - (1 - rise) * 40, e.z);
  m.rotation.set(e.keeper === 'snake' ? Math.sin(t / 260) * 0.12 : 0, e.angle, e.keeper === 'ghost' ? Math.sin(t / 420) * 0.08 : 0, 'YXZ');
  m.scale.set(s, s * (1 + Math.sin(t / 200 + e.id) * 0.03), s);
  const k = now < e.flashUntil ? 3 : now < e.stunUntil ? 0.6 : 1; // 맞으면 번쩍
  m.material.color.setScalar(k);
}

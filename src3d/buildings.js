import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// 건물 (사용자 요청: 무협풍 건물과 현대식 건물을 섞어서). 그림 파일 없이 상자·뿔·기둥을 이어 붙여 만든다.
// 색은 꼭짓점 색, 불 켜진 창·등불·간판은 glow = 1 (assets.js modelMaterial이 스스로 빛나게 그린다).
// buildingGeo(kind) → { geo, r 자리 반지름, h 높이, roofs 지붕 [[가로 절반, 세로 절반, 높이], …] (바깥 → 안쪽) }. 같은 종류는 한 번만 만든다.
// 지붕 위로 올라설 수 있다 (사용자 요청): terrain.heightAt이 roofs의 높이를 더해 준다.
const WALL = 0xb8433a, ROOF = 0x2c5a60, ROOF2 = 0x3a3f58, GOLD = 0xe0b85a, STONE = 0x8a8494, WOOD = 0x5a3428, WARM = 0xffd890;
const BODY = 0x4a5886, BODY2 = 0x5a6488, GLASS = 0xaee4ff, NEON = 0xff6ad0, CYAN = 0x6af0ff, RED = 0xff5040;

class Parts {
  constructor() { this.list = []; }

  /** 조각 하나: geo를 (x, y, z)에 놓고 색을 입힌다 */
  add(geo, x, y, z, color, glow = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.translate(x, y, z);
    const n = g.attributes.position.count;
    const c = new THREE.Color(color);
    const col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
    this.list.push(g);
    return this;
  }

  box(w, h, d, x, y, z, color, glow) { return this.add(new THREE.BoxGeometry(w, h, d), x, y + h / 2, z, color, glow); }

  /** 네모 지붕 (처마가 벽보다 넓다). w × d 위에 높이 h */
  roof(w, d, h, x, y, z, color) {
    const s = Math.SQRT1_2;
    return this.add(new THREE.ConeGeometry(1, h, 4, 1).rotateY(Math.PI / 4).scale(w * s, 1, d * s), x, y + h / 2, z, color)
      .box(w * 1.04, 3, d * 1.04, x, y - 3, z, GOLD);
  }

  done() { const geo = mergeGeometries(this.list); geo.computeVertexNormals(); return geo; }
}

/** 층층이 쌓은 탑 */
function pagoda(tiers) {
  const p = new Parts().box(124, 14, 124, 0, -8, 0, STONE);
  let y = 6;
  const roofs = [];
  for (let i = 0; i < tiers; i++) {
    const w = 92 - i * (48 / tiers);
    roofs.push([(w + 52) / 2, (w + 52) / 2, y + 56]);
    p.box(w, 46, w, 0, y, 0, WALL);
    for (const s of [-1, 1]) p.box(w * 0.34, 20, 3, 0, y + 12, s * (w / 2 + 1), WARM, 1).box(3, 20, w * 0.34, s * (w / 2 + 1), y + 12, 0, WARM, 1);
    p.roof(w + 52, w + 52, 24, 0, y + 46, 0, i % 2 ? ROOF2 : ROOF);
    y += 62;
  }
  p.add(new THREE.CylinderGeometry(2.5, 5, 40, 6), 0, y + 16, 0, GOLD, 0.6);
  return { geo: p.done(), r: 70, h: y + 36, roofs };
}

/** 넓은 전각 */
function hall() {
  const p = new Parts().box(210, 14, 130, 0, -8, 0, STONE).box(178, 62, 98, 0, 6, 0, WALL);
  for (let i = -3; i <= 3; i++) p.box(9, 62, 9, i * 28, 6, 52, WOOD);
  for (const x of [-56, 0, 56]) p.box(30, 30, 3, x, 14, 50, WARM, 1);
  p.roof(236, 150, 40, 0, 68, 0, ROOF).box(120, 20, 60, 0, 104, 0, WALL).roof(160, 96, 30, 0, 124, 0, ROOF);
  for (const x of [-98, 98]) p.add(new THREE.SphereGeometry(8, 8, 6), x, 54, 62, RED, 1);
  return { geo: p.done(), r: 96, h: 160, roofs: [[118, 75, 86], [80, 48, 138]] };
}

/** 유리 고층 건물 */
function tower(floors, w, lit) {
  const h = floors * 30 + 20;
  const p = new Parts().box(w + 16, 12, w + 16, 0, -8, 0, STONE).box(w, h, w, 0, 4, 0, BODY);
  for (let f = 0; f < floors; f++) for (let s = 0; s < 4; s++) {
    if ((f * 7 + s * 3 + floors) % 5 === 0) continue; // 불 꺼진 층
    const c = (f + s) % 3 === 0 ? WARM : lit;
    const [a, b] = s < 2 ? [w * 0.82, 2] : [2, w * 0.82];
    const o = (s % 2 ? -1 : 1) * (w / 2 + 1);
    p.box(a, 13, b, s < 2 ? 0 : o, 22 + f * 30, s < 2 ? o : 0, c, 0.9);
  }
  p.box(w * 0.6, 16, w * 0.6, 0, h + 4, 0, BODY2).add(new THREE.CylinderGeometry(1.5, 1.5, 60, 5), 0, h + 50, 0, STONE).add(new THREE.SphereGeometry(4, 6, 5), 0, h + 82, 0, RED, 1);
  return { geo: p.done(), r: w * 0.62, h: h + 80, roofs: [[w / 2, w / 2, h + 4]] };
}

/** 네온 간판이 달린 낮은 상가 */
function shop() {
  const p = new Parts().box(170, 10, 116, 0, -6, 0, STONE).box(156, 84, 100, 0, 4, 0, BODY2).box(164, 6, 108, 0, 88, 0, BODY);
  p.box(120, 34, 3, 0, 12, 51, GLASS, 0.8).box(110, 16, 4, 0, 60, 52, NEON, 1).box(4, 70, 14, 80, 30, 40, CYAN, 1);
  p.box(40, 22, 30, -40, 94, -20, BODY).box(3, 34, 100, -79, 30, 0, GLASS, 0.5);
  return { geo: p.done(), r: 88, h: 120, roofs: [[82, 54, 94]] };
}

/** 관문 (패루): 두 기둥 사이로 지나간다. 장애물이 아니다 */
function gate() {
  const p = new Parts();
  for (const x of [-96, 96]) p.box(26, 16, 26, x, -6, 0, STONE).box(16, 150, 16, x, 8, 0, WALL);
  p.box(230, 14, 14, 0, 128, 0, WOOD).box(120, 26, 6, 0, 142, 0, GOLD, 0.7).roof(280, 60, 30, 0, 172, 0, ROOF).roof(150, 44, 24, 0, 200, 0, ROOF2);
  for (const x of [-70, 70]) p.add(new THREE.SphereGeometry(9, 8, 6), x, 112, 0, RED, 1);
  return { geo: p.done(), r: 0, h: 230 };
}

const MAKE = {
  pagoda: () => pagoda(3), pagodaTall: () => pagoda(5), hall,
  tower: () => tower(9, 104, GLASS), towerTall: () => tower(14, 118, CYAN), shop, gate,
};
export const OLD = ['pagoda', 'pagodaTall', 'hall', 'hall']; // 무협풍
export const MODERN = ['tower', 'towerTall', 'shop'];        // 현대식
const cache = {};

export function buildingGeo(kind) { return (cache[kind] ??= MAKE[kind]()); }

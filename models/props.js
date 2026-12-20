import * as THREE from 'three';
import { mat, mesh, sweep, taper, halo, fade } from './kit.js';

// 배경 물건(장애물) 3D 모형. 바닥 y=0. 요괴·구슬과 헷갈리지 않게 칙칙한 돌·나무 색, 모난 모양.
// 한 방향만 찍는다 (stage.js SHOTS.props). 순서 = 그림 칸 번호 (게임: systems/arena.js PROP_FRAME)
export const PROPS = ['rock', 'stump', 'puddle', 'pillar', 'grass', 'lantern', 'crystal', 'tree'];

const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }; // 늘 같은 값
const STONE = (c = 0x8b8fa4) => mat(c, { rough: 0.92, flat: true, rimK: 0.25 });

/** 모난 덩어리 (울퉁불퉁한 다면체) */
function chunk(parent, r, pos, scale, material, seed = 1, detail = 1) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  const a = g.attributes.position;
  const p = new THREE.Vector3();
  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i);
    const k = 0.8 + 0.4 * rnd(Math.round(p.x * 7.3) + Math.round(p.y * 13.1) * 31 + Math.round(p.z * 5.7) * 57 + seed * 101);
    a.setXYZ(i, p.x * k, p.y * k, p.z * k);
  }
  g.computeVertexNormals();
  return mesh(g, material, parent, pos, [0, seed, 0], scale);
}

/** 바닥에 드리우는 그림자만 받는 판 */
function shadowFloor(G, opacity = 0.4) {
  const o = mesh(new THREE.PlaneGeometry(320, 320), new THREE.ShadowMaterial({ opacity }), G, [0, 0.05, 0], [-Math.PI / 2, 0, 0]);
  o.castShadow = false;
  o.userData.soft = true;
}

const MAKE = {
  rock(G) {
    const M = STONE();
    chunk(G, 17, [-3, 9, 0], [1.25, 0.78, 1], M, 1);
    chunk(G, 10, [15, 5, 6], [1.1, 0.7, 1], STONE(0x777b90), 2);
    chunk(G, 6, [-17, 3, 10], [1, 0.7, 1], STONE(0x7f8398), 3, 0);
    const moss = mat(0x5f7a66, { rough: 1, flat: true, rimK: 0.1 });
    chunk(G, 7, [-6, 20, -1], [1.5, 0.35, 1.2], moss, 4, 0);
    chunk(G, 4, [12, 11, 4], [1.4, 0.35, 1.2], moss, 5, 0);
  },
  stump(G) {
    const bark = mat(0x5e4a3c, { rough: 1, flat: true, rimK: 0.2 });
    mesh(new THREE.CylinderGeometry(12.5, 15.5, 17, 11, 1), bark, G, [0, 8.5, 0]);
    mesh(new THREE.CylinderGeometry(12.2, 12.2, 0.6, 22), mat(0xc9ae8c, { rough: 0.9, rimK: 0.15 }), G, [0, 17.2, 0]);
    const ring = mat(0x8a6b4e, { rough: 1, rimK: 0 });
    for (const r of [9.4, 6.2, 3]) mesh(new THREE.TorusGeometry(r, 0.42, 6, 30), ring, G, [0.6, 17.5, 0.3], [Math.PI / 2, 0, 0]).castShadow = false;
    for (let i = 0; i < 6; i++) { // 뿌리
      const th = (i / 6) * Math.PI * 2 + 0.3;
      const [c, s] = [Math.cos(th), Math.sin(th)];
      sweep([[c * 11, 7, s * 11], [c * 17, 2.6, s * 17], [c * (22 + rnd(i) * 5), 0.4, s * (22 + rnd(i) * 5)]], taper(4.4, 3.6, 0.6), bark, G, { seg: 8, radial: 6, up: [0, 1, 0] });
    }
    chunk(G, 4, [9, 18.6, -5], [1.5, 0.3, 1.2], mat(0x5f7a66, { rough: 1, flat: true, rimK: 0.1 }), 7, 0);
  },
  puddle(G) { // 납작한 물. 달이 비친다
    const sh = new THREE.Shape();
    for (let i = 0; i <= 40; i++) {
      const th = (i / 40) * Math.PI * 2;
      const r = 1 + 0.12 * Math.sin(th * 3 + 1) + 0.07 * Math.sin(th * 5);
      sh[i ? 'lineTo' : 'moveTo'](Math.cos(th) * 33 * r, Math.sin(th) * 22 * r);
    }
    const rim = mesh(new THREE.ShapeGeometry(sh), mat(0x1c2030, { rough: 1, rimK: 0 }), G, [0, 0.1, 0], [-Math.PI / 2, 0, 0], 1.08);
    rim.castShadow = false;
    const w = mesh(new THREE.ShapeGeometry(sh), mat(0x27406c, { rough: 0.08, metal: 0.85, coat: 1, rimK: 0 }), G, [0, 0.4, 0], [-Math.PI / 2, 0, 0]);
    w.castShadow = false;
    const hi = mat(0xdfe8ff, { glow: 0xbfd0ff, glowK: 0.5, rimK: 0, opacity: 0.7 });
    for (const [x, z, l] of [[-8, -4, 15], [7, 5, 11], [12, -7, 6]]) mesh(new THREE.BoxGeometry(l, 0.1, 0.9), hi, G, [x, 0.6, z]).castShadow = false;
  },
  pillar(G) { // 부러진 돌기둥
    const M = mat(0xa7a3b8, { rough: 0.88, flat: true, rimK: 0.3 });
    mesh(new THREE.BoxGeometry(31, 6, 31), M, G, [0, 3, 0]);
    mesh(new THREE.BoxGeometry(25, 4, 25), M, G, [0, 8, 0]);
    const g = new THREE.CylinderGeometry(9.6, 10.6, 58, 12, 6);
    const a = g.attributes.position;
    for (let i = 0; i < a.count; i++) { // 위쪽은 비스듬히 부러짐
      const y = a.getY(i);
      if (y > 28) a.setY(i, y - 9 + a.getX(i) * 0.9 + 5 * rnd(Math.round(a.getX(i) * 3) + Math.round(a.getZ(i) * 3) * 17));
    }
    g.computeVertexNormals();
    mesh(g, M, G, [0, 39, 0]);
    mesh(new THREE.CylinderGeometry(11.6, 11.6, 3, 12), M, G, [0, 12, 0]);
    const C2 = STONE(0x8d8a9e);
    chunk(G, 7, [20, 4, 10], [1.3, 0.7, 1], C2, 11, 0);
    chunk(G, 4, [-19, 2.6, 13], [1.2, 0.7, 1], C2, 12, 0);
  },
  grass(G) {
    for (let i = 0; i < 13; i++) {
      const th = rnd(i) * Math.PI * 2;
      const lean = 4 + rnd(i + 20) * 8;
      const h = 12 + rnd(i + 40) * 12;
      const [bx, bz] = [Math.cos(th) * rnd(i + 60) * 6, Math.sin(th) * rnd(i + 60) * 5];
      sweep([[bx, 0, bz], [bx + Math.cos(th) * lean * 0.4, h * 0.6, bz + Math.sin(th) * lean * 0.4], [bx + Math.cos(th) * lean, h, bz + Math.sin(th) * lean]],
        taper(1.9, 0.6, 0.8), mat(0xffffff, { rough: 0.9, vc: true, rimK: 0.3 }), G, { seg: 8, radial: 5, color: fade(0x33503e, 0x86a488), up: [Math.cos(th), 0, Math.sin(th)] });
    }
  },
  lantern(G) { // 석등: 안에서 은은한 불빛
    const M = mat(0xb5b0a2, { rough: 0.9, flat: true, rimK: 0.3 });
    mesh(new THREE.CylinderGeometry(13, 15, 5, 6), M, G, [0, 2.5, 0]);
    mesh(new THREE.CylinderGeometry(4.6, 6, 22, 6), M, G, [0, 16, 0]);
    mesh(new THREE.CylinderGeometry(11, 6, 5, 6), M, G, [0, 29.5, 0]);
    for (let i = 0; i < 4; i++) { // 불집 기둥 4개
      const th = (i / 4) * Math.PI * 2 + Math.PI / 4;
      mesh(new THREE.BoxGeometry(3, 13, 3), M, G, [Math.cos(th) * 7.4, 38.5, Math.sin(th) * 7.4]);
    }
    mesh(new THREE.SphereGeometry(4.2, 12, 10), mat(0x402810, { glow: 0xffc27a, glowK: 1.1, rimK: 0 }), G, [0, 38, 0]).castShadow = false;
    halo(G, [0, 38, 4], 34, 0xffb866, 0.42);
    mesh(new THREE.ConeGeometry(18, 10, 6), M, G, [0, 50, 0]);
    mesh(new THREE.SphereGeometry(3, 8, 6), M, G, [0, 56.5, 0]);
  },
  crystal(G) { // 모난 달 바위 (칙칙한 회청색)
    const M = (c) => mat(c, { rough: 0.35, flat: true, coat: 0.6, rim: 0xcfd8ff, rimK: 0.5 });
    const shard = (x, z, r, h, tilt, c, s) => {
      const o = mesh(new THREE.CylinderGeometry(r * 0.25, r, h, 6, 1), M(c), G, [x, h / 2 - 1, z], [tilt[0], s, tilt[1]]);
      mesh(new THREE.ConeGeometry(r * 0.25, r * 0.5, 6), o.material, o, [0, h / 2 + r * 0.25, 0]);
    };
    shard(0, 0, 11, 56, [0.04, -0.05], 0x858ba4, 0.3);
    shard(-14, 4, 8, 34, [0.1, 0.3], 0x6c7189, 1);
    shard(14, 3, 8.6, 38, [0.05, -0.32], 0x747a92, 2);
    shard(4, 12, 6, 20, [0.4, -0.1], 0x7e849c, 3);
    chunk(G, 7, [-8, 3, 12], [1.3, 0.6, 1], STONE(0x666a80), 21, 0);
  },
  tree(G) { // 달빛 나무: 굽은 줄기 + 모난 잎 덩어리 (어두운 청록)
    const bark = mat(0x4a3d38, { rough: 1, flat: true, rimK: 0.25 });
    sweep([[0, 0, 0], [-2, 22, 1], [3, 46, -1], [1, 70, 0], [-1, 88, 0]], (t) => 8.4 - t * 5, bark, G, { seg: 10, radial: 7 });
    for (let i = 0; i < 5; i++) { // 뿌리
      const th = (i / 5) * Math.PI * 2 + 0.5;
      sweep([[Math.cos(th) * 5, 6, Math.sin(th) * 5], [Math.cos(th) * 13, 1.6, Math.sin(th) * 13], [Math.cos(th) * 19, 0.3, Math.sin(th) * 19]], taper(4, 3, 0.6), bark, G, { seg: 6, radial: 6, up: [0, 1, 0] });
    }
    sweep([[2, 50, 0], [14, 62, 4], [24, 70, 6]], taper(2.6, 2.6, 0.5), bark, G, { seg: 6, radial: 6 });
    sweep([[0, 58, 0], [-13, 70, -3], [-22, 80, -4]], taper(2.6, 2.6, 0.5), bark, G, { seg: 6, radial: 6 });
    const leaf = (c) => mat(c, { rough: 0.95, flat: true, rim: 0xbfd0ff, rimK: 0.45 });
    const L = [[0, 104, 0, 25, 0x3f6260], [-22, 88, -2, 18, 0x345452], [24, 82, 4, 17, 0x37585a], [8, 92, 14, 16, 0x4a7170], [-10, 96, -14, 17, 0x2e4a4c], [12, 112, -6, 15, 0x46696a], [-14, 110, 6, 14, 0x4d7574]];
    L.forEach(([x, y, z, r, c], i) => chunk(G, r, [x, y, z], [1.1, 0.8, 1.05], leaf(c), 30 + i));
  },
};

export function prop(kind) {
  const G = new THREE.Group();
  MAKE[kind](G);
  shadowFloor(G);
  return G;
}

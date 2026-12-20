import * as THREE from 'three';
import { mat, mesh, surface, sweep, taper, blob, fade, mixC, skirtFn, demonEyes, halo, cone, spike } from './kit.js';

// 대형 요괴 3D 모형: 요장(뿔 투구의 갑옷 장수) · 요황(왕관을 쓴 요괴 왕)
const gold = () => mat(0xf0c058, { rough: 0.26, metal: 0.92, rim: 0xfff0c0, rimK: 0.4 });
const bone = () => mat(0xf2ead8, { rough: 0.4, coat: 0.35 });
const black = () => mat(0x06040c, { rough: 0.9, rimK: 0.05 });

/** 몸통·목깃처럼 세로로 둥근 면: prof = [[반지름, 높이], …] */
function lathe(prof, M, parent, flat = 0.75, color = null) {
  const c = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  return surface((u, v) => { const p = c.getPoint(v); const t = u * Math.PI * 2; return [Math.sin(t) * p.x, p.y, Math.cos(t) * p.x * flat]; }, 60, 30, M, parent, color, true);
}

function yojang(G, a) {
  const s = Math.sin(a);
  const lag = Math.sin(a - 1);
  const B = new THREE.Group(); B.position.y = Math.abs(Math.cos(a)) * 1.6; G.add(B);
  const plate = mat(0x6a54ac, { rough: 0.3, metal: 0.6, coat: 0.5, rim: 0xc0a8ff, rimK: 0.7 });
  const deep = mat(0x3a2a6c, { rough: 0.4, metal: 0.5, coat: 0.4, rimK: 0.5 });
  const M = mat(0xffffff, { rough: 0.7, vc: true, sheen: 0.5, rim: 0xb898ff, rimK: 0.5 });
  surface(skirtFn({ y0: 62, y1: 4, r0: 14, r1: 31, folds: 9, amp: 2, gap: 3.1, trail: 11, rag: 7, sway: lag * 3 }), 130, 30, M, B, fade(0x5c3c9c, 0x301c5c, 0x140a2c)); // 망토
  for (const k of [-1, 1]) { // 다리 갑옷
    const z = k * s * 9;
    sweep([[k * 8, 26, 0], [k * 9, 14, z * 0.5 + 2], [k * 9, 4, z]], (t) => 6.6 - t * 1.6, deep, G, { seg: 10 });
    blob(6, plate, G, [k * 9, 15, z * 0.5 + 5], [0.9, 1.1, 0.7]);
    blob(6, deep, G, [k * 9, 3.8, z + 3], [0.95, 0.65, 1.5]);
    for (const q of [-1, 0, 1]) spike(G, [k * 9 + q * 3, 2.6, z + 10], [q * 0.2, -0.05, 1], 5, 1.4, bone(), 8);
  }
  for (let i = 0; i < 7; i++) { // 허리 갑옷 조각
    const t = (i - 3) * 0.52;
    for (let r = 0; r < 2; r++) mesh(new THREE.BoxGeometry(8.4, 9.6, 1.6), r ? deep : plate, B, [Math.sin(t) * (14.6 + r * 1.6), 29 - r * 7.6, Math.cos(t) * (12 + r * 1.6)], [-0.16, t, 0]);
    mesh(new THREE.BoxGeometry(8.4, 1.2, 2), gold(), B, [Math.sin(t) * 16.4, 17.2, Math.cos(t) * 13.8], [-0.16, t, 0]);
  }
  lathe([[13, 30], [13.4, 36], [16, 44], [18.4, 52], [17, 60], [9, 64]], plate, B, 0.78);
  for (const y of [36, 42, 48]) sweep(Array.from({ length: 13 }, (_, i) => { const t = (i / 12 - 0.5) * 2.5; const r = 14 + (y - 34) * 0.32; return [Math.sin(t) * r, y + Math.abs(Math.sin(t)) * 1.6, Math.cos(t) * r * 0.78 + 0.5]; }), () => [0.7, 0.7], gold(), B, { seg: 30, radial: 8 });
  mesh(new THREE.TorusGeometry(13.6, 1.9, 12, 48), gold(), B, [0, 31.6, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]);
  blob(5, gold(), B, [0, 49, 14.4], [1, 1, 0.5]);
  blob(3, mat(0xb070ff, { rough: 0.08, coat: 1, glow: 0x8030e0, glowK: 0.8 }), B, [0, 49, 16.6], [1, 1, 0.6]);
  for (const k of [-1, 1]) {
    for (let i = 0; i < 3; i++) { // 겹친 어깨 갑옷
      const p = blob(11 - i * 1.2, i % 2 ? deep : plate, B, [k * (19 + i * 1.6), 60 - i * 4.6, 0], [1.05, 0.62, 1.05]);
      p.rotation.z = -k * (0.25 + i * 0.2);
      const r = mesh(new THREE.TorusGeometry(11 - i * 1.2, 0.8, 8, 36), gold(), B, [k * (19 + i * 1.6), 58.4 - i * 4.6, 0], [Math.PI / 2, 0, 0]);
      r.rotation.set(Math.PI / 2, k * (0.25 + i * 0.2), 0);
    }
    for (const q of [-1, 0, 1]) spike(B, [k * 21, 65, q * 6], [k * 0.6, 1, q * 0.4], 9, 2.4, bone(), 10);
    const z = -k * s * 6;
    sweep([[k * 21, 54, 0], [k * 27, 43, 2 + z * 0.4], [k * 26, 32, 10 + z]], (t) => 5.4 + t * 0.6, deep, B, { seg: 16 });
    mesh(new THREE.CylinderGeometry(6.8, 6, 9, 20), plate, B, [k * 26.4, 37, 7 + z * 0.8], [0.6, 0, 0]);
    blob(5.8, deep, B, [k * 26, 30, 12 + z], [1, 1, 1]);
    for (const q of [-1.5, -0.5, 0.5, 1.5]) spike(B, [k * 26 + q * 2.6, 27.6, 15.6 + z], [q * 0.15, -0.6, 1], 7, 1.5, bone(), 8);
  }
  const H = new THREE.Group(); H.position.set(0, 71, 5); H.rotation.x = -0.1; B.add(H);
  blob(12.4, mat(0x2c1e50, { rough: 0.6 }), H, [0, -1, 0], [0.96, 1, 0.94]);
  surface((u, v) => { const t = u * Math.PI * 2; const f = (1 + Math.cos(t)) / 2; const ph = v * (2.3 - f ** 2 * 1.02); return [Math.sin(ph) * Math.sin(t) * 13.6, Math.cos(ph) * 13.8, Math.sin(ph) * Math.cos(t) * 13.4]; }, 80, 30, plate, H, null, true); // 투구
  mesh(new THREE.TorusGeometry(13.2, 1.3, 10, 48), gold(), H, [0, 3.6, 0], [Math.PI / 2 - 0.16, 0, 0]);
  sweep([[0, 13, -9], [0, 16, 0], [0, 12, 10], [0, 5, 14]], () => [1.5, 1.5], gold(), H, { seg: 20 });
  mesh(new THREE.OctahedronGeometry(4.4), gold(), H, [0, 8.6, 13.4], [0, 0, 0], [0.8, 1.5, 0.6]);
  blob(1, black(), H, [0, -2.4, 6.4], [9.4, 6.6, 6]);
  demonEyes(H, 5, -0.6, 11.4, 3, 0.5);
  surface((u, v) => { const t = (u - 0.5) * 2.1; return [Math.sin(t) * (11 - v * 2.4), -5 - v * 8, Math.cos(t) * (12.4 - v * 1.6)]; }, 30, 8, plate, H); // 턱 가리개
  for (const k of [-1, 1]) {
    sweep([[k * 10, 5, 0], [k * 20, 7, 0], [k * 27, 16, 2], [k * 25, 30, 6]], (t) => 4.6 * (1 - t) ** 0.75 + 0.15 + Math.cos(t * 52) * 0.24, mat(0xffffff, { rough: 0.34, vc: true, coat: 0.5 }), H, { seg: 60, radial: 16, color: fade(0x5c4a80, 0xd4c8e8, 0xffffff) });
    mesh(new THREE.TorusGeometry(4.7, 1, 10, 24), gold(), H, [k * 13, 5.4, 0], [0, Math.PI / 2, 0]);
  }
}

function yohwang(G, a) {
  const lag = Math.sin(a - 1);
  G.position.y = 4 + Math.sin(a) * 1.6;
  const M = (r = 0.6) => mat(0xffffff, { rough: r, vc: true, sheen: 0.7, rim: 0xc8a0ff, rimK: 0.6 });
  const skin = mat(0x9a6cd8, { rough: 0.45, coat: 0.35, rim: 0xe0c0ff, rimK: 0.7 });
  const cape = skirtFn({ y0: 78, y1: 2, r0: 20, r1: 43, folds: 11, amp: 2.8, gap: 2.2, trail: 13, rag: 9, sway: lag * 4 });
  surface(cape, 160, 36, M(), G, fade(0x6a3cae, 0x381c6c, 0x12082a));
  for (const e of [0, 1]) sweep(Array.from({ length: 10 }, (_, i) => cape(e, i / 9.4)), () => [2, 1.3], gold(), G, { seg: 40, radial: 10 });
  surface(skirtFn({ y0: 46, y1: 3, r0: 16, r1: 29, folds: 12, amp: 1.8, sway: lag * 2, phase: a * 0.2 }), 160, 28, M(), G, fade(0xa070e0, 0x6a3cae, 0x2c1458), true);
  surface((u, v) => [(u - 0.5) * (11 + v * 8), 45 - v * 38, 14.6 + v * 11.6 + Math.sin(v * 9 + a) * 0.7], 10, 24, M(0.45), G, fade(0xd0a8ff, 0x8c54d0, 0x4a2490)); // 앞자락
  for (let i = 0; i < 4; i++) sweep([[-4.6, 38 - i * 8, 18 + i * 2.4], [-1.6, 40 - i * 8, 18.4 + i * 2.4], [1.6, 36.4 - i * 8, 18.4 + i * 2.4], [4.6, 38.4 - i * 8, 18 + i * 2.4]], () => 0.75, gold(), G, { seg: 14, radial: 8 });
  lathe([[16, 42], [17, 50], [21, 60], [23, 70], [19, 79], [9, 84]], M(0.5), G, 0.76, fade(0x5a3098, 0x8850cc, 0xb080f0));
  mesh(new THREE.TorusGeometry(16.6, 2.4, 12, 56), gold(), G, [0, 44, 0], [Math.PI / 2, 0, 0], [1, 0.82, 1]);
  mesh(new THREE.OctahedronGeometry(5), mat(0xb48cff, { rough: 0.06, coat: 1, glow: 0x8040f0, glowK: 0.8 }), G, [0, 44, 14.6], [0, 0, 0], [0.9, 1.1, 0.6]);
  for (let i = 0; i < 15; i++) { const t = (i / 14 - 0.5) * 2.7; blob(2.9, bone(), G, [Math.sin(t) * 22, 73 - Math.cos(t) * 14, Math.cos(t) * 15 + 5]); } // 뼈구슬 목걸이
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) { // 깃털처럼 솟은 어깨
      const p = blob(13 - i * 1.7, i % 2 ? mat(0x4a2484, { rough: 0.35, metal: 0.4, coat: 0.6, rimK: 0.6 }) : mat(0x7c4cc4, { rough: 0.35, metal: 0.4, coat: 0.6, rimK: 0.6 }), G, [k * (24 + i * 3), 77 - i * 4.4, -1], [1.05, 0.55, 1.05]);
      p.rotation.z = -k * (0.1 + i * 0.16);
    }
    sweep([[k * 22, 80, -2], [k * 36, 84, -4], [k * 43, 96, -4]], taper(7, 6, 0.8), mat(0x8a5cd0, { rough: 0.35, metal: 0.4, coat: 0.6, rimK: 0.7 }), G, { seg: 24, radial: 14 });
    sweep([[k * 20, 81, 5], [k * 31, 84, 5], [k * 37, 92, 6]], taper(4.6, 4, 0.8), gold(), G, { seg: 20, radial: 12 });
    const s = Math.sin(a + (k > 0 ? Math.PI : 0)) * 3.4;
    sweep([[k * 25, 72, 0], [k * 38, 56, 7], [k * 37, 40 + s, 22]], (t) => [7.4 + t * 6, 7 + t * 4.4], M(), G, { seg: 26, radial: 28, color: fade(0x8850cc, 0x5a3098, 0x2c1458), open: true });
    const c = [k * 37, 40 + s, 22];
    blob(6, skin, G, [c[0], c[1] - 2, c[2] + 2], [1, 0.9, 1.1]);
    for (const q of [-1.5, -0.5, 0.5, 1.5]) { sweep([[c[0] + q * 3, c[1] - 2, c[2] + 5], [c[0] + q * 4, c[1] - 4, c[2] + 12], [c[0] + q * 4, c[1] - 11, c[2] + 14]], (t) => 2 - t * 0.6, skin, G, { seg: 10 }); spike(G, [c[0] + q * 4, c[1] - 10, c[2] + 14], [0, -1, 0.15], 8, 1.7, bone(), 8); }
  }
  const H = new THREE.Group(); H.position.set(0, 99, 7); H.rotation.x = -0.12; G.add(H);
  for (let i = 0; i < 19; i++) { const t = Math.PI * (0.36 + i * 0.071); const x = Math.sin(t) * 17; const z = Math.cos(t) * 16; sweep([[x, 4, z], [x * 1.16, -10, z * 1.16 - 2], [x * 1.22 + lag * 3, -30 - (i % 3) * 4, z * 1.16 - 5]], taper(4.6, 3, 0.6), mat(i % 2 ? 0x2c1450 : 0x1a0a34, { rough: 0.4, coat: 0.3, sheen: 0.6, rim: 0xb890ff, rimK: 0.7 }), H, { seg: 14, radial: 8 }); }
  blob(18, skin, H, [0, 0, 0], [1, 1.04, 0.94], (p) => { if (p.y < 0) p.x *= 1 + p.y * 0.014; }, 72);
  blob(18.4, mat(0x24103f, { rough: 0.4, coat: 0.3, rim: 0xb890ff, rimK: 0.5 }), H, [0, 2, -1], [1, 1, 0.97], (p) => { if (p.z > 0 && p.y < 8) p.multiplyScalar(0.7); });
  for (const k of [-1, 1]) { const e = blob(5.4, skin, H, [k * 9, 4.4, 12.6], [1.15, 0.5, 0.8]); e.rotation.z = k * 0.36; spike(H, [k * 16, 1, 1], [k, 0.5, -0.5], 14, 4, skin, 10); sweep([[k * 12, -2, 12], [k * 13, -7, 10.6], [k * 9, -12, 11]], () => 0.8, mat(0xd8b0ff, { glow: 0x9050ff, glowK: 0.8 }), H, { seg: 12, radial: 6 }); }
  blob(3.2, skin, H, [0, -1.6, 17], [1, 1.1, 0.9]);
  blob(1, black(), H, [0, -8.6, 11.4], [9.6, 4.6, 6.4]);
  for (const [x, l, up] of [[-6.6, 8, 0], [6.6, 8, 0], [-3.6, 4.4, 0], [3.6, 4.4, 0], [-1.2, 4, 0], [1.2, 4, 0], [-4.8, 6, 1], [4.8, 6, 1]]) cone(l * 0.24, l, bone(), H, [x, up ? -12 + l / 2 : -6 - l / 2, 16.4 - Math.abs(x) * 0.42], [up ? 0 : Math.PI, 0, 0], 10);
  demonEyes(H, 7.4, 1.2, 15.2, 4.2, 0.5);
  const third = new THREE.Group(); third.position.set(0, 9, 14.6); third.rotation.z = Math.PI / 2; H.add(third);
  demonEyes(third, 0, 0, 0.6, 2.9, 0, [1]);
  // 왕관: 테 + 뾰족한 봉우리 + 보석
  const K = new THREE.Group(); K.position.y = 13.4; K.rotation.x = -0.06; H.add(K);
  surface((u, v) => { const t = u * Math.PI * 2; const peak = Math.abs(((u * 8) % 1) - 0.5) * 2; const tall = Math.cos(t) > 0.92 ? 22 : 15; const y = v * (6 + (peak ** 1.5) * tall); const r = 16.4 + y * 0.2; return [Math.sin(t) * r, y, Math.cos(t) * r * 0.96]; }, 256, 12, gold(), K, null, true);
  for (const y of [0, 5.4]) mesh(new THREE.TorusGeometry(16.6 + y * 0.2, 1.3, 10, 60), gold(), K, [0, y, 0], [Math.PI / 2, 0, 0], [1, 0.96, 1]);
  for (let i = 0; i < 8; i++) { const t = (i / 8) * Math.PI * 2; blob(i ? 1.8 : 3.2, mat(i % 2 ? 0x9fd8ff : 0xc08cff, { rough: 0.06, coat: 1, glow: i % 2 ? 0x2c80d0 : 0x8838ff, glowK: 0.9 }), K, [Math.sin(t) * 17.4, 2.7, Math.cos(t) * 16.8], [1, 1.1, 0.6]); blob(1.7, bone(), K, [Math.sin(t) * 20.6, i ? 21.4 : 28.6, Math.cos(t) * 19.8]); }
  halo(K, [0, 3, 19], 13, 0xb070ff, 0.5);
}

export function boss(key, a) {
  const root = new THREE.Group();
  const G = new THREE.Group();
  root.add(G);
  (key === 'yojang' ? yojang : yohwang)(G, a);
  return root;
}
export { mixC };

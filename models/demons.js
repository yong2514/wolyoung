import * as THREE from 'three';
import { mat, mesh, surface, sweep, taper, blob, fade, mixC, skirtFn, demonEyes, halo, cone, spike, v3 } from './kit.js';

// 요괴 3D 모형. 바닥 y=0, +z가 얼굴. a = 움직임 단계(0~2π).
// 몸에는 붉은·주황을 쓰지 않는다 (눈과 공격에만). 종류마다 색과 실루엣이 또렷이 다르게.
const DARK = mat(0x07050f, { rough: 0.9, rimK: 0.05 });
const BONE = () => mat(0xf2ead8, { rough: 0.42, coat: 0.3, rimK: 0.3 });
const hop = (a, k = 2.4) => Math.abs(Math.sin(a / 2)) * k;
const squash = (g, a, k = 0.05) => { const w = Math.cos(a) * k; g.scale.set(1 + w, 1 - w, 1 + w); };
/** 얼굴의 어두운 구멍 (눈이 빛나 보이게) */
const hollow = (g, pos, s) => blob(1, DARK, g, pos, s, null, 32);
const fangs = (g, list, M) => list.forEach(([x, y, z, l, up]) => cone(l * 0.3, l, M, g, [x, y - (up ? -l : l) / 2, z], [up ? 0 : Math.PI, 0, 0], 10));

/** 공 위의 한 점 (th 옆, ph 위) */
const on = (r, th, ph) => new THREE.Vector3(Math.sin(th) * Math.cos(ph) * r, Math.sin(ph) * r, Math.cos(th) * Math.cos(ph) * r);

export const DEMONS = {
  // 1 잡귀: 보랏빛 도깨비불. 너울거리는 천 자락
  jabgwi: { w: 44, h: 50, cy: 15, make(G, a) {
    G.position.y = 4 + Math.sin(a) * 1.4;
    const M = mat(0xffffff, { rough: 0.45, vc: true, coat: 0.5, rim: 0xe0a8ff, rimK: 0.9, sheen: 0.4 });
    surface((u, v) => { // 머리 불꽃 → 몸 → 찢긴 밑단
      const th = u * Math.PI * 2;
      const prof = v < 0.22 ? (v / 0.22) ** 1.5 * 5.4 : 5.4 + Math.sin(Math.min(1, (v - 0.22) / 0.5) * Math.PI / 2) * 7.6 - Math.max(0, v - 0.72) * 3;
      const r = prof + v * v * 1.1 * Math.cos(th * 7 + a);
      const bend = (1 - v) ** 3 * 7 * Math.sin(a * 1 + 0.6);
      return [Math.sin(th) * r + bend, 31 - v * 29 - (v > 0.97 ? Math.abs(Math.sin(th * 3.5 + a * 0.5)) * 3.6 : 0), Math.cos(th) * r * 0.94 - (1 - v) ** 2 * 4];
    }, 90, 46, M, G, fade(0xe8b4ff, 0x9646c8, 0x3a1468), true);
    hollow(G, [0, 15.4, 7.2], [8.4, 6, 6]);
    demonEyes(G, 4, 16, 12.4, 2.3, 0.35);
    sweep([[-2.6, 11.6, 12.6], [-0.9, 12.4, 13], [0.9, 11.4, 13], [2.6, 12.2, 12.6]], () => 0.4, mat(0xf0c8ff, { glow: 0xc080ff, glowK: 0.6 }), G, { seg: 12, radial: 6 });
    for (const s of [-1, 1]) sweep([[s * 11, 15, 2], [s * 16, 14 + Math.sin(a + s) * 2, 5], [s * 17, 10 + Math.sin(a + s) * 3, 8]], taper(2.6, 2, 0.6), M.clone(), G, { seg: 14, color: fade(0xb068dc, 0x5a2490) });
  } },

  // 2 야귀: 청록 늑대. 커다란 귀, 갈기, 꼬리
  yagwi: { w: 66, h: 60, cy: 17, make(G, a) {
    const fur = (c1, c2) => mat(mixC(c1, c2, 0.5), { rough: 0.75, sheen: 0.9, rim: 0x9ffff0, rimK: 0.7 });
    const body = new THREE.Group(); body.position.y = hop(a * 2, 1.8); G.add(body);
    blob(9.4, fur(0x2f8f92, 0x1d5f64), body, [0, 12, -5], [0.95, 0.9, 1.25]);
    for (const [x, z, k] of [[-5.4, 5, 0], [5.4, 5, 1], [-5.4, -11, 1], [5.4, -11, 0]]) {
      const s = Math.sin(a + k * Math.PI) * 4;
      sweep([[x, 10, z], [x * 1.1, 5, z + s * 0.5], [x * 1.1, 1.8, z + s]], (t) => 2.9 - t, fur(0x2f8f92, 0x1d5f64), body, { seg: 8 });
      for (const q of [-1, 0, 1]) spike(body, [x * 1.1 + q * 1.1, 1.3, z + s + 1.6], [q * 0.2, -0.15, 1], 2.6, 0.6, BONE(), 8);
    }
    sweep([[0, 13, -15], [2, 17, -22], [3 + Math.sin(a) * 3, 25, -25], [2 + Math.sin(a) * 4, 32, -22]], (t) => 1.6 + Math.sin(t * Math.PI) * 4, mat(0xffffff, { rough: 0.8, vc: true, sheen: 1, rim: 0x9ffff0, rimK: 0.7 }), body, { color: fade(0x1f6a6e, 0x54c4bc, 0xc8fff2) });
    const H = new THREE.Group(); H.position.set(0, 20, 5); H.rotation.x = 0.08 + Math.sin(a) * 0.05; body.add(H);
    for (let i = 0; i < 30; i++) { const th = Math.PI * (0.42 + (i % 15) * 0.083); const p = on(8.4, th, (i > 14 ? 0.4 : -0.1)); spike(H, p.toArray(), [p.x, p.y * 0.4 + 1.4, p.z - 5], 7 + (i % 3) * 1.4, 2.2, fur(i % 2 ? 0x54c4bc : 0x2f8f92, 0x1d5f64), 7); } // 갈기
    blob(9.6, fur(0x4ab4b0, 0x2a8084), H, [0, 0, 0], [1.06, 0.95, 0.95]);
    blob(4.7, fur(0x8ae4d8, 0x4ab4b0), H, [0, -3.2, 8], [1.05, 0.75, 1.15]); // 주둥이
    blob(1.5, mat(0x081a1c, { rough: 0.2, coat: 1 }), H, [0, -1.2, 13.2], [1.2, 0.8, 0.8]);
    hollow(H, [0, -5.6, 8.6], [3.9, 1.5, 4]);
    fangs(H, [[-2.4, -4.7, 11.4, 3.2], [2.4, -4.7, 11.4, 3.2], [-0.9, -4.7, 12.6, 1.8], [0.9, -4.7, 12.6, 1.8]], BONE());
    for (const s of [-1, 1]) { // 귀
      const e = new THREE.Group(); e.position.set(s * 6.2, 7, -1); e.rotation.set(-0.15, 0, -s * 0.34); H.add(e);
      mesh(new THREE.ConeGeometry(3.4, 12, 18), fur(0x3aa09e, 0x2a8084), e, [0, 4, 0], [0, 0, 0], [1, 1, 0.5]);
      mesh(new THREE.ConeGeometry(2, 8, 18), mat(0x0c2c30, { rough: 0.9 }), e, [0, 3, 1.1], [0, 0, 0], [1, 1, 0.4]);
    }
    demonEyes(H, 4.5, 1.8, 8.4, 2.2, 0.5);
  } },

  // 3 흉귀: 올리브빛 가시 등껍질 괴수
  hyunggwi: { w: 58, h: 54, cy: 14, make(G, a) {
    const skin = mat(0x9aa04a, { rough: 0.6, rim: 0xf0ff9a, rimK: 0.5, coat: 0.2 });
    G.position.y = hop(a * 2, 1.2);
    surface((u, v) => { const th = u * Math.PI * 2; const ph = v * Math.PI * 0.56; const r = 15 + 0.7 * Math.cos(th * 6) * Math.sin(ph) + 0.5 * Math.cos(ph * 14); return [Math.sin(th) * Math.sin(ph) * r * 1.02, 10 + Math.cos(ph) * r * 1.0, Math.cos(th) * Math.sin(ph) * r - 2]; }, 90, 40, mat(0xffffff, { rough: 0.42, vc: true, coat: 0.6, rim: 0xe8ffa0, rimK: 0.6 }), G, (u, v) => mixC(mixC(0xa8b254, 0x3c4418, v), 0x1c200a, (Math.cos(v * Math.PI * 0.56 * 14) < -0.75 ? 0.6 : 0)), true);
    mesh(new THREE.TorusGeometry(14.6, 1.6, 12, 48), mat(0xc8ca84, { rough: 0.5 }), G, [0, 8.6, -2], [Math.PI / 2, 0, 0]);
    blob(12.6, skin, G, [0, 7.4, -1], [1, 0.6, 1]);
    for (const [ph, n, l] of [[1.35, 1, 9], [0.92, 7, 8.5], [0.42, 11, 7]]) for (let i = 0; i < n; i++) { const th = ((i + (ph < 0.6 ? 0.5 : 0)) / n) * Math.PI * 2 + (ph > 1.2 ? Math.PI : 0); if (ph < 0.6 && Math.cos(th) > 0.72) continue; const p = on(14.4, th, ph); spike(G, [p.x, p.y + 10, p.z - 2], [p.x, p.y + 2, p.z], l, 2.2, BONE(), 10); }
    const H = new THREE.Group(); H.position.set(0, 12, 13 + Math.sin(a) * 0.8); G.add(H);
    blob(8.2, skin, H, [0, 0, 0], [1.12, 0.88, 0.95]);
    hollow(H, [0, -3.4, 4.6], [5.8, 2.2, 3.8]);
    fangs(H, [[-4, -2.4, 6.6, 3.4], [4, -2.4, 6.6, 3.4], [-1.4, -2, 8, 2.2], [1.4, -2, 8, 2.2], [-2.8, -5, 7, 3, 1], [2.8, -5, 7, 3, 1]], BONE());
    demonEyes(H, 4.3, 1.6, 6.6, 1.9, 0.45);
    demonEyes(H, 0, 4.9, 6.2, 1.7, 0, [1]);
    for (const [x, z, k] of [[-12, 7, 0], [12, 7, 1], [-11, -11, 1], [11, -11, 0]]) {
      const s = Math.sin(a + k * Math.PI) * 2.6;
      sweep([[x * 0.8, 8, z], [x * 1.16, 5, z + s * 0.5], [x * 1.24, 1.8, z + s + 1]], (t) => 3.7 - t * 0.5, skin, G, { seg: 8 });
      for (const q of [-1, 0, 1]) spike(G, [x * 1.24 + q * 1.8, 1.5, z + s + 3], [q * 0.3, -0.1, 1], 4, 0.9, BONE(), 8);
    }
  } },

  // 4 악귀: 남보라 나찰. 굽은 뿔, 갈기, 방망이 팔
  akgwi: { w: 70, h: 80, cy: 25, make(G, a) {
    const skin = mat(0x6a52cc, { rough: 0.5, coat: 0.35, rim: 0xb8a0ff, rimK: 0.7 });
    const dark = mat(0x33226e, { rough: 0.7, sheen: 0.6, rim: 0xa090ff, rimK: 0.6 });
    const B = new THREE.Group(); B.position.y = hop(a * 2, 1.6); G.add(B);
    surface(skirtFn({ y0: 17, y1: 4, r0: 8, r1: 11.5, folds: 8, amp: 0.9, rag: 2.6 }), 90, 12, mat(0xffffff, { rough: 0.8, vc: true }), B, fade(0x2c2048, 0x191030), true);
    mesh(new THREE.TorusGeometry(8, 1.3, 10, 36), mat(0xe8b860, { rough: 0.3, metal: 0.9 }), B, [0, 16.4, 0], [Math.PI / 2, 0, 0]);
    blob(11, skin, B, [0, 22, 0], [1.04, 0.92, 0.82]);
    for (const k of [-1, 1]) {
      const s = Math.sin(a + (k > 0 ? Math.PI : 0)) * 5;
      sweep([[k * 4, 8, 0], [k * 4.6, 2.2, -s * 0.6 + 1]], () => 3.2, skin, B, { seg: 6 });
      sweep([[k * 9.6, 27, 0], [k * 16, 20, 2 + s * 0.4], [k * 16.6, 12, 7 + s]], (t) => 3.6 + t * 1.2, skin, B, { seg: 14 });
      mesh(new THREE.TorusGeometry(4.6, 1, 10, 24), mat(0xe8b860, { rough: 0.3, metal: 0.9 }), B, [k * 16.5, 14.6, 5.6 + s * 0.8], [1.2, 0, 0]);
      for (const q of [-1, 0, 1]) spike(B, [k * 16.6 + q * 2.2, 10, 10 + s], [q * 0.25, -0.75, 0.8], 5, 1.1, BONE(), 8);
    }
    const H = new THREE.Group(); H.position.set(0, 35, 3); H.rotation.x = -0.06 + Math.sin(a) * 0.03; B.add(H);
    for (let i = 0; i < 34; i++) { const th = Math.PI * (0.34 + (i % 17) * 0.0825); const p = on(10, th, [0.05, 0.75][i > 16 ? 1 : 0]); spike(H, p.toArray(), [p.x * 1.1, p.y * 0.5 + 1.5 - (i > 16 ? 0 : 4), p.z - 3], 10 + (i % 3) * 2, 2.9, i % 2 ? dark : mat(0x4a36a0, { rough: 0.7, sheen: 0.6, rimK: 0.6 }), 7); }
    blob(11.4, skin, H, [0, 0, 0], [1.04, 0.98, 0.92], (p) => { if (p.y < -3) p.x *= 1 - (-3 - p.y) * 0.03; });
    blob(4.6, skin, H, [0, 3.4, 8.2], [2, 0.5, 0.7]); // 눈두덩
    blob(2, skin, H, [0, -1, 10.6], [1.1, 0.9, 1]);
    hollow(H, [0, -5.6, 7.4], [6.6, 2.8, 4]);
    fangs(H, [[-3, -3.8, 10, 2.6], [3, -3.8, 10, 2.6], [-5, -7.4, 8.8, 6, 1], [5, -7.4, 8.8, 6, 1]], BONE());
    demonEyes(H, 5, 1.2, 8.8, 2.7, 0.5);
    for (const s of [-1, 1]) sweep([[s * 7, 7, 1], [s * 14, 10, 1], [s * 17.6, 17, 2], [s * 14.6, 25, 4]], (t) => 3.2 * (1 - t) ** 0.8 + 0.12 + Math.cos(t * 44) * 0.16, mat(0xffffff, { rough: 0.35, vc: true, coat: 0.5 }), H, { seg: 44, radial: 14, color: fade(0x6a5a8c, 0xd8cce8, 0xffffff) });
  } },

  // 5 혈귀: 자홍빛 귀왕. 뼈 왕관, 너울거리는 긴 옷, 눈 넷
  hyeolgwi: { w: 72, h: 90, cy: 29, make(G, a) {
    G.position.y = 3 + Math.sin(a) * 1.2;
    const lag = Math.sin(a - 1);
    const robe = mat(0xffffff, { rough: 0.55, vc: true, sheen: 0.8, rim: 0xff9ce8, rimK: 0.8 });
    surface(skirtFn({ y0: 34, y1: 3, r0: 7.6, r1: 17, folds: 10, amp: 1.5, rag: 4.5, trail: 5, sway: lag * 2, phase: a * 0.3 }), 140, 28, robe, G, fade(0xb03c98, 0x6e1c5e, 0x24061e), true);
    surface((u, v) => { const th = u * Math.PI * 2; const r = [7.8, 10.6, 9.4, 5][Math.min(3, Math.floor(v * 3.999))]; const rr = 7.6 + Math.sin(v * Math.PI * 0.72) * 4; return [Math.sin(th) * rr + 0 * r, 33 + v * 13, Math.cos(th) * rr * 0.72]; }, 50, 14, robe, G, fade(0x8a2874, 0xc854b0), true);
    for (const k of [-1, 1]) { // 소매와 뼈 손
      const s = Math.sin(a + (k > 0 ? Math.PI : 0)) * 2;
      sweep([[k * 9.6, 43, 0], [k * 17, 36, 3], [k * 19, 25 + s, 9]], (t) => [3.4 + t * 4.4, 3 + t * 3], robe, G, { seg: 20, radial: 24, color: fade(0xc854b0, 0x7a2068, 0x360c2e), open: true });
      for (const q of [-1.5, -0.5, 0.5, 1.5]) sweep([[k * 18.6 + q * 1.4, 25 + s, 9], [k * 19 + q * 2, 20 + s, 12], [k * 18 + q * 2.2, 16 + s, 11]], taper(1, 1, 0.5), BONE(), G, { seg: 8, radial: 8 });
    }
    const H = new THREE.Group(); H.position.set(0, 53, 2); G.add(H);
    for (let i = 0; i < 15; i++) { const th = Math.PI * (0.42 + i * 0.083); const p = on(9.6, th, 0.2); sweep([p.toArray(), [p.x * 1.2, -6, p.z * 1.2 - 2], [p.x * 1.25 + lag * 2, -20 - (i % 3) * 3, p.z * 1.2 - 4]], taper(3, 2, 0.6), mat(i % 2 ? 0x5a1450 : 0x3a0a34, { rough: 0.5, sheen: 0.6, rim: 0xff9ce8, rimK: 0.6 }), H, { seg: 12, radial: 8 }); }
    blob(10.6, mat(0xc04ca8, { rough: 0.45, coat: 0.4, rim: 0xffb0f0, rimK: 0.6 }), H, [0, 0, 0], [1, 1.08, 0.94], (p) => { if (p.y < 0) p.x *= 1 + p.y * 0.028; });
    blob(10.9, mat(0x3a0a34, { rough: 0.5, rim: 0xff9ce8, rimK: 0.5 }), H, [0, 1.6, -0.8], [1, 1, 0.96], (p) => { if (p.z > 0 && p.y < 5) p.multiplyScalar(0.7); });
    hollow(H, [0, -5.8, 6.4], [5, 2.4, 3.6]);
    fangs(H, [[-3.4, -4.4, 8.6, 4], [3.4, -4.4, 8.6, 4], [-1.2, -4.2, 9.6, 2.6], [1.2, -4.2, 9.6, 2.6]], BONE());
    demonEyes(H, 4.5, 1.4, 8.4, 2.5, 0.5);
    demonEyes(H, 2.4, -2.2, 9.6, 1.4, 0.3);
    mesh(new THREE.TorusGeometry(9.8, 1.5, 12, 48), mat(0xe8dcff, { rough: 0.35, coat: 0.5 }), H, [0, 6, 0], [Math.PI / 2 - 0.1, 0, 0]); // 뼈 왕관
    for (let i = 0; i < 9; i++) { const th = (i / 9) * Math.PI * 2; const l = i === 0 ? 17 : i % 2 ? 9 : 12.5; spike(H, [Math.sin(th) * 9.6, 6, Math.cos(th) * 9.6], [Math.sin(th) * 0.4, 1, Math.cos(th) * 0.4], l, 2, BONE(), 8); }
    blob(1.8, mat(0xd0a0ff, { rough: 0.08, coat: 1, glow: 0xa050ff, glowK: 0.9 }), H, [0, 6.4, 11.4]);
    halo(H, [0, 6.4, 12.6], 9, 0xb070ff, 0.5);
  } },

  // 돌진귀: 강철빛 멧돼지. 앞으로 뻗은 뿔과 등 비늘
  charger: { w: 66, h: 60, cy: 16, make(G, a) {
    const hide = mat(0x6a7aa6, { rough: 0.55, rim: 0xc8dcff, rimK: 0.7, coat: 0.2 });
    const steel = mat(0xaebbe0, { rough: 0.28, metal: 0.75, rimK: 0.5 });
    const B = new THREE.Group(); B.position.y = hop(a * 2, 2); B.rotation.x = Math.sin(a) * 0.05; G.add(B);
    blob(11.4, hide, B, [0, 13.6, -5], [0.94, 0.92, 1.3], (p) => { if (p.z > 0) p.y += p.z * 0.18; });
    for (let i = 0; i < 7; i++) spike(B, [0, 24.4 - Math.abs(i - 4.4) * 1.1, 5 - i * 4], [0, 1, -0.75], 8.4 - Math.abs(i - 2) * 0.8, 2.5, steel, 6);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) spike(B, [s * 6, 22.6 - i * 0.7, 2 - i * 5], [s * 0.7, 1, -0.7], 5.6, 1.9, steel, 6);
    for (const [x, z, k] of [[-6, 5, 0], [6, 5, Math.PI], [-6, -13, Math.PI * 0.8], [6, -13, -0.6]]) { const s = Math.sin(a + k) * 5; sweep([[x, 10, z], [x * 1.1, 5.4, z + s * 0.3], [x * 1.1, 1.4, z + s]], (t) => 3.6 - t * 1.3, hide, B, { seg: 8 }); blob(2.5, mat(0x1a2038, { rough: 0.4 }), B, [x * 1.1, 1.5, z + s + 0.4], [1, 0.7, 1.2]); }
    const H = new THREE.Group(); H.position.set(0, 14.6, 10.6); H.rotation.x = 0.16; B.add(H);
    blob(8, hide, H, [0, 0, 0], [1, 0.98, 1.05]);
    blob(4.4, mat(0x8c9ac2, { rough: 0.5, rimK: 0.5 }), H, [0, -2.4, 7.6], [1, 0.82, 1]);
    for (const s of [-1, 1]) { blob(0.95, DARK, H, [s * 1.6, -2, 11.6]); spike(H, [s * 5, 6, -1], [s * 0.7, 1, -0.5], 6, 2, hide, 8); sweep([[s * 3.8, -4, 8], [s * 8.4, -3.4, 11.4], [s * 8.8, 2.4, 14.6], [s * 6.4, 7.6, 16]], taper(2, 2, 0.8), BONE(), H, { seg: 22 }); }
    sweep([[0, 4.4, 7], [0, 7, 12], [0, 13, 15]], taper(2.5, 2.5, 0.8), BONE(), H, { seg: 18 });
    demonEyes(H, 4.4, 2.4, 6.4, 1.9, 0.55);
  } },

  // 원귀: 떠다니는 초롱. 하나뿐인 큰 눈
  ranged: { w: 46, h: 58, cy: 21, make(G, a) {
    G.position.y = 9 + Math.sin(a) * 1.8;
    const paper = mat(0xffffff, { rough: 0.5, vc: true, rim: 0xe0b8ff, rimK: 0.7, glow: 0x5a2a90, glowK: 0.5 });
    surface((u, v) => { const th = u * Math.PI * 2; const r = 5.4 + Math.sin(v * Math.PI) ** 0.7 * 7.4 - 0.55 * Math.abs(Math.cos(v * Math.PI * 7)); return [Math.sin(th) * r, 26 - v * 21, Math.cos(th) * r]; }, 60, 56, paper, G, (u, v) => mixC(mixC(0xc88cf0, 0x4c2488, v), 0x2a1050, Math.abs(Math.cos(v * Math.PI * 7)) > 0.93 ? 0.6 : 0), true);
    const wood = mat(0x35205c, { rough: 0.35, coat: 0.6 });
    const gold = mat(0xe8b860, { rough: 0.28, metal: 0.9 });
    for (const [y, r] of [[26.6, 6.6], [4.6, 6.2]]) { mesh(new THREE.CylinderGeometry(r * 0.86, r, 2.6, 24), wood, G, [0, y, 0]); mesh(new THREE.TorusGeometry(r, 0.6, 8, 30), gold, G, [0, y - 1, 0], [Math.PI / 2, 0, 0]); }
    mesh(new THREE.TorusGeometry(2.6, 0.6, 8, 20), gold, G, [0, 30, 0]);
    for (const [x, z] of [[-4, 0], [4, 0], [0, 3.4], [0, -3.4]]) sweep([[x, 4, z], [x * 1.2 + Math.sin(a - 0.6) * 1.2, -2, z], [x + Math.sin(a - 1.4) * 2.6, -8, z]], (t) => 0.5 + t * 1, mat(0xa878e0, { rough: 0.6, sheen: 0.6 }), G, { seg: 12, radial: 8 });
    hollow(G, [0, 15.6, 7.4], [8.2, 6.6, 6.4]);
    blob(5, mat(0x3a0804, { glow: 0xff4a22, glowK: 1.9, rimK: 0, rough: 0.2, coat: 1 }), G, [0, 15.6, 10.6], [1.2, 0.95, 0.7]);
    blob(2.6, mat(0x402008, { glow: 0xffd890, glowK: 1.9, rimK: 0 }), G, [0, 15.6, 13], [1.1, 1.1, 0.5]);
    blob(1.6, DARK, G, [0, 15.6, 14.2], [0.55, 1.5, 0.4]);
    halo(G, [0, 15.6, 15], 21, 0xff4a22, 0.45);
  } },

  // 분열귀: 둘로 갈라지는 초록 점액
  splitter: { w: 54, h: 50, cy: 13, make(G, a) {
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * (7 + Math.sin(a) * 1), 0, 0); G.add(g); squash(g, a + (s > 0 ? Math.PI : 0), 0.07); slime(g, 11, s * 0.25); }
    blob(6.5, slimeMat(), G, [0, 6.6, 0], [1, 0.9, 1.2]);
  } },
  splitling: { w: 32, h: 36, cy: 10, make(G, a) { const g = new THREE.Group(); g.position.y = hop(a, 3); G.add(g); squash(g, a, 0.1); slime(g, 8.6, 0, true); } },

  // 방패귀: 돌 거인 + 앞세운 은빛 방패
  shield: { w: 62, h: 60, cy: 18, make(G, a) {
    const rock = (c) => mat(c, { rough: 0.85, flat: true, rim: 0xe8e0d0, rimK: 0.35 });
    const st = (r, pos, sc, c, rot = 0) => { const g = new THREE.IcosahedronGeometry(r, 1); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.09 * Math.sin(p.getX(i) * 2.1 + p.getY(i) * 1.7 + p.getZ(i) * 2.7); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); return mesh(g, rock(c), B, pos, [rot, rot * 2, 0], sc); };
    const B = new THREE.Group(); B.position.y = hop(a * 2, 1); B.rotation.z = Math.sin(a) * 0.05; G.add(B);
    st(12, [0, 19, -3], [1.06, 0.98, 0.86], 0x9a9082, 0.3);
    st(7.4, [0, 32, -1], [1.1, 0.86, 0.95], 0xaca293, 0.8);
    for (const s of [-1, 1]) { st(6, [s * 13, 24, -2], [1, 0.95, 1], 0x8a8174, s); st(4.6, [s * 14, 14, 5], [0.95, 1.2, 1], 0x9a9082, 2 * s); const z = Math.sin(a + (s > 0 ? 0 : Math.PI)) * 3.6; st(4.8, [s * 6, 4.4, z - 1], [1, 1, 1.15], 0x7c7468, s * 1.4); }
    blob(5.6, mat(0x66805c, { rough: 1 }), B, [-4, 30, -7], [1.6, 0.5, 1]); // 이끼
    mesh(new THREE.BoxGeometry(11, 3.4, 3), DARK, B, [0, 32, 5]);
    demonEyes(B, 3, 32.2, 6.4, 1.7, 0.15);
    const S = new THREE.Group(); S.position.set(0, 14.6, 13.6); B.add(S); // 방패: 휘어진 판 + 테 + 보주
    const steel = mat(0xdfe8fa, { rough: 0.22, metal: 0.85, rimK: 0.5 });
    const edge = (u, v) => { const x = (u - 0.5) * 2; const y = (v - 0.5) * 2; const w = 11.4 * (y > 0.2 ? 1 - (y - 0.2) ** 1.7 * 0.78 : 1); return [x * w, -y * 13, 3.6 - x * x * 4]; };
    surface(edge, 30, 30, steel, S);
    const ring = []; for (let i = 0; i <= 40; i++) { const t = i / 40; ring.push(t < 0.25 ? edge(t * 4, 0) : t < 0.5 ? edge(1, (t - 0.25) * 4) : t < 0.75 ? edge(1 - (t - 0.5) * 4, 1) : edge(0, 1 - (t - 0.75) * 4)); }
    sweep(ring, () => 0.95, mat(0x8c98c0, { rough: 0.3, metal: 0.9 }), S, { seg: 90, radial: 8, open: true });
    blob(3.4, steel, S, [0, 1, 3.8], [1, 1, 0.6]);
    blob(1.7, mat(0x7ac8ff, { rough: 0.1, coat: 1, glow: 0x2c7cd0, glowK: 0.5 }), S, [0, 1, 5.8]);
    for (const s of [-1, 1]) sweep([[s * 8.4, 10, 2.2], [s * 4.4, 4, 4], [s * 7.6, -2, 2.6]], () => 0.5, mat(0x7784b0, { rough: 0.3, metal: 0.9 }), S, { seg: 14, radial: 6 });
  } },

  // 폭귀: 금이 간 검보라 구슬 몸 + 타는 심지
  bomber: { w: 48, h: 64, cy: 20, make(G, a) {
    const B = new THREE.Group(); B.position.y = 4 + hop(a, 3.4); G.add(B); squash(B, a, 0.05);
    const fuse = mat(0x3a1c04, { glow: 0xffb040, glowK: 1.5, rimK: 0 });
    blob(11.6, mat(0x4c3a6a, { rough: 0.3, coat: 0.9, rim: 0xd0b0ff, rimK: 0.8 }), B, [0, 11.6, 0]);
    for (let k = 0; k < 7; k++) { // 갈라진 틈의 불빛
      const pts = []; let th = k * 0.9 + 0.75; let ph = 1.05 - (k % 2) * 0.5;
      for (let i = 0; i < 6; i++) { pts.push(on(11.5, th, ph).add(v3([0, 11.6, 0]))); th += i % 2 ? 0.2 : -0.06; ph -= 0.2; }
      if (Math.cos(th) > 0.5 && k) continue;
      sweep(pts, (t) => 0.5 * Math.sin(t * Math.PI) + 0.05, fuse, B, { seg: 20, radial: 6, open: true });
    }
    mesh(new THREE.CylinderGeometry(3.8, 4.6, 3, 20), mat(0xb08cd8, { rough: 0.3, metal: 0.7 }), B, [0, 23.4, 0]);
    sweep([[0, 24, 0], [1.4, 28, 0], [5, 30.4, 0], [6.6 + Math.sin(a) * 0.8, 34, 0]], () => 0.95, mat(0xe0d0b0, { rough: 0.9 }), B, { seg: 14 });
    halo(B, [6.6 + Math.sin(a) * 0.8, 35, 0], 13, 0xffc050, 0.95);
    blob(1.7, mat(0x402008, { glow: 0xfff0b0, glowK: 2.6, rimK: 0 }), B, [6.6 + Math.sin(a) * 0.8, 35, 0]);
    hollow(B, [0, 12.6, 6.6], [7.6, 4.8, 5.4]);
    demonEyes(B, 3.8, 13.6, 10.6, 2, 0.55);
    sweep([[-3, 9.8, 11.4], [-1, 10.8, 12], [1, 9.6, 12], [3, 10.6, 11.4]], () => 0.42, mat(0xf0dcff, { glow: 0xd0a0ff, glowK: 0.5 }), B, { seg: 12, radial: 6 });
    for (const s of [-1, 1]) blob(3.2, mat(0x2c2044, { rough: 0.4, coat: 0.5 }), G, [s * 5, 2.2 + Math.max(0, Math.sin(a + (s > 0 ? 0 : Math.PI))) * 2.4, 2], [1, 0.75, 1.35]);
  } },
};

const slimeMat = () => mat(0x5cc48c, { rough: 0.12, coat: 1, rim: 0xd0ffe4, rimK: 0.9, glow: 0x0c4028, glowK: 0.6 });
function slime(g, r, turn, small = false) {
  blob(r, slimeMat(), g, [0, r * 0.86, 0], [1, 1, 0.98], (p) => { if (p.y < -r * 0.4) { const k = (-r * 0.4 - p.y) / r; p.x *= 1 + k * 0.7; p.z *= 1 + k * 0.7; p.y = -r * 0.4 - (-r * 0.4 - p.y) * 0.7; } if (p.y > r * 0.6) p.y += (p.y - r * 0.6) * 0.7; }, 56);
  const f = new THREE.Group(); f.rotation.y = turn; g.add(f);
  hollow(f, [0, r * 0.9, r * 0.56], [r * 0.64, r * 0.42, r * 0.46]);
  demonEyes(f, r * (small ? 0.34 : 0.3), r * 0.96, r * 0.95, r * 0.18, 0.4);
  blob(r * 0.16, mat(0xffffff, { glow: 0xffffff, glowK: 0.6 }), g, [-r * 0.46, r * 1.5, r * 0.5], [1.5, 0.8, 0.6]); // 반짝임
}

export function demon(key, a) {
  const root = new THREE.Group();
  const G = new THREE.Group();
  root.add(G);
  DEMONS[key].make(G, a);
  return root;
}

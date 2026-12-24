import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier, MeshoptEncoder } from 'meshoptimizer';
import { person, PEOPLE } from './people.js';
import { demon, DEMONS } from './demons.js';
import { boss } from './bosses.js';
import { prop, PROPS } from './props.js';
import { LOD } from './kit.js';

// 3D 게임(src3d)용 모형 굽기: 모형을 한 덩어리로 합치고 → 면 수를 줄이고 → meshoptimizer로 압축해서 한 파일로.
//  · 요괴·배경 물건: 걸음마다 따로, meshoptimizer로 면 수를 크게 줄인다 (한 겹짜리 덩어리라 잘 줄어든다)
//  · 사람·대형 요괴(shared): 옷이 여러 겹이라 줄이면 서로 뚫고 나온다 → 겉에서 안 보이는 면만 버리고,
//    모든 걸음이 같은 면 짜임을 쓴다 (첫 장에 면·색, 나머지는 자리·방향만)
// 꼭짓점 = 자리(int16×3) · 방향(int8×3) [· 색(sRGB 8비트×3) · 빛남(8비트)]
const walk = Array.from({ length: 8 }, (_, i) => [(i / 8) * Math.PI * 2, 1]);
const idle = Array.from({ length: 4 }, (_, i) => [(i / 4) * Math.PI * 2, 0]);
const four = Array.from({ length: 4 }, (_, i) => [(i / 4) * Math.PI * 2]);
export const LIST = {
  ...Object.fromEntries(PEOPLE.filter((k) => k === 'player').map((k) => [k, { shared: true, lod: 0.5, lodU: 0.8, frames: [...walk, ...idle], make: (a, m) => person(k, a, m) }])),
  // 동료 4명: 곁을 따라다니기만 하므로 걸음 4장 + 서 있기 1장, 조금 덜 촘촘하게
  ...Object.fromEntries(['seoha', 'ungyeol', 'cheongran', 'mukjin'].map((k) => [k, { shared: true, lod: 0.4, lodU: 0.6, frames: [...four.map(([a]) => [a, 1]), [0, 0]], make: (a, m) => person(k, a, m) }])),
  ...Object.fromEntries(Object.keys(DEMONS).map((k) => [k, { lod: 0.55, lodU: 0.55, tris: 800, frames: four, make: (a) => demon(k, a) }])),
  yojang: { shared: true, lod: 0.5, lodU: 0.7, frames: four, make: (a) => boss('yojang', a) },
  yohwang: { shared: true, lod: 0.45, lodU: 0.6, frames: four, make: (a) => boss('yohwang', a) },
  ...Object.fromEntries(PROPS.map((k) => [`prop_${k}`, { tris: 700, frames: [[]], make: () => prop(k) }])),
};

const srgb = (v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));

/** 면 하나를 넷으로 (얼굴 그림을 꼭짓점 색으로 옮길 때 촘촘하게) */
function subdivide(g) {
  const out = {};
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize;
    const src = a.array;
    const dst = new Float32Array(src.length * 4);
    const mid = (i, j, t) => { const m = []; for (let k = 0; k < n; k++) m.push((src[(t + i) * n + k] + src[(t + j) * n + k]) / 2); return m; };
    for (let t = 0; t < a.count; t += 3) {
      const p = [0, 1, 2].map((i) => Array.from(src.subarray((t + i) * n, (t + i + 1) * n)));
      const m = [mid(0, 1, t), mid(1, 2, t), mid(2, 0, t)];
      dst.set([p[0], m[0], m[2], m[0], p[1], m[1], m[2], m[1], p[2], m[0], m[1], m[2]].flat(), t * 4 * n);
    }
    out[name] = new THREE.BufferAttribute(dst, n);
  }
  const r = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(out)) r.setAttribute(name, a);
  return r;
}

const texels = new Map();
/** 그림의 (u, v) 색 (선형) */
function sample(map, u, v, out) {
  if (!texels.has(map)) { const cv = map.image; texels.set(map, { w: cv.width, h: cv.height, d: cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data }); }
  const T = texels.get(map);
  const x = Math.min(T.w - 1, Math.max(0, Math.round(u * T.w - 0.5)));
  const y = Math.min(T.h - 1, Math.max(0, Math.round((1 - v) * T.h - 0.5)));
  const o = (y * T.w + x) * 4;
  return out.setRGB(T.d[o] / 255, T.d[o + 1] / 255, T.d[o + 2] / 255, THREE.SRGBColorSpace);
}

/** 모형의 모든 면을 모은다 → 두 무리(몸 / 빛나는 것) { pos, nor, col(선형 rgb + 빛남), idx }. weld: 겹친 꼭짓점 합치기 */
function collect(root, weld) {
  root.updateMatrixWorld(true);
  const groups = [0, 1].map(() => ({ pos: [], nor: [], col: [], idx: [] }));
  const v = new THREE.Vector3();
  const c = new THREE.Color();
  const t = new THREE.Color();
  root.traverse((o) => {
    if (!o.isMesh || o.userData.soft || o.material.isShadowMaterial) return;
    const M = o.material;
    let g = o.geometry.clone();
    if (M.map) g = subdivide(g.toNonIndexed()); else g.deleteAttribute('uv');
    if (M.flatShading) { g = g.toNonIndexed(); g.computeVertexNormals(); }
    if (weld || M.map) g = mergeVertices(g, 1e-4); // 얼굴은 걸음마다 모양이 같아 늘 합쳐도 짜임이 같다
    const UV = M.map ? g.attributes.uv.clone() : null; // 그림은 꼭짓점 색으로 옮긴다
    g.applyMatrix4(o.matrixWorld);
    const ix = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i);
    if (o.matrixWorld.determinant() < 0) for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }
    const glow = M.emissiveIntensity * Math.max(M.emissive.r, M.emissive.g, M.emissive.b) > 0.2; // 눈·불빛처럼 또렷이 빛나는 것만
    const G = groups[glow ? 1 : 0];
    const base = G.pos.length / 3;
    const P = g.attributes.position;
    const N = g.attributes.normal;
    const C = M.vertexColors ? g.attributes.color : null;
    for (let i = 0; i < P.count; i++) {
      G.pos.push(P.getX(i), P.getY(i), P.getZ(i));
      v.fromBufferAttribute(N, i).normalize();
      G.nor.push(v.x, v.y, v.z);
      if (glow) c.copy(M.emissive).multiplyScalar(Math.min(1.6, M.emissiveIntensity)).add(M.color);
      else {
        c.copy(M.color);
        if (C) c.multiply(t.fromBufferAttribute(C, i));
        if (UV) c.multiply(sample(M.map, UV.getX(i), UV.getY(i), t));
      }
      G.col.push(c.r, c.g, c.b, glow ? 1 : 0);
    }
    for (const i of ix) G.idx.push(base + i);
    g.dispose();
  });
  return groups;
}

// 겉에서 보이는 면 찾기: 면마다 다른 색으로 둘레 여러 방향에서 그려 보고, 한 번이라도 보인 면에 표시한다
const SEE = 1024;
const seer = new THREE.WebGLRenderer({ antialias: false });
const seeTarget = new THREE.WebGLRenderTarget(SEE, SEE);
function markSeen(groups, seen) {
  const G = groups[0];
  const nt = G.idx.length / 3;
  const pos = new Float32Array(nt * 9);
  const col = new Uint8Array(nt * 9);
  const box = new THREE.Box3();
  const v = new THREE.Vector3();
  for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
    const i = G.idx[t * 3 + k];
    v.set(G.pos[i * 3], G.pos[i * 3 + 1], G.pos[i * 3 + 2]);
    box.expandByPoint(v);
    pos.set([v.x, v.y, v.z], t * 9 + k * 3);
    col.set([(t + 1) & 255, ((t + 1) >> 8) & 255, ((t + 1) >> 16) & 255], t * 9 + k * 3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  const sc = new THREE.Scene();
  sc.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })));
  if (groups[1].idx.length) { // 빛나는 것(눈 등)은 가리는 물체로만
    const g2 = new THREE.BufferGeometry();
    g2.setAttribute('position', new THREE.Float32BufferAttribute(groups[1].pos, 3));
    g2.setIndex(groups[1].idx);
    sc.add(new THREE.Mesh(g2, new THREE.MeshBasicMaterial({ color: 0, side: THREE.DoubleSide })));
  }
  const c = box.getCenter(new THREE.Vector3());
  const r = box.getSize(new THREE.Vector3()).length() / 2 + 1;
  const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, r * 4);
  const px = new Uint8Array(SEE * SEE * 4);
  const N = 70;
  seer.setRenderTarget(seeTarget);
  seer.setClearColor(0, 1);
  for (let d = 0; d < N; d++) {
    const y = 1 - (2 * (d + 0.5)) / N;
    const th = d * 2.39996;
    const s = Math.sqrt(1 - y * y);
    cam.position.set(c.x + Math.cos(th) * s * r * 2, c.y + y * r * 2, c.z + Math.sin(th) * s * r * 2);
    cam.up.set(0, Math.abs(y) > 0.95 ? 0 : 1, Math.abs(y) > 0.95 ? 1 : 0);
    cam.lookAt(c);
    seer.render(sc, cam);
    seer.readRenderTargetPixels(seeTarget, 0, 0, SEE, SEE, px);
    for (let i = 0; i < px.length; i += 4) { const id = px[i] | (px[i + 1] << 8) | (px[i + 2] << 16); if (id) seen[id - 1] = 1; }
  }
  seer.setRenderTarget(null);
  geo.dispose();
}

/** 면 수 줄이기 (색·방향이 크게 다른 곳은 지킨다) */
function simplify(G, target) {
  if (G.idx.length / 3 <= target) return new Uint32Array(G.idx);
  const n = G.pos.length / 3;
  const attr = new Float32Array(n * 6);
  for (let i = 0; i < n; i++) { attr.set(G.nor.slice(i * 3, i * 3 + 3), i * 6); attr.set(G.col.slice(i * 4, i * 4 + 3), i * 6 + 3); }
  return MeshoptSimplifier.simplifyWithAttributes(new Uint32Array(G.idx), new Float32Array(G.pos), 3, attr, 6, [0.4, 0.4, 0.4, 1.2, 1.2, 1.2], null, target * 3, 0.03, [])[0];
}

/** 쓰이는 꼭짓점만 모아 번호를 다시 매긴다 → { list: [[무리, 옛 번호]], idx, remap, count } */
function compact(parts) {
  const list = [];
  const idx = [];
  parts.forEach((ix, k) => {
    const map = new Map();
    for (const i of ix) { if (!map.has(i)) { map.set(i, list.length); list.push([k, i]); } idx.push(map.get(i)); }
  });
  const [remap, count] = MeshoptEncoder.reorderMesh(new Uint32Array(idx), true, true);
  return { list, idx: Uint32Array.from(idx, (i) => remap[i]), remap, count };
}

/** 꼭짓점 묶음 만들기. full: 색·빛남까지(16바이트), 아니면 자리·방향만(12바이트) */
function vertices(groups, K, scale, full, base = null) {
  const stride = full ? 16 : 12;
  const dv = new DataView(new ArrayBuffer(K.count * stride));
  K.list.forEach(([k, i], n) => {
    const o = K.remap[n] * stride;
    const G = groups[k];
    for (let a = 0; a < 3; a++) {
      const B = base?.[k]; // 첫 장과의 차이만 담으면 훨씬 잘 줄어든다
      dv.setInt16(o + a * 2, Math.round((G.pos[i * 3 + a] / scale) * 32767) - (B ? Math.round((B.pos[i * 3 + a] / scale) * 32767) : 0), true);
      dv.setInt8(o + 8 + a, Math.round(G.nor[i * 3 + a] * 127) - (B ? Math.round(B.nor[i * 3 + a] * 127) : 0));
      if (full) dv.setUint8(o + 12 + a, k ? Math.round(255 * Math.min(1, G.col[i * 4 + a] / 2.6)) : srgb(G.col[i * 4 + a])); // 빛나는 색은 2.6까지 담는다
    }
    if (full) dv.setUint8(o + 15, k ? 255 : 0);
  });
  return MeshoptEncoder.encodeVertexBuffer(new Uint8Array(dv.buffer), K.count, stride);
}

function indices(K) {
  const size = K.count > 65535 ? 4 : 2;
  const raw = size === 2 ? new Uint16Array(K.idx) : K.idx;
  return { i: MeshoptEncoder.encodeIndexBuffer(new Uint8Array(raw.buffer), K.idx.length, size), is: size, ic: K.idx.length };
}

const maxAbs = (groups, K) => K.list.reduce((m, [k, i]) => Math.max(m, Math.abs(groups[k].pos[i * 3]), Math.abs(groups[k].pos[i * 3 + 1]), Math.abs(groups[k].pos[i * 3 + 2])), 0);
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };

/** 이름 하나 굽기 → { frames: [{ v, i(base64), info }], log } */
async function bake(name) {
  await Promise.all([MeshoptSimplifier.ready, MeshoptEncoder.ready]);
  const L = LIST[name];
  LOD.k = L.lod ?? 1;
  LOD.u = L.lodU ?? 1;
  const all = L.frames.map((f) => collect(L.make(...f), !L.shared));
  const from = all[0][0].idx.length / 3 + all[0][1].idx.length / 3;
  if (L.shared) { // 모든 걸음이 같은 짜임: 한 번이라도 보인 면만 남긴다
    const seen = new Uint8Array(all[0][0].idx.length / 3);
    for (const g of all) markSeen(g, seen);
    const keep = [];
    all[0][0].idx.forEach((v, n) => { if (seen[Math.floor(n / 3)]) keep.push(v); });
    const K = compact([keep, all[0][1].idx]);
    const scale = Math.max(...all.map((g) => maxAbs(g, K)));
    const ix = indices(K);
    const frames = all.map((g, n) => ({ v: b64(vertices(g, K, scale, n === 0, n ? all[0] : null)), i: n ? '' : b64(ix.i), info: { vc: K.count, s: Number(scale.toFixed(3)), ...(n ? { ref: 0 } : { ic: ix.ic, is: ix.is }) } }));
    return { frames, log: `${from} → 보이는 ${K.idx.length / 3}면 (모든 걸음이 같은 짜임)` };
  }
  let to = 0;
  const frames = all.map((groups) => {
    const glowTris = Math.min(groups[1].idx.length / 3, Math.max(40, L.tris * 0.18));
    const K = compact([simplify(groups[0], L.tris - glowTris), simplify(groups[1], glowTris)]);
    const scale = maxAbs(groups, K);
    const ix = indices(K);
    to += ix.ic / 3;
    return { v: b64(vertices(groups, K, scale, true)), i: b64(ix.i), info: { vc: K.count, ic: ix.ic, is: ix.is, s: Number(scale.toFixed(3)) } };
  });
  return { frames, log: `${from} → ${Math.round(to / frames.length)}면` };
}
window.bakery = { bake, names: Object.keys(LIST) };

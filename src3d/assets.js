import * as THREE from 'three';
import { MeshoptDecoder } from 'meshoptimizer/decoder';
import index from './meshes/models.json';
import binUrl from './meshes/models.bin?url';

// 구워 둔 3D 모형(scripts/bake3d.mjs: 면 수를 줄이고 meshoptimizer로 압축)을 받아서 푼다.
// 꼭짓점 16바이트 = 자리 int16×3 · 방향 int8×3 · 색 8비트×3 · 빛남 8비트
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
const GLOW_MAX = 2.6;

/** first: 같은 짜임을 쓰는 첫 장 (f.ref가 있으면 면·색은 첫 장 것을 함께 쓴다) */
function decode(bin, f, first) {
  const st = first ? 12 : 16;
  const v = new Uint8Array(f.vc * st);
  MeshoptDecoder.decodeVertexBuffer(v, f.vc, st, bin.subarray(f.vo, f.vo + f.vl));
  const dv = new DataView(v.buffer);
  const pos = new Float32Array(f.vc * 3);
  const nor = new Int8Array(f.vc * 3);
  const col = first ? null : new Float32Array(f.vc * 3);
  const glow = first ? null : new Uint8Array(f.vc);
  for (let i = 0; i < f.vc; i++) {
    const o = i * st;
    const g = !first && v[o + 15] > 0;
    for (let k = 0; k < 3; k++) {
      const [q, n] = [dv.getInt16(o + k * 2, true), dv.getInt8(o + 8 + k)];
      pos[i * 3 + k] = first ? first.attributes.position.array[i * 3 + k] + (q / 32767) * f.s : (q / 32767) * f.s; // 첫 장과의 차이
      nor[i * 3 + k] = first ? first.attributes.normal.array[i * 3 + k] + n : n;
      if (col) col[i * 3 + k] = g ? (v[o + 12 + k] / 255) * GLOW_MAX : LIN[v[o + 12 + k]];
    }
    if (glow) glow[i] = g ? 255 : 0;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  if (first) {
    geo.setAttribute('color', first.attributes.color);
    geo.setAttribute('glow', first.attributes.glow);
    geo.setIndex(first.index);
  } else {
    const raw = new Uint8Array(f.ic * f.is);
    MeshoptDecoder.decodeIndexBuffer(raw, f.ic, f.is, bin.subarray(f.io, f.io + f.il));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('glow', new THREE.BufferAttribute(glow, 1, true));
    geo.setIndex(new THREE.BufferAttribute(f.is === 2 ? new Uint16Array(raw.buffer) : new Uint32Array(raw.buffer), 1));
  }
  geo.computeBoundingSphere();
  return geo;
}

/** { 이름: [걸음마다 BufferGeometry] } */
export async function loadModels(onProgress) {
  const res = await fetch(binUrl);
  if (!res.ok) throw new Error('모형을 받지 못했어요');
  const total = Number(res.headers.get('content-length')) || 0;
  const reader = res.body.getReader();
  const chunks = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    if (total) onProgress?.(got / total);
  }
  const bin = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) { bin.set(c, off); off += c.length; }
  await MeshoptDecoder.ready;
  const out = {};
  for (const [name, frames] of Object.entries(index)) { const list = []; for (const f of frames) list.push(decode(bin, f, f.ref === undefined ? null : list[f.ref])); out[name] = list; }
  return out;
}

/** 모형 재질: 꼭짓점 색 + 스스로 빛나는 곳(눈·불빛) + 가장자리 달빛 */
export function modelMaterial({ rim = 0x8fa8ff, rimK = 0.55, flat = false } = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: flat });
  m.onBeforeCompile = (s) => {
    s.uniforms.rimC = { value: new THREE.Color(rim).multiplyScalar(rimK) };
    s.vertexShader = `attribute float glow;\nvarying float vGlow;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = `uniform vec3 rimC;\nvarying float vGlow;\n${s.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 glowC = diffuseColor.rgb * vGlow;\ndiffuseColor.rgb *= 1.0 - vGlow;')
      .replace('#include <opaque_fragment>', 'outgoingLight += glowC + rimC * (1.0 - vGlow) * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `model${flat}`;
  return m;
}

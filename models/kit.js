import * as THREE from 'three';

// 3D 모형 도구 (개발용. 게임에는 들어가지 않는다 → scripts/render3d.mjs가 사진으로 찍어 src/sprites에 넣음)
// 자리: y가 위, +z가 얼굴 쪽. 크기 단위 = 게임 픽셀. 바닥이 y=0

/** 촘촘함 배율: 3D 게임용으로 구울 때(models/bake.js)만 낮춘다. 그림으로 찍을 때는 1 */
export const LOD = { k: 1, u: 1 }; // u: 휘어진 면(옷·몸. 겹친 옷이 서로 뚫지 않게 따로), k: 관·공
const lod = (n, min, k = LOD.k) => Math.max(min, Math.round(n * k));
export const lerp = (a, b, t) => a + (b - a) * t;
const C = (c) => new THREE.Color(c);
export const v3 = (p) => (p.isVector3 ? p : new THREE.Vector3(...p));

/** 재질. rim: 가장자리로 도는 달빛, glow: 스스로 빛남 */
export function mat(color, { rough = 0.6, metal = 0, glow = null, glowK = 1, rim = 0x9db4ff, rimK = 0.35, coat = 0, sheen = 0, vc = false, flat = false, opacity = 1, map = null } = {}) {
  const m = new THREE.MeshPhysicalMaterial({
    color, roughness: rough, metalness: metal, clearcoat: coat, clearcoatRoughness: 0.25, side: THREE.DoubleSide, vertexColors: vc, flatShading: flat, map,
    emissive: glow ?? 0x000000, emissiveIntensity: glow ? glowK : 0, sheen, sheenColor: C(rim).multiplyScalar(0.5), sheenRoughness: 0.5, transparent: opacity < 1, opacity,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.rimC = { value: C(rim).multiplyScalar(rimK) };
    s.fragmentShader = `uniform vec3 rimC;\n${s.fragmentShader}`.replace('#include <opaque_fragment>',
      'outgoingLight += rimC * pow(1.0 - clamp(abs(normal.z), 0.0, 1.0), 2.6) * (0.45 + 0.55 * smoothstep(-0.4, 0.8, normal.x + normal.y * 0.6));\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rim';
  return m;
}

export function mesh(geo, material, parent, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) {
  const o = new THREE.Mesh(geo, material);
  o.position.set(...pos);
  o.rotation.set(...rot);
  o.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  o.castShadow = o.receiveShadow = true;
  parent.add(o);
  return o;
}

/** 휘어진 면: fn(u, v) → [x, y, z]. color(u, v) → 색 (있으면 재질에 vc: true) */
export function surface(fn, nu0, nv0, material, parent, color = null, closed = false) {
  const [nu, nv] = [lod(nu0, 4, LOD.u), lod(nv0, 3, LOD.u)];
  const pos = [];
  const col = [];
  const uv = [];
  const idx = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      pos.push(...fn(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      if (color) col.push(...C(color(i / nu, j / nv)).toArray());
    }
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i;
    idx.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (closed) { // 이음매의 결을 맞춘다
    const n = g.attributes.normal;
    for (let j = 0; j <= nv; j++) {
      const a = j * (nu + 1);
      const b = a + nu;
      const s = new THREE.Vector3(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize();
      n.setXYZ(a, s.x, s.y, s.z);
      n.setXYZ(b, s.x, s.y, s.z);
    }
  }
  return mesh(g, material, parent);
}

export const mixC = (a, b, t) => C(a).lerp(C(b), Math.min(1, Math.max(0, t)));
/** 위에서 아래로 색이 바뀌는 칠 (list: 색 2~3개) */
export const fade = (...list) => (u, v) => (list.length === 2 ? mixC(list[0], list[1], v) : v < 0.5 ? mixC(list[0], list[1], v * 2) : mixC(list[1], list[2], v * 2 - 1));

/** 길을 따라 굵기가 변하는 관 (머리카락·뿔·팔·꼬리). r(t) → [가로, 세로] 또는 수. up: 납작한 면이 향할 쪽 */
export function sweep(points, r, material, parent, { seg: seg0 = 20, radial: radial0 = 10, color = null, up = [0, 0, 1], open = false } = {}) {
  const [seg, radial] = [lod(seg0, 4), lod(radial0, 5)];
  const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal');
  const U = v3(up);
  const at = (u, v) => {
    const t = Math.min(0.9999, v);
    const p = curve.getPoint(t);
    const T = curve.getTangent(t);
    const side = new THREE.Vector3().crossVectors(T, U);
    if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
    side.normalize();
    const nor = new THREE.Vector3().crossVectors(side, T).normalize();
    const k = r(v);
    const [a, b] = Array.isArray(k) ? k : [k, k];
    const w = u * Math.PI * 2;
    return p.addScaledVector(side, Math.cos(w) * a).addScaledVector(nor, Math.sin(w) * b).toArray();
  };
  const o = surface(at, radial, seg, material, parent, color, true);
  if (!open) { // 양끝 막기
    for (const v of [0, 1]) {
      const k = r(v);
      const [a, b] = Array.isArray(k) ? k : [k, k];
      if (Math.max(a, b) > 0.3) mesh(new THREE.SphereGeometry(1, 12, 8), material.vertexColors ? solidOf(material, color(0, v)) : material, parent, curve.getPoint(v).toArray(), [0, 0, 0], [Math.max(a, b) * 0.98, Math.min(a, b) * 0.98, Math.max(a, b) * 0.98]);
    }
  }
  return o;
}
function solidOf(m, color) { const k = m.clone(); k.vertexColors = false; k.color = C(color); k.onBeforeCompile = m.onBeforeCompile; k.customProgramCacheKey = m.customProgramCacheKey; return k; }

/** 뾰족하게 가늘어지는 굵기 */
export const taper = (w, d = w, p = 0.7) => (t) => [Math.max(0.02, w * (1 - t) ** p * (0.75 + 0.5 * Math.sin(Math.min(1, t * 1.5) * Math.PI * 0.5))), Math.max(0.02, d * (1 - t) ** p)];

/** 찌그러뜨린 공. shape(p: Vector3) 로 모양을 다듬는다 */
export function blob(r, material, parent, pos, scale = [1, 1, 1], shape = null, n = 48) {
  const k = material.map ? 1 : LOD.k; // 그림을 입힌 것(얼굴)은 촘촘하게 둔다
  const g = new THREE.SphereGeometry(r, lod(n, 10, k), lod(n * 0.7, 8, k));
  if (shape) {
    const a = g.attributes.position;
    const p = new THREE.Vector3();
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); shape(p); a.setXYZ(i, p.x, p.y, p.z); }
    g.computeVertexNormals();
  }
  return mesh(g, material, parent, pos, [0, 0, 0], scale);
}

let glowTex = null;
/** 빛 번짐 (늘 보는 쪽을 향함) */
export function halo(parent, pos, size, color, alpha = 1) {
  if (!glowTex) {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 64;
    const c = cv.getContext('2d');
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
    glowTex = new THREE.CanvasTexture(cv);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity: alpha, transparent: true, depthWrite: false, toneMapped: false }));
  s.position.set(...pos);
  s.scale.set(size, size, 1);
  parent.add(s);
  return s;
}

/** 요괴 눈 한 쌍: 안쪽으로 처진 붉은 눈. (x: 벌어진 정도) */
export function demonEyes(parent, x, y, z, r, tilt = 0.4, sides = [-1, 1]) {
  const red = mat(0x300400, { glow: 0xff2408, glowK: 1.5, rimK: 0 });
  const core = mat(0x301000, { glow: 0xffd070, glowK: 1.7, rimK: 0 });
  for (const s of sides) {
    const g = new THREE.Group();
    g.position.set(s * x, y, z);
    g.rotation.set(0, Math.atan2(s * x, z) * 0.8, s * tilt);
    parent.add(g);
    mesh(new THREE.SphereGeometry(1, 16, 12), red, g, [0, 0, 0], [0, 0, 0], [r * 1.25, r * 0.8, r * 0.5]).castShadow = false;
    mesh(new THREE.SphereGeometry(1, 12, 8), core, g, [0, 0, r * 0.3], [0, 0, 0], [r * 0.6, r * 0.45, r * 0.35]).castShadow = false;
    halo(g, [0, 0, r * 0.9], r * 4.4, 0xff3a14, 0.5);
  }
}

export const cone = (r, h, material, parent, pos, rot = [0, 0, 0], n = 14) => mesh(new THREE.ConeGeometry(r, h, n), material, parent, pos, rot);
/** 중심에서 바깥으로 뻗는 가시 */
export function spike(parent, from, dir, len, r, material, n = 10) {
  const d = v3(dir).clone().normalize();
  const o = cone(r, len, material, parent, v3(from).clone().addScaledVector(d, len / 2).toArray(), [0, 0, 0], n);
  o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  return o;
}

/** 치마·망토 꼴. o: y0 y1 위·아래 높이, r0 r1 둘레, folds 주름 수, amp 주름 깊이, gap 앞 벌어짐, trail 뒤로 끌림, sway 옆 흔들림, kick [왼,오] 다리, rag 밑단 찢김 */
export function skirtFn({ y0, y1, r0, r1, folds = 9, amp = 1, gap = 0, trail = 0, sway = 0, kick = [0, 0], rag = 0, flat = 0.82, phase = 0, bell = 0.85, lift = 0 }) {
  return (u, v) => {
    const th = lerp(gap / 2, Math.PI * 2 - gap / 2, u);
    const s = Math.sin(th);
    const c = Math.cos(th);
    const r = lerp(r0, r1, v ** bell) + amp * v * (Math.cos(folds * th + phase) + 0.4 * Math.sin(folds * 2.3 * th + 1));
    const k = v * v;
    const back = (1 - c) / 2;
    const leg = s < 0 ? kick[0] : kick[1];
    return [s * r + sway * k, lerp(y0, y1, v) + lift * k * back + (v > 0.98 && rag ? rag * Math.abs(Math.sin(th * folds * 0.75)) : 0), c * r * flat - trail * k * back + leg * k * 0.7 * Math.max(0, 0.3 + c)];
  };
}

import * as THREE from 'three';
import FastNoiseLite from 'fastnoise-lite';

// 땅: 노이즈(FastNoiseLite)로 만든 완만한 언덕이 끝없이 이어진다 (사용자 요청: 공간 제한 없음).
// 가로 px × 세로 pz 한 장(타일)이 이음매 없이 되풀이되고, 주인공 둘레 3×3장만 그린다.
// 높이는 격자에 담아 두고 heightAt으로 읽는다 (어느 자리든 되풀이해서 읽힌다).
const [NX, NZ] = [40, 50]; // 한 장의 격자 칸 수

export class Terrain {
  constructor(seed, A, T) {
    const [px, pz] = [A.width, A.height];
    this.px = px; this.pz = pz;
    this.cx = px / NX; this.cz = pz / NZ;
    const hills = new FastNoiseLite(seed);
    hills.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    hills.SetFractalType(FastNoiseLite.FractalType.FBm);
    hills.SetFractalOctaves(3);
    hills.SetFrequency(T.hillFreq);
    const patch = new FastNoiseLite(seed + 13);
    patch.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    patch.SetFrequency(T.patchFreq);
    // 이음매 없는 노이즈: 한 장만큼 떨어진 네 곳의 값을 자리에 따라 섞는다 → 왼쪽 끝과 오른쪽 끝(위·아래도)이 똑같다
    const tile = (n, x, z, k = 1) => {
      const [u, v] = [x / px, z / pz];
      const f = (a, b) => n.GetNoise(a * k, b * k);
      return (f(x, z) * (1 - u) + f(x - px, z) * u) * (1 - v) + (f(x, z - pz) * (1 - u) + f(x - px, z - pz) * u) * v;
    };
    const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
    this.h = new Float32Array(NX * NZ);
    this.roofs = []; // 건물 지붕 { x, z, steps: [[가로 절반, 세로 절반, 높이], …] } (world.js가 채운다)
    const col = new Float32Array(NX * NZ * 3);
    const [grass, soil, rock] = T.colors.map((c) => new THREE.Color(c));
    const c = new THREE.Color();
    const road = new THREE.Color(T.colors[2]).lerp(new THREE.Color(T.colors[1]), 0.35).multiplyScalar(1.25);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const [x, z] = [i * this.cx, j * this.cz];
      const start = smooth(Math.hypot(Math.min(x, px - x), Math.min(z, pz - z)) / A.startClear); // 시작 자리는 평평하게
      const xn = Math.abs(x > px / 2 ? x - px : x); // 길 가운데에서 떨어진 거리
      const bank = T.lane ? smooth((xn - T.lane.half - 16) / T.lane.slope) * T.lane.bank : 0; // 길 양옆 비탈·절벽
      const y = tile(hills, x, z) * T.hillAmp * 1.3 * start + bank;
      this.h[j * NX + i] = y;
      const p = tile(patch, x, z) * 0.6 + 0.5;
      c.copy(grass).lerp(soil, smooth((p - 0.35) * 2.2)).lerp(rock, smooth((y - bank * 0.5) / T.hillAmp - 0.55));
      if (T.lane) c.lerp(road, 0.6 * (1 - smooth((xn - T.lane.half + 50) / 50))); // 길바닥은 밝은 흙·돌 색
      c.multiplyScalar(0.8 + 0.45 * (tile(patch, x, z, 4) * 0.5 + 0.5) + 0.2 * tile(hills, x, z, 3));
      col.set([c.r, c.g, c.b], (j * NX + i) * 3);
    }
    const geo = new THREE.PlaneGeometry(px, pz, NX, NZ);
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position;
    const cc = new Float32Array(P.count * 3);
    for (let k = 0; k < P.count; k++) {
      const [i, j] = [this.wrap(Math.round(P.getX(k) / this.cx), NX), this.wrap(Math.round(P.getZ(k) / this.cz), NZ)];
      P.setY(k, this.h[j * NX + i]);
      cc.set(col.subarray((j * NX + i) * 3, (j * NX + i) * 3 + 3), k * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
    geo.computeVertexNormals();
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.mesh = new THREE.Group(); // 3×3장
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(a * px, 0, b * pz);
      m.receiveShadow = true;
      this.mesh.add(m);
    }
  }

  wrap(i, n) { return ((i % n) + n) % n; }

  /** 주인공이 있는 장을 가운데로 (장이 바뀔 때만 옮겨진다. 모양이 되풀이되므로 티가 나지 않는다) */
  update(x, z) { this.mesh.position.set(Math.round(x / this.px) * this.px, 0, Math.round(z / this.pz) * this.pz); }

  /** (x, z)에서 설 수 있는 높이: 땅 + 건물 지붕 (지붕 위로 올라설 수 있다) */
  heightAt(x, z) {
    let top = 0;
    for (const b of this.roofs) {
      const dx = Math.abs(x - b.x - Math.round((x - b.x) / this.px) * this.px);
      const dz = Math.abs(z - b.z - Math.round((z - b.z) / this.pz) * this.pz);
      for (const [hw, hd, h] of b.steps) if (dx <= hw && dz <= hd) top = h;
    }
    return this.groundAt(x, z) + top;
  }

  /** (x, z)의 땅 높이 */
  groundAt(x, z) {
    const [fx, fz] = [x / this.cx, z / this.cz];
    const [i0, j0] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i0, fz - j0];
    const [i, j, i1, j1] = [this.wrap(i0, NX), this.wrap(j0, NZ) * NX, this.wrap(i0 + 1, NX), this.wrap(j0 + 1, NZ) * NX];
    const h = this.h;
    return (h[j + i] * (1 - u) + h[j + i1] * u) * (1 - v) + (h[j1 + i] * (1 - u) + h[j1 + i1] * u) * v;
  }
}

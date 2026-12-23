import * as THREE from 'three';
import FastNoiseLite from 'fastnoise-lite';

// 땅: 노이즈(FastNoiseLite)로 만든 완만한 언덕. 결계 밖은 산으로 솟는다. 높이는 격자에 담아 두고 heightAt으로 읽는다.
const CELL = 34;

export class Terrain {
  constructor(seed, A, T) {
    this.A = A;
    const hills = new FastNoiseLite(seed);
    hills.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    hills.SetFractalType(FastNoiseLite.FractalType.FBm);
    hills.SetFractalOctaves(3);
    hills.SetFrequency(T.hillFreq);
    const ridge = new FastNoiseLite(seed + 7);
    ridge.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    ridge.SetFractalType(FastNoiseLite.FractalType.Ridged);
    ridge.SetFractalOctaves(3);
    ridge.SetFrequency(T.ridgeFreq);
    const patch = new FastNoiseLite(seed + 13);
    patch.SetNoiseType(FastNoiseLite.NoiseType.OpenSimplex2);
    patch.SetFrequency(T.patchFreq);

    const [hw, hh] = [A.width / 2, A.height / 2];
    this.x0 = -hw - T.border; this.z0 = -hh - T.border;
    this.nx = Math.ceil((A.width + T.border * 2) / CELL) + 1;
    this.nz = Math.ceil((A.height + T.border * 2) / CELL) + 1;
    this.h = new Float32Array(this.nx * this.nz);
    const smooth = (t) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };
    const col = new Float32Array(this.nx * this.nz * 3);
    const [grass, soil, rock] = T.colors.map((c) => new THREE.Color(c));
    const c = new THREE.Color();
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) {
      const [x, z] = [this.x0 + i * CELL, this.z0 + j * CELL];
      const out = smooth(Math.max(Math.abs(x) - hw, Math.abs(z) - hh, 0) / T.border);
      const start = smooth(Math.hypot(x, z) / A.startClear); // 시작 자리는 평평하게
      const y = hills.GetNoise(x, z) * T.hillAmp * start + out * (T.mountain + ridge.GetNoise(x, z) * T.mountain * 0.6);
      this.h[j * this.nx + i] = y;
      const p = patch.GetNoise(x, z) * 0.5 + 0.5;
      c.copy(grass).lerp(soil, smooth((p - 0.35) * 2.2)).lerp(rock, smooth(out * 1.4 + (y / T.hillAmp - 0.6)));
      c.multiplyScalar(0.8 + 0.45 * (patch.GetNoise(x * 4, z * 4) * 0.5 + 0.5) + 0.2 * hills.GetNoise(x * 3, z * 3));
      col.set([c.r, c.g, c.b], (j * this.nx + i) * 3);
    }
    const geo = new THREE.PlaneGeometry((this.nx - 1) * CELL, (this.nz - 1) * CELL, this.nx - 1, this.nz - 1);
    geo.rotateX(-Math.PI / 2);
    const P = geo.attributes.position;
    for (let k = 0; k < P.count; k++) P.setY(k, this.h[k]); // 격자 순서가 같다 (줄: z, 칸: x)
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
    this.mesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    this.mesh.receiveShadow = true;
    this.geo = geo;
  }

  /** (x, z)의 땅 높이 */
  heightAt(x, z) {
    const fx = Math.min(this.nx - 1.001, Math.max(0, (x - this.x0) / CELL));
    const fz = Math.min(this.nz - 1.001, Math.max(0, (z - this.z0) / CELL));
    const [i, j] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - j];
    const h = this.h;
    const a = j * this.nx + i;
    return (h[a] * (1 - u) + h[a + 1] * u) * (1 - v) + (h[a + this.nx] * (1 - u) + h[a + this.nx + 1] * u) * v;
  }
}

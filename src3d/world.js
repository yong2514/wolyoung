import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { modelMaterial } from './assets.js';
import { C3D } from './config.js';

// 장소: 결계 벽 + 배경 물건(장애물). 자리는 2D와 같은 규칙(rng 'arena')으로 정한다
const MODEL = { decorRock: 'prop_rock', decorStump: 'prop_stump', decorPuddle: 'prop_puddle', decorPillar: 'prop_pillar', decorGrass: 'prop_grass', decorLantern: 'prop_lantern', decorCrystal: 'prop_crystal', decorTree: 'prop_tree' };
const FLAT = { decorPuddle: 1 };
const TALL = { decorTree: 1 };

export class World {
  constructor(game, place, index = 0, look = C3D.places[0]) {
    const A = BALANCE.arena;
    const sc = game.view.scene;
    const rng = game.rng.fork(index ? `arena${index}` : 'arena');
    this.look = look;
    this.index = index;
    this.A = A;
    this.x0 = -A.width / 2; this.x1 = A.width / 2;
    this.z0 = -A.height / 2; this.z1 = A.height / 2;
    this.group = new THREE.Group();
    sc.add(this.group);
    this.obstacles = [];
    const mat = modelMaterial({ flat: true, rimK: 0.3 });
    const kinds = place.decor.filter((k) => MODEL[k]);
    for (let i = 0; i < A.decor; i++) {
      const kind = kinds[Math.floor(rng.next() * kinds.length)];
      const scale = rng.range(0.9, 1.4);
      const o = { kind, x: 0, z: 0, r: A.obstacleRadius[kind] * scale, flat: !!FLAT[kind], tall: !!TALL[kind] };
      for (let t = 0; t < 12; t++) {
        o.x = rng.range(this.x0 + 60, this.x1 - 60);
        o.z = rng.range(this.z0 + 60, this.z1 - 60);
        if (Math.hypot(o.x, o.z) > A.startClear && this.obstacles.every((q) => Math.hypot(q.x - o.x, q.z - o.z) > q.r + o.r + 40)) break;
      }
      o.mesh = new THREE.Mesh(game.models[MODEL[kind]][0], o.tall ? mat.clone() : mat);
      if (o.tall) { o.mesh.material.onBeforeCompile = mat.onBeforeCompile; o.mesh.material.customProgramCacheKey = mat.customProgramCacheKey; o.mesh.material.transparent = true; }
      o.mesh.position.set(o.x, game.terrain.heightAt(o.x, o.z) - 1, o.z);
      o.mesh.rotation.y = rng.next() * Math.PI * 2;
      o.mesh.scale.setScalar(scale);
      o.mesh.castShadow = !o.flat;
      o.mesh.receiveShadow = true;
      this.group.add(o.mesh);
      this.obstacles.push(o);
    }
    this.addWall(place.wall, game.terrain);
    this.addGrass(game);
  }

  /** 풀 포기 (보기용, 지나갈 수 있음): 한 번에 그린다 */
  addGrass(game) {
    const rng = game.rng.fork(`grass${this.index}`);
    const G = C3D.grass;
    const pos = [];
    for (let b = 0; b < 4; b++) { // 풀잎 4장을 부채꼴로
      const a = (b / 4) * Math.PI + 0.3;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const lean = (b - 1.5) * 3;
      pos.push(-c * 2.4, 0, -s * 2.4, c * 2.4, 0, s * 2.4, lean * c + s * 3, 12 + b * 2.5, lean * s - c * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.computeVertexNormals();
    const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), G.count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const [dark, light] = this.look.grass.map((c) => new THREE.Color(c));
    for (let i = 0; i < G.count; i++) { // 여기저기 무리 지어
      const [cx, cz] = [rng.range(this.x0, this.x1), rng.range(this.z0, this.z1)];
      const n = Math.min(G.count - i, rng.int(3, 9));
      for (let k = 0; k < n; k++, i++) {
        const [x, z] = [cx + rng.range(-46, 46), cz + rng.range(-46, 46)];
        const s = rng.range(0.7, 1.7);
        m.compose(new THREE.Vector3(x, game.terrain.heightAt(x, z) - 0.5, z), q.setFromAxisAngle(up, rng.next() * 6.28), new THREE.Vector3(s, s * rng.range(0.8, 1.4), s));
        im.setMatrixAt(i, m);
        im.setColorAt(i, col.copy(dark).lerp(light, rng.next()));
      }
      i--;
    }
    im.frustumCulled = false;
    im.receiveShadow = true;
    this.group.add(im);
  }

  /** 결계 벽: 땅에서 솟아 위로 옅어지는 빛의 장막 */
  addWall(color, terrain) {
    const cv = document.createElement('canvas');
    cv.width = 4; cv.height = 64;
    const c = cv.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.75, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,.95)');
    c.fillStyle = g; c.fillRect(0, 0, 4, 64);
    const tex = new THREE.CanvasTexture(cv);
    this.wallMat = new THREE.MeshBasicMaterial({ map: tex, color, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const H = 150;
    const side = (ax, az, bx, bz) => { // 땅 모양을 따라 굽은 띠
      const n = 28;
      const pos = [];
      const uv = [];
      const idx = [];
      for (let i = 0; i <= n; i++) {
        const [x, z] = [ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n];
        const y = terrain.heightAt(x, z);
        pos.push(x, y - 4, z, x, y + H, z);
        uv.push(i, 0, i, 1);
        if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      this.group.add(new THREE.Mesh(geo, this.wallMat));
    };
    side(this.x0, this.z0, this.x1, this.z0); side(this.x1, this.z0, this.x1, this.z1);
    side(this.x1, this.z1, this.x0, this.z1); side(this.x0, this.z1, this.x0, this.z0);
  }

  clamp(o, r) {
    if (o.x < this.x0 + r) o.x = this.x0 + r; else if (o.x > this.x1 - r) o.x = this.x1 - r;
    if (o.z < this.z0 + r) o.z = this.z0 + r; else if (o.z > this.z1 - r) o.z = this.z1 - r;
  }

  /** 장애물 밖으로 밀어내기 */
  block(o, r) {
    for (const b of this.obstacles) {
      if (b.flat) continue;
      const [dx, dz] = [o.x - b.x, o.z - b.z];
      const min = r + b.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01;
      o.x = b.x + (dx / d) * min;
      o.z = b.z + (dz / d) * min;
    }
  }

  /** 보기용: 벽이 숨 쉬듯 빛나고, 주인공을 가리는 나무는 비쳐 보이게 */
  update(t, p) {
    this.wallMat.opacity = 0.5 + 0.12 * Math.sin(t / 700);
    for (const o of this.obstacles) {
      if (!o.tall) continue;
      const hide = o.z > p.z && o.z - p.z < 190 && Math.abs(o.x - p.x) < 70;
      const m = o.mesh.material;
      m.opacity += ((hide ? 0.3 : 1) - m.opacity) * 0.2;
    }
  }
}

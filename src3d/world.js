import * as THREE from 'three';
import { BALANCE } from '../src/config/balance.js';
import { modelMaterial } from './assets.js';
import { C3D } from './config.js';
import { buildingGeo, OLD, MODERN } from './buildings.js';

// 장소: 길 · 배경 물건(장애물) · 풀. 땅과 같이 세로 pz 간격으로 끝없이 되풀이된다.
// 길 (사용자 요청): 넓은 들판이 아니라 좁은 길(산길·계곡길·골목길·담장 길, C3D.road)을 따라간다. 길 밖으로는 나갈 수 없고(laneW), 양옆에는 나무·절벽·건물·담장이 늘어선다(addEdges).
// 건물(무협풍·현대식, buildings.js)도 섞여 놓인다 (사용자 요청). 건물은 막지 않는다: 걸어 들어가면 지붕 위로 올라선다 (terrain.roofs).
// 장애물은 한 장에 A.decor개. 그릴 때는 저마다 주인공에게 가장 가까운 자리(되풀이된 것 중)에 놓는다.
const MODEL = { decorRock: 'prop_rock', decorStump: 'prop_stump', decorPuddle: 'prop_puddle', decorPillar: 'prop_pillar', decorGrass: 'prop_grass', decorLantern: 'prop_lantern', decorCrystal: 'prop_crystal', decorTree: 'prop_tree' };
const FLAT = { decorPuddle: 1 };
const TALL = { decorTree: 1 };

export class World {
  constructor(game, place, index = 0, look = C3D.places[0], count = BALANCE.arena.decor) {
    const A = BALANCE.arena;
    const rng = game.rng.fork(index ? `arena${index}` : 'arena');
    this.game = game;
    this.look = look;
    this.index = index;
    this.px = A.width; this.pz = A.height;
    this.group = new THREE.Group();
    game.view.scene.add(this.group);
    this.obstacles = [];
    this.edges = [];
    const road = C3D.road.kinds[index];
    this.laneW = count ? C3D.road.half : 0; // 길 너비의 절반 (결전장은 길이 아니다)
    const mat = modelMaterial({ flat: true, rimK: 0.3 });
    const kinds = place.decor.filter((k) => MODEL[k]);
    for (let i = 0; i < (count ? C3D.road.decor : 0); i++) {
      const kind = kinds[Math.floor(rng.next() * kinds.length)];
      const scale = rng.range(0.9, 1.4);
      const o = { kind, x: 0, z: 0, r: A.obstacleRadius[kind] * scale, flat: !!FLAT[kind], tall: !!TALL[kind], mx: NaN, mz: NaN };
      this.spot(o, rng, A);
      o.mesh = new THREE.Mesh(game.models[MODEL[kind]][0], o.tall ? mat.clone() : mat);
      if (o.tall) { o.mesh.material.onBeforeCompile = mat.onBeforeCompile; o.mesh.material.customProgramCacheKey = mat.customProgramCacheKey; o.mesh.material.transparent = true; }
      o.mesh.position.y = game.terrain.heightAt(o.x, o.z) - 1;
      o.mesh.rotation.y = rng.next() * Math.PI * 2;
      o.mesh.scale.setScalar(scale);
      if (o.tall) { // 나무도 막지 않는다: 걸어 들어가면 나무 위로 올라선다 (사용자 요청)
        const geo = o.mesh.geometry;
        if (!geo.boundingBox) geo.computeBoundingBox();
        const bb = geo.boundingBox;
        const w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) * 0.5 * scale * C3D.roof.treeWide;
        Object.assign(o, { roof: true, hw: w, hd: w, steps: [[w, w, bb.max.y * scale * C3D.roof.treeTop]] });
        game.terrain.roofs.push(o);
      }
      o.mesh.castShadow = !o.flat;
      o.mesh.receiveShadow = true;
      this.group.add(o.mesh);
      this.obstacles.push(o);
    }
    const rb = game.rng.fork(`build${index}`);
    for (let i = 0; i < (count ? road.inLane : 0); i++) { // 길 위의 건물 (지붕으로 넘어간다)
      const b = buildingGeo(rb.next() < C3D.buildings.old[index] ? 'pagoda' : 'shop'); // 길 위에는 낮은 건물만 (앞을 가리지 않게)
      const o = { kind: 'building', x: 0, z: 0, r: b.r, flat: false, roof: true, tall: true, hideD: b.h + b.r, hideW: b.r + 40, mx: NaN, mz: NaN };
      this.spot(o, rb, A);
      const turn = Math.floor(rb.next() * 4);
      o.steps = b.roofs.map(([w, d, h]) => (turn % 2 ? [d, w, h] : [w, d, h]));
      [o.hw, o.hd] = o.steps[0];
      game.terrain.roofs.push(o);
      o.mesh = new THREE.Mesh(b.geo, mat.clone());
      o.mesh.material.onBeforeCompile = mat.onBeforeCompile; o.mesh.material.customProgramCacheKey = mat.customProgramCacheKey; o.mesh.material.transparent = true;
      o.mesh.position.y = game.terrain.groundAt(o.x, o.z) - 1;
      o.mesh.rotation.y = turn * (Math.PI / 2);
      o.mesh.castShadow = o.mesh.receiveShadow = true;
      this.group.add(o.mesh);
      this.obstacles.push(o);
    }
    if (count) this.addEdges(game, road, mat, rb);
    this.addGrass(game, road);
    this.update(0, game.player ?? { x: 0, z: 0 });
  }

  /** 놓을 자리: 시작 자리와 다른 장애물에서 떨어진 곳 (되풀이되는 옆 장의 것까지 따진다) */
  spot(o, rng, A) {
    for (let t = 0; t < 12; t++) {
      const w = this.laneW ? Math.max(10, this.laneW - o.r * 0.6) : this.px / 2;
      o.x = rng.range(-w, w);
      o.z = rng.range(-this.pz / 2, this.pz / 2);
      if (Math.abs(this.near(o.z + C3D.mission.first, this.pz)) < 380 + o.r) continue; // 관문 앞은 비워 둔다
      if (Math.hypot(o.x, o.z) > A.startClear + o.r && this.obstacles.every((q) => Math.hypot(this.near(q.x - o.x, this.px), this.near(q.z - o.z, this.pz)) > q.r + o.r + 40)) break;
    }
  }

  /** 길 양옆에 늘어선 것들 (보기용, 길 밖이라 닿지 않는다). 종류마다 한 번에 그린다 (세로로 세 장) */
  addEdges(game, road, mat, rng) {
    const W = this.laneW;
    const T = game.terrain;
    const items = new Map(); // 모양 → 놓을 자리들
    const put = (geo, x, z, s, rot = rng.next() * 6.28) => { if (!items.has(geo)) items.set(geo, []); items.get(geo).push([x, z, s, rot]); };
    const tree = game.models.prop_tree[0];
    const rock = game.models.prop_rock[0];
    for (const side of [-1, 1]) {
      const face = side > 0 ? -Math.PI / 2 : Math.PI / 2; // 길 쪽을 보게
      let z = -this.pz / 2;
      while (z < this.pz / 2 - 30) {
        if (road.edge === 'trees') { // 산길: 나무와 바위
          put(tree, side * (W + rng.range(34, 80)), z, rng.range(1.5, 2.3));
          put(rng.next() < 0.3 ? rock : tree, side * (W + rng.range(170, 260)), z + 30, rng.range(1.6, 2.2));
          if (rng.next() < 0.5) put(rock, side * (W + rng.range(10, 30)), z + 20, rng.range(1.2, 1.8));
          z += rng.range(44, 64);
        } else if (road.edge === 'cliff') { // 계곡길: 절벽 바위
          const g = buildingGeo('crag').geo;
          put(g, side * (W + rng.range(70, 100)), z, rng.range(1, 1.5));
          put(g, side * (W + rng.range(200, 260)), z + 50, rng.range(1.6, 2.2));
          z += rng.range(96, 130);
        } else if (road.edge === 'alley') { // 골목길: 무협풍 건물과 현대식 건물이 섞여 늘어선다
          const list = rng.next() < C3D.buildings.old[this.index] ? OLD : MODERN;
          const b = buildingGeo(list[Math.floor(rng.next() * list.length)]);
          z += b.r + 8;
          put(b.geo, side * (W + b.r * 0.8 + 16), z, 1, face);
          z += b.r + 8;
        } else { // 담장 길: 담장, 뒤로 탑
          put(buildingGeo('fence').geo, side * (W + 16), z + 75, 1, face);
          if (rng.next() < 0.3) put(buildingGeo('pagoda').geo, side * (W + 150), z + 75, 1, 0);
          z += 150;
        }
      }
    }
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    for (const [geo, list] of items) {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach(([x, z, s, rot], i) => im.setMatrixAt(i, m.compose(new THREE.Vector3(x, T.groundAt(x, z) - 2, z), q.setFromAxisAngle(up, rot), new THREE.Vector3(s, s, s))));
      const set = [im, new THREE.InstancedMesh(geo, mat, list.length), new THREE.InstancedMesh(geo, mat, list.length)];
      for (const c of set) { c.instanceMatrix = im.instanceMatrix; c.frustumCulled = false; c.receiveShadow = true; this.group.add(c); }
      this.edges.push(set);
    }
  }

  /** 길 밖으로 나가지 못하게 */
  lane(o, r) { if (this.laneW) o.x = Math.max(-this.laneW + r, Math.min(this.laneW - r, o.x)); }

  /** 되풀이 간격 p에서 가장 가까운 쪽의 차이 (-p/2 ~ p/2) */
  near(d, p) { return d - Math.round(d / p) * p; }

  /** 풀 포기 (보기용, 지나갈 수 있음): 한 장 분량을 네 번(주인공 둘레 2×2장) 그린다 */
  addGrass(game, road) {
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
    const mat = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    const im = new THREE.InstancedMesh(geo, mat, G.count);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const col = new THREE.Color();
    const [dark, light] = this.look.grass.map((c) => new THREE.Color(c));
    for (let i = 0; i < G.count; i++) { // 여기저기 무리 지어
      const [cx, cz] = [rng.range(-this.px / 2, this.px / 2), rng.range(-this.pz / 2, this.pz / 2)];
      const n = Math.min(G.count - i, rng.int(3, 9));
      for (let k = 0; k < n; k++, i++) {
        const [x, z] = [cx + rng.range(-46, 46), cz + rng.range(-46, 46)];
        const s = this.laneW && road.bank > 60 && Math.abs(this.near(x, this.px)) > this.laneW + 40 ? 0 : rng.range(0.7, 1.7); // 절벽에는 풀이 없다
        m.compose(new THREE.Vector3(x, game.terrain.groundAt(x, z) - 0.5, z), q.setFromAxisAngle(up, rng.next() * 6.28), new THREE.Vector3(s, s * rng.range(0.8, 1.4), s));
        im.setMatrixAt(i, m);
        im.setColorAt(i, col.copy(dark).lerp(light, rng.next()));
      }
      i--;
    }
    this.grass = [im];
    for (let k = 0; k < 3; k++) { // 같은 풀밭을 함께 쓰는 세 장 더
      const c = new THREE.InstancedMesh(geo, mat, G.count);
      c.instanceMatrix = im.instanceMatrix;
      c.instanceColor = im.instanceColor;
      this.grass.push(c);
    }
    for (const g of this.grass) { g.frustumCulled = false; g.receiveShadow = true; this.group.add(g); }
  }

  /** 결전장(ringR)에서만 둥근 고리 안에 가둔다. 보통 장소는 옆으로 끝이 없고, 앞쪽은 관문의 장벽(wallZ)이 막는다 */
  clamp(o, r = 0) {
    this.lane(o, r);
    if (this.wallZ != null && o.z < this.wallZ + r && !(this.doorX != null && Math.abs(o.x - this.doorX) < C3D.mission.door - r)) o.z = this.wallZ + r; // 열린 문으로만 지나간다
    const d = Math.hypot(o.x, o.z);
    if (this.ringR && d > this.ringR - r) { o.x *= (this.ringR - r) / d; o.z *= (this.ringR - r) / d; }
  }

  /** 장애물 밖으로 밀어내기 (+ 길 안으로) */
  block(o, r) {
    this.lane(o, r);
    for (const b of this.obstacles) {
      if (b.flat || b.roof) continue;
      const [dx, dz] = [this.near(o.x - b.x, this.px), this.near(o.z - b.z, this.pz)];
      const min = r + b.r;
      const d2 = dx * dx + dz * dz;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 0.01;
      o.x += (dx / d) * (min - d);
      o.z += (dz / d) * (min - d);
    }
  }

  /** 가운데 (0, 0)에서 가로 ±hw, 세로 ±hh 안에 있는 장애물 (되풀이된 것 모두). 물리·길 찾기가 쓴다 */
  images(hw, hh) {
    const out = [];
    const [nx, nz] = [Math.ceil(hw / this.px) + 1, Math.ceil(hh / this.pz) + 1];
    for (const o of this.obstacles) if (!o.roof) for (let a = -nx; a <= nx; a++) for (let b = -nz; b <= nz; b++) {
      const [x, z] = [o.x + a * this.px, o.z + b * this.pz];
      if (Math.abs(x) < hw - o.r && Math.abs(z) < hh - o.r) out.push({ x, z, r: o.r, flat: o.flat });
    }
    return out;
  }

  /** 보기용: 땅·풀·장애물을 주인공 둘레로 옮기고, 주인공을 가리는 나무는 비쳐 보이게 */
  update(t, p) {
    const { px, pz } = this;
    this.game.terrain.update(p.x, p.z);
    const [kx, kz] = [Math.round(p.x / px), Math.round(p.z / pz)];
    const [sx, sz] = [p.x > kx * px ? 1 : -1, p.z > kz * pz ? 1 : -1]; // 주인공이 치우친 쪽의 옆 장
    for (const set of this.edges) set.forEach((c, i) => c.position.set(0, 0, (kz + i - 1) * pz));
    this.grass.forEach((g, i) => g.position.set((kx + (i & 1 ? sx : 0)) * px, 0, (kz + (i & 2 ? sz : 0)) * pz));
    for (const o of this.obstacles) {
      const [x, z] = [p.x + this.near(o.x - p.x, px), p.z + this.near(o.z - p.z, pz)];
      if (x !== o.mx || z !== o.mz) { o.mx = x; o.mz = z; o.mesh.position.x = x; o.mesh.position.z = z; }
      if (!o.tall) continue;
      const hide = z > p.z && z - p.z < (o.hideD ?? 190) && Math.abs(x - p.x) < (o.hideW ?? 70) && !(o.roof && Math.abs(x - p.x) < o.hw && z - p.z < o.hd); // 그 지붕 위에 서 있으면 그대로
      const m = o.mesh.material;
      m.opacity += ((hide ? 0.3 : 1) - m.opacity) * 0.2;
    }
  }
}

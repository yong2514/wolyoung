import { init, Crowd } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import { M } from './physics.js';

// 길 찾기(Recast Navigation): 장애물을 뺀 걸을 수 있는 땅(내비게이션 메시)을 만들고,
// 요괴 무리가 서로 비켜 가며 장애물을 돌아 주인공에게 오게 한다. 미터 단위, 평평한 판에서 계산(높이는 땅에서 따로 읽음).
// 공간에 끝이 없으므로: 주인공 둘레 가로 ±hw, 세로 ±hh만큼의 판을 만들고, 주인공이 멀리 가면 판의 가운데(ox, oz)를 옮긴다.
// 땅과 장애물이 일정한 간격으로 되풀이되므로 같은 판을 어디서든 그대로 쓸 수 있다 (places.js recenter).
export const loadNav = () => init();

export class Nav {
  /** obstacles: 판 가운데를 (0, 0)으로 본 장애물들 (world.images) */
  constructor(hw, hh, obstacles, cap, C) {
    const [w, h] = [hw / M, hh / M];
    const pos = [-w, 0, -h, w, 0, -h, w, 0, h, -w, 0, h];
    const idx = [0, 2, 1, 0, 3, 2];
    for (const o of obstacles) { // 장애물: 넘을 수 없는 높은 기둥
      if (o.flat) continue;
      const base = pos.length / 3;
      const r = o.r / M;
      const N = 8;
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2; pos.push(o.x / M + Math.cos(a) * r, 0, o.z / M + Math.sin(a) * r, o.x / M + Math.cos(a) * r, 3, o.z / M + Math.sin(a) * r); }
      for (let i = 0; i < N; i++) {
        const [a, b, c, d] = [base + i * 2, base + i * 2 + 1, base + ((i + 1) % N) * 2, base + ((i + 1) % N) * 2 + 1];
        idx.push(a, b, c, c, b, d);
        if (i > 1) idx.push(base + 1, base + i * 2 - 1, base + i * 2 + 1); // 뚜껑
      }
    }
    const r = generateSoloNavMesh(pos, idx, { cs: C.cell, ch: 0.2, walkableRadius: Math.ceil(C.agentRadius / C.cell), walkableHeight: 4, walkableClimb: 1, walkableSlopeAngle: 30, maxEdgeLen: 40, minRegionArea: 8, mergeRegionArea: 20 });
    if (!r.success) throw new Error(`길 찾기 지도를 못 만들었어요: ${r.error}`);
    this.navMesh = r.navMesh;
    this.crowd = new Crowd(r.navMesh, { maxAgents: cap, maxAgentRadius: 1.2 });
    this.C = C;
    this.hw = hw; this.hh = hh;
    this.ox = 0; this.oz = 0; // 판의 가운데 (게임 좌표)
    this.t = { x: 0, y: 0, z: 0 };
  }

  /** 판 안인가 (가장자리 pad만큼 안쪽) */
  inside(x, z, pad = 0) { return Math.abs(x - this.ox) < this.hw - pad && Math.abs(z - this.oz) < this.hh - pad; }

  rel(x, z) { this.t.x = (x - this.ox) / M; this.t.z = (z - this.oz) / M; return this.t; }

  add(x, z, radius, speed) {
    const C = this.C;
    return this.crowd.addAgent(this.rel(x, z), {
      radius: radius / M, height: 2, maxAcceleration: C.accel, maxSpeed: speed / M,
      collisionQueryRange: (radius / M) * 6, pathOptimizationRange: (radius / M) * 20, separationWeight: C.separation,
    });
  }

  remove(agent) { this.crowd.removeAgent(agent); }

  goto(agent, x, z) { agent.requestMoveTarget(this.rel(x, z)); }

  /** 요괴를 (x, z)로 바로 옮긴다 */
  teleport(agent, x, z) { agent.teleport(this.rel(x, z)); }

  /** 요괴의 지금 자리를 out.x, out.z에 */
  read(agent, out) {
    const p = agent.position(); // (interpolatedPosition은 고정 걸음으로 돌릴 때만 바뀐다 → 요괴가 서 있던 원인)
    out.x = p.x * M + this.ox; out.z = p.z * M + this.oz;
    return out;
  }

  step(dt) { this.crowd.update(dt); }
}

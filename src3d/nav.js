import { init, Crowd } from 'recast-navigation';
import { generateSoloNavMesh } from 'recast-navigation/generators';
import { M } from './physics.js';

// 길 찾기(Recast Navigation): 장애물을 뺀 걸을 수 있는 땅(내비게이션 메시)을 만들고,
// 요괴 무리가 서로 비켜 가며 장애물을 돌아 주인공에게 오게 한다. 미터 단위, 평평한 판에서 계산(높이는 땅에서 따로 읽음).
export const loadNav = () => init();

export class Nav {
  constructor(A, obstacles, cap, C) {
    const [hw, hh] = [A.width / 2 / M, A.height / 2 / M];
    const pos = [-hw, 0, -hh, hw, 0, -hh, hw, 0, hh, -hw, 0, hh];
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
    this.t = { x: 0, y: 0, z: 0 };
  }

  add(x, z, radius, speed) {
    const C = this.C;
    return this.crowd.addAgent({ x: x / M, y: 0, z: z / M }, {
      radius: radius / M, height: 2, maxAcceleration: C.accel, maxSpeed: speed / M,
      collisionQueryRange: (radius / M) * 6, pathOptimizationRange: (radius / M) * 20, separationWeight: C.separation,
    });
  }

  remove(agent) { this.crowd.removeAgent(agent); }

  goto(agent, x, z) { this.t.x = x / M; this.t.z = z / M; agent.requestMoveTarget(this.t); }

  step(dt) { this.crowd.update(dt); }
}

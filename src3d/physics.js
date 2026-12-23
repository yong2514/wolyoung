import initJolt from 'jolt-physics/wasm';
import wasmUrl from 'jolt-physics/jolt-physics.wasm.wasm?url';

// 물리(Jolt Physics): 땅·장애물은 움직이지 않는 몸, 쓰러진 요괴와 부서진 조각은 튕기고 구르는 몸.
// 물리 세계는 미터 단위 (게임 1 = 1/M 미터). 게임 흐름(점수·피해)에는 영향을 주지 않는 보기용.
export const M = 40;
const [STATIC, MOVING] = [0, 1];
let J = null;

export async function loadPhysics() { J = await initJolt({ locateFile: () => wasmUrl }); }

export class Physics {
  constructor(terrain, obstacles, cap) {
    const s = new J.JoltSettings();
    const pair = new J.ObjectLayerPairFilterTable(2);
    pair.EnableCollision(STATIC, MOVING);
    pair.EnableCollision(MOVING, MOVING);
    const bp = new J.BroadPhaseLayerInterfaceTable(2, 2);
    bp.MapObjectToBroadPhaseLayer(STATIC, new J.BroadPhaseLayer(0));
    bp.MapObjectToBroadPhaseLayer(MOVING, new J.BroadPhaseLayer(1));
    s.mObjectLayerPairFilter = pair;
    s.mBroadPhaseLayerInterface = bp;
    s.mObjectVsBroadPhaseLayerFilter = new J.ObjectVsBroadPhaseLayerFilterTable(bp, 2, pair, 2);
    this.jolt = new J.JoltInterface(s);
    J.destroy(s);
    this.bi = this.jolt.GetPhysicsSystem().GetBodyInterface();
    this.v = new J.Vec3(0, 0, 0);
    this.w = new J.Vec3(0, 0, 0);
    this.p = new J.RVec3(0, 0, 0);
    this.q = new J.Quat(0, 0, 0, 1);
    this.addGround(terrain);
    for (const o of obstacles) if (!o.flat) this.addStatic(new J.CylinderShape(2, o.r / M, 0.05), o.x, terrain.heightAt(o.x, o.z) + 2 * M, o.z);
    // 구르는 몸을 미리 만들어 두고 돌려 쓴다
    this.free = [];
    this.live = [];
    for (let i = 0; i < cap; i++) {
      const shape = new J.SphereShape(0.4);
      const cs = new J.BodyCreationSettings(shape, this.p, this.q, J.EMotionType_Dynamic, MOVING);
      cs.mRestitution = 0.45;
      cs.mFriction = 0.6;
      cs.mAngularDamping = 0.3;
      const body = this.bi.CreateBody(cs);
      J.destroy(cs);
      this.free.push({ body, id: body.GetID(), on: false, pos: [0, 0, 0], quat: [0, 0, 0, 1] });
    }
  }

  addStatic(shape, x, y, z) {
    this.p.Set(x / M, y / M, z / M);
    const cs = new J.BodyCreationSettings(shape, this.p, this.q, J.EMotionType_Static, STATIC);
    this.bi.CreateAndAddBody(cs, J.EActivation_DontActivate);
    J.destroy(cs);
  }

  addGround(t) {
    const P = t.geo.attributes.position;
    const ix = t.geo.index.array;
    const tris = new J.TriangleList();
    tris.resize(ix.length / 3);
    for (let i = 0; i < ix.length / 3; i++) {
      const tri = tris.at(i);
      for (let k = 0; k < 3; k++) {
        const v = tri.get_mV(k);
        const a = ix[i * 3 + k];
        v.x = P.getX(a) / M; v.y = P.getY(a) / M; v.z = P.getZ(a) / M;
      }
    }
    const res = new J.MeshShapeSettings(tris, new J.PhysicsMaterialList()).Create();
    this.addStatic(res.Get(), 0, 0, 0);
    J.destroy(tris);
  }

  /** 몸 하나를 (x,y,z)에서 속도 (vx,vy,vz)로 던진다. 남은 몸이 없으면 가장 오래된 것을 다시 쓴다. 돌려준 것의 pos·quat을 읽어 그린다 */
  toss(x, y, z, vx, vy, vz, spin) {
    const b = this.free.pop() ?? this.live.shift();
    if (!b.on) { this.bi.AddBody(b.id, J.EActivation_Activate); b.on = true; }
    this.p.Set(x / M, y / M, z / M);
    this.bi.SetPositionAndRotation(b.id, this.p, this.q, J.EActivation_Activate);
    this.v.Set(vx / M, vy / M, vz / M);
    this.w.Set(spin[0], spin[1], spin[2]);
    this.bi.SetLinearAndAngularVelocity(b.id, this.v, this.w);
    b.pos = [x, y, z];
    this.live.push(b);
    return b;
  }

  release(b) {
    const i = this.live.indexOf(b);
    if (i < 0) return;
    this.live.splice(i, 1);
    this.bi.RemoveBody(b.id);
    b.on = false;
    this.free.push(b);
  }

  dispose() { for (const o of [this.v, this.w, this.p, this.q, this.jolt]) J.destroy(o); }

  step(dt) {
    if (!this.live.length) return;
    this.jolt.Step(dt, 1);
    for (const b of this.live) {
      const p = b.body.GetPosition();
      const q = b.body.GetRotation();
      b.pos[0] = p.GetX() * M; b.pos[1] = p.GetY() * M; b.pos[2] = p.GetZ() * M;
      b.quat[0] = q.GetX(); b.quat[1] = q.GetY(); b.quat[2] = q.GetZ(); b.quat[3] = q.GetW();
    }
  }
}

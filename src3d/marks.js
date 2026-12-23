import * as THREE from 'three';
import { C3D } from './config.js';

// 법술이 땅에 남기는 빛: 퍼지는 고리 · 부채꼴 · 낙뢰 기둥 · 연꽃/부적 같은 땅 위 그림.
// 땅이 기울어 있으므로 그 자리의 기울기에 맞춰 눕힌다(sit). 보기용이라 실제 시간으로 움직인다.
const UP = new THREE.Vector3(0, 1, 0);

function canvasTex(size, draw) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  draw(cv.getContext('2d'), size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Marks {
  constructor(game) {
    this.game = game;
    this.scene = game.view.scene;
    this.live = [];
    this.pool = [];
    this.bolts = [];
    this.n = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.fans = {};
    this.ringGeo = new THREE.RingGeometry(0.84, 1, 56).rotateX(-Math.PI / 2);
    this.discGeo = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
    this.lineGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    this.tex = {
      white: canvasTex(4, (c, s) => { c.fillStyle = '#fff'; c.fillRect(0, 0, s, s); }),
      glow: game.fx.glowTex,
      lotus: canvasTex(256, (c, s) => { // 여덟 잎 연꽃 진
        c.translate(s / 2, s / 2);
        c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 4;
        c.beginPath(); c.arc(0, 0, s * 0.47, 0, Math.PI * 2); c.stroke();
        for (let i = 0; i < 16; i++) {
          c.rotate(Math.PI / 8);
          const L = i % 2 ? s * 0.44 : s * 0.3;
          c.fillStyle = i % 2 ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.55)';
          c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(L * 0.36, L * 0.5, 0, L); c.quadraticCurveTo(-L * 0.36, L * 0.5, 0, 0); c.fill();
        }
        c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(0, 0, s * 0.06, 0, Math.PI * 2); c.fill();
      }),
      talisman: canvasTex(128, (c, s) => { // 부적 종이
        c.fillStyle = '#f3e6b0'; c.fillRect(s * 0.3, s * 0.08, s * 0.4, s * 0.84);
        c.strokeStyle = '#b8372a'; c.lineWidth = 5; c.strokeRect(s * 0.35, s * 0.13, s * 0.3, s * 0.74);
        c.beginPath();
        for (let i = 0; i < 4; i++) { c.moveTo(s * 0.4, s * (0.26 + i * 0.15)); c.lineTo(s * 0.6, s * (0.22 + i * 0.15)); }
        c.moveTo(s * 0.5, s * 0.18); c.lineTo(s * 0.5, s * 0.82); c.stroke();
      }),
      bolt: canvasTex(128, (c, s) => { // 번개 줄기
        const pts = [0.5, 0.62, 0.4, 0.58, 0.46, 0.36, 0.55, 0.5];
        for (const [w, a] of [[26, 0.18], [12, 0.45], [4, 1]]) {
          c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = w; c.lineJoin = 'round';
          c.beginPath(); c.moveTo(s * 0.5, 0);
          pts.forEach((x, i) => c.lineTo(s * x, (s * (i + 1)) / pts.length));
          c.stroke();
        }
      }),
    };
    const sm = new THREE.SpriteMaterial({ map: this.tex.bolt, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    for (let i = 0; i < C3D.marks.bolts; i++) {
      const s = new THREE.Sprite(sm.clone());
      s.center.set(0.5, 0);
      s.visible = false;
      this.scene.add(s);
      this.bolts.push({ s, t: 1 });
    }
    this.boltI = 0;
  }

  /** 땅 위 그림 한 장 (법술이 직접 들고 다님). tex: lotus·talisman·glow·white */
  plane(tex, color, alpha, ring = false) {
    const m = new THREE.Mesh(ring ? this.ringGeo : this.discGeo,
      new THREE.MeshBasicMaterial({ map: this.tex[tex], color, transparent: true, opacity: alpha, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    m.renderOrder = 2;
    m.visible = false;
    this.scene.add(m);
    return m;
  }

  /** 그림을 (x, z)의 땅 기울기에 맞춰 눕힌다. r: 크기, yaw: 도는 각 */
  sit(mesh, x, z, r, yaw = 0) {
    const T = this.game.terrain;
    const d = Math.max(16, r * 0.7);
    const [a, b, c, e] = [T.heightAt(x + d, z), T.heightAt(x - d, z), T.heightAt(x, z + d), T.heightAt(x, z - d)];
    this.n.set((b - a) / (2 * d), 1, (e - c) / (2 * d)).normalize();
    mesh.quaternion.setFromUnitVectors(UP, this.n).multiply(this.q.setFromAxisAngle(UP, yaw));
    mesh.position.set(x, Math.max(T.heightAt(x, z), (a + b + c + e) / 4) + C3D.marks.lift, z);
    mesh.scale.setScalar(r);
  }

  /** 땅 위의 곧은 띠 (돌진 예고선): (x, z)에서 (dx, dz) 쪽으로 len만큼, 너비 w */
  line(mesh, x, z, dx, dz, len, w) {
    this.sit(mesh, x + (dx * len) / 2, z + (dz * len) / 2, len / 2, -Math.atan2(dz, dx));
    mesh.scale.set(len, 1, w);
  }

  /** 잠깐 번지는 빛. kind: ring(고리)·disc(둥근 빛)·fan(부채꼴, angleDeg·dir) */
  flash(kind, x, z, { r0 = 10, r1 = 60, life = 300, color = 0xffffff, alpha = 0.9, tex = 'white', dir = 0, angleDeg = 60 } = {}) {
    let m = this.pool.pop();
    if (!m) {
      if (this.live.length >= C3D.marks.cap) return;
      m = { mesh: this.plane('white', 0xffffff, 1) };
    }
    const geo = kind === 'ring' ? this.ringGeo : kind === 'fan' ? this.fan(angleDeg) : this.discGeo;
    m.mesh.geometry = geo;
    m.mesh.material.map = this.tex[kind === 'disc' && tex === 'white' ? 'glow' : tex];
    m.mesh.material.color.set(color);
    Object.assign(m, { x, z, r0, r1, life, alpha, t: 0, yaw: -dir });
    m.mesh.visible = true;
    this.sit(m.mesh, x, z, r0, m.yaw);
    this.live.push(m);
  }

  fan(deg) {
    const a = (deg * Math.PI) / 180;
    return (this.fans[deg] ??= new THREE.CircleGeometry(1, 20, -a / 2, a).rotateX(-Math.PI / 2));
  }

  /** 낙뢰 기둥 */
  bolt(x, z, color = 0xd6e6ff) {
    const b = this.bolts[this.boltI = (this.boltI + 1) % this.bolts.length];
    const M = C3D.marks;
    b.t = 0;
    b.s.material.color.set(color);
    b.s.material.rotation = 0;
    b.s.position.set(x, this.game.terrain.heightAt(x, z), z);
    b.s.scale.set(M.boltW * (this.boltI % 2 ? -1 : 1), M.boltH, 1);
    b.s.visible = true;
  }

  /** dt: 실제 시간(ms) */
  update(dt) {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const m = this.live[i];
      m.t += dt / m.life;
      if (m.t >= 1) { m.mesh.visible = false; this.pool.push(m); this.live.splice(i, 1); continue; }
      const k = 1 - (1 - m.t) ** 2;
      this.sit(m.mesh, m.x, m.z, m.r0 + (m.r1 - m.r0) * k, m.yaw);
      m.mesh.material.opacity = m.alpha * (1 - m.t);
    }
    for (const b of this.bolts) {
      if (b.t >= 1) continue;
      b.t += dt / C3D.marks.boltMs;
      b.s.material.opacity = Math.max(0, 1 - b.t);
      if (b.t >= 1) b.s.visible = false;
    }
  }
}

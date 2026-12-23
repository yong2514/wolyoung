import * as THREE from 'three';
import { C3D } from './config.js';

// 화면: 그리기 도구 · 달빛과 그림자 · 안개 · 주인공을 따라가는 카메라
export class View {
  constructor(canvas) {
    const L = C3D.light;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(C3D.fog.color);
    this.scene.fog = new THREE.Fog(C3D.fog.color, C3D.fog.near, C3D.fog.far);
    this.camera = new THREE.PerspectiveCamera(C3D.camera.fov, 1, 20, 4000);
    this.hemi = new THREE.HemisphereLight(L.sky, L.ground, L.hemi);
    this.scene.add(this.hemi);
    this.moon = new THREE.DirectionalLight(L.moon, L.moonK);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(L.shadow, L.shadow);
    Object.assign(this.moon.shadow.camera, { left: -L.shadowArea, right: L.shadowArea, top: L.shadowArea, bottom: -L.shadowArea, near: 100, far: 2200 });
    this.moon.shadow.bias = -0.0015;
    this.moon.shadow.normalBias = 2;
    this.scene.add(this.moon, this.moon.target);
    this.focus = new THREE.Vector3();
    this.quality = 0; // 느린 기기에서 한 단계씩 낮춘다: 0 그대로 · 1 그림자 끔 · 2 덜 또렷하게 · 3 더 덜 또렷하게
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const [w, h] = [innerWidth, innerHeight];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, [2, 2, 1.5, 1][this.quality]));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // 가로가 좁은 화면(휴대폰)에서도 좌우가 같은 넓이로 보이게 세로 시야를 맞춘다
    const base = Math.tan((C3D.camera.fov * Math.PI) / 360) * (390 / 844);
    this.camera.fov = Math.min(70, (Math.atan(base / Math.min(1, w / h)) * 360) / Math.PI);
    if (w > h) this.camera.fov = C3D.camera.fov;
    this.camera.updateProjectionMatrix();
  }

  /** 주인공 (x, y, z)를 따라간다. snap: 바로 옮기기. jx·jy: 흔들림 */
  follow(x, y, z, snap, jx = 0, jy = 0) {
    const K = C3D.camera;
    const f = this.focus;
    if (snap) f.set(x, y, z); else { f.x += (x - f.x) * K.follow; f.y += (y - f.y) * K.follow; f.z += (z - f.z) * K.follow; }
    this.camera.position.set(f.x + jx, f.y + K.height + jy, f.z + K.back);
    this.camera.lookAt(f.x + jx, f.y + K.lookUp + jy, f.z - K.ahead);
    this.moon.position.set(f.x - 420, f.y + 900, f.z + 260);
    this.moon.target.position.set(f.x, f.y, f.z);
  }

  /** 장소의 분위기: 하늘·안개·달빛 색 */
  setMood(look) {
    this.scene.background.set(look.fog);
    this.scene.fog.color.set(look.fog);
    this.hemi.color.set(look.sky);
    this.moon.color.set(look.moon);
  }

  /** 느리면 한 단계 낮춘다. 더 낮출 수 없으면 false */
  degrade() {
    if (this.quality >= 3) return false;
    this.quality++;
    this.moon.castShadow = false;
    this.renderer.shadowMap.enabled = false;
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.resize();
    return true;
  }

  /** 세계의 한 점 → 화면 픽셀 */
  project(v, out) {
    out.copy(v).project(this.camera);
    out.x = (out.x * 0.5 + 0.5) * innerWidth;
    out.y = (-out.y * 0.5 + 0.5) * innerHeight;
    return out;
  }

  render() { this.renderer.render(this.scene, this.camera); }
}

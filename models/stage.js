import * as THREE from 'three';
import { person, PEOPLE } from './people.js';
import { demon, DEMONS } from './demons.js';
import { boss } from './bosses.js';
import { prop, PROPS } from './props.js';

// 촬영장: 모형을 5방향(앞·앞옆·옆·뒤옆·뒤)으로 돌려 가며 찍어 한 장에 모은다. 왼쪽은 게임에서 뒤집어 쓴다.
const EL = (30 * Math.PI) / 180; // 내려다보는 각도
const SCALE = 2;  // 게임 1픽셀 = 그림 2점
const SS = 3;     // 크게 찍어 줄여서 매끈하게
const DIRS = 5;

/** 찍을 목록. w·h 한 칸(게임 픽셀), cy 화면 가운데가 되는 높이, frames: [걸음 단계, 걷는 정도] */
const walk = Array.from({ length: 8 }, (_, i) => [(i / 8) * Math.PI * 2, 1]);
const idle = Array.from({ length: 4 }, (_, i) => [(i / 4) * Math.PI * 2, 0]);
const four = Array.from({ length: 4 }, (_, i) => [(i / 4) * Math.PI * 2, 1]);
export const SHOTS = {
  ...Object.fromEntries(PEOPLE.map((k) => [k, { w: 92, h: 104, cy: 41, frames: [...walk, ...idle], make: (a, m) => person(k, a, m) }])),
  ...Object.fromEntries(Object.entries(DEMONS).map(([k, d]) => [k, { w: d.w, h: d.h, cy: d.cy, frames: four, make: (a) => demon(k, a) }])),
  yojang: { w: 132, h: 136, cy: 50, frames: four, make: (a) => boss('yojang', a) },
  props: { w: 170, h: 156, cy: 58, dirs: 1, frames: PROPS.map((k) => [k]), make: (k) => prop(k) }, // 배경 물건: 한 방향, 칸마다 다른 물건
  yohwang: { w: 176, h: 178, cy: 66, frames: four, make: (a) => boss('yohwang', a) },
};

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

/** 반사에 비치는 방: 위는 달빛, 아래는 어두운 보라 */
function environment() {
  const s = new THREE.Scene();
  const add = (color, k, pos, size) => { const o = new THREE.Mesh(new THREE.SphereGeometry(size, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k) })); o.position.set(...pos); s.add(o); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.MeshBasicMaterial({ color: 0x3a3f6a, side: THREE.BackSide })));
  add(0xfff4e0, 9, [-18, 24, 18], 7);
  add(0x8fa8ff, 6, [24, 12, -14], 7);
  add(0xc8b0ff, 2, [10, -10, 20], 6);
  const p = new THREE.PMREMGenerator(renderer);
  return p.fromScene(s, 0.03).texture;
}
const scene = new THREE.Scene();
scene.environment = environment();
scene.environmentIntensity = 0.55;
const key = new THREE.DirectionalLight(0xfff2de, 2.7);
key.position.set(-70, 130, 110);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -90, right: 90, top: 120, bottom: -60, near: 1, far: 400 });
key.shadow.bias = -0.0006;
key.shadow.normalBias = 0.5;
key.shadow.radius = 5;
const rim = new THREE.DirectionalLight(0x8fa6ff, 2.2);
rim.position.set(90, 70, -90);
scene.add(key, rim, new THREE.HemisphereLight(0xc6ccff, 0x3a2c5a, 1.0));

/** 어두운 테두리를 둘러 바닥과 나뉘게 */
function outline(cv, solid, width) {
  const mk = () => Object.assign(document.createElement('canvas'), { width: cv.width, height: cv.height });
  const sil = mk();
  const s = sil.getContext('2d');
  s.drawImage(solid, 0, 0);
  s.globalCompositeOperation = 'source-in';
  s.fillStyle = '#0e0a22';
  s.fillRect(0, 0, cv.width, cv.height);
  const out = mk();
  const o = out.getContext('2d');
  for (let i = 0; i < 12; i++) o.drawImage(sil, Math.cos((i / 6) * Math.PI) * width, Math.sin((i / 6) * Math.PI) * width);
  o.drawImage(cv, 0, 0);
  return out;
}

const free = (root) => root.traverse((o) => { o.geometry?.dispose(); if (o.material) { if (o.material.map && !o.isSprite) o.material.map.dispose(); o.material.dispose(); } });

/** 한 모형을 모두 찍어 한 장으로. only: 앞 방향 몇 칸만 (미리 보기) */
export async function shoot(name, quality = 0.78) {
  const S = SHOTS[name];
  const { w, h, cy, frames } = S;
  const dirs = S.dirs ?? DIRS;
  const cols = frames.length;
  renderer.setSize(w * SCALE * SS, h * SCALE * SS, false);
  const cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 1, 900);
  cam.position.set(0, cy + Math.sin(EL) * 400, Math.cos(EL) * 400);
  cam.lookAt(0, cy, 0);
  const sheet = Object.assign(document.createElement('canvas'), { width: w * SCALE * cols, height: h * SCALE * dirs });
  const ctx = sheet.getContext('2d');
  for (let f = 0; f < cols; f++) {
    const root = S.make(...frames[f]);
    scene.add(root);
    for (let d = 0; d < dirs; d++) {
      root.rotation.y = (d * Math.PI) / 4;
      const [solid, full] = [false, true].map((glow) => { // 테두리는 빛 번짐을 뺀 몸에만
        root.traverse((o) => { if (o.isSprite || o.userData.soft) o.visible = glow; });
        renderer.render(scene, cam);
        const cell = Object.assign(document.createElement('canvas'), { width: w * SCALE, height: h * SCALE });
        const c = cell.getContext('2d');
        c.imageSmoothingQuality = 'high';
        c.drawImage(renderer.domElement, 0, 0, cell.width, cell.height);
        return cell;
      });
      ctx.drawImage(outline(full, solid, 1.3), f * w * SCALE, d * h * SCALE);
    }
    scene.remove(root);
    free(root);
  }
  return { url: sheet.toDataURL('image/webp', quality), w, h, cols, oy: Number((0.5 + (cy * Math.cos(EL)) / h).toFixed(4)) };
}
window.stage = { shoot, names: Object.keys(SHOTS) };

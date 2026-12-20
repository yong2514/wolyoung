import * as THREE from 'three';
import { mat, mesh, surface, sweep, taper, blob, fade, mixC, skirtFn, lerp, cone } from './kit.js';

// 사람 3D 모형: 주인공 월영 + 동료 4명. 키 약 78. people[이름](a 걸음 단계 0~2π, m 걷는 정도 0·1) → Group
const SKIN = 0xffd9c2;

const LOOKS = {
  player: { // 월영: 여자 도사. 검은 긴 머리·은비녀, 흰 겉옷, 등에 검
    hair: [0x6a58a8, 0x2c2250, 0x171030], style: 'bun', long: true, pin: 0xe8eeff, iris: '#7a50e0', brow: '#2a2044', lip: '#d8566a',
    coat: [0xffffff, 0xf0ecff, 0xb9a6ee], robe: [0xcdb8ff, 0x9a7ce6, 0x6a4cc0], trim: 0xa98af4, belt: 0x6a4cc4, sash: 0xc9b4ff, sword: 0x7a62d0, shoe: 0x8468d8,
  },
  seoha: { // 서하: 은발을 높이 묶은 검선
    hair: [0xffffff, 0xd6def4, 0x9aa8d0], style: 'tail', long: false, iris: '#3f86ea', brow: '#8c98bc', lip: '#c48084', male: true,
    coat: [0x5a74dc, 0x2f449c, 0x1a2460], robe: [0xeaf0ff, 0xb6c6f0, 0x7c90cc], trim: 0xe4ecff, belt: 0xdfe8ff, sash: 0x9db4ff, sword: 0x34489e, shoe: 0x28346e,
  },
  ungyeol: { // 운결: 여우 귀와 꼬리
    hair: [0xffc268, 0xf08a30, 0xb45414], style: 'fox', iris: '#e8881c', brow: '#a8541c', lip: '#d0606c', male: true,
    coat: [0xff9a54, 0xd8642c, 0x8c3414], robe: [0xfff6e0, 0xf6d8a8, 0xd0a064], trim: 0xffe2a4, belt: 0x8a3418, sash: 0xffcf90, shoe: 0x7a3418,
  },
  cheongran: { // 청란: 의선. 쪽머리 + 옥비녀
    hair: [0x4fa49c, 0x20585a, 0x0f3438], style: 'bun', long: true, pin: 0x8ff0c8, iris: '#2fa87c', brow: '#1f4848', lip: '#dc6e78',
    coat: [0xffffff, 0xe2faee, 0x9cdcc0], robe: [0x9cecca, 0x58bc98, 0x2c8464], trim: 0x5cc89c, belt: 0x2f9270, sash: 0xa8f4d4, shoe: 0x3c9474,
  },
  mukjin: { // 묵진: 말수 적은 봉인사
    hair: [0x5a5a76, 0x24242f, 0x101016], style: 'knot', iris: '#b8862c', brow: '#14141c', lip: '#a86a64', male: true,
    coat: [0x565670, 0x2c2c3c, 0x15151f], robe: [0xf0e6cc, 0xc8b88e, 0x8c7a50], trim: 0xe8c470, belt: 0xd8ac48, sash: 0xe8c878, seal: true, shoe: 0x22222c,
  },
};

/** 얼굴 그림: 정면에서 비춘 것처럼 머리에 입힌다 */
function faceMap(L) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 512;
  const c = cv.getContext('2d');
  c.fillStyle = '#ffd9c2';
  c.fillRect(0, 0, 512, 512);
  const g = (x, y, r, col) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, r * 2, r * 2); };
  g(128, 342, 58, 'rgba(255,110,120,.5)');
  g(384, 342, 58, 'rgba(255,110,120,.5)');
  for (const s of [-1, 1]) {
    c.save();
    c.translate(256 + s * 96, 284);
    c.scale(s, 1);
    const h = L.male ? 40 : 50;
    c.fillStyle = '#ffffff';
    c.beginPath(); c.ellipse(0, 0, 47, h, 0, 0, 7); c.fill();
    c.save(); c.beginPath(); c.ellipse(0, 0, 47, h, 0, 0, 7); c.clip();
    c.fillStyle = '#1a1030'; c.beginPath(); c.ellipse(-4, 2, 35, 46, 0, 0, 7); c.fill();
    const ir = c.createLinearGradient(0, -30, 0, 46); ir.addColorStop(0, '#1a1030'); ir.addColorStop(0.5, L.iris); ir.addColorStop(1, '#ffffff');
    c.fillStyle = ir; c.beginPath(); c.ellipse(-4, 8, 28, 37, 0, 0, 7); c.fill();
    c.fillStyle = '#0c0818'; c.beginPath(); c.ellipse(-4, 2, 12, 17, 0, 0, 7); c.fill();
    c.restore();
    c.fillStyle = '#ffffff'; c.beginPath(); c.ellipse(-4 - s * 12, -16, 12, 14, 0, 0, 7); c.fill();
    c.beginPath(); c.ellipse(-4 + s * 12, 22, 6, 7, 0, 0, 7); c.fill();
    c.strokeStyle = '#150e26'; c.lineCap = 'round'; c.lineWidth = 15; // 속눈썹
    c.beginPath(); c.moveTo(-47, -h * 0.25); c.quadraticCurveTo(-6, -h * 1.42, 50, -h * 0.42); c.stroke();
    c.lineWidth = 10; c.beginPath(); c.moveTo(48, -h * 0.44); c.lineTo(64, -h * 0.8); c.stroke();
    c.strokeStyle = L.brow; c.lineWidth = L.male ? 15 : 10; // 눈썹
    c.beginPath(); c.moveTo(-40, L.male ? -70 : -78); c.quadraticCurveTo(4, -96, 48, -80); c.stroke();
    c.restore();
  }
  c.strokeStyle = L.lip; c.lineWidth = 11; c.lineCap = 'round';
  c.beginPath(); c.moveTo(232, 398); c.quadraticCurveTo(256, 410, 280, 398); c.stroke();
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function head(L, parent, a, m) {
  const G = new THREE.Group();
  G.position.set(0, 65.5, 0.8);
  G.scale.setScalar(1.26); // 작은 화면에서 얼굴이 보이게 머리를 조금 크게
  G.rotation.x = -0.16; // 살짝 위를 봄 (위에서 내려다보는 화면이라)
  parent.add(G);
  const shape = (p) => {
    const d = Math.max(0, -p.y / 8.4);
    p.x *= 1 - 0.42 * d ** 1.7; // 갸름한 턱
    p.z *= 1 - 0.16 * d;
    if (p.z > 6 && Math.abs(p.x) < 1.2 && Math.abs(p.y + 2.2) < 1.3) p.z += 0.9 * (1 - Math.abs(p.x) / 1.2); // 코
  };
  const f = blob(8.2, mat(0xffffff, { rough: 0.55, rimK: 0.15, map: faceMap(L), glow: 0x40281e, glowK: 0.55 }), G, [0, 0, 0], [0.95, 1.06, 0.95], shape, 72);
  const pos = f.geometry.attributes.position;
  const uv = f.geometry.attributes.uv;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getZ(i) > 0 ? pos.getX(i) / 16.4 + 0.5 : 0.02, pos.getZ(i) > 0 ? pos.getY(i) / 16.4 + 0.5 : 0.98);

  const H = mat(0xffffff, { rough: 0.34, vc: true, coat: 0.35, rimK: 0.5 });
  const [hl, hm, hd] = L.hair;
  const col = (k) => fade(mixC(hm, hl, k), hm, hd);
  // 정수리 머리: 얼굴 쪽은 비우고 덮는다
  surface((u, v) => {
    const th = u * Math.PI * 2;
    const front = (1 + Math.cos(th)) / 2;
    const end = lerp(2.15, 0.98 + 0.28 * Math.abs(Math.sin(th)) ** 1.5, front ** 1.6); // 이마선
    const ph = v * end;
    const r = 9.1 + 0.28 * Math.cos(th * 22) * Math.sin(ph); // 머릿결
    return [Math.sin(ph) * Math.sin(th) * r * 0.98, Math.cos(ph) * r * 1.04 + 0.3, Math.sin(ph) * Math.cos(th) * r * 0.98 - 0.2];
  }, 132, 30, H, G, (u, v) => mixC(mixC(hm, hl, Math.max(0, 1 - Math.abs(v - 0.42) * 5) * 0.8), hd, Math.max(0, v - 0.6)), true);

  const lag = Math.sin(a - 1) * (m ? 1 : 0.6);
  const wind = m * 6;
  const lock = (pts, w, k = 0.4, d = w * 0.5, up = [0, 0, 1]) => sweep(pts, taper(w, d, 0.6), H, G, { seg: 18, radial: 8, color: col(k), up });
  // 앞머리: 가르마에서 양쪽으로
  const fx = L.style === 'fox';
  for (const s of [-1, 1]) {
    lock([[s * 0.4, 8.8, 4], [s * 3.4, 7, 8], [s * 6, 3, 7.6], [s * 7.2, -1.5, 5.6]], 1.9, 0.9, 0.8);
    lock([[s * 0.8, 9, 3], [s * 5, 7, 6.6], [s * 7.8, 2, 5.4], [s * 8.2, -4, 3.6]], 2.1, 0.5, 1);
    if (!L.male) lock([[s * 7, 5, 4], [s * 8.6, -1, 4], [s * 8.2, -8, 4.2], [s * 7.4 + lag * 0.4, -17, 4.4 - wind * 0.4]], 1.5, 0.6, 0.8); // 귀 앞 긴 옆머리
    else lock([[s * 7, 5, 4], [s * 8.6, 0, 3.6], [s * 8.2, -5, 3.4], [s * 7.6, -9, 3]], 1.5, 0.5, 0.8);
  }
  if (L.male || fx) { lock([[0.4, 9, 4], [-1.6, 7.6, 8.4], [-2.4, 4.6, 8.8], [-1.6, 1.6, 8.6]], 1.4, 1, 0.6); }
  if (fx) for (const x of [-4, 1.6, 4.2]) lock([[x * 0.5, 9, 4], [x, 7, 8.2], [x * 1.1, 4, 8.6], [x * 1.3, 1.4, 8]], 1.5, 0.8, 0.6);

  // 뒷머리: 여러 가닥이 등 뒤로
  const n = L.long ? 15 : 11;
  for (let i = 0; i < n; i++) {
    const t = (i / (n - 1)) * 2 - 1;
    const x = t * 8;
    const z = -Math.sqrt(Math.max(0, 1 - t * t * 0.8)) * 8;
    const len = L.long ? 37 - Math.abs(t) * 5 + (i % 3) * 1.8 : 12 + (i % 2) * 2;
    const b = len / 37;
    lock([[x * 0.7, 5, z * 0.7], [x * 1.05, -3, z * 1.08], [x * 1.08 + lag * 0.6, -3 - len * 0.45, z * 1.05 - wind * 0.5 * b], [x * 0.95 + lag * 1.8, -2 - len + wind * 0.9 * b, z * 0.9 - wind * 1.9 * b - 1]], 2.6, 0.3 + (i % 3) * 0.28, 1.5, [0, 0, -1]);
  }

  const gold = mat(0xf2cc72, { rough: 0.28, metal: 0.9 });
  if (L.style === 'bun') {
    blob(4.6, H.clone(), G, [0, 10.6, -2.4], [1, 0.82, 1]).material = Object.assign(mat(hm, { rough: 0.34, coat: 0.4, rimK: 0.5 }));
    mesh(new THREE.TorusGeometry(3.7, 1.25, 10, 26), mat(mixC(hm, hl, 0.35), { rough: 0.34, coat: 0.4 }), G, [0, 9.6, -2.4], [Math.PI / 2, 0, 0]);
    const P = mat(L.pin, { rough: 0.2, metal: 0.55, rimK: 0.6 });
    sweep([[-9.5, 9.6, 0.4], [0, 11.6, -1.4], [9.5, 13.4, -3]], () => 0.55, P, G, { seg: 8 });
    blob(1.6, P, G, [9.8, 13.5, -3]);
    for (const [x, l] of [[-9.4, 5], [-8.2, 7]]) { // 늘어진 장식
      sweep([[x, 9.6, 0.4], [x - 0.3 + lag * 0.3, 9.6 - l, 0.6 - wind * 0.12]], () => 0.2, P, G, { seg: 4, radial: 6 });
      blob(0.75, mat(L.sash, { rough: 0.2, coat: 1 }), G, [x - 0.3 + lag * 0.3, 9 - l, 0.6 - wind * 0.12]);
    }
  } else if (L.style === 'tail') {
    blob(3.4, mat(hl, { rough: 0.35, coat: 0.3 }), G, [0, 10, -4]);
    mesh(new THREE.TorusGeometry(2.6, 1, 10, 24), mat(L.coat[1], { rough: 0.4 }), G, [0, 10, -5.6], [0.5, 0, 0]);
    blob(1, mat(0xbfe4ff, { rough: 0.1, coat: 1, glow: 0x3f8fff, glowK: 0.4 }), G, [0, 11.8, -3.2]);
    for (let i = 0; i < 9; i++) {
      const t = (i / 8) * 2 - 1;
      lock([[t * 1.6, 10.6, -5.4], [t * 3.4, 11.4, -10 - wind * 0.3], [t * 4.6 + lag, -2, -14 - wind * 0.9], [t * 3.4 + lag * 2.4, -27 + wind * 1.3 + (i % 3) * 2, -11.5 - wind * 1.8]], 2.3, 0.4 + (i % 3) * 0.3, 1.5, [0, 0, -1]);
    }
  } else if (L.style === 'knot') {
    blob(2.9, mat(hm, { rough: 0.3, coat: 0.4, rimK: 0.6 }), G, [0, 11.4, -2.2], [1, 1.2, 1]);
    mesh(new THREE.TorusGeometry(2.8, 0.8, 10, 24), gold, G, [0, 9.4, -2], [Math.PI / 2, 0, 0]);
    sweep([[-6.5, 11, -2], [6.5, 11, -2]], () => 0.4, gold, G, { seg: 4 });
  } else if (fx) {
    for (const s of [-1, 1]) { // 여우 귀
      const e = new THREE.Group();
      e.position.set(s * 5, 8, -0.6);
      e.rotation.set(-0.1, 0, -s * 0.32);
      G.add(e);
      mesh(new THREE.ConeGeometry(3.4, 8.4, 20), mat(hm, { rough: 0.6, rimK: 0.5 }), e, [0, 2.6, 0], [0, 0, 0], [1, 1, 0.55]);
      mesh(new THREE.ConeGeometry(2.1, 5.8, 20), mat(0xffe6d4, { rough: 0.7 }), e, [0, 2, 1.1], [0, 0, 0], [1, 1, 0.4]);
      mesh(new THREE.ConeGeometry(1.2, 2.8, 16), mat(0x6a2c0c, { rough: 0.6 }), e, [0, 5.6, 0], [0, 0, 0], [1, 1, 0.6]);
    }
  }
}

export function person(key, a, m) {
  const L = LOOKS[key];
  const root = new THREE.Group();
  const B = new THREE.Group(); // 몸 전체 (걸을 때 오르내림)
  root.add(B);
  B.position.y = m ? Math.abs(Math.cos(a)) * 1.3 : Math.sin(a) * 0.25;
  B.rotation.x = m * 0.07;
  const s = Math.sin(a) * m;
  const lag = Math.sin(a - 1.1) * (m ? 1.4 : 0.7);
  const wind = m * 7;
  const wide = L.male ? 1.12 : 1;
  const cloth = (o = {}) => mat(0xffffff, { rough: 0.72, vc: true, sheen: 0.5, rimK: 0.4, ...o });
  const trim = mat(L.trim, { rough: 0.45, metal: L.seal ? 0.6 : 0.1, rimK: 0.5 });
  const skin = mat(SKIN, { rough: 0.55, rimK: 0.3 });

  // 다리·신
  for (const k of [-1, 1]) {
    const z = k * s * 8;
    const up = Math.max(0, Math.cos(a + (k > 0 ? 0 : Math.PI))) * m * 3.4;
    sweep([[k * 3, 32, 0], [k * 3.2, 16, z * 0.45 + 1], [k * 3.2, 4 + up, z]], (t) => 2.6 - t * 0.8, mat(0xe8e4f6, { rough: 0.7 }), root, { seg: 8 });
    blob(3.1, mat(L.shoe, { rough: 0.45, coat: 0.3 }), root, [k * 3.2, 2.2 + up, z + 1.6], [0.8, 0.72, 1.45]);
  }
  // 속치마 (주름) + 밑단 띠
  const inner = skirtFn({ y0: 42, y1: 5, r0: 5.6, r1: 13.4, folds: 11, amp: 0.95, trail: wind * 0.5, sway: lag * 0.8, kick: [-s * 8, s * 8], flat: 0.86 });
  surface(inner, 150, 26, cloth(), B, fade(L.robe[0], L.robe[1], L.robe[2]), true);
  surface((u, v) => { const p = inner(u, 0.93 + v * 0.07); return [p[0] * 1.02, p[1], p[2] * 1.02]; }, 150, 2, trim, B, null, true);
  // 겉옷 자락: 앞이 트이고 뒤로 끌림
  const outer = skirtFn({ y0: 43, y1: 3.4, r0: 6.4, r1: 16.5, folds: 8, amp: 1.2, gap: 1.5, trail: 3 + wind * 1.5, sway: lag * 1.6, kick: [-s * 3, s * 3], phase: 0.6, lift: wind * 0.5 });
  surface(outer, 150, 26, cloth(), B, fade(L.coat[0], L.coat[1], L.coat[2]));
  surface((u, v) => { const p = outer(u, 0.95 + v * 0.05); return [p[0] * 1.02, p[1], p[2] * 1.02]; }, 150, 2, trim, B);
  for (const e of [0, 1]) sweep(Array.from({ length: 9 }, (_, i) => outer(e, i / 8)), () => [0.75, 0.45], trim, B, { seg: 24, radial: 8 }); // 앞섶 테두리

  // 몸통
  const prof = [[5.5, 41], [5.4, 44], [6.3, 48], [7.3 * wide, 52], [7.2 * wide, 55], [4.6, 58], [2.6, 59.4]];
  const pc = new THREE.CatmullRomCurve3(prof.map(([r, y]) => new THREE.Vector3(r, y, 0)));
  const torso = (u, v) => { const p = pc.getPoint(v); const th = u * Math.PI * 2; return [Math.sin(th) * p.x, p.y, Math.cos(th) * p.x * 0.74]; };
  surface(torso, 48, 24, cloth(), B, (u, v) => mixC(L.coat[1], L.coat[0], v), true);
  mesh(new THREE.CylinderGeometry(2.3, 2.7, 6, 20), skin, B, [0, 59.6, 0.2]);
  blob(3.2, skin, B, [0, 56.2, 2.4], [1, 1.1, 0.8]);
  // 겹깃
  const front = (x, y, o) => { const r = 7 * wide * Math.sqrt(Math.max(0.1, 1 - ((y - 52) / 12) ** 2)); return [x, y, Math.sqrt(Math.max(0.2, r * r - x * x)) * 0.76 + o]; };
  const band = (pts, w, M, o) => sweep(pts.map(([x, y]) => front(x, y, o)), () => [w, 0.5], M, B, { seg: 16, radial: 8 });
  const white = mat(0xffffff, { rough: 0.6 });
  const robe = mat(L.robe[1], { rough: 0.6 });
  band([[2.7, 58.6], [2, 54], [-0.8, 49], [-3, 45]], 0.95, white, 0.2);
  band([[-2.7, 58.6], [-2, 54], [0.8, 49], [3, 45]], 0.95, white, 0.55);
  band([[4, 58], [3.4, 54], [0.6, 48.4], [-2.6, 44]], 1.1, robe, 0.3);
  band([[-4, 58], [-3.4, 54], [-0.6, 48.4], [2.6, 44]], 1.1, robe, 0.75);
  // 허리띠·옥패·늘어진 끈
  surface((u, v) => { const th = u * Math.PI * 2; const r = 6.1 + Math.sin(v * Math.PI) * 0.4; return [Math.sin(th) * r, 44.6 - v * 4.8, Math.cos(th) * r * 0.82]; }, 40, 6, mat(L.belt, { rough: 0.4, metal: L.seal ? 0.5 : 0, sheen: 0.4 }), B, null, true);
  blob(1.5, mat(0xc8ecff, { rough: 0.08, coat: 1, glow: 0x3f8fd0, glowK: 0.35 }), B, [0, 42.3, 5.5]);
  for (const [x, l] of [[-1, 20], [1.2, 25]]) sweep([[x, 41, 5.6], [x * 1.4 + lag * 0.5, 41 - l * 0.5, 9.4], [x * 2 + lag * 1.4, 41 - l, 12.4 - wind * 0.2]], () => [0.95, 0.22], mat(L.sash, { rough: 0.5, sheen: 0.5 }), B, { seg: 14, radial: 8 });

  // 팔: 넓은 소매 + 손
  for (const k of [-1, 1]) {
    const sw = -k * s * 8;
    const sh = [k * 6.6 * wide, 54.6, 0];
    const el = [k * 10.6 * wide, 45, sw * 0.35 - 0.5];
    const wr = [k * 11 * wide, 35, sw + 3.4];
    sweep([sh, el, wr], (t) => [3 + t * 1.2 + Math.max(0, t - 0.45) * 5.6, 2.9 + t * 1.5 + Math.max(0, t - 0.45) * 3], cloth(), B, { seg: 24, radial: 26, color: fade(L.coat[0], L.coat[1], L.coat[2]), open: true });
    const T = new THREE.Vector3(...wr).sub(new THREE.Vector3(...el)).normalize();
    const e0 = new THREE.Vector3(...wr).addScaledVector(T, -1.4).toArray();
    sweep([e0, wr], (t) => [7.1 + t * 0.4, 5.9 + t * 0.3], trim, B, { seg: 3, radial: 26, open: true });
    mesh(new THREE.CircleGeometry(1, 26), mat(L.robe[2], { rough: 0.8 }), B, new THREE.Vector3(...wr).addScaledVector(T, -2.2).toArray()).quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), T);
    B.children[B.children.length - 1].scale.set(6.6, 5.4, 1);
    blob(2.1, skin, B, new THREE.Vector3(...wr).addScaledVector(T, 1.2).toArray(), [0.8, 1.15, 0.9]);
    if (L.seal && k > 0) mesh(new THREE.BoxGeometry(5, 5, 5), mat(0xf0c860, { rough: 0.25, metal: 0.85 }), B, new THREE.Vector3(...wr).addScaledVector(T, 4).toArray(), [0.2, 0.5, 0]);
  }

  if (L.sword) { // 등에 비스듬히 멘 검
    const S = new THREE.Group();
    S.position.set(0, 45, -8.2);
    S.rotation.set(0.06, 0, -0.62);
    B.add(S);
    mesh(new THREE.CylinderGeometry(1.35, 1, 36, 14), mat(L.sword, { rough: 0.3, coat: 0.7 }), S, [0, -6, 0], [0, 0, 0], [1, 1, 0.6]);
    const gold = mat(0xf2cc72, { rough: 0.25, metal: 0.9 });
    for (const y of [-22, -6, 10]) mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.4, 14), gold, S, [0, y, 0], [0, 0, 0], [1, 1, 0.7]);
    mesh(new THREE.BoxGeometry(7, 1.3, 1.8), gold, S, [0, 12.6, 0]);
    mesh(new THREE.CylinderGeometry(0.9, 0.9, 8, 12), mat(0x2c2258, { rough: 0.6 }), S, [0, 17, 0]);
    blob(1.3, gold, S, [0, 21.6, 0]);
  }
  if (L.style === 'fox') { // 풍성한 꼬리
    const pts = [[0, 34, -6], [1, 24, -15 - wind * 0.4], [2 + lag * 2, 26, -25 - wind * 0.4], [2 + lag * 4, 40, -27 - wind * 0.3], [1 + lag * 5, 49, -21]];
    sweep(pts, (t) => Math.max(0.05, 1.5 * (1 - t) + Math.max(0, Math.sin(t * Math.PI)) ** 0.75 * 6 * (0.5 + t * 0.7)), mat(0xffffff, { rough: 0.8, vc: true, sheen: 1, rimK: 0.6 }), B, { seg: 48, radial: 22, up: [1, 0, 0], color: (u, v) => (v > 0.72 ? mixC(0xffb060, 0xfffaf0, (v - 0.72) * 9) : mixC(0xc4601c, 0xffa448, v * 1.3)) });
  }
  head(L, B, a, m);
  return root;
}
export const PEOPLE = Object.keys(LOOKS);
export { cone };

import Phaser from 'phaser';
import { GAME_WIDTH as W, GAME_HEIGHT as H, RENDER_SCALE as R } from '../config/display.js';

// 또렷한 화면: 캔버스를 390×844의 R배로 만들고, 카메라가 R배로 키워 그린다.
// 게임 코드는 그대로 390×844 좌표만 쓴다 (R은 화면 그리기에만 쓰고 게임 흐름에는 영향 없음).

/** 게임을 만들기 전에 한 번: 모든 장면의 카메라를 R배로, 모든 글자를 R배 해상도로 */
export function installHiDpi() {
  const cams = Phaser.Cameras.Scene2D.CameraManager.prototype;
  const add = cams.add;
  cams.add = function addScaled(...args) { return add.apply(this, args).setOrigin(0, 0).setZoom(R); };

  // 흔들림은 캔버스 크기·확대를 겹쳐 곱하므로 그만큼 나눠 준다
  const shake = Phaser.Cameras.Scene2D.Effects.Shake.prototype;
  const start = shake.start;
  shake.start = function startScaled(ms, intensity = 0.05, ...rest) { return start.call(this, ms, intensity / (R * R), ...rest); };

  const make = Phaser.GameObjects.GameObjectFactory.prototype;
  const text = make.text;
  make.text = function textScaled(x, y, s, style) { return text.call(this, x, y, s, { resolution: R, ...style }); };
}

/** 카메라가 주인공을 화면 가운데에 두고, 벽에서 멈추게 */
export function followInBounds(cam, target, x0, y0, width, height) {
  cam.setBounds(x0 + (W * (R - 1)) / 2, y0 + (H * (R - 1)) / 2, width, height); // Phaser가 확대를 가운데 기준으로 셈하는 만큼 옮긴다
  if (target) cam.startFollow(target, false, 1, 1, W / 2, H / 2);
}

/** 손가락 자리 → 390×844 좌표 */
export const pointerX = (p) => p.x / R;
export const pointerY = (p) => p.y / R;

/** 도형 그림을 R배로 크게 그리고, 크기는 원래(w×h)인 것처럼 쓰게 한다 */
export function makeTexture(g, key, w, h, draw) {
  g.clear();
  g.setScale(R);
  draw(g);
  g.generateTexture(key, Math.ceil(w * R), Math.ceil(h * R));
  if (R === 1) return;
  const f = g.scene.textures.getFrame(key); // 그림에서 읽는 자리(u, v)는 그대로 두고 보이는 크기만 줄인다
  f.width = f.cutWidth = w;
  f.height = f.cutHeight = h;
  f.halfWidth = f.centerX = Math.floor(w / 2);
  f.halfHeight = f.centerY = Math.floor(h / 2);
  f.data.sourceSize.w = w;
  f.data.sourceSize.h = h;
}

/** 바닥 무늬는 이어 붙이는 그림이라 따로: 1배 또는 2배로 그리고, tileSprite에서 그만큼 줄인다 */
export const TILE_SCALE = R > 1 ? 2 : 1;

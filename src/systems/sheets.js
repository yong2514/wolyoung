import info from '../sprites/sheets.json';
import { FONT, GAME_WIDTH as W, GAME_HEIGHT as H } from '../config/display.js';
import { BALANCE } from '../config/balance.js';

// 3D 모형을 5방향(앞·앞옆·옆·뒤옆·뒤)에서 찍은 그림 (만드는 곳: models/ + scripts/render3d.mjs).
// 한 장 = 방향(줄) × 걸음(칸). 왼쪽은 오른쪽 그림을 뒤집어 쓴다. 게임 흐름에는 영향 없음
const URLS = import.meta.glob('../sprites/*.webp', { eager: true, query: '?url', import: 'default' });
const PX = 2; // 그림 2점 = 게임 1픽셀
const PEOPLE = ['player', 'seoha', 'ungyeol', 'cheongran', 'mukjin'];
/** 처음에 받는 그림: 월영 + 모든 요괴 (동료는 함께하는 한 명만 판을 시작할 때) */
export const FIRST_SHEETS = Object.keys(info).filter((k) => k === 'player' || !PEOPLE.includes(k));

/** 장면의 preload에서: 아직 없는 그림을 받는다. 인터넷이 끊기면 몇 번 더 해 보고, 그래도 안 되면 눌러서 다시 */
export function loadSheets(scene, keys) {
  const need = keys.filter((k) => !scene.textures.exists(k));
  if (!need.length) return;
  scene.load.maxRetries = 3;
  for (const k of need) scene.load.spritesheet(k, URLS[`../sprites/${k}.webp`], { frameWidth: info[k].w * PX, frameHeight: info[k].h * PX });
  const say = scene.add.text(W / 2, H * 0.5, '월영을 부르는 중', { fontFamily: FONT, fontSize: '18px', color: '#c9b8ff' }).setOrigin(0.5);
  const bar = scene.add.rectangle(W / 2 - 80, H * 0.5 + 30, 160, 4, 0xc9b8ff).setOrigin(0, 0.5).setScale(0, 1);
  scene.load.on('progress', (v) => bar.setScale(v, 1));
  scene.load.once('complete', () => {
    say.destroy();
    bar.destroy();
    for (const k of need) if (scene.textures.exists(k)) fit(scene, k);
  });
}

/** 다 받았나. 못 받은 것이 있으면 안내를 띄우고 false (누르면 retry) */
export function sheetsReady(scene, keys, retry) {
  if (keys.every((k) => scene.textures.exists(k))) return true;
  scene.add.text(W / 2, H * 0.6, '그림을 다 받지 못했어요.\n인터넷을 확인하고 화면을 눌러 주세요.', { fontFamily: FONT, fontSize: '17px', color: '#ffffff', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
  scene.input.once('pointerup', retry);
  return false;
}

/** 2배로 찍은 그림을 게임 크기인 것처럼 (hidpi.js의 fitFrame과 같은 방법) */
function fit(scene, key) {
  const { w, h } = info[key];
  const t = scene.textures.get(key);
  for (const name of t.getFrameNames()) {
    const f = t.frames[name];
    f.width = f.cutWidth = w;
    f.height = f.cutHeight = h;
    f.halfWidth = f.centerX = w / 2;
    f.halfHeight = f.centerY = h / 2;
    f.data.sourceSize.w = w;
    f.data.sourceSize.h = h;
  }
}

/** 기준점(세로): 발바닥이 (x, y + foot)에 오게 */
export const footOrigin = (key, foot) => (info[key].oy * info[key].h - foot) / info[key].h;

/** 바라보는 방향 → 0 앞 · 1 앞옆 · 2 옆 · 3 뒤옆 · 4 뒤. prev 근처에서는 바꾸지 않아 떨리지 않는다 */
export function facing(dx, dy, prev = 0) {
  const a = Math.atan2(Math.abs(dx), dy) / (Math.PI / 4);
  return Math.abs(a - prev) < 0.62 ? prev : Math.round(a);
}

/** 사람: 걷기 8장, 멈추면 숨쉬는 4장 */
export function personFrame(dir, walkT, now) {
  const A = BALANCE.feel.anim;
  const step = walkT > 0 ? Math.floor(walkT / A.walkMs) % 8 : 8 + (Math.floor(now / A.idleMs) % 4);
  return dir * 12 + step;
}

/** 요괴: 4장. 서로 발이 맞지 않게 번호만큼 어긋나게 */
export const demonFrame = (dir, now, id) => dir * 4 + ((Math.floor(now / BALANCE.feel.anim.demonMs) + id) % 4);

/** 그림 칸이 바뀔 때만 바꾼다 (칸 크기가 모두 같아 크기·기준점 계산은 건너뜀) */
export function setFrame(sprite, n) {
  if (sprite.frame.name !== n) sprite.setFrame(n, false, false);
}

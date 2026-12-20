import { BALANCE } from '../config/balance.js';
import { facing, footOrigin, demonFrame, setFrame } from './sheets.js';

// 요괴 겉모습만 바꾸는 것들 (게임 흐름에는 영향 없음)

/** 나올 때: 3D 그림 고르고 발을 그림자에 맞춘다 */
export function dress(e) {
  e.dir = 0;
  e.sprite.setTexture(e.def.texture, 0).setOrigin(0.5, footOrigin(e.def.texture, e.def.radius * 0.85)).setFlipX(false);
}

/** (dx, dy) 쪽을 바라보며 걷는다. 돌진귀는 정한 방향을 그대로 본다 */
export function look(e, dx, dy, now) {
  if (e.ai.st === 'windup' || e.ai.st === 'dash') if (e.ai.dx || e.ai.dy) { dx = e.ai.dx; dy = e.ai.dy; }
  e.sprite.flipX = dx < 0;
  e.dir = facing(dx, dy, e.dir);
  setFrame(e.sprite, demonFrame(e.dir, now, e.id));
}

/** 아래쪽(앞)에 있는 요괴가 앞에 보이게 가끔 순서를 맞춘다 */
export function sortDepth(list, arena) {
  const h = arena.y1 - arena.y0;
  for (const e of list) e.sprite.setDepth(10 + Math.min(1, Math.max(0, (e.y - arena.y0) / h)));
}

/** 살아 있는 듯 통통. 폭귀는 부풀어 오르는 그림을 enemyAI가 따로 그린다 */
export function bob(e, now) {
  if (e.def.boss || e.def.behavior === 'bomber') return;
  const F = BALANCE.feel;
  const w = Math.sin(now * F.enemyBobSpeed + e.id * 1.7) * F.enemyBob;
  const k = e.radius / e.def.radius; // 정예는 더 큼
  e.sprite.setScale(k * (1 + w), k * (1 - w));
}

/** 색: 맞음(하양) > 멈춤(연보라) > 느려짐(얼음색) > 원래. 바뀔 때만 칠한다 */
export function updateTint(e, now) {
  const st = e.flashUntil ? 1 : now < e.stunUntil ? 2 : now < e.slowUntil ? 3 : 0;
  if (st === e.tintState) return;
  e.tintState = st;
  if (st === 1) e.sprite.setTintFill(0xffffff);
  else if (st === 2) e.sprite.setTint(0xd9ccff);
  else if (st === 3) e.sprite.setTint(0x9fdcff);
  else e.sprite.clearTint();
}

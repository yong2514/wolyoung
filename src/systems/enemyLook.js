import { BALANCE } from '../config/balance.js';

// 요괴 겉모습만 바꾸는 것들 (게임 흐름에는 영향 없음)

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

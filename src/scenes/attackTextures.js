import { paint, fill, line, oval, lin, rad, circle, glow } from '../systems/paint.js';

// 요괴 공격 예고선·탄·정예 테두리 (요괴 몸은 3D 그림: src/sprites)
export function makeAttackTextures(scene) {
  // 예고선 (오른쪽으로 100, 흰색 → 주황/붉은으로 칠함): 가장자리로 갈수록 옅은 띠 + 가운데 선
  paint(scene, 'warnLine', 100, 8, (c) => {
    c.fillStyle = lin(c, 0, 0, 0, 8, ['rgba(255,255,255,.12)', 'rgba(255,255,255,.5)', 'rgba(255,255,255,.12)']); c.fillRect(0, 0, 100, 8);
    c.fillStyle = '#ffffff'; c.fillRect(0, 3.2, 100, 1.6); c.fillRect(0, 0, 100, 0.7); c.fillRect(0, 7.3, 100, 0.7);
  });
  // 요괴 탄 (붉은 불덩이)
  paint(scene, 'ebullet', 16, 16, (c) => {
    glow(c, 8, 8, 8, '255,70,40', 1);
    oval(c, 8, 8, 5, 5, rad(c, 7.4, 7.2, 5.4, ['#fff2d8', [0.35, '#ffb070'], '#ff4a2c']));
  });
  // 정예 테두리 (금빛, 반지름 20 기준)
  paint(scene, 'eliteGlow', 52, 52, (c) => {
    oval(c, 26, 26, 26, 26, rad(c, 26, 26, 26, [[0, 'rgba(255,211,106,0)'], [0.7, 'rgba(255,211,106,.12)'], [0.86, 'rgba(255,211,106,.65)'], [1, 'rgba(255,211,106,0)']]));
    line(c, circle(26, 26, 22.6), '#ffe39a', 1.4);
    for (let i = 0; i < 4; i++) { c.save(); c.translate(26, 26); c.rotate((i * Math.PI) / 2); fill(c, 'M0 -26 L3 -22.6 L0 -19.4 L-3 -22.6 Z', '#fff0bf'); c.restore(); }
  });
}

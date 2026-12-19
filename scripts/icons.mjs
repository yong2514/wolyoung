// 앱 아이콘 만들기: node scripts/icons.mjs → public/*.png (모양을 바꿀 때만 다시 돌린다)
//  밤하늘에 초승달, 그 아래 연꽃. 직접 그린 그림
import { writeFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright';

function draw([size, zoom]) { // zoom: 가장자리가 잘리는 기기용은 그림을 작게
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const sky = x.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, '#0b0f26');
  sky.addColorStop(1, '#3a2f7a');
  x.fillStyle = sky;
  x.fillRect(0, 0, size, size);
  x.translate(size / 2, size / 2);
  x.scale((size / 512) * zoom, (size / 512) * zoom);
  const glow = x.createRadialGradient(0, -40, 60, 0, -40, 250);
  glow.addColorStop(0, 'rgba(185,166,232,.55)');
  glow.addColorStop(1, 'rgba(185,166,232,0)');
  x.fillStyle = glow;
  x.fillRect(-256, -300, 512, 556);
  const moon = document.createElement('canvas'); // 초승달: 둥근 달에서 옆으로 비낀 원을 파낸다
  moon.width = moon.height = 1024;
  const m = moon.getContext('2d');
  m.translate(512, 512);
  m.scale(2, 2);
  m.fillStyle = '#eef0ff';
  m.beginPath(); m.arc(0, -40, 150, 0, Math.PI * 2); m.fill();
  m.globalCompositeOperation = 'destination-out';
  m.beginPath(); m.arc(52, -78, 126, 0, Math.PI * 2); m.fill();
  x.drawImage(moon, -256, -256, 512, 512);
  const petal = (a, len, w, color) => { // 연꽃잎
    x.save();
    x.translate(0, 170);
    x.rotate(a);
    x.fillStyle = color;
    x.beginPath();
    x.moveTo(0, 0);
    x.bezierCurveTo(-w, -len * 0.4, -w * 0.7, -len * 0.8, 0, -len);
    x.bezierCurveTo(w * 0.7, -len * 0.8, w, -len * 0.4, 0, 0);
    x.fill();
    x.restore();
  };
  for (const s of [-1, 1]) petal(s * 1.2, 150, 34, '#8a73c9');
  for (const s of [-1, 1]) petal(s * 0.72, 150, 42, '#b9a6e8');
  for (const s of [-1, 1]) petal(s * 0.3, 148, 42, '#d9ccff');
  petal(0, 150, 40, '#ffffff');
  return c.toDataURL('image/png').split(',')[1];
}

mkdirSync('public', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, size, zoom] of [['icon-192', 192, 1], ['icon-512', 512, 1], ['icon-maskable', 512, 0.78], ['icon-180', 180, 1]]) {
  writeFileSync(`public/${name}.png`, Buffer.from(await page.evaluate(draw, [size, zoom]), 'base64'));
}
await browser.close();

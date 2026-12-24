// 개발용: 주소 하나만 열어 몇 초마다 게임 상태를 찍는다. node scripts/one.mjs "?debug=1&auto=1..." [초]
import { preview } from 'vite';
import { chromium } from 'playwright';

const PORT = 4180;
const q = process.argv[2] ?? '?debug=1&auto=1';
const secs = Number(process.argv[3] ?? 60);
const server = await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
page.on('pageerror', (e) => console.log('페이지 오류:', e.message, e.stack?.split('\n').slice(0, 4).join(' | ')));
page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('[자동점검]')) console.log(m.text()); });
await page.goto(`http://127.0.0.1:${PORT}/wolyoung/2d/${q}`);
for (let t = 0; t < secs; t += 5) {
  await page.waitForTimeout(5000);
  const s = await page.evaluate(() => {
    const g = window.__wolyoung.game.scene.getScene('Game');
    return { done: !!window.__wolyoung.result, state: g?.state, now: Math.round((g?.clock?.now ?? 0) / 1000), fps: Math.round(g?.perf?.avg ?? 0), enemies: g?.enemies?.count };
  });
  console.log(JSON.stringify(s));
  if (s.done) break;
}
await browser.close();
await server.close();

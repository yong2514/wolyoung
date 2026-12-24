// 그림 모아 보기: node scripts/sheet.mjs <출력.png> "이름,이름,…" [배율] (먼저 npm run build)
import { preview } from 'vite';
import { chromium } from 'playwright';

const [out, keys, zoom = '4'] = process.argv.slice(2);
const server = await preview({ preview: { port: 4182, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
  page.on('pageerror', (e) => console.error('페이지 오류:', e.message));
  await page.goto('http://127.0.0.1:4182/wolyoung/2d/?debug=1');
  await page.waitForFunction(() => Boolean(window.__wolyoung?.game?.scene.getScene('Game')?.player));
  await page.evaluate(([list, z]) => {
    const box = document.createElement('div');
    box.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#2a3050;display:flex;flex-wrap:wrap;gap:14px;align-content:flex-start;padding:14px;overflow:hidden';
    for (const k of list) {
      const t = window.__wolyoung.game.textures.get(k);
      const f = t.get();
      const i = document.createElement('img');
      i.src = t.getSourceImage().toDataURL();
      i.style.cssText = `width:${f.width * z}px;height:${f.height * z}px`;
      box.append(i);
    }
    document.body.append(box);
  }, [keys.split(','), Number(zoom)]);
  await page.waitForTimeout(400);
  await page.screenshot({ path: out });
} finally {
  await browser.close();
  await server.close();
}

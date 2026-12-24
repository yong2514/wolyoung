// 3D 월영 점검: node scripts/check_3d.mjs [초] ["주소 뒤 값"]  (먼저 vite build) → 오류·프레임·처치 수, SHOT=<파일>이면 사진
import { preview } from 'vite';
import { chromium } from 'playwright';

const sec = Number(process.argv[2] ?? 25);
const query = process.argv[3] ?? '?debug=1&auto=1&seed=5';
const PORT = Number(process.env.PORT ?? 4191);
const server = await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(`http://127.0.0.1:${PORT}/wolyoung/${query}`);
  await page.waitForFunction(() => window.__w3d?.ready || window.__w3d?.errors.length, null, { timeout: 60000 });
  const fps = [];
  for (let i = 0; i < sec; i++) { await page.waitForTimeout(1000); fps.push(await page.evaluate(() => window.__w3d.fps)); }
  const r = await page.evaluate(() => { const h = window.__w3d; const g = h.game; return { errors: h.errors, over: h.over ?? null, sec: g && Math.floor(g.clock.now / 1000), kills: g?.stats.kills, level: g?.leveling.level, enemies: g?.enemies.list.length, hp: g && Math.ceil(g.player.hp), corpses: g?.corpses.list.length, place: g?.placeIndex, bosses: g?.stats.bosses, summons: g?.stats.summons, compCasts: g?.stats.compCasts, walked: g && Math.round(g.enemies.walked), sky: g?.sky.name, jars: g?.stats.jars, chests: g?.stats.chests, realm: g?.realm.name, result: g?.result, spells: g?.book.order.map((k) => k + g.book.level(k)).join(' '), picks: g && Object.values(g.stats.cardPicks).reduce((a, b) => a + b, 0), fusions: g?.stats.fusions.join(' '), tris: g?.view.renderer.info.render.triangles, calls: g?.view.renderer.info.render.calls }; });
  if (process.env.AGAIN) { // 쓰러진 뒤 「다시 하기」가 되는지
    await page.waitForFunction(() => window.__w3d.over, null, { timeout: 120000 });
    for (let i = 0; i < 3; i++) {
      await page.click('#start');
      await page.evaluate(() => { window.__w3d.over = null; });
      await page.waitForFunction(() => window.__w3d.over, null, { timeout: 120000 });
    }
    console.log('  3D 다시 하기 3번:', JSON.stringify(await page.evaluate(() => window.__w3d.over)));
  }
  if (process.env.JS) { const out = await page.evaluate(process.env.JS); if (out !== undefined) console.log('  JS:', out); await page.waitForTimeout(600); }
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  const avg = Math.round(fps.slice(3).reduce((a, b) => a + b, 0) / Math.max(1, fps.length - 3));
  const all = [...errs, ...r.errors];
  console.log(`  3D: 오류 ${all.length}개, 평균 프레임 ${avg} (최저 ${Math.min(...fps.slice(3))}), ${JSON.stringify({ ...r, errors: undefined })}`);
  for (const e of all.slice(0, 6)) console.log('   오류:', e);
  if (all.length || !(r.kills > 0) || !(r.walked > 500)) bad = 1; // 요괴가 걸어오지 않으면 실패
} finally {
  await browser.close();
  await server.close();
}
process.exit(bad);

// 3D 월영 친구 도전장 점검: node scripts/check_3d_duel.mjs (먼저 vite build)
import { preview } from 'vite';
import { chromium } from 'playwright';

const PORT = Number(process.env.PORT ?? 4194);
const BASE = `http://127.0.0.1:${PORT}/wolyoung/`;
const errs = [];
const need = (ok, msg) => { if (!ok) errs.push(msg); };
await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
const open = async (ctx, url) => {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.__w3d?.ready, null, { timeout: 60000 });
  return page;
};
const text = (page, q) => page.evaluate((s) => document.querySelector(s).textContent, q);
/** 한 판: ms만큼 싸우다 쓰러진다 (부활은 넘김). before: 쓰러지기 전에 할 일 */
const play = async (page, ms, before) => {
  await page.evaluate(() => { window.__w3d.over = null; });
  await page.click('#start');
  await page.waitForFunction((t) => window.__w3d.game?.clock.now > t, ms);
  if (before) await before();
  await page.evaluate(() => { const g = window.__w3d.game; g.revive.used = 1; g.revive.lampUsed = 1; g.player.invulnUntil = 0; g.player.hp = 0; });
  await page.waitForFunction(() => window.__w3d.over);
  if (await page.evaluate(() => !document.querySelector('#talk').hidden)) await page.click('#talkClose'); // 인연 이야기가 뜨면 닫는다
  return page.evaluate(() => ({ ...window.__w3d.over, seed: window.__w3d.game.seed, comp: window.__w3d.game.companion.key }));
};
try {
  // 보내는 사람
  const A = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await A.grantPermissions(['clipboard-read', 'clipboard-write']);
  await A.addInitScript(() => { delete Navigator.prototype.share; }); // 공유 창 대신 주소 복사로 시험한다
  const a = await open(A, BASE);
  const mine = await play(a, 5000);
  need(!(await a.evaluate(() => document.querySelector('#duelSend').hidden)), '결과 화면에 도전장 버튼이 없음');
  await a.click('#duelSend');
  await a.fill('#nickname input', '달토끼'); await a.click('#nickname button[type=submit]');
  await a.waitForFunction(() => document.querySelector('#shareNote').textContent.includes('복사'));
  const url = await a.evaluate(() => navigator.clipboard.readText());
  need(/\?c=3\.[A-Za-z0-9_.-]+$/.test(url), `주소 모양이 다름: ${url}`);
  // 받는 사람: 같은 시드·같은 동료, 점수를 넘으면 혼등
  const B = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const b = await open(B, url);
  const intro = await text(b, '#coverText');
  need(intro.includes('달토끼님의 도전장') && intro.includes(`${mine.score}점`), `시작 화면에 도전장 안내가 없음: ${intro}`);
  const got = await play(b, 3000, async () => {
    await b.evaluate(() => { window.__w3d.game.stats.kills += 5000; });
    await b.waitForFunction(() => window.__w3d.game.duel.beaten);
  });
  need(got.seed === mine.seed && got.comp === mine.comp, `같은 판이 아님 ${got.seed}/${mine.seed}`);
  need((await text(b, '#coverText')).includes('달토끼님의 기록을 넘었다! · 혼등 +1'), `결과에 이긴 줄이 없음: ${await text(b, '#coverText')}`);
  need(await b.evaluate(() => JSON.parse(localStorage.getItem('wolyoung3d.v1')).lamps) === 1, '혼등을 못 받음');
  await play(b, 2500, async () => { await b.evaluate(() => { const g = window.__w3d.game; g.stats.kills += 5000; }); await b.waitForFunction(() => window.__w3d.game.duel.beaten); });
  need(await b.evaluate(() => { const s = JSON.parse(localStorage.getItem('wolyoung3d.v1')); return s.lamps === 1 && s.duels.length === 1; }), '같은 도전장으로 혼등을 또 받음');
  await b.click('#duelLeave');
  need(!(await b.evaluate(() => location.search.includes('c='))), '보통 판으로 눌러도 주소가 그대로');
  // 고친 주소 · 이상한 주소는 보통 판
  for (const bad of [url.replace(/\.([0-9a-z]+)\.(\d)\.(\d)\.([0-9a-z]+)\.([0-9a-z]{14})$/, '.zzzz.$2.$3.$4.$5'), `${BASE}?c=<script>alert(1)</script>`, `${BASE}?c=3.x`]) {
    const c = await open(B, bad);
    need((await text(c, '#coverText')).includes('도전장 주소가 잘못됐어요'), `잘못된 주소를 받음: ${bad}`);
    need(await c.evaluate(() => !document.querySelector('#cover script')), '주소의 글이 HTML로 들어감');
    await c.close();
  }
  // 내가 만든 도전장으로는 혼등을 받지 않는다
  const a2 = await open(A, url);
  await play(a2, 2500, async () => { await a2.evaluate(() => { window.__w3d.game.stats.kills += 5000; }); await a2.waitForFunction(() => window.__w3d.game.duel.beaten); });
  need(await a2.evaluate(() => JSON.parse(localStorage.getItem('wolyoung3d.v1')).lamps) === 0, '내 도전장으로 혼등을 받음');
  console.log(`  3D 도전장: 보내기 · 같은 판 · 넘으면 혼등 한 번 · 고친 주소 거부 · 내 도전장 제외 (오류 ${errs.length})`);
  for (const e of errs) console.log('   문제:', e);
} finally { await browser.close(); }
process.exit(errs.length ? 1 : 0);

// 3D 월영 주간 순위 점검: node scripts/check_3d_rank.mjs (먼저 vite build). 서버는 check_rank.mjs와 같은 진짜 SQL(pglite)
import { preview } from 'vite';
import { chromium } from 'playwright';
import { server, COLS } from './check_rank.mjs';

const PORT = Number(process.env.PORT ?? 4193);
const URL_ = 'https://rank.test';
const errs = [];
const need = (ok, msg) => { if (!ok) errs.push(msg); };
await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] });
try {
  const S = await server();
  const run = (nick, kills) => S.add({ nick, kills, sec: 300, realm: 4, clear: true, sima: 0, score: kills + 3000 + 2000 + 3000 });
  await run('별지기', 1500); await run('은하수', 700);
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.route(`${URL_}/**`, async (route) => {
    const q = route.request();
    const u = new URL(q.url());
    const send = (status, body) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
    if (q.method() === 'OPTIONS') return send(204);
    if (q.headers().apikey !== 'sb_publishable_test') return send(401, {});
    try {
      if (q.method() === 'POST') {
        const b = q.postDataJSON();
        need(Object.keys(b).sort().join() === [...COLS].sort().join(), `보낸 칸이 다름 ${Object.keys(b)}`);
        await S.add(b);
        return send(201);
      }
      if (u.pathname.endsWith('/rpc/weekly_rank')) return send(200, (await S.asAnon('select public.weekly_rank($1) as n', [Number(u.searchParams.get('p_score'))]))[0].n);
      return send(200, await S.asAnon('select * from public.weekly_top'));
    } catch (e) { errs.push(`서버가 거절: ${e.message}`); return send(400, { message: e.message }); }
  });
  await ctx.addInitScript((url) => { window.__wolyoungOnline = { ranking: { url, key: 'sb_publishable_test', timeoutMs: 3000, rows: 20 } }; }, URL_);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  const U = `http://127.0.0.1:${PORT}/wolyoung/?debug=1&seed=5`;
  const ready = () => page.waitForFunction(() => window.__w3d?.ready, null, { timeout: 60000 });
  const text = (q) => page.evaluate((s) => document.querySelector(s).textContent, q);
  await page.goto(U); await ready();
  need(await page.evaluate(() => document.querySelector('#rankOpen').hidden), '첫 판 전에 순위 버튼이 보임');
  // 한 판: 조금 싸우다 쓰러진다 (부활은 넘김)
  await page.click('#start');
  await page.waitForFunction(() => window.__w3d.game?.clock.now > 4000);
  await page.evaluate(() => { const g = window.__w3d.game; g.revive.used = 1; g.player.invulnUntil = 0; g.player.hp = 0; });
  await page.waitForFunction(() => window.__w3d.over);
  need(await page.evaluate(() => !document.querySelector('#talk').hidden && document.querySelector('#talkTitle').textContent.includes('인연 2단계')), '부활한 판 뒤에 인연 이야기가 안 뜸');
  if (await page.evaluate(() => !document.querySelector('#talk').hidden)) await page.click('#talkClose'); // 인연 이야기가 뜨면 닫는다
  const score = await page.evaluate(() => window.__w3d.over.score);
  need(!(await page.evaluate(() => document.querySelector('#rankOpen').hidden)), '판이 끝났는데 순위 버튼이 없음');
  need((await S.db.query('select count(*)::int as n from public.scores')).rows[0].n === 2, '올리기를 누르지 않았는데 기록이 올라감');
  await page.click('#rankOpen');
  await page.waitForFunction(() => document.querySelectorAll('#rankList .row').length === 2);
  need((await text('#rankList')).includes('별지기'), '순위표에 다른 사람이 없음');
  need((await text('#rankNote')).includes('3위'), `내 순위가 안 보임: ${await text('#rankNote')}`);
  await page.click('#rankSend');
  await page.fill('#nickname input', '<b>x</b>'); await page.click('#nickname button[type=submit]');
  need(await page.evaluate(() => !!document.querySelector('#nickname')), '이상한 이름을 받음');
  await page.fill('#nickname input', '달토끼'); await page.click('#nickname button[type=submit]');
  await page.waitForFunction(() => document.querySelectorAll('#rankList .row').length === 3);
  const mine = (await S.db.query("select score from public.scores where nick = '달토끼'")).rows;
  need(mine.length === 1 && mine[0].score === score, `올린 점수가 다름 ${JSON.stringify(mine)} / ${score}`);
  need(await page.evaluate(() => document.querySelector('#rankList').innerHTML.includes('<b>x</b>')) === false, '이름이 HTML로 들어감');
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
  // 다시 열어도 또 올리지 않는다
  await page.click('#rankClose'); await page.click('#rankOpen');
  await page.waitForFunction(() => document.querySelectorAll('#rankList .row').length === 3);
  need((await S.db.query('select count(*)::int as n from public.scores')).rows[0].n === 3, '같은 기록을 두 번 올림');
  console.log(`  3D 순위: 순위표 · 닉네임 형식 · 올리기(서버 규칙 통과, ${score}점) · 한 번만 (오류 ${errs.length})`);
  for (const e of errs) console.log('   문제:', e);
} finally { await browser.close(); }
process.exit(errs.length ? 1 : 0);

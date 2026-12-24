// 어디서 시간을 쓰는지 재기: node scripts/profile.mjs ["?값"] [초]   (먼저 npm run build. 재는 동안 다른 프로그램은 쉬게)
//  GPU=1을 주면 휴대폰처럼 그래픽 장치로 그린다 (안 주면 CPU가 화면을 칠해서 훨씬 느리다)
//  한 화면을 그리는 데 드는 시간(계산 step · 그리기 render)과, 오래 걸리는 함수 20개를 보여 준다
import { preview } from 'vite';
import { chromium } from 'playwright';

const query = process.argv[2] ?? '?debug=1&auto=1&god=1&fill=150&speed=1&autoMax=60&seed=7';
const sec = Number(process.argv[3] ?? 10);
const server = await preview({ preview: { port: 4183, host: '127.0.0.1', strictPort: true } });
const browser = await chromium.launch(process.env.GPU ? { channel: 'chromium', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] } : {});
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: Number(process.env.DPR ?? 1) });
  page.on('pageerror', (e) => console.error('페이지 오류:', e.message));
  await page.goto(`http://127.0.0.1:4183/wolyoung/2d/${query}`);
  await page.waitForFunction(() => window.__wolyoung?.ready, null, { timeout: 60000 });
  await page.waitForTimeout(2000);
  await page.evaluate(() => {
    const g = window.__wolyoung.game;
    const gl = g.renderer.gl;
    const ext = gl?.getExtension('WEBGL_debug_renderer_info');
    const t = window.__prof = { frames: 0, step: 0, render: 0, draws: 0, gpu: ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : '없음', start: performance.now() };
    let a = 0;
    let b = 0;
    g.events.on('prestep', () => { a = performance.now(); });
    g.events.on('prerender', () => { b = performance.now(); t.step += b - a; });
    g.events.on('postrender', () => { t.render += performance.now() - b; t.frames++; });
    for (const k of ['drawArrays', 'drawElements']) { const f = gl?.[k]; if (f) gl[k] = function (...args) { t.draws++; return f.apply(this, args); }; }
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.start');
  await page.waitForTimeout(sec * 1000);
  const { profile } = await cdp.send('Profiler.stop');
  const r = await page.evaluate(() => ({ ...window.__prof, ms: performance.now() - window.__prof.start, objects: window.__wolyoung.game.scene.getScene('Game').children.list.length }));
  const per = (v) => (v / r.frames).toFixed(2);
  console.log(`그래픽: ${r.gpu}\n초당 ${(r.frames / (r.ms / 1000)).toFixed(1)}장 · 한 장에 계산 ${per(r.step)}ms · 그리기 ${per(r.render)}ms · 그리기 명령 ${per(r.draws)}번 · 화면 물체 ${r.objects}개`);
  const self = {};
  const byId = new Map(profile.nodes.map((n) => [n.id, n]));
  profile.samples.forEach((id, i) => {
    const f = byId.get(id).callFrame;
    const key = `${f.functionName || '(이름 없음)'}:${f.lineNumber}:${f.columnNumber}`;
    self[key] = (self[key] ?? 0) + profile.timeDeltas[i];
  });
  const total = profile.timeDeltas.reduce((s, v) => s + v, 0);
  for (const [k, v] of Object.entries(self).sort((x, y) => y[1] - x[1]).slice(0, 20)) console.log(`${((v / total) * 100).toFixed(1).padStart(5)}%  ${k}`);
} finally {
  await browser.close();
  await server.close();
}

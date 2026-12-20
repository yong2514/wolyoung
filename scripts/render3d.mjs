// 3D 모형(models/)을 찍어 게임 그림으로: node scripts/render3d.mjs ["이름,이름"]  → src/sprites/<이름>.webp + sheets.json
//  모양을 바꿨을 때만 돌린다. OUT=<폴더>를 주면 게임에 넣지 않고 그 폴더에 png 미리 보기만 남긴다
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const OUT = process.env.OUT;
const DIR = 'src/sprites';
mkdirSync(DIR, { recursive: true });
const server = await createServer({ server: { port: 5190, host: '127.0.0.1', strictPort: true }, optimizeDeps: { include: ['three'] }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('오류:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.error(m.text()); });
  await page.goto('http://127.0.0.1:5190/models/index.html');
  await page.waitForFunction(() => Boolean(window.stage), null, { timeout: 60000 });
  const names = process.argv[2]?.split(',') ?? await page.evaluate(() => window.stage.names);
  const file = `${DIR}/sheets.json`;
  const sheets = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  let total = 0;
  for (const n of names) {
    const { url, ...info } = await page.evaluate((k) => window.stage.shoot(k), n);
    const buf = Buffer.from(url.split(',')[1], 'base64');
    total += buf.length;
    console.log(n, `${Math.round(buf.length / 1024)}KB`);
    if (OUT) { writeFileSync(`${OUT}/${n}.webp`, buf); continue; }
    writeFileSync(`${DIR}/${n}.webp`, buf);
    sheets[n] = info;
  }
  if (!OUT) writeFileSync(file, `${JSON.stringify(sheets, null, 1)}\n`);
  console.log(`모두 ${Math.round(total / 1024)}KB`);
} finally {
  await browser.close();
  await server.close();
}

// 3D 게임(src3d)용 모형 굽기: node scripts/bake3d.mjs ["이름,이름"] → src3d/meshes/models.bin + models.json
//  models/의 모형을 합치고 meshoptimizer로 면 수를 줄여 압축한다. 모양을 바꿨을 때만 돌린다 (이름을 주면 그것만 다시)
import { writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const DIR = 'src3d/meshes';
mkdirSync(DIR, { recursive: true });
const server = await createServer({ server: { port: 5191, host: '127.0.0.1', strictPort: true }, optimizeDeps: { include: ['three', 'meshoptimizer'] }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'chromium' });
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error('오류:', e.message));
  await page.goto('http://127.0.0.1:5191/models/bake.html');
  await page.waitForFunction(() => Boolean(window.bakery), null, { timeout: 60000 });
  const all = await page.evaluate(() => window.bakery.names);
  const names = process.argv[2]?.split(',') ?? all;
  // 예전에 구운 것을 풀어 둔다 (일부만 다시 구울 때)
  const parts = {};
  if (existsSync(`${DIR}/models.json`)) {
    const old = JSON.parse(readFileSync(`${DIR}/models.json`, 'utf8'));
    const bin = readFileSync(`${DIR}/models.bin`);
    for (const [k, frames] of Object.entries(old)) parts[k] = frames.map(({ vo, vl, io, il, ...info }) => ({ info, v: bin.subarray(vo, vo + vl), i: bin.subarray(io, io + il) }));
  }
  for (const n of names) {
    const r = await page.evaluate((k) => window.bakery.bake(k), n);
    parts[n] = r.frames.map((f) => ({ info: f.info, v: Buffer.from(f.v, 'base64'), i: Buffer.from(f.i, 'base64') }));
    console.log(n, r.log, `${Math.round(parts[n].reduce((s, f) => s + f.v.length + f.i.length, 0) / 1024)}KB`);
  }
  const chunks = [];
  let off = 0;
  const index = {};
  for (const k of all) {
    if (!parts[k]) continue;
    index[k] = parts[k].map((f) => {
      const e = { ...f.info, vo: off, vl: f.v.length, io: off + f.v.length, il: f.i.length };
      chunks.push(f.v, f.i);
      off += f.v.length + f.i.length;
      return e;
    });
  }
  writeFileSync(`${DIR}/models.bin`, Buffer.concat(chunks));
  writeFileSync(`${DIR}/models.json`, `${JSON.stringify(index)}\n`);
  console.log(`모두 ${Math.round(off / 1024)}KB`);
} finally {
  await browser.close();
  await server.close();
}

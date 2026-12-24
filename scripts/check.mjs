// npm run check: 빌드된 게임을 화면 없는 브라우저(Playwright)로 열어 점검한다.
//  1) 자동 플레이 한 판 (4배속) — 오류가 하나라도 있으면 실패. 같은 시드로 한 번 더 → 결과가 같아야 함
//     기능 시험은 LANES개씩 동시에 돌린다 (게임은 고정 걸음이라 느려져도 결과는 같다)
//  2) 성능: 다른 시험이 모두 끝난 뒤 혼자. 잡귀 150마리를 유지하며 20초 (실제 속도) — 평균 프레임 표시
//     휴대폰처럼 그래픽 장치(GPU)로, 2배 또렷한 화면에서 잰다
// SHOT=<경로>를 주면 첫 판 끝 화면을 사진으로 남긴다.
import { preview } from 'vite';
import { chromium } from 'playwright';
import { duelTest } from './check_duel.mjs';
import { dailyTest, veteranDaily } from './check_daily.mjs';
import { appTest, launchGpu } from './check_app.mjs';
import { rankTest } from './check_rank.mjs';

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}/wolyoung/2d/`;
const FPS_GOAL = 50;

const server = await preview({ preview: { port: PORT, host: '127.0.0.1', strictPort: true } });
const browser = await launchGpu(chromium); // CPU로 화면을 칠하면 노트북이 버거워 시험이 시간 초과로 실패한다
const problems = [];

// ONLY=이름조각,이름조각 을 주면 이름에 그 글자가 든 시험만 돈다 (점검이 길어 나눠 돌릴 때). 예: ONLY=저장,자동,같은
const ONLY = process.env.ONLY?.split(',').filter(Boolean);
const wanted = (name) => !ONLY || ONLY.some((p) => name.includes(p));

const LANES = 3; // 동시에 여는 게임 수
let running = 0;
const queue = [];
async function lane(fn) { // 자리가 날 때까지 기다렸다가 실행 (시간 제한은 자리를 얻은 뒤부터)
  if (running >= LANES) await new Promise((go) => queue.push(go));
  else running++;
  try { return await fn(); } finally { const next = queue.shift(); if (next) next(); else running--; }
}

const runOnce = (name, ...rest) => (wanted(name) ? lane(() => play(name, ...rest)) : Promise.resolve(null));

async function play(name, query, timeoutMs, shot, where = browser, dpr = 1) {
  const page = await where.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: dpr });
  page.setDefaultNavigationTimeout(90000); // 여러 시험이 함께 돌면 여는 데 오래 걸릴 수 있다
  const errs = [];
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errs.push('콘솔 오류: ' + m.text());
    if (m.text().startsWith('[자동점검]')) console.log(`  ${name}: ${m.text()}`);
  });
  try {
    await page.goto(BASE + query);
    await page.waitForFunction(() => window.__wolyoung && window.__wolyoung.result, null, { timeout: timeoutMs, polling: 500 });
    const r = await page.evaluate(() => window.__wolyoung.result);
    if (shot) await page.screenshot({ path: shot });
    if (r.errors) errs.push(`게임 안 오류 ${r.errors}개`);
    return r;
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0]);
    return null;
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await page.close();
  }
}

// 저장: 새로고침해도 남고, 저장 코드를 다른 브라우저(새 컨텍스트)에 넣으면 그대로 옮겨진다. 잘못된 코드는 거부.
// 첫 판을 마친 저장이면 메인 화면 → 수련·설정 화면도 오류 없이 열린다.
async function saveTest() {
  const name = '저장 코드';
  if (!wanted(name)) return;
  const errs = [];
  const open = async () => {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('콘솔 오류: ' + m.text()); });
    return { ctx, page };
  };
  const toMain = async (page) => {
    await page.goto(BASE);
    await page.waitForFunction(() => window.__wolyoung?.screen === 'main', null, { timeout: 20000 });
  };
  const A = await open();
  const B = await open();
  try {
    await A.page.goto(BASE + '?debug=1');
    await A.page.waitForFunction(() => window.__wolyoung?.ready, null, { timeout: 20000 });
    await A.page.evaluate(() => {
      const w = window.__wolyoung.save;
      const s = w.load();
      Object.assign(s, { seonok: 123, firstRunDone: true, runs: 4, attend: { n: 1, day: '9999-12-31' } }); // 출석은 이미 받은 것으로 (선옥이 안 늘게)
      s.upgrades.hp = 2;
      s.records = [{ score: 5000, date: '12.12', realm: '축기', kills: 300, sec: 200, clear: false }];
      w.write(s);
    });
    await toMain(A.page); // 새로고침
    const a = await A.page.evaluate(() => window.__wolyoung.save.load());
    if (a.seonok !== 123 || a.upgrades.hp !== 2) errs.push(`새로고침 뒤 저장이 다름 (선옥 ${a.seonok})`);
    const code = await A.page.evaluate(() => window.__wolyoung.save.code());

    await B.page.goto(BASE + '?debug=1');
    await B.page.waitForFunction(() => window.__wolyoung?.ready, null, { timeout: 20000 });
    const bad = await B.page.evaluate((c) => {
      const w = window.__wolyoung.save;
      const flip = c.slice(0, 10) + (c[10] === 'A' ? 'B' : 'A') + c.slice(11);
      return [w.put('WY2.abc.zz'), w.put(flip), w.put('<b>hi</b>')];
    }, code);
    if (bad.some(Boolean)) errs.push(`잘못된 저장 코드를 받아들임 ${bad}`);
    const ok = await B.page.evaluate((c) => window.__wolyoung.save.put(c), code);
    if (!ok) errs.push('맞는 저장 코드를 거부함');
    await toMain(B.page);
    const b = await B.page.evaluate(() => window.__wolyoung.save.load());
    if (b.seonok !== 123 || b.upgrades.hp !== 2 || b.records[0]?.score !== 5000) errs.push('다른 브라우저로 옮긴 저장이 다름');
    for (const key of ['Upgrade', 'Settings', 'Companions', 'Regions', 'Memories', 'Today', 'Achievements', 'Main']) {
      await B.page.evaluate((k) => { window.__wolyoung.game.scene.getScenes(true)[0].scene.start(k); }, key); // { }: 돌려주면 게임 전체를 옮겨 적느라 1분 넘게 멈춘다
      await B.page.waitForTimeout(400);
    }
    console.log(`  ${name}: 새로고침 유지 · 다른 브라우저로 옮기기 · 잘못된 코드 거부 · 메인/수련/설정/동료/지역/기억 화면 확인`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0]);
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await A.ctx.close();
    await B.ctx.close();
  }
}

// 무한 모드 흐름 (실제로 누르기): 클리어 → 결과 화면 「무한 모드로 계속」 → 싸우다 쓰러짐 → 무한 결과 → 「메인」
async function endlessFlowTest() {
  const name = '무한 흐름';
  const errs = [];
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  const G = (body) => page.evaluate(`(() => { const S = window.__wolyoung.game.scene.getScene('Game'); ${body} })()`);
  const until = (expr) => page.waitForFunction(`(() => { const S = window.__wolyoung?.game?.scene.getScene('Game'); return ${expr}; })()`, null, { timeout: 30000, polling: 100 });
  // 버튼은 글자로 찾는다 (눌리는 상태가 될 때까지 기다렸다가 그 자리를 누름)
  const tap = async (text) => {
    const find = `S.children.list.find((o) => o.type === 'Text' && o.text === '${text}' && o.alpha === 1)`;
    await until(`!!${find}`);
    const at = await G(`const o = ${find}; return [o.x, o.y];`);
    await page.mouse.click(at[0], at[1], { delay: 60 });
  };
  try {
    await page.goto(BASE + '?debug=1&region=2&sima=1&seed=4');
    await page.waitForFunction(() => window.__wolyoung?.ready, null, { timeout: 30000 });
    await G("S.god = true; S.step(1000 / 60); S.clear(S.player.x, S.player.y);");
    await tap('무한 모드로 계속');
    await until("S.endless && S.state === 'play' && S.clock.now - S.endless.startAt > 1500");
    const c = await G("return [S.save.clears, S.save.simaMax, S.save.records.length, S.mults.score];");
    if (c[0] !== 1 || c[1] !== 1) errs.push(`클리어 뒤 기억 조각 ${c[0]}·심마 ${c[1]} (1·1이어야 함)`);
    await G("S.god = false; S.run.revivesLeft = 0; S.run.lampsLeft = 0; S.player.hp = 0;");
    await until("S.children.list.some((o) => o.type === 'Text' && o.text === '무한 모드 끝')");
    await tap('메인');
    // 클리어로 생긴 대화(운결과 만남)가 뒤에 이어진다 → 눌러서 넘김
    for (let i = 0; i < 40 && await page.evaluate(() => window.__wolyoung.screen !== 'main'); i++) {
      await page.mouse.click(195, 700, { delay: 40 });
      await page.waitForTimeout(150);
    }
    if (await page.evaluate(() => window.__wolyoung.screen) !== 'main') errs.push('메인 화면으로 돌아가지 못함');
    console.log(`  ${name}: 클리어 → 무한 모드 → 쓰러짐 → 메인 (오류 ${errs.length})`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0]);
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await page.close();
  }
}

// 도전장: 보내고 받기 → 그 주소로 연 판이 보낸 판의 조건과 똑같이 흘러가는지 (자동 플레이 40초)
async function duelTests() {
  if (!wanted('도전장')) return;
  const code = await lane(() => duelTest(browser, BASE, '도전장', problems));
  if (!code) return;
  const opt = '?debug=1&auto=1&god=1&speed=4&autoMax=40';
  const [a, b] = await Promise.all([
    runOnce('도전장 보낸 판', `${opt}&seed=777&region=1&sima=2`, 120000),
    runOnce('도전장 받은 판', `${opt}&d=${code}`, 120000),
  ]);
  const sig = (r) => r && [r.timeSec, r.kills, r.maxEnemies, r.level, r.spells, r.region, r.sima, r.score].join('/');
  if (!a || sig(a) !== sig(b)) problems.push(`[도전장] 같은 판이 아님: ${sig(a)} ≠ ${sig(b)}`);
}

// 오늘의 도전: 처음 온 사람과 오래 한 사람의 판이 똑같이 흘러가는지 (자동 플레이 40초)
async function dailyTests() {
  if (!wanted('오늘의 도전')) return;
  const q = '?debug=1&auto=1&god=1&speed=4&autoMax=40&daily=2026-12-26';
  const [a, b] = await Promise.all([
    runOnce('오늘의 도전 새 사람', q, 120000),
    lane(() => veteranDaily(browser, BASE + q, BASE)).catch((e) => { problems.push(`[오늘의 도전] ${e.message.split('\n')[0]}`); return null; }),
    lane(() => dailyTest(browser, BASE, '오늘의 도전 흐름', problems)),
  ]);
  const sig = (r) => r && [r.timeSec, r.kills, r.maxEnemies, r.level, r.spells, r.companion, r.region, r.sima, r.rule, r.score].join('/');
  if (!a || sig(a) !== sig(b)) problems.push(`[오늘의 도전] 사람마다 판이 다름: ${sig(a)} ≠ ${sig(b)}`);
}

// 천기 8개를 하나씩 (자동 플레이 35초): 오류 없이 돌고 그 규칙이 실제로 적용되는지
async function skyTest(i) {
  const r = await runOnce(`천기 ${i}`, `?debug=1&auto=1&god=1&sky=${i}&place=2&speed=8&autoMax=35&seed=11`, 120000);
  if (r && r.rule !== i) problems.push(`[천기 ${i}] 적용된 규칙 ${r.rule}`);
}

async function sameSeedTest() {
  const [a, b] = await Promise.all([
    runOnce('자동 플레이', '?debug=1&auto=1&seed=12345', 240000, process.env.SHOT),
    runOnce('같은 시드 다시', '?debug=1&auto=1&seed=12345', 240000),
  ]);
  const sig = (r) => r && `${r.timeSec}/${r.kills}/${r.maxEnemies}/${r.level}/${r.spells}/${r.reason}`;
  if (a && b && sig(a) !== sig(b)) problems.push(`[같은 시드] 결과가 다름: ${sig(a)} ≠ ${sig(b)}`);
  // '20초 안 첫 카드'는 첫 판 각본 조건(아래에서 확인). 일반 판(무작위 이동)은 25초 안
  if (a && (a.firstCardSec === null || a.firstCardSec > 25)) problems.push(`[자동 플레이] 첫 카드 ${a.firstCardSec}초 (25초 안이어야 함)`);
}

// 한 판 끝까지 (무적): 60초 안에 축기 돌파, 장소 4곳의 대형 요괴를 모두 쓰러뜨리고 클리어해야 함
async function fullRunTest() {
  const wv = await runOnce('무적 한 판', '?debug=1&auto=1&god=1&speed=4&autoMax=900&seed=21', 420000);
  if (wv && (wv.reason !== '클리어' || wv.place !== 4)) problems.push(`[무적 한 판] 끝: ${wv.reason}, 장소 ${wv.place} (장소 4에서 클리어여야 함)`);
  if (wv && !(wv.realmSecs[0] <= 60)) problems.push(`[무적 한 판] 축기 돌파 ${wv.realmSecs[0] ?? '없음'}초 (60초 안이어야 함)`);
}

// 첫 판 각본: 첫 카드 20초 안·희귀 이상, 축기 60초 안, 봉인의 일격 → 각본 부활 → 클리어
// (무적: 무작위 자동 플레이가 중간에 쓰러지지 않게. 봉인의 일격은 무적이어도 체력을 0으로 만든다)
async function firstRunTest() {
  const fr = await runOnce('첫 판 각본', '?debug=1&auto=1&first=1&god=1&speed=4&autoMax=900', 420000);
  if (!fr) return;
  if (fr.reason !== '클리어') problems.push(`[첫 판 각본] 끝: ${fr.reason} (클리어여야 함)`);
  if (!fr.sealStruck || !fr.scriptRevived) problems.push('[첫 판 각본] 봉인의 일격·각본 부활이 일어나지 않음');
  if (!(fr.firstCardSec <= 20) || !fr.firstCardRare) problems.push(`[첫 판 각본] 첫 카드 ${fr.firstCardSec}초·희귀 ${fr.firstCardRare}`);
  if (!(fr.realmSecs[0] <= 60)) problems.push(`[첫 판 각본] 축기 돌파 ${fr.realmSecs[0] ?? '없음'}초`);
}

// 첫 판에서 가만히 서 있어도 죽지 않고 대형 요괴까지 간다
async function firstStillTest() {
  const st = await runOnce('첫 판 가만히', '?debug=1&auto=1&first=1&still=1&speed=4&autoMax=80', 300000);
  if (st && (!st.bossesSeen || st.revives > 0 || st.reason === '사망')) problems.push(`[첫 판 가만히] 대형 요괴까지 못 감 (${st.reason}, ${st.timeSec}초)`);
}

// 새 지역 2곳: 마지막 장소부터 → 그 지역의 요황을 이기고 → 무한 모드로 이어져 단계가 오르는지
async function regionTest(i, key) {
  const name = `지역 ${key}`;
  const r = await runOnce(name, `?debug=1&auto=1&god=1&fusions=1&region=${i}&sima=2&place=4&endless=1&speed=4&autoMax=300&seed=5`, 240000);
  if (!r) return;
  if (r.region !== key || r.sima !== 2) problems.push(`[${name}] 지역·심마가 다름 (${r.region}, ${r.sima})`);
  if (r.endlessSec === null || r.endlessLevel < 3) problems.push(`[${name}] 무한 모드 3단계까지 못 감 (${r.reason}, 무한 ${r.endlessSec}초)`);
}

// 동료 4명: 처음부터 함께(summon=1), 인연 10단계(지원 법술 강화·전용 카드·기운 색)로 30초 — 오류 없이 법술이 실제로 쓰여야 함
async function companionTest(comp) {
  const r = await runOnce(`동료 ${comp}`, `?debug=1&auto=1&god=1&comp=${comp}&summon=1&bond=10&speed=4&autoMax=30&seed=9`, 120000);
  if (r && (r.companion !== comp || !r.compCasts)) problems.push(`[동료 ${comp}] 동료 법술이 쓰이지 않음 (${r.companion}, ${r.compCasts})`);
}

let sharp = null; // 화면 점이 촘촘한 기기에서도 같은 시드 = 같은 판
let plain = null;
try {
  // 긴 시험부터 줄을 세우고, 짧은 시험이 빈자리를 채운다
  await Promise.all([
    fullRunTest(), firstRunTest(), regionTest(1, 'heaven'), regionTest(2, 'moon'), sameSeedTest(), firstStillTest(), duelTests(), dailyTests(),
    ...[1, 2, 3, 4, 5, 6, 7, 8].map(skyTest),
    ...['seoha', 'ungyeol', 'cheongran', 'mukjin'].map(companionTest),
    runOnce('합일 4종', '?debug=1&auto=1&god=1&fusions=1&fill=100&speed=4&autoMax=40&seed=3', 120000),
    lane(saveTest),
    wanted('순위') ? lane(() => rankTest(browser, BASE, '순위', problems)) : null,
    wanted('앱') ? lane(() => appTest(browser, BASE, '앱', problems)) : null,
    runOnce('또렷한 화면 같은 시드', '?debug=1&auto=1&seed=12345&speed=4&autoMax=40', 120000, undefined, browser, 2).then((r) => { sharp = r; }),
    runOnce('보통 화면 같은 시드', '?debug=1&auto=1&seed=12345&speed=4&autoMax=40', 120000).then((r) => { plain = r; }),
    wanted('무한 흐름') ? lane(endlessFlowTest) : null,
  ]);
  // 성능은 다른 시험이 모두 끝난 뒤 혼자
  const flow = (r) => r && [r.timeSec, r.kills, r.maxEnemies, r.level, r.spells, r.score].join('/');
  if (sharp && plain && flow(sharp) !== flow(plain)) problems.push(`[또렷한 화면] 판이 다름: ${flow(sharp)} ≠ ${flow(plain)}`);
  let perf = null;
  if (wanted('성능 150마리')) {
    const gpu = await launchGpu(chromium);
    const page = await gpu.newPage();
    const card = await page.evaluate(() => { const gl = document.createElement('canvas').getContext('webgl'); return gl ? gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) : '없음'; });
    await page.close();
    console.log(`  그래픽 장치: ${card}`);
    perf = await runOnce('성능 150마리', '?debug=1&auto=1&god=1&fill=150&speed=1&autoMax=20&seed=7', 90000, undefined, gpu, 2);
    await gpu.close();
  }
  if (perf && perf.avgFps < FPS_GOAL) problems.push(`[성능 150마리] 평균 프레임 ${perf.avgFps} (목표 ${FPS_GOAL} 이상)`);
} finally {
  await browser.close();
  await server.close();
}

if (problems.length) {
  console.error('[점검 실패]\n' + problems.join('\n'));
  process.exit(1);
}
console.log('[점검 통과] 오류 0');

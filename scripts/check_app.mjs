// 9a 점검: 또렷한 화면(화면 점이 촘촘한 휴대폰) · 배경음 · 홈 화면 앱(PWA, 인터넷 없이 열기) · 안내 창 · 첫 로딩 크기. check.mjs가 부른다
import { readFileSync, readdirSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const SHOTS = process.env.SHOTS;
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

async function open(browser, errs, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, ...opts });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90000);
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('The AudioContext encountered an error from the audio device')) errs.push('콘솔 오류: ' + m.text()); }); // 소리 장치가 바쁜 것은 게임 잘못이 아니다
  const until = (expr) => page.waitForFunction(`(() => { const w = window.__wolyoung; const S = w?.game?.scene.getScene('Game'); return ${expr}; })()`, null, { timeout: 30000, polling: 50 });
  const G = (body) => page.evaluate(`(() => { const w = window.__wolyoung; const S = w.game.scene.getScene('Game'); ${body} })()`);
  const has = (text) => `w.game.scene.getScenes(true).reverse().flatMap((s) => s.children.list).find((o) => o.type === 'Text' && o.text === '${text}' && o.alpha === 1)`;
  return {
    ctx, page, until, G, has,
    shot: async (f) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/${f}.png` }); } },
    tap: async (text) => {
      await until(`!!${has(text)}`);
      const at = await G(`const o = ${has(text)}; return [o.x, o.y];`);
      await page.mouse.click(at[0], at[1], { delay: 60 });
    },
    seed: async (BASE, patch) => { // 저장을 미리 만들어 두기
      await page.goto(`${BASE}?debug=1`);
      await until('w?.ready');
      await page.evaluate((p) => { const w = window.__wolyoung.save; w.write(Object.assign(w.load(), { firstRunDone: true, runs: 9, attend: { n: 1, day: '9999-12-31' } }, p)); }, patch);
    },
  };
}

export async function appTest(browser, BASE, name, problems) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const A = await open(browser, errs, { deviceScaleFactor: 3, hasTouch: true });
  const I = await open(browser, errs, { userAgent: IPHONE });
  try {
    // 첫 로딩 크기 (압축): 화면 + 코드 + 첫 판에 쓰는 3D 그림 + 작은 아이콘
    const js = readdirSync('dist/assets').filter((f) => !/^(ungyeol|cheongran|mukjin|game3d|jolt-physics|recast-navigation|models)-/.test(f) && !f.startsWith('jolt-physics.') && !f.startsWith('recast-navigation.')).map((f) => gzipSync(readFileSync(`dist/assets/${f}`)).length);
    const kb = (gzipSync(readFileSync('dist/index.html')).length + js.reduce((a, n) => a + n, 0) + readFileSync('dist/icon-192.png').length) / 1024;
    need(kb < 2048, `첫 로딩 ${Math.round(kb)}KB (2MB 이하여야 함)`);

    // 첫 클리어 뒤 홈 화면 안내는 한 번만
    await A.seed(BASE, { clears: 1, ach: ['firstSeal'] });
    await A.page.goto(BASE);
    await A.until("w?.screen === 'main'");
    await A.until(`!!${A.has('닫기')}`);
    await A.shot('app_guide');
    await A.tap('닫기');
    await A.page.reload();
    await A.until("w?.screen === 'main'");
    await A.page.waitForTimeout(300);
    need(await A.G(`return !${A.has('닫기')};`), '홈 화면 안내가 또 나옴');
    const size = await A.G('return [w.game.canvas.width, w.game.canvas.height];');
    need(size.join() === '780,1688', `캔버스 크기 ${size} (780,1688이어야 함)`);
    await A.shot('app_main');

    // 배경음: 메뉴 → 싸움 → 대형 요괴, 설정에서 끄기
    await A.tap('설정');
    await A.until("w.screen === 'settings' && w.music.mode === 'menu' && w.music.notes > 3");
    await A.shot('app_settings');
    await A.tap('배경음 켜짐');
    await A.until(A.has('배경음 꺼짐'));
    const n0 = await A.G('return w.music.notes;');
    await A.page.waitForTimeout(900);
    need(await A.G('return w.music.notes;') === n0, '배경음을 껐는데 계속 나옴');
    await A.tap('배경음 꺼짐');
    await A.tap('메인으로');
    await A.tap('시작');
    await A.until("S?.state === 'play' && S.clock.now > 300 && w.music.mode === 'battle' && w.music.notes > " + n0);

    // 또렷한 화면에서도 손가락만큼 (기준 화면 좌표로) 움직이고, 주인공은 화면 가운데에 있다
    await A.G('S.god = true; S.enemies.cap = 0;');
    const p0 = await A.G('return [S.player.x, S.player.y, BALANCE_RATIO()]; function BALANCE_RATIO() { return S.joystick.cfg.ratio; }');
    await A.page.mouse.move(200, 560);
    await A.page.mouse.down();
    await A.page.mouse.move(240, 600, { steps: 8 });
    await A.page.waitForTimeout(500);
    const p1 = await A.G('return [S.player.x, S.player.y];');
    await A.page.mouse.up();
    for (const i of [0, 1]) need(Math.abs(p1[i] - p0[i] - 40 * p0[2]) < 3, `손가락 40만큼인데 주인공이 ${p1[i] - p0[i]} 움직임`);
    await A.page.waitForTimeout(100);
    const eye = await A.G('const c = S.cameras.main; return [(S.player.x - c.scrollX), (S.player.y - c.scrollY)];');
    need(Math.abs(eye[0] - 195) < 2 && Math.abs(eye[1] - 422) < 2, `주인공이 화면 가운데가 아님 ${eye}`);
    // 벽 모서리로 가면 카메라가 벽에서 멈춘다
    await A.G('S.player.x = S.arena.x1; S.player.y = S.arena.y1;');
    await A.page.waitForTimeout(150);
    const edge = await A.G('const c = S.cameras.main; return [S.arena.x1 - c.scrollX, S.arena.y1 - c.scrollY];');
    need(Math.abs(edge[0] - 390) < 2 && Math.abs(edge[1] - 844) < 2, `카메라가 벽에서 멈추지 않음 ${edge}`);
    await A.G('S.player.x = 0; S.player.y = 0; S.enemies.cap = 60; S.enemies.fill(40, S.clock.now); S.effects.number(40, -40, 1234); S.effects.number(-60, 60, 57, "#ff6b4a");');
    await A.shot('app_play');
    await A.G('S.arena.placeStart = -1e6;'); // 1분이 지난 것으로 → 대형 요괴
    await A.until("w.music.mode === 'boss'");
    await A.shot('app_boss');

    // 홈 화면 앱: 설정 파일이 맞고, 인터넷이 끊겨도 열린다 (도전장 값은 담지 않는다)
    const cdp = await A.ctx.newCDPSession(A.page);
    const man = await cdp.send('Page.getAppManifest');
    const m = JSON.parse(man.data || '{}');
    need(!man.errors.length && m.display === 'fullscreen' && m.orientation === 'portrait' && m.icons.length === 3, `앱 설정 파일이 이상함 ${JSON.stringify(man.errors)}`);
    const bad = (await cdp.send('Page.getInstallabilityErrors')).installabilityErrors.filter((e) => e.errorId !== 'in-incognito');
    need(!bad.length, `홈 화면에 추가할 수 없음 ${JSON.stringify(bad)}`);
    await A.page.goto(`${BASE}?x=1`);
    await A.page.evaluate(() => navigator.serviceWorker.ready.then(() => null));
    await A.page.waitForFunction(async () => (await (await caches.open('wolyoung-1')).keys()).filter((k) => k.url.endsWith('.webp')).length === 18, null, { timeout: 20000 });
    const urls = await A.page.evaluate(async () => (await (await caches.open('wolyoung-1')).keys()).map((k) => k.url));
    need(!urls.some((u) => u.includes('?')), `주소 뒤의 값이 저장됨 ${urls}`);
    await A.ctx.setOffline(true);
    await A.page.goto(BASE);
    await A.until("w?.screen === 'main'");
    await A.ctx.setOffline(false);

    // 아이폰: 앱의 기록이 따로라서 저장 코드 안내가 함께 나온다
    await I.seed(BASE, { clears: 1, ach: ['firstSeal'] });
    await I.page.goto(BASE);
    await I.until(`!!${I.has('저장 코드 복사')}`);
    await I.shot('app_ios');
    console.log(`  ${name}: 또렷한 화면 · 손가락 이동 · 배경음 3곡 · 인터넷 없이 열기 · 안내 한 번 · 첫 로딩 ${Math.round(kb)}KB (오류 ${errs.length})`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0] + ' @' + (e.stack.match(/check_app\.mjs:(\d+)/g) ?? []).join(' '));
    if (SHOTS) await A.page.screenshot({ path: `${SHOTS}/fail_app.png` }).catch(() => {});
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await A.ctx.close();
    await I.ctx.close();
  }
}

/** 성능: 휴대폰처럼 그래픽 장치로, 2배 또렷한 화면에서 잰다 (그래픽 장치가 없으면 CPU가 칠해서 훨씬 느리게 나온다) */
export async function launchGpu(chromium) {
  return chromium.launch({ channel: 'chromium', args: [...(process.platform === 'win32' ? ['--use-angle=d3d11'] : []), '--enable-gpu', '--ignore-gpu-blocklist'] });
}

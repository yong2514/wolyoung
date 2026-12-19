// 공유·도전장 점검: 휴대폰 두 대(따로 된 브라우저 저장)로 보내고 받는다. check.mjs가 부른다.
//  SHOTS=<폴더>를 주면 화면 사진을 남긴다
const SHOTS = process.env.SHOTS;

async function phone(browser, errs, share) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  // 화면 없는 브라우저에는 공유 창이 없다 → 공유되는 휴대폰 흉내 (무엇을 보냈는지 적어 둠)
  await ctx.addInitScript((on) => {
    window.sent = [];
    const set = (k, v) => Object.defineProperty(navigator, k, { value: v, configurable: true });
    set('share', on ? (d) => { window.sent.push({ text: d.text, url: d.url, files: (d.files ?? []).map((f) => [f.type, f.size]) }); return Promise.resolve(); } : undefined);
    set('canShare', on ? () => true : undefined);
  }, share);
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90000); // 다른 시험과 함께 돌면 여는 데 오래 걸릴 수 있다
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().startsWith('The AudioContext encountered an error from the audio device')) errs.push('콘솔 오류: ' + m.text()); }); // 소리 장치가 바쁜 것은 게임 잘못이 아니다
  const until = (expr) => page.waitForFunction(`(() => { const w = window.__wolyoung; const S = w?.game?.scene.getScene('Game'); return ${expr}; })()`, null, { timeout: 30000, polling: 50 });
  const G = (body) => page.evaluate(`(() => { const w = window.__wolyoung; const S = w.game.scene.getScene('Game'); ${body} })()`);
  return {
    ctx, page, until, G,
    open: async (url) => { await page.goto(url); await until('w?.ready || w?.screen'); },
    shot: async (f) => { if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/${f}.png` }); } },
    tap: async (text) => { // 글자로 버튼을 찾아 실제로 누른다
      const find = `w.game.scene.getScenes(true).reverse().flatMap((s) => s.children.list).find((o) => o.type === 'Text' && o.text === '${text}' && o.alpha === 1)`;
      await until(`!!${find}`);
      const at = await G(`const o = ${find}; return [o.x, o.y];`);
      await page.mouse.click(at[0], at[1], { delay: 60 });
    },
    die: () => G('S.god = false; S.run.revivesLeft = 0; S.run.lampsLeft = 0; S.player.invulnUntil = 0; S.player.hp = 0;'),
  };
}

/** 돌려주는 값: 보낸 도전장 코드 (check.mjs가 같은 판인지 한 번 더 확인) */
export async function duelTest(browser, BASE, name, problems) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const A = await phone(browser, errs, true);
  const B = await phone(browser, errs, false);
  let code = null;
  try {
    // 보내는 폰: 천계 폐허·심마 2로 한 판 → 이름은 처음 한 번만 → 기록 카드 → 도전장
    await A.open(`${BASE}?debug=1`);
    await A.page.evaluate(() => {
      const w = window.__wolyoung.save;
      w.write(Object.assign(w.load(), { firstRunDone: true, runs: 9, clears: 12, region: 1, sima: 2, simaMax: 3, installSeen: true }));
    });
    await A.open(`${BASE}?seed=777`);
    await A.tap('시작');
    await A.until("S?.state === 'play' && S.clock.now > 300");
    await A.G('S.stats.kills = 321;');
    await A.die();
    await A.tap('기록 카드');
    await A.page.fill('#nickname input', '<b>x');
    await A.page.click('#nickname button[type=submit]');
    need(await A.page.locator('#nickname').count() === 1, '잘못된 닉네임(<b>x)을 받아들임');
    await A.page.fill('#nickname input', '달빛 ');
    await A.page.click('#nickname button[type=submit]');
    await A.tap('보내기');
    await A.until('window.sent.length === 1');
    const file = (await A.page.evaluate(() => window.sent[0])).files[0];
    need(file?.[0] === 'image/png' && file[1] > 50000, `기록 카드 그림이 이상함 ${file}`);
    await A.shot('duel_card');
    if (SHOTS) await A.page.evaluate(() => window.__wolyoung.game.textures.get('recordCard').getSourceImage().toDataURL()).then(async (u) => (await import('node:fs')).writeFileSync(`${SHOTS}/card_full.png`, Buffer.from(u.split(',')[1], 'base64')));
    await A.tap('닫기');
    await A.shot('duel_result');
    await A.tap('친구에게 도전장');
    await A.tap('보내기'); // 이름을 다시 묻지 않아야 여기까지 온다
    await A.until('window.sent.length === 2');
    await A.shot('duel_send');
    const url = (await A.page.evaluate(() => window.sent[1])).url;
    const sender = await A.G("return { score: S.stats.score, seed: S.seed, region: S.region.key, sima: S.sima, diff: S.difficulty, comp: S.companion.key };");
    code = new URL(url).searchParams.get('d');

    // 받는 폰 (처음 온 사람): 바로 같은 조건의 판 → 넘으면 혼등 1개, 두 번째는 없음
    await B.open(url);
    await B.until("S?.state === 'play' && S.duel");
    await B.shot('duel_open');
    const got = await B.G("return { score: S.duel.score, seed: S.seed, region: S.region.key, sima: S.sima, diff: S.difficulty, comp: S.companion.key };");
    need(JSON.stringify(got) === JSON.stringify(sender), `받은 판이 다름 ${JSON.stringify(got)} ≠ ${JSON.stringify(sender)}`);
    need(await B.G("return S.duel.nick === '달빛' && !S.scripted && !S.duel.beaten;"), '도전장 시작 상태가 다름');
    const lamps = () => B.page.evaluate(() => window.__wolyoung.save.load().lamps);
    await B.G('S.stats.kills = 5000;');
    await B.until('S.duel.beaten');
    need(await lamps() === 1, `친구 기록을 넘었는데 혼등 ${await lamps()}개`);
    await B.shot('duel_beaten');
    await B.page.evaluate(() => { const w = window.__wolyoung.save; const s = w.load(); s.lamps = 0; w.write(s); });
    await B.G('S.save.lamps = 0;');
    await B.die();
    await B.tap('다시 도전'); // 같은 도전장으로 다시
    await B.until("S.state === 'play' && S.duel && !S.duel.beaten");
    await B.G('S.stats.kills = 5000;');
    await B.until('S.duel.beaten');
    need(await lamps() === 0, '같은 도전장으로 혼등을 두 번 받음');
    await B.die();
    await B.tap('기록 카드'); // 공유가 안 되는 기기: 그림 저장
    await B.page.fill('#nickname input', '친구2');
    await B.page.click('#nickname button[type=submit]');
    const [down] = await Promise.all([B.page.waitForEvent('download', { timeout: 15000 }), B.tap('그림 저장')]);
    need(down.suggestedFilename().endsWith('.png'), '그림 저장 이름이 이상함');
    await B.tap('닫기');
    await B.tap('메인');
    await B.until("w.screen === 'main'");
    need(!B.page.url().includes('d='), '메인으로 나와도 주소에 도전장이 남음');

    // 보낸 사람이 자기 도전장을 이겨도 혼등 없음
    await A.open(url);
    await A.until("S?.state === 'play' && S.duel");
    await A.G('S.stats.kills = 5000;');
    await A.until('S.duel.beaten');
    need(await A.page.evaluate(() => window.__wolyoung.save.load().lamps) === 0, '내가 만든 도전장으로 혼등을 받음');

    // 점수를 고친 주소·엉뚱한 주소: 기록 없이 일반 판
    const p = code.split('.');
    const bad = [[...p.slice(0, 2), '1', ...p.slice(3)].join('.'), `${code}0`, '<img src=x>', '', '1.1.1'];
    for (const d of bad) {
      await B.open(`${BASE}?d=${encodeURIComponent(d)}`);
      await B.until("S?.state === 'play'");
      need(await B.G('return S.duel === null;'), `고친 주소를 받아들임 ${d}`);
    }
    await B.shot('duel_bad');
    // 7단계 때 만든 예전 주소(1로 시작, 천기 없음)도 열린다
    await B.open(`${BASE}?d=1.7Jib7Lmc6rWs.3c1.2.1.0.0.3.go4x.07fnrkq02e3t78`);
    await B.until("S?.state === 'play' && S.duel");
    need(await B.G("return S.duel.nick === '옛친구' && S.duel.score === 4321 && S.seed === 777777 && S.ruleIndex === 0;"), '예전 도전장 주소가 다르게 열림');
    console.log(`  ${name}: 기록 카드 ${Math.round(file[1] / 1024)}KB · 보내기 · 같은 판 · 혼등 한 번만 · 고친 주소 ${bad.length}개 거부 (오류 ${errs.length})`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0] + ' @' + (e.stack.match(/check_duel\.mjs:(\d+)/g) ?? []).join(' '));
    if (SHOTS) { await A.page.screenshot({ path: `${SHOTS}/failA.png` }); await B.page.screenshot({ path: `${SHOTS}/failB.png` }); }
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await A.ctx.close();
    await B.ctx.close();
  }
  return code;
}

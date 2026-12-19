// 임무·출석·오늘의 도전·천기·업적 점검 (기획서 8단계). check.mjs가 부른다. 날짜는 브라우저 안의 시계만 바꿔 흉내 낸다
//  SHOTS=<폴더>를 주면 화면 사진을 남긴다
const SHOTS = process.env.SHOTS;

async function openPhone(browser, errs) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  // 날짜 바꾸기: localStorage.testNow(그 시각의 ms)부터 시간이 흐른다
  await ctx.addInitScript(() => {
    const Real = Date;
    const start = Real.now();
    const base = () => Number(localStorage.getItem('testNow') ?? start);
    const now = () => base() + (Real.now() - start);
    window.Date = class extends Real {
      constructor(...a) { if (a.length) super(...a); else super(now()); }
      static now() { return now(); }
    };
  });
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90000); // 다른 시험과 함께 돌면 여는 데 오래 걸릴 수 있다
  page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('콘솔 오류: ' + m.text()); });
  return { ctx, page };
}

export async function dailyTest(browser, BASE, name, problems) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const { ctx, page } = await openPhone(browser, errs);
  const until = (expr) => page.waitForFunction(`(() => { const w = window.__wolyoung; const S = w?.game?.scene.getScene('Game'); return ${expr}; })()`, null, { timeout: 30000, polling: 50 });
  const G = (body) => page.evaluate(`(() => { const w = window.__wolyoung; const S = w.game.scene.getScene('Game'); ${body} })()`);
  const save = () => page.evaluate(() => window.__wolyoung.save.load());
  const shot = async (f) => { if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/${f}.png` }); } };
  const tap = async (text) => {
    const find = `w.game.scene.getScenes(true).reverse().flatMap((s) => s.children.list).find((o) => o.type === 'Text' && o.text === '${text}' && o.alpha === 1)`;
    await until(`!!${find}`);
    const at = await G(`const o = ${find}; return [o.x, o.y];`);
    await page.mouse.click(at[0], at[1], { delay: 60 });
  };
  const openAt = async (y, mo, d, h, mi) => { // 이 날짜·시각에 게임을 연다 → 메인 화면
    await page.evaluate((a) => localStorage.setItem('testNow', String(new Date(...a).getTime())), [y, mo - 1, d, h, mi]);
    await page.goto(BASE);
    await until("w?.screen === 'main'");
  };
  try {
    await page.goto(`${BASE}?debug=1`);
    await until('w?.ready');
    await page.evaluate(() => { const w = window.__wolyoung.save; w.write(Object.assign(w.load(), { firstRunDone: true, runs: 9 })); });

    // 출석: 하루 한 번, 새벽 4시에 바뀌고, 건너뛰어도 이어진다
    const days = [[[2026, 12, 21, 12, 0], 1], [[2026, 12, 21, 23, 0], 1], [[2026, 12, 22, 3, 55], 1], [[2026, 12, 22, 4, 5], 2], [[2026, 12, 26, 9, 0], 3]];
    for (const [t, n] of days) {
      await openAt(...t);
      const s = await save();
      need(s.attend.n === n, `${t.join('-')} 출석 ${s.attend.n}일 (${n}이어야 함)`);
      if (n !== 1 || t[2] === 21 && t[3] === 12) need(await G("return w.game.scene.getScene('Main').children.list.some((o) => o.type === 'Text' && o.text.startsWith('출석 '));"), `${t.join('-')} 출석 알림이 없음`);
      if (n === 3) await shot('daily_main'); // 출석 알림이 떠 있는 동안
      if (n === 1) need(s.seonok === 20, `첫날 선옥 ${s.seonok} (20이어야 함)`);
    }
    let s = await save();
    need(s.seonok === 50 && s.lamps === 1, `3일째 선옥 ${s.seonok}·혼등 ${s.lamps} (50·1이어야 함)`);

    // 오늘의 도전: 정해진 동료·법술, 수련 없이. 끝내면 보상 (하루 한 번)
    await page.evaluate(() => { const w = window.__wolyoung.save; const v = w.load(); v.lamps = 0; v.upgrades.hp = 5; w.write(v); });
    await tap('오늘');
    await until("w.screen === 'today'");
    await shot('daily_today');
    await tap('도전하기');
    await until("S?.state === 'play' && S.daily");
    need(await G("return S.daily.day === '2026-12-26' && S.book.order.join() === S.daily.spells.join() && S.companion.key === S.daily.comp && S.player.maxHp === 100;"), '오늘의 도전 조건이 다름 (법술·동료·수련)');
    await shot('daily_play');
    const before = (await save()).seonok;
    const finish = `S.god = false; Object.assign(S.stats, { kills: 600, elites: 9, chests: 6, summons: 5, cardPicks: { lotus: 50 } });
      S.arena.index = 3; S.realm.index = 4; S.clock.now = 600000; S.run.revivesLeft = 0; S.run.lampsLeft = 0; S.player.invulnUntil = 0; S.player.hp = 0;`;
    await G(finish);
    await until("w.save.load().daily.played");
    s = await save();
    need(s.daily.bonus && s.daily.best > 0 && s.lamps === 1, `임무 3개·도전 보상이 다름 (${JSON.stringify(s.daily)}, 혼등 ${s.lamps})`);
    need(['geumdan', 'hwasin', 'kills500', 'chests5'].every((k) => s.ach.includes(k)) && !s.ach.includes('firstSeal'), `업적이 다름 ${s.ach}`);
    need(s.seonok >= before + 60 + 30 + 130, `보상 선옥이 모자람 ${s.seonok - before}`);
    await until("S.children.list.some((o) => o.type === 'Text' && o.text === '다시 도전')");
    await shot('daily_result');
    await tap('다시 도전'); // 다시 해도 오늘의 도전, 보상은 한 번만
    await until("S.state === 'play' && S.daily && S.clock.now < 5000");
    const mid = (await save()).seonok;
    await G('S.god = false; S.run.revivesLeft = 0; S.run.lampsLeft = 0; S.player.invulnUntil = 0; S.player.hp = 0;');
    await until(`w.save.load().stats.runs === 2`);
    s = await save();
    need(s.seonok - mid < 10 && s.lamps === 1, `같은 날 보상을 또 받음 (선옥 +${s.seonok - mid})`);
    await tap('메인');
    for (let i = 0; i < 40 && await page.evaluate(() => window.__wolyoung.screen !== 'main'); i++) { // 인연 대화가 있으면 넘기기
      await page.mouse.click(195, 650, { delay: 40 });
      await page.waitForTimeout(120);
    }

    // 천기: 켜면 일반 판에 적용, 다음 주가 되면 저절로 꺼진다
    await openAt(2026, 12, 26, 10, 0);
    await tap('오늘');
    await tap('천기 켜기');
    await tap('천기 켜짐 (누르면 끄기)'); // 껐다가
    await tap('천기 켜기'); // 다시 켜기
    await until("w.save.load().skyWeek > 0");
    await tap('업적');
    await until("w.screen === 'achievements'");
    await shot('daily_ach');
    await tap('돌아가기');
    await tap('메인으로');
    await tap('시작');
    await until("S?.state === 'play' && S.clock.now < 5000");
    const rule = await G('return S.ruleIndex;');
    need(rule >= 1 && rule <= 8 && await G('return !S.daily && S.rule.name.length > 0;'), `천기가 적용되지 않음 (${rule})`);
    await openAt(2026, 12, 28, 10, 0); // 월요일
    await tap('시작');
    await until("S?.state === 'play' && S.clock.now < 5000");
    need(await G('return S.ruleIndex;') === 0, '주가 바뀌었는데 천기가 켜져 있음');
    console.log(`  ${name}: 출석(새벽 4시·건너뛰기) · 임무 3개 · 오늘의 도전 · 천기 켜고 끄기 · 업적 (오류 ${errs.length})`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0]);
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/fail_daily.png` });
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await ctx.close();
  }
}

/** 수련·지역을 잔뜩 올린 저장으로 오늘의 도전을 자동 플레이 → 결과 (처음 온 사람의 판과 같아야 한다) */
export async function veteranDaily(browser, url, BASE) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  try {
    await page.goto(`${BASE}?debug=1`);
    await page.waitForFunction(() => window.__wolyoung?.ready, null, { timeout: 30000 });
    await page.evaluate(() => {
      const w = window.__wolyoung.save;
      w.write(Object.assign(w.load(), {
        firstRunDone: true, runs: 50, clears: 25, region: 2, sima: 3, simaMax: 5, companion: 'mukjin', lamps: 2,
        bonds: { seoha: 9, ungyeol: 9, cheongran: 9, mukjin: 9 }, upgrades: { hp: 9, atk: 9, magnet: 5, start: 3, duration: 5 },
      }));
    });
    await page.goto(url);
    await page.waitForFunction(() => window.__wolyoung?.result, null, { timeout: 120000, polling: 300 });
    return await page.evaluate(() => window.__wolyoung.result);
  } finally { await ctx.close(); }
}

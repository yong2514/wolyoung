// 주간 순위·광고 부활 점검 (10단계). check.mjs가 부른다.
//  서버는 실제 SQL(supabase/ranking.sql)을 메모리 안의 진짜 Postgres(pglite)에 넣고, 브라우저의 요청을 공개 키 권한(anon)으로 그대로 실행해 흉내 낸다
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { BALANCE } from '../src/config/balance.js';

const SHOTS = process.env.SHOTS;
const URL_ = 'https://rank.test';
export const COLS = ['nick', 'score', 'realm', 'kills', 'sec', 'clear', 'sima'];

/** 게임의 점수 공식 (systems/score.js와 같은 값들) */
const scoreOf = (r) => {
  const S = BALANCE.score;
  return Math.round((r.kills + r.sec * S.perSecond + S.realmBonus[r.realm] + (r.clear ? S.clearBonus : 0)) * (1 + BALANCE.sima.score * r.sima));
};
const run = (o) => { const r = { nick: '달토끼', realm: 4, kills: 900, sec: 300, clear: true, sima: 0, ...o }; return { ...r, score: o.score ?? scoreOf(r) }; };

export async function server() {
  const db = new PGlite();
  await db.exec('create role anon; create role authenticated;');
  const sql = readFileSync('supabase/ranking.sql', 'utf8');
  await db.exec(sql);
  await db.exec(sql); // 두 번 실행해도 괜찮아야 한다
  const asAnon = (q, args) => db.transaction(async (t) => { await t.exec('set local role anon'); return (await t.query(q, args)).rows; });
  const add = (r, extra = {}) => { const o = { ...r, ...extra }; const k = Object.keys(o); return asAnon(`insert into public.scores (${k.join(',')}) values (${k.map((_, i) => `$${i + 1}`).join(',')})`, Object.values(o)); };
  return { db, asAnon, add };
}

/** 서버 규칙: 맞는 기록만 받고, 공개 키로는 추가와 조회만 */
async function rules(S, need) {
  const refused = async (what, fn) => { let ok = false; try { await fn(); } catch { ok = true; } need(ok, `서버가 막지 않음: ${what}`); };
  for (let sima = 0; sima <= 10; sima++) for (const realm of [0, 2, 4]) await S.add(run({ nick: `시험${sima}`, sima, realm, kills: 777 + sima * 13, clear: realm === 4 })).catch((e) => need(false, `맞는 점수를 거부함 (심마 ${sima}, 경지 ${realm}): ${e.message}`));
  const bad = {
    '부풀린 점수': { score: 999999 }, '너무 많이 잡음': { kills: 90000 }, '1분 만에 봉인': { sec: 60 }, '없는 심마': { sima: 11 }, '없는 경지': { realm: 4, sec: 10, clear: false },
    '이름에 태그': { nick: '<b>x</b>' }, '긴 이름': { nick: '가나다라마바사아자' }, '빈 이름': { nick: '' },
  };
  for (const [k, o] of Object.entries(bad)) await refused(k, () => S.add(run(o)));
  await refused('주를 직접 정하기', () => S.add(run({}), { week: 1 }));
  await refused('고치기', () => S.asAnon('update public.scores set score = 1'));
  await refused('지우기', () => S.asAnon('delete from public.scores'));
  await refused('올린 시각 보기', () => S.asAnon('select created_at from public.scores'));
  await S.db.exec("insert into public.scores (nick, score, realm, kills, sec, clear, sima) select '많이', 11, 0, 1, 1, false, 0 from generate_series(1, 80)");
  await refused('1분에 120개 넘게', async () => { for (let i = 0; i < 20; i++) await S.add(run({ nick: '폭주' })); });
  await S.db.exec('delete from public.scores');
  // 주 번호가 게임과 같은지: 월요일 새벽 4시(한국)에 바뀐다
  const week = async (t) => (await S.db.query(`select (((((timestamptz '${t}') at time zone 'Asia/Seoul') - interval '4 hours')::date - date '1970-01-01') + 3) / 7 as w`)).rows[0].w;
  const game = (day) => Math.floor((Math.floor(Date.parse(day) / 86400000) + 3) / 7);
  need(await week('2026-12-21 03:59+09') === game('2026-12-20') && await week('2026-12-21 04:01+09') === game('2026-12-21'), '서버와 게임의 주 번호가 다름');
  need(game('2026-12-21') === game('2026-12-20') + 1, '월요일에 주가 바뀌지 않음');
}

export async function rankTest(browser, BASE, name, problems) {
  const errs = [];
  const need = (ok, msg) => { if (!ok) errs.push(msg); };
  const S = await server();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    await rules(S, need);
    for (const [nick, kills] of [['별지기', 1500], ['은하수', 700], ['별지기', 400]]) await S.add(run({ nick, kills }));

    let down = false; // 서버가 멈춘 것처럼
    await ctx.route(`${URL_}/**`, async (route) => {
      const q = route.request();
      const u = new URL(q.url());
      const send = (status, body) => route.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, contentType: 'application/json', body: body === undefined ? '' : JSON.stringify(body) });
      if (q.method() === 'OPTIONS') return send(204);
      if (down) return route.abort();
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
      } catch (e) { return send(400, { message: e.message }); }
    });
    await ctx.addInitScript((url) => { window.__wolyoungOnline = { ranking: { url, key: 'sb_publishable_test', timeoutMs: 3000, rows: 20 }, ad: () => Promise.resolve(window.adResult) }; }, URL_);
    const page = await ctx.newPage();
    page.setDefaultNavigationTimeout(90000);
    page.on('pageerror', (e) => errs.push('페이지 오류: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !(down && m.text().includes('ERR_FAILED'))) errs.push('콘솔 오류: ' + m.text()); });
    const until = (expr) => page.waitForFunction(`(() => { const w = window.__wolyoung; const S = w?.game?.scene.getScene('Game'); const T = (t) => w.game.scene.getScenes(true).reverse().flatMap((s) => s.children.list).find((o) => o.type === 'Text' && o.text.includes(t) && o.alpha === 1); return ${expr}; })()`, null, { timeout: 30000, polling: 50 });
    const G = (body) => page.evaluate(`(() => { const w = window.__wolyoung; const S = w.game.scene.getScene('Game'); ${body} })()`);
    const tap = async (text) => {
      await until(`!!T('${text}')`);
      const at = await G(`const o = w.game.scene.getScenes(true).reverse().flatMap((s) => s.children.list).find((x) => x.type === 'Text' && x.text.includes('${text}') && x.alpha === 1); return [o.x, o.y];`);
      await page.mouse.click(at[0], at[1], { delay: 60 });
    };
    const leaveRank = async () => { await tap('메인으로'); await until("w.screen === 'main' && !w.game.scene.isActive('Rank')"); }; // 순위 화면의 '새로 시작해요'를 「시작」으로 누르지 않게
    const shot = async (f) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${f}.png` }); } };
    const rows = async () => (await S.db.query('select nick, score from public.scores order by id')).rows;

    await page.goto(`${BASE}?debug=1`);
    await until('w?.ready');
    await page.evaluate(() => { const w = window.__wolyoung.save; w.write(Object.assign(w.load(), { firstRunDone: true, runs: 9, attend: { n: 1, day: '9999-12-31' }, installSeen: true,
      clears: 40, met: ['seoha', 'ungyeol', 'cheongran', 'mukjin'], bonds: { seoha: 10, ungyeol: 10, cheongran: 10, mukjin: 10 } })); }); // 인연·지역을 다 본 저장 → 판 사이에 대화 장면이 끼지 않는다
    await page.goto(BASE);
    await until("w?.screen === 'main'");
    await shot('rank_main');
    await tap('순위');
    await until("w.screen === 'rank' && T('별지기') && T('은하수')");
    need(await G("return w.game.scene.getScene('Rank').children.list.filter((o) => o.text === '별지기').length === 1;"), '같은 이름이 두 번 나옴');
    await leaveRank();

    // 올리기 전의 판은 서버에 보내지 않는다
    const before = (await rows()).length;
    const finish = async (ms, kills) => {
      await tap('시작');
      await until("S?.state === 'play' && S.clock.now > 100");
      await G(`S.god = true; S.clock.now = ${ms}; S.stats.kills = ${kills}; S.clear(S.player.x, S.player.y);`);
      await until("T('다시 도전')");
      await page.waitForTimeout(500);
    };
    const toMain = async () => { // 새 동료와 만나는 대화가 있으면 넘긴다
      await tap('메인');
      for (let i = 0; i < 60 && await page.evaluate(() => window.__wolyoung.screen !== 'main'); i++) { await page.mouse.click(195, 700, { delay: 40 }); await page.waitForTimeout(120); }
    };
    await G("w.screen = '';");
    await finish(300000, 1000);
    need((await rows()).length === before, '올리기로 하지 않았는데 기록을 보냄');
    await toMain();
    await tap('순위');
    await tap('내 기록 올리기');
    await page.fill('#nickname input', '달토끼');
    await page.click('#nickname button[type=submit]');
    await until("w.screen === 'rank' && T('이번 주 3위')");
    await shot('rank_list');
    need((await rows()).at(-1).nick === '달토끼', '기록이 올라가지 않음');

    // 그 뒤로는 저절로. 더 낮은 기록은 보내지 않는다
    await leaveRank();
    await G("w.screen = '';");
    const n1 = (await rows()).length;
    await finish(300000, 2000);
    for (let i = 0; i < 40 && (await rows()).length === n1; i++) await page.waitForTimeout(50);
    need((await rows()).length === n1 + 1, '더 좋은 기록이 저절로 올라가지 않음');
    await toMain();
    await G("w.screen = '';");
    await finish(250000, 10);
    need((await rows()).length === n1 + 1, '낮은 기록을 또 보냄');
    await toMain();
    down = true; // 서버가 안 되어도 게임은 그대로
    await tap('순위');
    await until("T('불러오지 못했어요')");
    await leaveRank();
    down = false;

    // 광고 부활 (켰을 때만): 끝까지 보면 한 번 살아나고, 닫으면 끝. 혼등이 있으면 혼등이 먼저
    const die = async (lamps, ad) => {
      await until("S?.state === 'play' && S.clock.now > 100");
      await G(`window.adResult = ${ad}; S.god = false; S.run.revivesLeft = 0; S.save.lamps = ${lamps}; S.player.hp = 0;`);
    };
    await tap('시작');
    await die(1, true);
    await until("T('혼등 부활')");
    await tap('혼등 부활');
    await until("S.state === 'play' && S.player.hp > 0");
    await die(1, true); // 둘 중 하나만: 이제 끝
    await tap('다시 도전');
    await die(0, true);
    await until("T('광고 보고 부활')");
    await shot('rank_ad');
    await tap('광고 보고 부활');
    await until("S.state === 'play' && S.player.hp > 0 && S.run.lampsLeft === 0");
    await die(0, true);
    await tap('다시 도전');
    await die(0, false);
    await tap('광고 보고 부활');
    await until("T('다시 도전')");
    console.log(`  ${name}: 서버 규칙(진짜 Postgres) · 이상한 점수 거부 · 추가와 조회만 · 올리기 · 저절로 · 인터넷 끊김 · 광고 부활 (오류 ${errs.length})`);
  } catch (e) {
    errs.push('점검 실패: ' + e.message.split('\n')[0] + ' @' + (e.stack.match(/check_rank\.mjs:(\d+)/g) ?? []).join(' '));
    if (SHOTS) await ctx.pages()[0]?.screenshot({ path: `${SHOTS}/fail_rank.png` }).catch(() => {});
  } finally {
    problems.push(...errs.map((e) => `[${name}] ${e}`));
    await ctx.close();
    await S.db.close();
  }
}

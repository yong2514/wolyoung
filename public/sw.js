// 2D 월영(/2d/)의 홈 화면 앱용: 게임 파일을 기기에 담아 두어 인터넷이 끊겨도 열리게 한다.
//  · 화면(index.html): 늘 새 것을 먼저 받고, 안 되면 담아 둔 것 → 새 판이 나오면 다음에 열 때 바로 바뀐다
//  · 나머지(assets·아이콘): 이름이 내용마다 달라서 담아 둔 것을 먼저 쓴다
const CACHE = 'wolyoung-1';
const SCOPE = new URL(self.registration.scope);
const HOME = SCOPE.href;
const ROOT = new URL('./', self.location).pathname; // 게임 파일(assets·아이콘)이 있는 곳
const OLD = !SCOPE.pathname.endsWith('/2d/'); // 예전(기본 주소가 2D이던 때)에 등록된 것: 기본 주소는 이제 3D라서 물러난다
const ANY = { ignoreVary: true }; // 같은 주소면 같은 파일로 본다 (서버가 붙이는 Vary 꼬리표 무시)
const WAIT_MS = 4000; // 이 안에 답이 없으면 담아 둔 화면으로

const linked = (html) => [...html.matchAll(/(?:src|href)="([^"]+)"/g)]
  .map((m) => new URL(m[1], HOME)).filter((u) => u.origin === SCOPE.origin && u.pathname.startsWith(ROOT)).map((u) => u.href);

/** 새 화면을 담고, 거기서 쓰는 파일도 담고, 안 쓰게 된 예전 파일은 버린다 */
async function store(res) {
  const cache = await caches.open(CACHE);
  const files = linked(await res.clone().text());
  for (const f of files) if (!(await cache.match(f, ANY))) await cache.add(f);
  await cache.put(HOME, res);
  for (const k of await cache.keys()) if (k.url.includes('/assets/') && !files.includes(k.url)) await cache.delete(k, ANY);
}

self.addEventListener('install', (e) => {
  e.waitUntil(OLD ? self.skipWaiting() : fetch(HOME, { cache: 'no-cache' }).then(store).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    if (OLD) { await self.registration.unregister(); return; }
    for (const k of await caches.keys()) if (k.startsWith('wolyoung-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (OLD || e.request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(ROOT)) return;
  if (e.request.mode === 'navigate' && !url.pathname.startsWith(SCOPE.pathname)) return; // 3D 월영(기본 주소)은 담지 않는다 (늘 인터넷에서)
  if (e.request.mode === 'navigate') {
    // 주소 뒤의 값(도전장 등)은 담지 않는다. 화면은 늘 같은 파일 하나
    const fresh = fetch(e.request);
    e.waitUntil(fresh.then((r) => (r.ok ? store(r.clone()) : null)).catch(() => {}));
    const saved = () => caches.match(HOME, ANY);
    const late = new Promise((go) => { setTimeout(go, WAIT_MS); }).then(saved).then((r) => r || fresh);
    e.respondWith(Promise.race([fresh, late]).catch(async () => (await saved()) || Response.error()));
    return;
  }
  e.respondWith((async () => {
    const have = await caches.match(e.request, ANY);
    if (have) return have;
    const r = await fetch(e.request);
    if (r.ok && url.pathname.includes('/assets/')) (await caches.open(CACHE)).put(e.request, r.clone());
    return r;
  })());
});

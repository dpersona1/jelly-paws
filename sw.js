// 젤리 꾹! 발톱 톡! 서비스 워커: 게임 파일만 저장해 두고, 먼저 새 버전을 받아 온다.
// 인터넷이 끊겼거나, 사이트가 없어졌거나(404) 서버 오류가 나면 저장본을 보여 준다.
// 게임 기록(localStorage)은 건드리지 않는다.
const CACHE = 'jellypaws-v2';
const FILES = ['./', './index.html', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const old = await caches.open('jellypaws-v1');   // 예전 저장본이 있으면 먼저 옮겨 둔다(새로 받기에 실패해도 게임이 남게)
    for (const f of FILES) { const r = await old.match(f); if (r) await c.put(f, r); }
    await Promise.all(FILES.map((f) => fetch(f, { cache: 'reload' }).then((r) => (r.ok ? c.put(f, r) : null)).catch(() => null)));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.open(CACHE).then(async (c) => { for (const r of await c.keys()) if (new URL(r.url).searchParams.has('upd')) await c.delete(r); })   // 예전에 쌓인 업데이트 확인용 사본 지우기
      .then(() => caches.keys()).then((keys) => Promise.all(keys.filter((k) => k.startsWith('jellypaws-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (new URL(req.url).searchParams.has('upd')) return;   // 업데이트 확인은 저장하지 않는다(확인할 때마다 게임 한 벌씩 쌓이지 않게)
  const key = req.mode === 'navigate' ? './' : req;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      let res = null;
      if (req.mode === 'navigate') { res = await fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }); if (res.redirected) res = null; }   // 열 때는 브라우저에 남은 옛 파일 대신 새 파일인지 확인
      if (!res) res = await fetch(req);
      if (res.ok && res.type === 'basic') { cache.put(key, res.clone()); return res; }
      return (await cache.match(key, { ignoreSearch: req.mode === 'navigate' })) || res;   // 404·서버 오류: 저장본이 있으면 저장본
    } catch (e) {
      return (await cache.match(key, { ignoreSearch: req.mode === 'navigate' })) || Response.error();
    }
  })());
});

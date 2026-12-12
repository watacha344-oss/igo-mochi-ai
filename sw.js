/* もちご service worker
   VERSION と PRECACHE は Vercel のビルド（tools/build.js）が書きこみます。
   GitHub に push → Vercel が再ビルド → このファイルの中身が変わる
   → 端末のブラウザが「新しい版がある」と気づいて入れかえる、というしくみです。
   ビルドしていない（ローカルで python -m http.server など）ときはキャッシュしません。 */
const VERSION = '__APP_VERSION__';
const PRECACHE = __PRECACHE__;
const STAMPED = !VERSION.startsWith('__');
const CACHE = 'mochigo-' + VERSION;
const FONT_CACHE = 'mochigo-fonts';

self.addEventListener('install', e => {
  if (!STAMPED) { self.skipWaiting(); return; }
  // cache: 'reload' で HTTP キャッシュを通さず、必ず最新のファイルを取る
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))));
  // 待機させて、アプリ側の合図（SKIP_WAITING）で入れかえる。最初のインストールだけはすぐ有効に
});

self.addEventListener('message', e => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
  if (e.data === 'GET_VERSION' && e.source) e.source.postMessage({ version: VERSION });
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('mochigo-') && k !== CACHE && k !== FONT_CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || !STAMPED) return;
  const url = new URL(req.url);

  // 外部のフォント（CDN）：キャッシュがあればすぐ返し、うらで更新
  if (url.hostname === 'cdn.jsdelivr.net' || url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith((async () => {
      const c = await caches.open(FONT_CACHE), hit = await c.match(req);
      const net = fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }).catch(() => hit);
      return hit || net;
    })());
    return;
  }
  if (url.origin !== self.location.origin) return;

  // ページ本体：その版の index.html を返す（オフラインでも開ける）
  if (req.mode === 'navigate') {
    e.respondWith((async () => (await caches.match('/index.html', { cacheName: CACHE })) || fetch(req))());
    return;
  }
  // そのほかのファイル：その版のキャッシュ → なければネット
  e.respondWith((async () => (await caches.match(req, { cacheName: CACHE, ignoreSearch: true })) || fetch(req))());
});

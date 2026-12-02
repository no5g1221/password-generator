/**
 * PassForge PWA 用 Service Worker
 * アプリ本体およびアイコン・マニフェストをキャッシュし、完全オフライン起動に対応する。
 */
const CACHE_NAME = 'passforge-pwa-v1';

/** インストール時に事前キャッシュする必須リソース一覧 */
const PRECACHE_URLS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
];

// インストール時: 必須アセットを事前キャッシュし、待機せず即時有効化する
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting()),
  );
});

// アクティベート時: 古いバージョンのキャッシュを削除し、即座にクライアントを制御下に置く
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((cacheNames) =>
        Promise.all(
          cacheNames
            .filter((name) => name !== CACHE_NAME)
            .map((oldName) => caches.delete(oldName)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

// フェッチ時: 同一オリジンの GET リクエストに対してオフライン対応キャッシュ戦略を適用する
self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') {
    return;
  }

  const requestUrl = new URL(request.url);
  if (requestUrl.origin !== self.location.origin) {
    return;
  }

  // 画面遷移リクエストはネットワーク優先で最新版を取得し、オフライン時はキャッシュへフォールバックする
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy));
          }
          return response;
        })
        .catch(() =>
          caches.match('/index.html').then((cached) => cached || caches.match('/')),
        ),
    );
    return;
  }

  // 静的アセット（JS / CSS / 画像等）はキャッシュ優先＋未キャッシュ取得時に保存する
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) {
        return cachedResponse;
      }

      return fetch(request).then((networkResponse) => {
        if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
        }
        return networkResponse;
      });
    }),
  );
});

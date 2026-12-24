// 오프라인에서도 열리게 하는 서비스 워커.
//
// 방식: 항상 새것을 먼저 받는다. 받지 못하거나 너무 오래 걸리면 지난번에 저장해 둔 것을 쓴다.
// - 앱 파일(HTML/CSS/JS/아이콘)도, 데이터(data/*.json)도 같은 방식이다.
// - 그래서 온라인이면 언제나 최신 화면·최신 판이 보이고, 오프라인이면 마지막으로 본 판이 보인다.

const SHELL_CACHE = 'aiia-shell-v2';
const DATA_CACHE = 'aiia-data-v1';
const SHELL_TIMEOUT = 4000; // 이 시간 안에 못 받으면 저장본으로 먼저 연다(느린 연결 대비)
const DATA_TIMEOUT = 8000;

const SHELL_FILES = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './js/main.js',
  './js/view.js',
  './js/store.js',
  './js/curriculum.js',
  './js/basics.js',
  './js/lineup.js',
  './js/picture.js',
  './js/icons.js',
  './icons/favicon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(names.filter((name) => name !== SHELL_CACHE && name !== DATA_CACHE).map((name) => caches.delete(name))),
      )
      .then(() => self.clients.claim()),
  );
});

async function networkFirst(event, cacheName, timeoutMs) {
  const { request } = event;
  const cache = await caches.open(cacheName);
  const saved = await cache.match(request, { ignoreSearch: true });

  const network = fetch(request).then(async (response) => {
    if (response.ok) await cache.put(request, response.clone());
    return response;
  });
  if (!saved) return network; // 저장본이 없으면 네트워크 결과(성공이든 실패든)가 곧 답이다

  // 저장본으로 먼저 답하더라도, 새것 받아 저장하기는 끝까지 진행시킨다. 실패(오프라인)는 저장본이 대신한다.
  const settled = network.catch(() => null);
  event.waitUntil(settled);
  const timeout = new Promise((resolve) => {
    setTimeout(resolve, timeoutMs, null);
  });
  const fresh = await Promise.race([settled, timeout]);
  return fresh && fresh.ok ? fresh : saved;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/data/')) {
    event.respondWith(networkFirst(event, DATA_CACHE, DATA_TIMEOUT));
  } else {
    event.respondWith(networkFirst(event, SHELL_CACHE, SHELL_TIMEOUT));
  }
});

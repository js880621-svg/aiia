// 오프라인에서도 열리게 하는 서비스 워커. 앱 파일과 데이터를 다르게 다룬다.
//
// 앱 파일(HTML·CSS·JS·아이콘)은 "한 벌"로만 다룬다.
//   배포할 때 아래 SHELL 자리에 그 배포의 파일 목록과 내용 지문(SHA-256)이 적힌다(scripts/shell.mjs, "도장").
//   설치할 때 목록의 파일을 모두 받아 지문이 맞는지 확인한 뒤에야 저장한다. 하나라도 못 받거나 내용이 다르면
//   설치를 그만두고(브라우저가 나중에 다시 시도한다), 그동안은 앞서 설치된 워커가 자기 한 벌로 계속 일한다.
//   화면을 열 때는 저장해 둔 한 벌에서만 꺼내 준다. 파일마다 따로 "새것이냐 저장본이냐"를 고르지 않으므로
//   한 워커가 새 main.js와 옛 view.js를 섞어 내주는 일이 없다.
//   앱 파일이 바뀐 새 배포가 올라오면 도장이 달라져 이 파일(sw.js)이 바뀌고, 브라우저가 그것을 보고 새 워커를
//   설치한다. 새 워커는 설치를 마친 뒤 기다리다가, 다 뜬 화면(src/main.js)이 알려 오면 자리를 잡는다
//   (아래 "자리 잡을 때"). 그러면 화면이 한 번 새로 읽어 새 한 벌로 넘어간다.
//
// 데이터(data/*.json)는 날마다 바뀌므로 항상 새것을 먼저 받는다. 받지 못하거나 너무 오래 걸리면
//   지난번에 저장해 둔 판을 쓴다. 그래서 온라인이면 최신 판이, 오프라인이면 마지막으로 받은 판이 보인다.
//
// SHELL이 null인 사본(도장을 찍지 않은 저장소의 파일을 그대로 올린 경우)은 앱 파일을 저장하지 않고 브라우저에
// 그대로 맡긴다. 오프라인에서는 열리지 않지만 옛 파일이 섞여 나올 일도 없다.

const SHELL = null; // 도장 찍는 자리. { version, files: { './index.html': '내용 지문', … } }로 바뀐다
const SHELL_CACHE = SHELL ? `aiia-shell-${SHELL.version}` : null;
const DATA_CACHE = 'aiia-data-v1';
const OUR_CACHES = /^aiia-/; // 같은 주소(예: 계정.github.io)를 쓰는 다른 앱의 저장소는 건드리지 않는다
const LEGACY_SHELL = /^aiia-shell-v\d+$/; // 예전 방식 워커가 쓰던 저장소(aiia-shell-v1, v2). 지금 방식의 이름은 aiia-shell-<지문>
const DATA_FILES = ['./data/latest.json', './data/concepts.json'];
const DATA_TIMEOUT = 8000; // 새 판을 이 시간 안에 못 받으면 저장해 둔 판으로 먼저 답한다(느린 연결 대비)
const SAVED_MARK = 'X-AIIA-Saved'; // 저장해 둔 판으로 답할 때 붙이는 표시. 화면(src/main.js)이 이것을 보고 조금 뒤에 다시 받아 본다
const SCOPE = new URL('./', self.location.href).href; // 이 앱의 폴더 주소

const hex = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('');

// ---------------------------------------------------------------- 설치

async function fetchVerified(file, expected) {
  // cache: 'reload' → 브라우저의 HTTP 캐시에 남아 있는 이전 배포의 파일을 쓰지 않고 서버에서 새로 받는다
  const response = await fetch(new Request(file, { cache: 'reload' }));
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`);
  const digest = hex(await crypto.subtle.digest('SHA-256', await response.clone().arrayBuffer()));
  if (digest !== expected) throw new Error(`${file}: 받은 내용이 이 배포의 것과 다름`);
  return response;
}

async function saveShell() {
  // 모두 받아 확인을 마친 뒤에 한꺼번에 저장한다(일부만 저장된 벌을 남기지 않는다)
  const verified = await Promise.all(
    Object.entries(SHELL.files).map(async ([file, expected]) => [file, await fetchVerified(file, expected)]),
  );
  const cache = await caches.open(SHELL_CACHE);
  await Promise.all(verified.map(([file, response]) => cache.put(file, response)));
}

// 처음 방문했을 때는 워커가 자리 잡기 전에 화면이 데이터를 받아 가서, 그 판이 저장되지 않는다.
// 여기서 한 번 받아 저장해 두어야 "처음 한 번만 열어 본" 뒤에 오프라인이 되어도 읽을 수 있다.
// 받지 못해도 설치는 계속한다(다음에 화면이 받을 때 저장된다).
async function saveEdition() {
  const cache = await caches.open(DATA_CACHE);
  await Promise.all(
    DATA_FILES.map(async (file) => {
      try {
        const response = await fetch(new Request(file, { cache: 'no-cache' }));
        if (response.ok) await cache.put(file, response);
      } catch {
        // 연결 끊김 등
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      if (SHELL) await saveShell();
      await saveEdition();
      if (await replacesLegacyWorker()) await self.skipWaiting();
    })(),
  );
});

// ---------------------------------------------------------------- 자리 잡을 때
//
// 설치를 마친 워커는 곧바로 자리를 잡지 않는다(install에서 skipWaiting을 부르지 않는다). 화면이 뜨는 도중에 워커가
// 바뀌면 앞의 파일은 옛 워커가, 뒤의 파일은 새 워커가 내주어 두 벌이 섞일 수 있기 때문이다.
// 다 뜬 화면(src/main.js)이 "이제 맡아도 된다"고 알려 오면 그때 자리를 잡는다.
// 앞서 일하던 워커가 없으면(처음 설치) 브라우저가 기다리지 않고 바로 자리를 잡게 해 준다. 알려 줄 화면이 없으면
// (뜨지 못한 화면) 그 화면들이 모두 닫히고 조금 지난 뒤에 브라우저가 바꿔 준다.

self.addEventListener('message', (event) => {
  if (event.data === 'skipWaiting') event.waitUntil(self.skipWaiting());
});

// 예외: 예전 방식 워커(첫 공개 때의 것)에서 넘어올 때는 기다리지 않고 설치를 마치는 대로 자리를 잡는다.
// 그 워커의 화면은 알려 줄 줄 모른다. 게다가 그 워커는 파일마다 새것을 받아 자기 저장소에 덮어쓰므로, 기다리는 동안
// "새 index.html + 옛 화면 코드"가 섞여 저장되고 오프라인에서 앱이 뜨지 않게 된다. 그 저장소가 남아 있으면 예전 방식이다.
async function replacesLegacyWorker() {
  return (await caches.keys()).some((name) => LEGACY_SHELL.test(name));
}

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // 이전 배포의 한 벌을 지운다. 데이터 저장소는 남긴다.
      // 다만 이 워커보다 새 워커가 이미 설치 중이거나 기다리고 있으면(배포가 잇달아 두 번 있었던 경우), 다른 벌 가운데
      // 그 워커가 방금 받아 둔 것이 있을 수 있으므로 건드리지 않는다. 남은 옛 벌은 그 워커가 자리를 잡을 때 지운다.
      // 예전 방식의 저장소(aiia-shell-v1, v2)는 누구의 것도 아니므로 언제나 지운다.
      const newerWorker = Boolean(self.registration.installing || self.registration.waiting);
      const names = await caches.keys();
      const stale = names.filter(
        (name) => OUR_CACHES.test(name) && name !== SHELL_CACHE && name !== DATA_CACHE && (LEGACY_SHELL.test(name) || !newerWorker),
      );
      await Promise.all(stale.map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

// ---------------------------------------------------------------- 요청에 답하기

let refilling = null; // 없어진 한 벌을 다시 채우는 일. 이 워커가 깨어 있는 동안 한 번만 한다

async function fromShell(event, file) {
  const cache = await caches.open(SHELL_CACHE);
  const saved = await cache.match(file);
  if (saved) return saved;
  // 저장해 둔 한 벌이 없어졌다(브라우저가 저장 공간을 비운 경우 등). 이번 요청은 네트워크에서 받아 주고,
  // 뒤에서 한 벌을 다시 받아 채운다. 설치 때와 똑같이 지문이 모두 맞아야 저장하므로, 사이트가 이미 다음 배포로
  // 바뀌어 있으면 아무것도 저장하지 않는다(그때는 새 워커가 곧 자기 한 벌을 받아 넘겨받는다).
  refilling ??= saveShell().catch(() => {});
  event.waitUntil(refilling);
  return fetch(event.request);
}

// 저장해 둔 판에 "네트워크에서 새로 받은 것이 아님" 표시를 붙인다. 표시가 없으면 화면은 이 판을 방금 확인한
// 최신 판으로 알고 한동안 다시 받지 않아서, 새 판이 올라와 있어도 어제 판에 머문다.
function markSaved(saved) {
  const headers = new Headers(saved.headers);
  headers.set(SAVED_MARK, '1');
  return new Response(saved.body, { status: saved.status, statusText: saved.statusText, headers });
}

async function freshEdition(event, file) {
  const cache = await caches.open(DATA_CACHE);
  const saved = await cache.match(file);

  const network = fetch(event.request).then(async (response) => {
    // 저장하지 못해도(저장 공간 부족 등) 받은 새 판은 그대로 화면에 준다
    if (response.ok) await cache.put(file, response.clone()).catch(() => {});
    return response;
  });
  if (!saved) return network; // 저장해 둔 판이 없으면 네트워크의 결과(성공이든 실패든)가 곧 답이다

  // 저장해 둔 판으로 먼저 답하더라도 새 판 받아 저장하기는 끝까지 진행시킨다. 실패(오프라인)는 저장본이 대신한다.
  const settled = network.catch(() => null);
  event.waitUntil(settled);
  const timeout = new Promise((resolve) => {
    setTimeout(resolve, DATA_TIMEOUT, null);
  });
  const fresh = await Promise.race([settled, timeout]);
  return fresh && fresh.ok ? fresh : markSaved(saved);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;

  // 앱 폴더 기준의 경로: './src/main.js', './data/latest.json', 앱을 여는 주소는 './'
  const path = `./${request.url.slice(SCOPE.length).split(/[?#]/)[0]}`;
  if (path.startsWith('./data/')) {
    event.respondWith(freshEdition(event, path));
    return;
  }
  if (!SHELL) return;

  const file = path === './' ? './index.html' : path;
  if (Object.hasOwn(SHELL.files, file)) event.respondWith(fromShell(event, file));
  // 목록에 없는 파일은 브라우저가 평소처럼 받는다
});

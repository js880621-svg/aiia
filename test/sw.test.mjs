// 서비스 워커(app/sw.js)를 가짜 브라우저 환경에서 실제로 돌려 본다.
// 워커가 지켜야 하는 것: 앱 파일은 "한 벌"로만 저장하고 꺼내 준다(새 파일과 옛 파일을 섞지 않는다),
// 설치를 마친 뒤에는 다 뜬 화면이 알려 올 때까지 자리를 잡지 않는다,
// 데이터는 새것을 먼저 받고 못 받으면 저장해 둔 판을 준다.
import assert from 'node:assert/strict';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

import { stampSw } from '../scripts/shell.mjs';

const SW_SOURCE = readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8');
const BASE = 'https://example.test/aiia/';
const abs = (path) => new URL(path, BASE).href;
const sha256 = (text) => createHash('sha256').update(text).digest('hex');

// 앱 파일 세 개짜리 작은 배포("v2")와, 그 배포에 찍힌 도장
const FILES = { './index.html': '<html>v2</html>', './src/main.js': 'console.log("v2")', './src/styles.css': 'body{}' };
const MANIFEST = { version: 'abc123', files: Object.fromEntries(Object.entries(FILES).map(([path, body]) => [path, sha256(body)])) };
const SHELL_CACHE = 'aiia-shell-abc123';
const DATA_CACHE = 'aiia-data-v1';
const DATA = { './data/latest.json': '{"date":"2026-12-24"}', './data/concepts.json': '[]' };

const nextTurn = () => new Promise((resolve) => setImmediate(resolve));

/**
 * 워커 하나와 그 주변(사이트, 저장소, 네트워크)을 만든다.
 *   stamped  도장이 찍힌 sw.js인가
 *   site     사이트가 주는 것. { 경로: '본문' | { status, body } | Error(연결 실패) | () => Response(늦은 응답 등) }
 *   caches   이미 있는 저장소. { 이름: { 경로: '본문' } }
 *   deploy   이 워커가 속한 배포. { files, manifest } (주지 않으면 위의 v2)
 *   stores   저장소 자체. 같은 것을 넘기면 여러 워커가 한 브라우저의 저장소를 함께 쓴다(워커가 겹치는 상황)
 * world.fullCaches에 저장소 이름을 넣으면 그 저장소에는 더 저장하지 못한다(저장 공간 부족).
 * world.registration의 installing·waiting에 값을 넣으면 "이 워커보다 새 워커가 설치 중이거나 기다리는 중"이 된다.
 */
function createWorld({ stamped = true, site = {}, caches: existing = {}, deploy = { files: FILES, manifest: MANIFEST }, stores = new Map() } = {}) {
  const network = new Map(Object.entries({ ...deploy.files, ...DATA, ...site }).map(([path, value]) => [abs(path), value]));
  const calls = [];
  const listeners = {};
  const timers = [];

  const urlOf = (input) => abs(typeof input === 'string' ? input : input.url);

  class FakeRequest {
    constructor(input, init = {}) {
      this.url = urlOf(input);
      this.method = init.method ?? 'GET';
      this.cache = init.cache ?? 'default';
    }
  }

  async function fakeFetch(input, init = {}) {
    const url = urlOf(input);
    calls.push({ url, cache: init.cache ?? input.cache ?? 'default' });
    if (!world.online) throw new TypeError('Failed to fetch');
    const value = network.get(url);
    if (value instanceof Error) throw value;
    if (typeof value === 'function') return value();
    if (value === undefined) return new Response('not found', { status: 404 });
    if (typeof value === 'string') return new Response(value, { status: 200 });
    return new Response(value.body, { status: value.status });
  }

  function openCache(name) {
    if (!stores.has(name)) stores.set(name, new Map());
    const entries = stores.get(name);
    return {
      async match(input) {
        const saved = entries.get(urlOf(input));
        return saved ? new Response(saved.body, { status: saved.status }) : undefined;
      },
      async put(input, response) {
        if (world.fullCaches.has(name)) throw new DOMException('Quota exceeded', 'QuotaExceededError');
        entries.set(urlOf(input), { body: await response.text(), status: response.status });
      },
    };
  }
  for (const [name, files] of Object.entries(existing)) {
    openCache(name);
    for (const [path, body] of Object.entries(files)) stores.get(name).set(abs(path), { body, status: 200 });
  }

  const world = {
    online: true,
    skippedWaiting: false,
    claimed: false,
    calls,
    stores,
    network,
    timers,
    fullCaches: new Set(),
    registration: { installing: null, waiting: null },
    saved: (name, path) => stores.get(name)?.get(abs(path))?.body,
    /** 설치(install)·자리 잡기(activate)를 일으키고, 워커가 하겠다고 한 일이 끝나기를 기다린다. */
    async lifecycle(type) {
      const waits = [];
      listeners[type]({ waitUntil: (promise) => waits.push(promise) });
      await Promise.all(waits);
    },
    /** 화면이 워커에게 말을 건넨다(postMessage). */
    async message(data) {
      const waits = [];
      listeners.message?.({ data, waitUntil: (promise) => waits.push(promise) });
      await Promise.all(waits);
    },
    /** 화면이 path를 요청했을 때 워커가 내놓는 답(answer). 워커가 끼어들지 않으면 undefined. */
    request(path, { method = 'GET' } = {}) {
      let answer;
      const waits = [];
      listeners.fetch({
        request: new FakeRequest(path, { method }),
        respondWith: (promise) => {
          answer = promise;
        },
        waitUntil: (promise) => waits.push(promise),
      });
      return { answer, waits };
    },
  };

  const context = vm.createContext({
    self: {
      location: { href: abs('./sw.js') },
      registration: world.registration,
      addEventListener: (type, listener) => {
        listeners[type] = listener;
      },
      skipWaiting: async () => {
        world.skippedWaiting = true;
      },
      clients: {
        claim: async () => {
          world.claimed = true;
        },
      },
    },
    caches: {
      open: async (name) => openCache(name),
      keys: async () => [...stores.keys()],
      delete: async (name) => stores.delete(name),
    },
    fetch: fakeFetch,
    Request: FakeRequest,
    Response,
    Headers,
    URL,
    crypto: webcrypto,
    console,
    // 시간은 테스트가 흘려보낸다: world.timers에 쌓인 것을 직접 실행한다
    // (얼마를 기다리려 했는지는 ms에 적어 둔다)
    setTimeout: (callback, ms, ...args) => timers.push(Object.assign(() => callback(...args), { ms })),
  });
  vm.runInContext(stamped ? stampSw(SW_SOURCE, deploy.manifest) : SW_SOURCE, context);
  return world;
}

const text = async (answer) => (await answer).text();

// ---------------------------------------------------------------- 설치

test('설치: 앱 파일을 모두 새로 받아(브라우저의 HTTP 캐시를 쓰지 않고) 내용 지문을 확인한 뒤 한 벌로 저장한다', async () => {
  const world = createWorld();
  await world.lifecycle('install');

  for (const [path, body] of Object.entries(FILES)) assert.equal(world.saved(SHELL_CACHE, path), body, path);
  const shellCalls = world.calls.filter((call) => Object.keys(FILES).some((path) => call.url === abs(path)));
  assert.equal(shellCalls.length, 3);
  assert.ok(shellCalls.every((call) => call.cache === 'reload'), JSON.stringify(shellCalls));
});

test('설치: 한 벌을 저장하지 못하면(저장 공간 부족) 설치를 그만둔다', async () => {
  const world = createWorld();
  world.fullCaches.add(SHELL_CACHE);
  await assert.rejects(world.lifecycle('install'), /Quota/);
});

test('설치: 파일 하나라도 받지 못하면 설치를 그만두고 아무것도 저장하지 않는다(앞서 설치된 워커가 계속 일한다)', async () => {
  const world = createWorld({ site: { './src/styles.css': { status: 404, body: 'nope' } } });
  await assert.rejects(world.lifecycle('install'), /styles\.css/);
  assert.equal(world.stores.get(SHELL_CACHE)?.size ?? 0, 0);
});

test('설치: 받은 내용이 배포한 것과 다르면(다른 배포의 파일이 섞여 옴) 설치를 그만둔다', async () => {
  const world = createWorld({ site: { './src/main.js': 'console.log("v1")' } });
  await assert.rejects(world.lifecycle('install'), /main\.js/);
  assert.equal(world.stores.get(SHELL_CACHE)?.size ?? 0, 0);
});

test('설치: 연결이 끊겨 있으면 설치를 그만둔다', async () => {
  const world = createWorld();
  world.online = false;
  await assert.rejects(world.lifecycle('install'));
});

test('설치: 오늘 판도 받아 저장한다(처음 한 번만 열어 본 뒤 오프라인이 되어도 읽을 수 있게)', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  assert.equal(world.saved(DATA_CACHE, './data/latest.json'), DATA['./data/latest.json']);
  assert.equal(world.saved(DATA_CACHE, './data/concepts.json'), DATA['./data/concepts.json']);
  const dataCalls = world.calls.filter((call) => call.url.includes('/data/'));
  assert.equal(dataCalls.length, 2);
  assert.ok(dataCalls.every((call) => call.cache === 'no-cache'), '브라우저의 HTTP 캐시에 남은 옛 판을 그대로 저장하면 안 된다');
});

test('설치: 오늘 판을 받지 못해도 설치는 끝낸다(오류 응답은 저장하지 않는다)', async () => {
  const world = createWorld({
    site: { './data/latest.json': new TypeError('Failed to fetch'), './data/concepts.json': { status: 404, body: 'none' } },
  });
  await world.lifecycle('install');
  assert.equal(world.saved(DATA_CACHE, './data/latest.json'), undefined);
  assert.equal(world.saved(DATA_CACHE, './data/concepts.json'), undefined);
  for (const [path, body] of Object.entries(FILES)) assert.equal(world.saved(SHELL_CACHE, path), body, path);
});

test('설치: 오늘 판을 저장하지 못해도(저장 공간 부족) 설치는 끝낸다', async () => {
  const world = createWorld();
  world.fullCaches.add(DATA_CACHE);
  await world.lifecycle('install');
  for (const [path, body] of Object.entries(FILES)) assert.equal(world.saved(SHELL_CACHE, path), body, path);
});

// ---------------------------------------------------------------- 자리 잡을 때

test('설치를 마친 워커는 스스로 자리를 잡지 않는다: 다 뜬 화면이 알려 올 때(skipWaiting)까지 기다린다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  assert.equal(world.skippedWaiting, false, '화면이 뜨는 도중에 워커가 바뀌면 옛 파일과 새 파일이 섞일 수 있다');

  await world.message('안녕');
  await world.message({ type: 'skipWaiting' });
  await world.message(null);
  assert.equal(world.skippedWaiting, false, '약속한 말이 아니면 움직이지 않는다');

  await world.message('skipWaiting');
  assert.equal(world.skippedWaiting, true);
});

test('이전 배포의 한 벌(같은 방식)이 남아 있어도 기다린다: 그 화면은 알려 줄 줄 안다', async () => {
  const world = createWorld({ caches: { 'aiia-shell-0123456789ab': { './index.html': 'previous deploy' }, 'another-app-cache': { './x': 'y' } } });
  await world.lifecycle('install');
  assert.equal(world.skippedWaiting, false);
});

// 예전 방식 워커(aiia-shell-v1, v2)의 화면은 알려 줄 줄 모르고, 그 워커는 파일마다 새것을 받아 저장소에 섞어 넣는다.
// 기다리면 "새 index.html + 옛 화면 코드"가 오프라인에서 열려 앱이 뜨지 않는 일이 생긴다(브라우저에서 확인한 일).
test('예전 방식 워커에서 넘어올 때는 기다리지 않고 설치를 마치는 대로 자리를 잡는다', async () => {
  for (const legacy of ['aiia-shell-v1', 'aiia-shell-v2']) {
    const world = createWorld({ caches: { [legacy]: { './index.html': 'legacy' }, 'aiia-data-v1': { './data/latest.json': '{"date":"old"}' } } });
    await world.lifecycle('install');
    assert.equal(world.skippedWaiting, true, legacy);
    for (const [path, body] of Object.entries(FILES)) assert.equal(world.saved(SHELL_CACHE, path), body, '한 벌을 다 저장한 뒤에 자리를 잡는다');
  }
});

test('예전 방식 워커에서 넘어올 때도, 한 벌을 받지 못했으면 자리를 잡지 않는다', async () => {
  const world = createWorld({ site: { './src/main.js': { status: 404, body: 'nope' } }, caches: { 'aiia-shell-v2': { './index.html': 'legacy' } } });
  await assert.rejects(world.lifecycle('install'), /main\.js/);
  assert.equal(world.skippedWaiting, false);
});

// ---------------------------------------------------------------- 자리 잡기

test('자리 잡기: 예전 벌(예전 방식의 저장소 포함)은 지우고, 지금 벌과 데이터, 같은 주소를 쓰는 다른 앱의 저장소는 남긴다', async () => {
  const world = createWorld({
    caches: {
      'aiia-shell-v1': { './index.html': 'phase 1' },
      'aiia-shell-v2': { './index.html': 'phase 2' },
      'aiia-shell-0ld0ld': { './index.html': 'older deploy' },
      'aiia-data-v1': { './data/latest.json': '{"date":"old"}' },
      'another-app-cache': { './x': 'y' },
    },
  });
  await world.lifecycle('install');
  await world.lifecycle('activate');
  assert.deepEqual([...world.stores.keys()].sort(), ['aiia-data-v1', SHELL_CACHE, 'another-app-cache'].sort());
  assert.equal(world.claimed, true);
});

// 워커 세 개(A가 일하는 중, B는 기다리는 중, C는 설치 중)가 한 저장소를 쓰는 상황. 화면이 B에게 먼저 자리를 내주면
// B가 "남의 벌"을 지우는데, 그때 C가 방금 받아 둔 한 벌까지 지우면 C는 빈손으로 일하게 된다.
const deployOf = (tag) => {
  const files = { './index.html': `<html>${tag}</html>`, './src/main.js': `console.log("${tag}")`, './src/styles.css': 'body{}' };
  return { files, manifest: { version: `${tag}`.repeat(12).slice(0, 12), files: Object.fromEntries(Object.entries(files).map(([path, body]) => [path, sha256(body)])) } };
};

test('자리 잡기: 더 새 워커가 설치 중이면 그 워커가 받아 둔 한 벌은 지우지 않는다', async () => {
  const stores = new Map();
  const [a, b, c] = ['a', 'b', 'c'].map(deployOf);
  const cacheOf = (deploy) => `aiia-shell-${deploy.manifest.version}`;

  const workerA = createWorld({ deploy: a, stores });
  await workerA.lifecycle('install');
  await workerA.lifecycle('activate');
  const workerB = createWorld({ deploy: b, stores });
  await workerB.lifecycle('install'); // 기다리는 중
  const workerC = createWorld({ deploy: c, stores });
  await workerC.lifecycle('install'); // 한 벌을 받아 두었고, 브라우저 눈에는 아직 설치 중이다
  assert.deepEqual([...stores.keys()].sort(), ['aiia-data-v1', cacheOf(a), cacheOf(b), cacheOf(c)].sort());

  workerB.registration.installing = { state: 'installing' }; // C
  await workerB.lifecycle('activate');
  assert.ok(stores.has(cacheOf(c)), 'C가 받아 둔 한 벌이 남아 있어야 한다');
  assert.ok(stores.has(cacheOf(b)));

  await workerC.lifecycle('activate'); // 화면이 C에게 자리를 내준다. 이제 더 새 워커는 없다
  assert.deepEqual([...stores.keys()].sort(), ['aiia-data-v1', cacheOf(c)].sort(), '남은 옛 벌은 C가 정리한다');
  workerC.online = false;
  assert.equal(await text(workerC.request('./src/main.js').answer), c.files['./src/main.js'], 'C는 오프라인에서도 자기 한 벌을 내준다');
});

test('자리 잡기: 더 새 워커가 기다리는 중이어도 예전 방식의 저장소는 지운다', async () => {
  const world = createWorld({ caches: { 'aiia-shell-v2': { './index.html': 'legacy' }, 'aiia-shell-0123456789ab': { './index.html': 'someone else' } } });
  await world.lifecycle('install');
  world.registration.waiting = { state: 'installed' };
  await world.lifecycle('activate');
  assert.deepEqual([...world.stores.keys()].sort(), ['aiia-data-v1', 'aiia-shell-0123456789ab', SHELL_CACHE].sort());
});

// ---------------------------------------------------------------- 앱 파일 요청

test('앱 파일은 저장해 둔 한 벌에서만 꺼내 준다: 그 사이 사이트가 새 배포로 바뀌어도 섞지 않고, 네트워크도 쓰지 않는다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  world.network.set(abs('./src/main.js'), 'console.log("v3")'); // 설치 뒤에 새 배포가 올라왔다
  world.calls.length = 0;

  assert.equal(await text(world.request('./src/main.js').answer), FILES['./src/main.js']);
  assert.equal(await text(world.request('./src/styles.css').answer), FILES['./src/styles.css']);
  assert.deepEqual(world.calls, []);
});

test('앱 파일은 오프라인에서도 꺼내 준다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  world.online = false;
  assert.equal(await text(world.request('./').answer), FILES['./index.html']);
  assert.equal(await text(world.request('./src/main.js').answer), FILES['./src/main.js']);
});

test('앱을 여는 주소가 폴더이거나 뒤에 물음표가 붙어도 index.html을 꺼내 준다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  for (const path of ['./', './index.html', './?source=pwa', './index.html?utm=1']) {
    assert.equal(await text(world.request(path).answer), FILES['./index.html'], path);
  }
});

test('앱 파일이 아닌 요청에는 끼어들지 않는다(목록에 없는 파일, 범위 밖 주소, 다른 사이트, GET이 아닌 요청)', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  assert.equal(world.request('./licenses/unknown.txt').answer, undefined);
  assert.equal(world.request('https://example.test/other-app/src/main.js').answer, undefined);
  assert.equal(world.request('https://cdn.example.com/src/main.js').answer, undefined);
  assert.equal(world.request('./src/main.js', { method: 'POST' }).answer, undefined);
});

test('저장해 둔 벌이 없어졌으면(브라우저가 저장 공간을 비움) 네트워크에서 받아 주고, 뒤에서 한 벌을 다시 채운다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  world.stores.delete(SHELL_CACHE);
  world.calls.length = 0;

  const first = world.request('./src/main.js');
  const second = world.request('./src/styles.css');
  assert.equal(await text(first.answer), FILES['./src/main.js']);
  assert.equal(await text(second.answer), FILES['./src/styles.css']);
  await Promise.all([...first.waits, ...second.waits]);

  for (const [path, body] of Object.entries(FILES)) assert.equal(world.saved(SHELL_CACHE, path), body, path);
  const refills = world.calls.filter((call) => call.cache === 'reload');
  assert.equal(refills.length, Object.keys(FILES).length, '다시 채우기는 한 번만 한다(요청마다 한 벌을 통째로 받지 않는다)');

  world.online = false;
  assert.equal(await text(world.request('./').answer), FILES['./index.html'], '다시 채운 뒤에는 오프라인에서도 열린다');
});

test('없어진 벌을 다시 채울 때도 지문을 확인한다: 사이트가 이미 다른 배포로 바뀌었으면 저장하지 않는다', async () => {
  const world = createWorld();
  await world.lifecycle('install');
  world.stores.delete(SHELL_CACHE);
  world.network.set(abs('./src/main.js'), 'console.log("v3")'); // 사이트에는 다음 배포가 올라와 있다

  const { answer, waits } = world.request('./src/main.js');
  assert.equal(await text(answer), 'console.log("v3")');
  await Promise.all(waits);
  assert.equal(world.stores.get(SHELL_CACHE)?.size ?? 0, 0, '이 워커의 도장과 다른 파일을 한 벌에 넣으면 안 된다');
});

test('도장이 없는 사본(개발용 파일을 그대로 올린 경우): 앱 파일을 저장하지 않고 요청에도 끼어들지 않으며, 예전 벌은 지운다', async () => {
  const world = createWorld({ stamped: false, caches: { 'aiia-shell-v2': { './index.html': 'phase 2' } } });
  await world.lifecycle('install');
  await world.lifecycle('activate');
  assert.equal(world.request('./').answer, undefined);
  assert.equal(world.request('./src/main.js').answer, undefined);
  assert.deepEqual([...world.stores.keys()], [DATA_CACHE]);
  assert.ok(!world.calls.some((call) => call.url === abs('./src/main.js')), '앱 파일을 받아 두지 않는다');
});

// ---------------------------------------------------------------- 데이터 요청

test('데이터: 온라인이면 새 판을 주고 저장해 둔다', async () => {
  const world = createWorld({ caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } } });
  const { answer, waits } = world.request('./data/latest.json');
  assert.equal(await text(answer), DATA['./data/latest.json']);
  await Promise.all(waits);
  assert.equal(world.saved(DATA_CACHE, './data/latest.json'), DATA['./data/latest.json']);
});

test('데이터: 새 판을 저장하지 못해도(저장 공간 부족) 받은 새 판은 그대로 준다', async () => {
  const withSaved = createWorld({ caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } } });
  withSaved.fullCaches.add(DATA_CACHE);
  const first = withSaved.request('./data/latest.json');
  assert.equal(await text(first.answer), DATA['./data/latest.json'], '저장해 둔 옛 판으로 돌아가면 안 된다');
  await Promise.all(first.waits);

  const empty = createWorld();
  empty.fullCaches.add(DATA_CACHE);
  assert.equal(await text(empty.request('./data/latest.json').answer), DATA['./data/latest.json'], '불러오기 오류가 되면 안 된다');
});

test('데이터: 오프라인이면 저장해 둔 판을 준다', async () => {
  const world = createWorld({ caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } } });
  world.online = false;
  assert.equal(await text(world.request('./data/latest.json').answer), '{"date":"old"}');
});

test('데이터: 서버가 오류로 답하면 저장해 둔 판을 주고, 오류 응답으로 덮어쓰지 않는다', async () => {
  const world = createWorld({
    site: { './data/latest.json': { status: 503, body: 'unavailable' } },
    caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } },
  });
  const { answer, waits } = world.request('./data/latest.json');
  assert.equal(await text(answer), '{"date":"old"}');
  await Promise.all(waits);
  assert.equal(world.saved(DATA_CACHE, './data/latest.json'), '{"date":"old"}');
});

test('데이터: 저장해 둔 판이 없으면 네트워크의 결과가 곧 답이다(오프라인이면 실패)', async () => {
  const online = createWorld();
  assert.equal(await text(online.request('./data/latest.json').answer), DATA['./data/latest.json']);
  assert.equal(online.saved(DATA_CACHE, './data/latest.json'), DATA['./data/latest.json']);

  const offline = createWorld();
  offline.online = false;
  await assert.rejects(offline.request('./data/latest.json').answer);
});

test('데이터: 새 판이 너무 늦게 오면 저장해 둔 판으로 먼저 답하고, 늦게 온 새 판은 다음을 위해 저장한다', async () => {
  let arrive;
  const slow = new Promise((resolve) => {
    arrive = () => resolve(new Response('{"date":"new"}', { status: 200 }));
  });
  const world = createWorld({
    site: { './data/latest.json': () => slow },
    caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } },
  });

  const { answer, waits } = world.request('./data/latest.json');
  await nextTurn(); // 워커가 저장소를 열고 기다리기 시작할 때까지
  assert.equal(world.timers.length, 1, '기다리는 시간 제한이 걸려 있어야 한다');
  assert.ok(world.timers[0].ms >= 3000 && world.timers[0].ms <= 15000, `보통 연결에서 새 판을 받을 만큼은 기다려야 한다: ${world.timers[0].ms}ms`);
  world.timers[0](); // 제한 시간이 지났다
  assert.equal(await text(answer), '{"date":"old"}');

  arrive();
  await Promise.all(waits);
  assert.equal(world.saved(DATA_CACHE, './data/latest.json'), '{"date":"new"}');
});

// 화면(src/main.js)은 이 표시를 보고 "새 판을 받지 못했다"는 것을 알아, 조금 뒤에 다시 받아 본다.
// 표시가 없으면 화면은 저장해 둔 어제 판을 오늘 판으로 알고 15분 동안 다시 받지 않는다.
const SAVED_MARK = 'X-AIIA-Saved';

test('데이터: 저장해 둔 판으로 답할 때는 표시를 붙인다(오프라인, 서버 오류, 너무 늦은 응답)', async () => {
  const saved = { caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } } };

  const offline = createWorld(saved);
  offline.online = false;
  const whenOffline = await offline.request('./data/latest.json').answer;
  assert.equal(whenOffline.headers.get(SAVED_MARK), '1');
  assert.equal(whenOffline.status, 200);
  assert.equal(await whenOffline.text(), '{"date":"old"}');

  const failing = createWorld({ ...saved, site: { './data/latest.json': { status: 503, body: 'unavailable' } } });
  assert.equal((await failing.request('./data/latest.json').answer).headers.get(SAVED_MARK), '1');

  const slow = createWorld({ ...saved, site: { './data/latest.json': () => new Promise(() => {}) } });
  const { answer } = slow.request('./data/latest.json');
  await nextTurn();
  slow.timers[0](); // 제한 시간이 지났다
  assert.equal((await answer).headers.get(SAVED_MARK), '1');
});

test('데이터: 네트워크에서 받은 새 판에는 표시가 없다', async () => {
  const withSaved = createWorld({ caches: { [DATA_CACHE]: { './data/latest.json': '{"date":"old"}' } } });
  const first = withSaved.request('./data/latest.json');
  assert.equal((await first.answer).headers.get(SAVED_MARK), null);
  await Promise.all(first.waits);

  const empty = createWorld();
  assert.equal((await empty.request('./data/latest.json').answer).headers.get(SAVED_MARK), null);
});

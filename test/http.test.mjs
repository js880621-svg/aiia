import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFetchers } from '../updater/http.mjs';

// 요청을 기록하고 준비된 응답을 돌려주는 가짜 fetch
function fakeFetch(responder) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url: String(url), headers: new Headers(init.headers) });
    return responder(String(url));
  };
  return { impl, calls };
}

test('fetchText: 200이면 본문을 돌려준다', async () => {
  const { impl } = fakeFetch(() => new Response('<rss/>', { status: 200 }));
  const { fetchText } = createFetchers({ fetchImpl: impl });
  assert.equal(await fetchText('https://example.com/feed'), '<rss/>');
});

test('fetchText: 2xx가 아니면 본문을 쓰지 않고 상태 코드를 담아 실패한다', async () => {
  const { impl } = fakeFetch(() => new Response('<html>Too Many Requests</html>', { status: 429 }));
  const { fetchText } = createFetchers({ fetchImpl: impl });
  await assert.rejects(fetchText('https://example.com/feed'), /HTTP 429/);
});

test('fetchJson: JSON을 객체로 돌려준다', async () => {
  const { impl } = fakeFetch(() => Response.json({ total_count: 1, items: [{ full_name: 'a/b' }] }));
  const { fetchJson } = createFetchers({ fetchImpl: impl });
  assert.deepEqual(await fetchJson('https://api.github.com/search/repositories?q=x'), {
    total_count: 1,
    items: [{ full_name: 'a/b' }],
  });
});

test('fetchJson: 실패 응답이면 상태 코드를 담아 실패한다', async () => {
  const { impl } = fakeFetch(() => Response.json({ message: 'API rate limit exceeded' }, { status: 403 }));
  const { fetchJson } = createFetchers({ fetchImpl: impl });
  await assert.rejects(fetchJson('https://api.github.com/search/repositories?q=x'), /HTTP 403/);
});

test('GitHub 토큰은 api.github.com 요청에만 붙인다', async () => {
  const { impl, calls } = fakeFetch((url) =>
    url.startsWith('https://api.github.com/') ? Response.json({}) : new Response('<rss/>'),
  );
  const { fetchText, fetchJson } = createFetchers({ fetchImpl: impl, githubToken: 'ghs_secret' });
  await fetchJson('https://api.github.com/search/repositories?q=x');
  await fetchText('https://example.com/feed');
  await fetchText('https://api.github.com.evil.example/feed');
  assert.equal(calls[0].headers.get('authorization'), 'Bearer ghs_secret');
  assert.equal(calls[1].headers.get('authorization'), null);
  assert.equal(calls[2].headers.get('authorization'), null);
});

test('토큰이 없으면 Authorization 헤더를 보내지 않는다', async () => {
  const { impl, calls } = fakeFetch(() => Response.json({}));
  const { fetchJson } = createFetchers({ fetchImpl: impl });
  await fetchJson('https://api.github.com/search/repositories?q=x');
  assert.equal(calls[0].headers.get('authorization'), null);
});

test('모든 요청에 User-Agent를 보낸다(GitHub API는 없으면 거절한다)', async () => {
  const { impl, calls } = fakeFetch(() => Response.json({}));
  const { fetchJson } = createFetchers({ fetchImpl: impl });
  await fetchJson('https://api.github.com/search/repositories?q=x');
  assert.match(calls[0].headers.get('user-agent'), /AIIA/);
});

// 차례대로 다른 응답(또는 오류)을 내는 가짜 fetch
function scripted(steps) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url: String(url), headers: new Headers(init.headers) });
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    if (step instanceof Error) throw step;
    return step();
  };
  return { impl, calls };
}

test('연결 오류(fetch failed)는 한 번 더 시도한다', async () => {
  const { impl, calls } = scripted([new TypeError('fetch failed'), () => new Response('<rss/>')]);
  const { fetchText } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
  assert.equal(await fetchText('https://example.com/feed'), '<rss/>');
  assert.equal(calls.length, 2);
});

test('일시적인 서버 오류(502·503·504)도 한 번 더 시도한다', async () => {
  const { impl, calls } = scripted([() => new Response('bad gateway', { status: 502 }), () => new Response('<rss/>')]);
  const { fetchText } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
  assert.equal(await fetchText('https://example.com/feed'), '<rss/>');
  assert.equal(calls.length, 2);
});

test('다시 시도해도 실패하면 마지막 오류로 실패한다(세 번째는 없다)', async () => {
  const { impl, calls } = scripted([new TypeError('fetch failed'), new TypeError('fetch failed'), () => new Response('<rss/>')]);
  const { fetchText } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
  await assert.rejects(fetchText('https://example.com/feed'), /fetch failed/);
  assert.equal(calls.length, 2);
});

test('거절 응답(403·404·429)은 다시 시도하지 않는다(다시 해도 같고, 한도만 깎인다)', async () => {
  for (const status of [403, 404, 429]) {
    const { impl, calls } = scripted([() => new Response('no', { status })]);
    const { fetchText } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
    await assert.rejects(fetchText('https://example.com/feed'), new RegExp(`HTTP ${status}`));
    assert.equal(calls.length, 1, `HTTP ${status}`);
  }
});

test('GitHub 토큰에 섞인 공백·줄바꿈은 떼고 보낸다(붙여 넣다 생긴 줄바꿈 때문에 요청이 통째로 실패하지 않게)', async () => {
  const { impl, calls } = fakeFetch(() => Response.json({}));
  const { fetchJson } = createFetchers({ fetchImpl: impl, githubToken: ' ghs_se\ncret \n' });
  await fetchJson('https://api.github.com/search/repositories?q=x');
  assert.equal(calls[0].headers.get('authorization'), 'Bearer ghs_secret');
});

test('본문을 받다가 연결이 끊겨도 한 번 더 시도한다', async () => {
  const broken = () =>
    new Response(
      new ReadableStream({
        start(controller) {
          controller.error(new TypeError('terminated'));
        },
      }),
    );
  const { impl, calls } = scripted([broken, () => new Response('<rss/>')]);
  const { fetchText } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
  assert.equal(await fetchText('https://example.com/feed'), '<rss/>');
  assert.equal(calls.length, 2);
});

test('JSON이어야 할 본문이 깨져 있으면 한 번 더 받아 보고, 그래도 같으면 실패한다', async () => {
  const { impl, calls } = scripted([() => new Response('<html>오류</html>'), () => new Response('<html>오류</html>')]);
  const { fetchJson } = createFetchers({ fetchImpl: impl, retryDelayMs: 0 });
  await assert.rejects(fetchJson('https://api.github.com/search/repositories?q=x'));
  assert.equal(calls.length, 2);
});

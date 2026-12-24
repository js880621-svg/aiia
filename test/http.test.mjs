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

// 외부 사이트 요청. 실패 응답(4xx/5xx)은 본문을 쓰지 않고 오류로 돌려준다.
// 연결 오류와 일시적인 서버 오류는 잠깐 쉬었다가 한 번만 더 시도한다.

const USER_AGENT = 'AIIA-updater/1.0 (personal daily digest)';
const FEED_ACCEPT = 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*';
const GITHUB_API_ORIGIN = 'https://api.github.com';

// 다시 해 볼 만한 응답. 403·404·429 같은 거절은 다시 해도 같고 한도만 깎이므로 넣지 않는다.
const RETRY_STATUS = new Set([502, 503, 504]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function createFetchers({ fetchImpl = fetch, githubToken, timeoutMs = 20_000, retryDelayMs = 1500 } = {}) {
  // 토큰에는 공백이 없다. 붙여 넣다 섞인 줄바꿈이 있으면 헤더가 깨져 모든 요청이 실패하므로 떼어 낸다.
  const token = typeof githubToken === 'string' ? githubToken.replace(/\s+/g, '') : '';

  function attempt(url, accept) {
    const headers = { 'user-agent': USER_AGENT, accept };
    // 토큰은 GitHub API에만 보낸다. 다른 사이트로 새어 나가면 안 된다.
    if (token && new URL(url).origin === GITHUB_API_ORIGIN) {
      headers.authorization = `Bearer ${token}`;
    }
    return fetchImpl(url, { headers, redirect: 'follow', signal: AbortSignal.timeout(timeoutMs) });
  }

  // read는 응답에서 본문을 꺼내는 함수다. 본문을 받는 도중에 연결이 끊기는 일도 있으므로, 꺼내는 것까지가 한 번의 시도다.
  async function request(url, accept, read) {
    try {
      const response = await attempt(url, accept);
      if (!RETRY_STATUS.has(response.status)) {
        if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { final: true });
        return await read(response);
      }
    } catch (err) {
      if (err.final) throw err; // 거절 응답은 다시 해도 같다
      // 그 밖(연결 오류, 시간 초과, 받다가 끊김)은 아래에서 한 번 더 시도한다
    }
    await sleep(retryDelayMs);
    const response = await attempt(url, accept); // 이번에도 안 되면 그 오류가 그대로 나간다
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return read(response);
  }

  return {
    fetchText(url, { accept = FEED_ACCEPT } = {}) {
      return request(url, accept, (response) => response.text());
    },
    fetchJson(url, { accept = 'application/vnd.github+json' } = {}) {
      return request(url, accept, (response) => response.json());
    },
  };
}

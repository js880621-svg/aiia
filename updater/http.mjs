// 외부 사이트 요청. 실패 응답(4xx/5xx)은 본문을 쓰지 않고 오류로 돌려준다.

const USER_AGENT = 'AIIA-updater/1.0 (personal daily digest)';
const FEED_ACCEPT = 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*';
const GITHUB_API_ORIGIN = 'https://api.github.com';

export function createFetchers({ fetchImpl = fetch, githubToken, timeoutMs = 20_000 } = {}) {
  async function request(url, accept) {
    const headers = { 'user-agent': USER_AGENT, accept };
    // 토큰은 GitHub API에만 보낸다. 다른 사이트로 새어 나가면 안 된다.
    if (githubToken && new URL(url).origin === GITHUB_API_ORIGIN) {
      headers.authorization = `Bearer ${githubToken}`;
    }
    const response = await fetchImpl(url, {
      headers,
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response;
  }

  return {
    async fetchText(url, { accept = FEED_ACCEPT } = {}) {
      return (await request(url, accept)).text();
    },
    async fetchJson(url, { accept = 'application/vnd.github+json' } = {}) {
      return (await request(url, accept)).json();
    },
  };
}

// "예전부터 지금까지 많이 쓰는 것" 목록(app/src/lineup.js)의 오늘 별 수를 GitHub에서 받아 온다.
// 목록과 설명은 손으로 고른 고정 내용이고, 별 수만 매일 새로 받는다.
// GitHub 검색은 repo:소유자/이름 조건을 여러 개 쓰면 그 저장소들을 한 번에 돌려준다.

const SEARCH = 'https://api.github.com/search/repositories';

/** 저장소 목록을 chunk개씩 나눠, 한 번에 묻는 검색 주소들을 만든다. */
export function lineupSearchUrls(repos, chunk = 10) {
  const urls = [];
  for (let start = 0; start < repos.length; start += chunk) {
    const part = repos.slice(start, start + chunk);
    const q = part.map((repo) => `repo:${repo}`).join(' ');
    urls.push(`${SEARCH}?q=${encodeURIComponent(q)}&per_page=${part.length}`);
  }
  return urls;
}

/** 검색 결과들에서 물어본 저장소의 별 수만 뽑는다: { 'owner/repo': 별 수 }. */
export function starsFromSearch(results, repos) {
  const wanted = new Map(repos.map((repo) => [repo.toLowerCase(), repo]));
  const stars = {};
  for (const result of results) {
    for (const item of Array.isArray(result?.items) ? result.items : []) {
      const repo = wanted.get(String(item?.full_name).toLowerCase());
      if (repo && Number.isFinite(item.stargazers_count)) stars[repo] = item.stargazers_count;
    }
  }
  return stars;
}

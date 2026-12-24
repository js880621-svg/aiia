// GitHub 검색 결과에서 "요즘 뜨는 AI 저장소"를 고른다.
// GitHub에는 공식 트렌딩 API가 없어서, 최근에 만들어진 저장소를 별 개수로 찾고
// "공개 후 하루 평균 별 수"로 순위를 매긴다.
import { stripHtml, truncate } from './feeds.mjs';

const DAY = 864e5;
const MIN_STARS = 50;

const SECTION_LABELS = {
  new: '새로 뜨는 AI 프로젝트',
  tools: '플러그인 · MCP · 에이전트 도구',
};

// 학습용 앱에 어울리지 않는 저장소(성인물, 게임 치트, 도박 등)
const BLOCKLIST =
  /uncensored|nsfw|18\+|\badults?\b|porn|hentai|waifu|futa|\bnudes?\b|onlyfans|\bhot ai\b|aimbot|\bcheats?\b|keygen|casino|betting/i;

const TOOL_PATTERN =
  /\bmcp\b|plug-?ins?\b|\bextensions?\b|claude[- ]code|agent[- ]skills?|\bskills?\b|\bcodex\b|cursor[- ]rules|\bsub-?agents?\b|\bhooks?\b/i;

const isoDay = (date) => date.toISOString().slice(0, 10);

/** 오늘 기준 검색어. 논리 연산자는 검색어 하나에 5개까지만 쓸 수 있다(GitHub 제한). */
export function buildTrendQueries(now) {
  const since = (days) => isoDay(new Date(now.getTime() - days * DAY));
  return [
    { id: 'general', q: `ai OR llm OR agent OR gpt OR claude created:>${since(14)}` },
    { id: 'tools', q: `mcp OR "claude code" OR "agent skills" OR codex OR plugin created:>${since(30)}` },
  ];
}

export function searchUrl(q, perPage = 30) {
  return `https://api.github.com/search/repositories?q=${encodeURIComponent(q)}&sort=stars&order=desc&per_page=${perPage}`;
}

export function readmeUrl(fullName) {
  return `https://api.github.com/repos/${fullName}/readme`;
}

/** GitHub API의 저장소 항목을 앱이 쓰는 형태로 바꾼다. */
export function normalizeRepo(item, now) {
  const exactDays = Math.max(1, (now.getTime() - Date.parse(item.created_at)) / DAY);
  return {
    id: item.full_name,
    name: item.full_name,
    url: item.html_url,
    description: (item.description ?? '').trim(),
    stars: item.stargazers_count,
    language: item.language ?? null,
    topics: item.topics ?? [],
    createdAt: item.created_at,
    ageDays: Math.round(exactDays),
    starsPerDay: Math.round(item.stargazers_count / exactDays),
  };
}

const searchableText = (repo) => `${repo.name} ${repo.description} ${repo.topics.join(' ')}`;

/** 보여 줄 가치가 없는 저장소인가: 포크, 보관됨, 설명 없음, 별이 너무 적음, 차단 표현. */
export function isJunkRepo(repo, raw = {}) {
  if (raw.fork || raw.archived) return true;
  if (!repo.description || repo.stars < MIN_STARS) return true;
  return BLOCKLIST.test(searchableText(repo));
}

/** 플러그인·MCP·스킬·확장이면 'tools', 그 밖에는 'new'. */
export function classifyRepo(repo) {
  return TOOL_PATTERN.test(searchableText(repo)) ? 'tools' : 'new';
}

/** 검색 결과(여러 검색의 합)를 두 묶음으로 나누고, 하루 평균 별 수 순으로 perSection개씩 남긴다. */
export function selectTrends(rawItems, now, { perSection = 7 } = {}) {
  const seen = new Set();
  const groups = { new: [], tools: [] };
  for (const raw of rawItems) {
    if (seen.has(raw.full_name)) continue;
    seen.add(raw.full_name);
    const repo = normalizeRepo(raw, now);
    if (isJunkRepo(repo, raw)) continue;
    groups[classifyRepo(repo)].push(repo);
  }
  return Object.entries(groups)
    .map(([id, items]) => ({
      id,
      label: SECTION_LABELS[id],
      items: items.sort((a, b) => b.starsPerDay - a.starsPerDay).slice(0, perSection),
    }))
    .filter((section) => section.items.length > 0);
}

/** README(마크다운)에서 배지·이미지·HTML·링크 문법을 걷어 내고 앞부분 글자만 남긴다. */
export function cleanReadme(markdown, max = 1200) {
  const text = String(markdown ?? '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // 이미지, 배지
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1') // 링크 → 글자만
    .replace(/```[\w-]*/g, '') // 코드 블록 표시
    .replace(/^\s{0,3}#{1,6}\s*/gm, '') // 제목 표시
    .replace(/^\s{0,3}>\s?/gm, '') // 인용 표시
    .replace(/[*`]/g, ''); // 강조, 인라인 코드
  return truncate(stripHtml(text), max);
}

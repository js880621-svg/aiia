// GitHub 검색 결과에서 "요즘 뜨는 AI 저장소"를 고른다.
// GitHub에는 공식 트렌딩 API가 없어서, 최근에 만들어진 저장소를 별 개수로 찾고
// "공개 후 하루 평균 별 수"로 순위를 매긴다.
import { stripHtml, truncate } from './feeds.mjs';
import { fridayOf, trendPeriod } from '../app/src/weekly.js';
import { kstDate } from './study.mjs';

const DAY = 864e5;
const MIN_STARS = 50;

const SECTION_LABELS = {
  new: '새로 뜨는 AI 프로젝트',
  tools: '플러그인 · MCP · 에이전트 도구',
};

// 학습용 앱에 어울리지 않는 저장소(성인물, 게임 치트, 도박, 욕설이 든 이름 등)
const BLOCKLIST =
  /uncensored|nsfw|18\+|\badults?\b|porn|hentai|waifu|futa|\bnudes?\b|onlyfans|\bhot ai\b|aimbot|\bcheats?\b|keygen|casino|betting|f[-*u]ck|\bsh[i*]t\b|\bbitch/i;

const TOOL_PATTERN =
  /\bmcp\b|plug-?ins?\b|\bextensions?\b|claude[- ]code|agent[- ]skills?|\bskills?\b|\bcodex\b|cursor[- ]rules|\bsub-?agents?\b|\bhooks?\b/i;

/** 날짜 범위 양 끝을 모두 포함한다. 직전 금요일 0시부터 목요일 마지막 초까지. */
export function buildTrendQueries(now) {
  const { start, last } = trendPeriod(fridayOf(kstDate(now)));
  const range = `created:${start}T00:00:00+09:00..${last}T23:59:59+09:00`;
  return [
    { id: 'general', q: `ai OR llm OR agent OR gpt OR claude ${range}` },
    { id: 'tools', q: `mcp OR "claude code" OR "agent skills" OR codex OR plugin ${range}` },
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

// AI가 그림을 그려 주지 못한 저장소에 붙이는, 종류별 일반 그림. 그 저장소만의 내용은 아니므로 그림 아래에 그렇게 적는다.
const CATEGORY_NOTE = '종류로 본 일반적인 흐름입니다';
const categoryFlow = (...steps) => ({ type: 'flow', steps: steps.map(([icon, label]) => ({ icon, label })), caption: CATEGORY_NOTE });
const CATEGORY_PICTURES = [
  [/\bmcp\b/i, categoryFlow(['agent', 'AI 앱'], ['plug', 'MCP로 연결'], ['tool', '바깥 도구·자료'])],
  [/\bagents?\b|\bagentic\b|에이전트/i, categoryFlow(['chat', '할 일을 맡김'], ['agent', 'AI가 계획·실행'], ['target', '결과'])],
  [/plug-?ins?\b|\bextensions?\b|\bskills?\b|플러그인/i, categoryFlow(['agent', 'AI 도구'], ['puzzle', '기능을 끼움'], ['spark', '새로 할 수 있는 일'])],
];

/**
 * 저장소의 이름·설명·토픽으로 종류(MCP, 에이전트, 플러그인·스킬)를 알 수 있으면 그 종류의 일반적인 흐름 그림을 준다.
 * 알 수 없으면 null: 내용과 다른 그림을 보여 주느니 없는 편이 낫다.
 */
export function categoryPicture(repo) {
  const text = searchableText(repo);
  const found = CATEGORY_PICTURES.find(([pattern]) => pattern.test(text));
  return found ? structuredClone(found[1]) : null;
}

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

/** 검색 결과(여러 검색의 합)를 두 묶음으로 나누고, 하루 평균 별 수 순으로 perSection개씩 남긴다(주지 않으면 전부). */
export function selectTrends(rawItems, now, { perSection = Infinity } = {}) {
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

// 하루치 판(edition)을 만든다: 수집 → 선별 → AI 정리 → 앱 데이터 조립.
// 네트워크와 AI는 바깥에서 주입받는다(테스트에서 가짜로 바꿀 수 있게).
import { parseFeed } from './feeds.mjs';
import { selectCandidates } from './news.mjs';
import { buildTrendQueries, searchUrl, readmeUrl, selectTrends, cleanReadme } from './github.mjs';
import { lineupSearchUrls, starsFromSearch } from './lineup.mjs';
import { kstDate, pickGlossaryConcept, recordConcept, conceptProviderOrder } from './study.mjs';
import {
  newsTask,
  krNewsTask,
  applyNews,
  plainNews,
  trendsTask,
  applyTrends,
  plainTrends,
  conceptTask,
  applyConcept,
  glossaryConcept,
} from './tasks.mjs';

// 과제마다 먼저 맡는 AI. 실패하면 다른 쪽이 이어받는다. (오늘의 개념은 하루씩 번갈아 맡는다.)
const NEWS_ORDER = ['openai', 'anthropic']; // 해외 뉴스
const KR_NEWS_ORDER = ['anthropic', 'openai']; // 국내 뉴스
const TRENDS_ORDER = ['anthropic', 'openai'];

const KR_NEWS_LIMIT = 8;

const RECENT_TERMS = 60; // 이 개수만큼의 최근 개념은 다시 고르지 않는다
const README_ACCEPT = 'application/vnd.github.raw+json';

const reason = (err) => String(err?.message ?? err);

export async function buildEdition({ now, feeds, chapters, glossary, history = [], lineupRepos = [], fetchText, fetchJson, llm }) {
  const date = kstDate(now);
  const ok = [];
  const failed = [];
  const warnings = [];

  // 0) 쓸 수 있는 AI인지 먼저 확인한다(키 없음·만료, 없는 모델 이름). 못 쓰면 README도 받지 않는다.
  await llm.preflight();

  // 1) 뉴스 피드
  const feedResults = await Promise.allSettled(
    feeds.map(async (feed) => parseFeed(await fetchText(feed.url), feed)),
  );
  const items = [];
  feedResults.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      ok.push(feeds[index].name);
      items.push(...result.value);
    } else {
      failed.push({ name: feeds[index].name, error: reason(result.reason) });
    }
  });
  // 피드마다 기사가 어느 탭의 후보가 되는지 정해져 있다(pools). 설정이 없으면 해외 뉴스 후보다.
  const poolsOf = new Map(feeds.map((feed) => [feed.id, feed.pools ?? ['world']]));
  const inPool = (pool) => (item) => poolsOf.get(item.sourceId)?.includes(pool);
  const candidates = selectCandidates(items.filter(inPool('world')), { now });
  const krCandidates = selectCandidates(items.filter(inPool('kr')), { now, idPrefix: 'k', perSource: 5, limit: 45 });

  // 2) GitHub 검색. 분당 요청 수 제한이 빡빡해서 차례로 부른다.
  const rawRepos = [];
  for (const query of buildTrendQueries(now)) {
    const name = `GitHub 검색(${query.id})`;
    try {
      const result = await fetchJson(searchUrl(query.q));
      rawRepos.push(...(result.items ?? []));
      ok.push(name);
    } catch (err) {
      failed.push({ name, error: reason(err) });
    }
  }
  const sections = selectTrends(rawRepos, now);
  const repos = sections.flatMap((section) => section.items);

  // 2-1) "예전부터 많이 쓰는 것" 목록의 오늘 별 수. 못 받아도 판은 만든다(앱은 별 수 없이 목록을 보여 준다).
  let lineupStars = {};
  if (lineupRepos.length > 0) {
    const name = 'GitHub 라인업 별 수';
    try {
      const results = [];
      for (const url of lineupSearchUrls(lineupRepos)) results.push(await fetchJson(url));
      lineupStars = starsFromSearch(results, lineupRepos);
      ok.push(name);
    } catch (err) {
      failed.push({ name, error: reason(err) });
    }
  }

  if (candidates.length === 0 && krCandidates.length === 0 && repos.length === 0) {
    const detail = failed.map((f) => `${f.name}(${f.error})`).join(', ') || '모은 항목이 없음';
    throw new Error(`뉴스와 트렌드를 하나도 수집하지 못했습니다: ${detail}`);
  }

  // 3) README. AI에게 줄 참고 자료이므로 AI를 쓸 수 있을 때만 읽는다.
  const readmes = new Map();
  if (llm.available() && repos.length > 0) {
    const results = await Promise.allSettled(
      repos.map(async (repo) => {
        readmes.set(repo.id, cleanReadme(await fetchText(readmeUrl(repo.id), { accept: README_ACCEPT })));
      }),
    );
    const missing = results.filter((result) => result.status === 'rejected').length;
    if (missing > 0) {
      warnings.push(`README ${repos.length}개 중 ${missing}개를 읽지 못해, 그 저장소는 설명만 보고 소개를 썼습니다.`);
    }
  }

  // 4) AI 정리. 과제들을 동시에 맡긴다.
  const headlines = [
    ...candidates.slice(0, 12).map((candidate) => candidate.title),
    ...krCandidates.slice(0, 6).map((candidate) => candidate.title),
    ...repos.slice(0, 8).map((repo) => `GitHub 저장소 ${repo.name}: ${repo.description}`),
  ];
  // 같은 날 다시 실행할 때 오늘 이미 만든 개념을 "다룬 것"으로 치면 개념이 매번 바뀌므로, 오늘 것은 뺀다.
  const recentTerms = history
    .filter((entry) => entry.date !== date)
    .slice(0, RECENT_TERMS)
    .map((entry) => entry.term);

  const [newsOut, krOut, trendsOut, conceptOut] = await Promise.all([
    candidates.length > 0 ? llm.run(NEWS_ORDER, newsTask(candidates, { date })) : null,
    krCandidates.length > 0 ? llm.run(KR_NEWS_ORDER, krNewsTask(krCandidates, { date, limit: KR_NEWS_LIMIT })) : null,
    repos.length > 0 ? llm.run(TRENDS_ORDER, trendsTask(repos, readmes)) : null,
    llm.run(conceptProviderOrder(date), conceptTask({ date, headlines, recentTerms, chapters })),
  ]);

  // 5) 조립. AI가 못 한 부분은 원문·기본 사전으로 채운다.
  // 국내 탭에 실린 기사는 해외 탭에서 뺀다(같은 기사가 두 탭에 나오지 않게).
  const kr = krOut ? applyNews(krCandidates, krOut.data, krOut.by, KR_NEWS_LIMIT) : plainNews(krCandidates, KR_NEWS_LIMIT);
  const krUrls = new Set(kr.news.map((item) => item.url));
  const notInKr = (item) => !krUrls.has(item.url);
  const world = newsOut ? applyNews(candidates, newsOut.data, newsOut.by) : plainNews(candidates.filter(notInKr));
  const briefing = world.briefing;
  const news = world.news.filter(notInKr);
  const trendSections = trendsOut ? applyTrends(sections, trendsOut.data, trendsOut.by) : plainTrends(sections);
  const concept = conceptOut
    ? applyConcept(conceptOut.data, conceptOut.by, date)
    : glossaryConcept(pickGlossaryConcept(date, glossary, recentTerms), date);

  if (!newsOut && !krOut && !trendsOut && !conceptOut) {
    warnings.push('AI 요약 없이 만든 판입니다: 뉴스·트렌드는 원문 그대로, 오늘의 개념은 기본 사전에서 가져왔습니다.');
  }

  return {
    latest: {
      schema: 1,
      date,
      generatedAt: now.toISOString(),
      briefing, // 해외 뉴스의 "오늘의 흐름"
      news, // 해외 뉴스
      newsKr: { briefing: kr.briefing, items: kr.news }, // 국내 뉴스
      trends: { sections: trendSections, lineupStars },
      concept,
      meta: {
        models: llm.models(),
        sources: { ok, failed },
        warnings: [...warnings, ...llm.warnings],
      },
    },
    concepts: recordConcept(history, concept),
  };
}

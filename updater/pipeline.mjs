// 하루치 판(edition)을 만든다: 수집 → 선별 → AI 정리 → 앱 데이터 조립.
// 네트워크와 AI는 바깥에서 주입받는다(테스트에서 가짜로 바꿀 수 있게).
import { parseFeed } from './feeds.mjs';
import { selectCandidates } from './news.mjs';
import { buildTrendQueries, searchUrl, readmeUrl, selectTrends, cleanReadme } from './github.mjs';
import { kstDate, pickGlossaryConcept, recordConcept, conceptProviderOrder } from './study.mjs';
import {
  newsTask,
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
const NEWS_ORDER = ['openai', 'anthropic'];
const TRENDS_ORDER = ['anthropic', 'openai'];

const RECENT_TERMS = 60; // 이 개수만큼의 최근 개념은 다시 고르지 않는다
const README_ACCEPT = 'application/vnd.github.raw+json';

const reason = (err) => String(err?.message ?? err);

export async function buildEdition({ now, feeds, chapters, glossary, history = [], fetchText, fetchJson, llm }) {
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
  const candidates = selectCandidates(items, { now });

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

  if (candidates.length === 0 && repos.length === 0) {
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

  // 4) AI 정리. 세 과제를 동시에 맡긴다.
  const headlines = [
    ...candidates.slice(0, 15).map((candidate) => candidate.title),
    ...repos.slice(0, 8).map((repo) => `GitHub 저장소 ${repo.name}: ${repo.description}`),
  ];
  // 같은 날 다시 실행할 때 오늘 이미 만든 개념을 "다룬 것"으로 치면 개념이 매번 바뀌므로, 오늘 것은 뺀다.
  const recentTerms = history
    .filter((entry) => entry.date !== date)
    .slice(0, RECENT_TERMS)
    .map((entry) => entry.term);

  const [newsOut, trendsOut, conceptOut] = await Promise.all([
    candidates.length > 0 ? llm.run(NEWS_ORDER, newsTask(candidates, { date })) : null,
    repos.length > 0 ? llm.run(TRENDS_ORDER, trendsTask(repos, readmes)) : null,
    llm.run(conceptProviderOrder(date), conceptTask({ date, headlines, recentTerms, chapters })),
  ]);

  // 5) 조립. AI가 못 한 부분은 원문·기본 사전으로 채운다.
  const { briefing, news } = newsOut ? applyNews(candidates, newsOut.data, newsOut.by) : plainNews(candidates);
  const trendSections = trendsOut ? applyTrends(sections, trendsOut.data, trendsOut.by) : plainTrends(sections);
  const concept = conceptOut
    ? applyConcept(conceptOut.data, conceptOut.by, date)
    : glossaryConcept(pickGlossaryConcept(date, glossary, recentTerms), date);

  if (!newsOut && !trendsOut && !conceptOut) {
    warnings.push('AI 요약 없이 만든 판입니다: 뉴스·트렌드는 원문 그대로, 오늘의 개념은 기본 사전에서 가져왔습니다.');
  }

  return {
    latest: {
      schema: 1,
      date,
      generatedAt: now.toISOString(),
      briefing,
      news,
      trends: { sections: trendSections },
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

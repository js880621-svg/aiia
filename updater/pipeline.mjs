// 하루치 판(edition)을 만든다: 수집 → 선별 → AI 정리 → 앱 데이터 조립.
// 네트워크와 AI는 바깥에서 주입받는다(테스트에서 가짜로 바꿀 수 있게).
import { DAILY } from './config.mjs';
import { parseFeed } from './feeds.mjs';
import { selectCandidates, looksForeign, sameStory } from './news.mjs';
import { coveredTitles, notShown, shownRecord } from './shown.mjs';
import { buildTrendQueries, searchUrl, readmeUrl, selectTrends, cleanReadme } from './github.mjs';
import { lineupSearchUrls, starsFromSearch } from './lineup.mjs';
import { briefError } from './redact.mjs';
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

// 트렌드는 묶음마다 DAILY.trends개를 싣는데, AI가 "AI와 무관하다"며 빼는 저장소가 거의 날마다 나온다.
// 그래서 묶음마다 이만큼 더 소개를 맡겨 두었다가 빈자리를 채우고, 빠진 것이 없으면 싣지 않는다.
const TRENDS_SPARE = 1;

const RECENT_TERMS = 60; // 이 개수만큼의 최근 개념은 다시 고르지 않는다
const README_ACCEPT = 'application/vnd.github.raw+json';

// 수집 실패 이유도 공개되는 데이터에 실리므로, 토큰처럼 보이는 글자는 가리고 짧게 남긴다.
const reason = briefError;

// 이미 실린 기사들과 같은 기사(같은 주소·같은 제목)가 아닌 것만 남기는 거름망
const notIn = (published) => {
  const same = sameStory(published);
  return (item) => !same(item);
};

/**
 * @param previous 직전에 만든 판(latest.json의 내용). 거기 실린 기사는 다시 싣지 않는다. 없으면 null.
 */
export async function buildEdition({ now, feeds, chapters, glossary, history = [], previous = null, lineupRepos = [], fetchText, fetchJson, llm }) {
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
  // 앞선 날의 판에 실린 기사는 후보에서 뺀다. 후보는 지난 36시간에서 고르므로, 빼지 않으면 어제 실린 기사가
  // 오늘도 뽑혀 "업데이트가 안 된 것"처럼 보인다(shown.mjs). 같은 사건을 다른 매체가 다시 쓴 기사는 주소로는
  // 걸러지지 않으므로, 앞선 날에 다룬 제목(covered)을 AI에게 알려 가려내게 한다.
  const shown = shownRecord(previous, date);
  const fresh = notShown(shown, date);
  const covered = coveredTitles(shown, date);
  const pickCandidates = (pool, label, options) => {
    const pooled = items.filter(inPool(pool));
    const unseen = selectCandidates(pooled.filter(fresh), options);
    if (unseen.length > 0) return { list: unseen, covered };
    // 새 기사가 하나도 없는 날: 탭을 비우지 않고 이미 실린 기사를 다시 후보로 삼는다. 이때 그 기사들이 곧
    // "이미 다룬 소식"이므로, 제목을 알리며 "새 내용이 있을 때만 고르라"고 하면 고를 것이 없어진다. 알리지 않는다.
    const all = selectCandidates(pooled, options);
    if (all.length > 0) warnings.push(`${label}: 새로 수집된 기사가 없어 앞선 날에 실린 기사를 다시 실었습니다.`);
    return { list: all, covered: [] };
  };
  const worldPick = pickCandidates('world', '해외 뉴스', { now });
  const krPick = pickCandidates('kr', '국내 뉴스', { now, idPrefix: 'k', perSource: 5, limit: 45 });
  const candidates = worldPick.list;
  const krCandidates = krPick.list;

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
  const sections = selectTrends(rawRepos, now, { perSection: DAILY.trends + TRENDS_SPARE });
  const repos = sections.flatMap((section) => section.items);

  // 2-1) "예전부터 많이 쓰는 것" 목록의 오늘 별 수. 못 받아도 판은 만든다(앱은 별 수 없이 목록을 보여 준다).
  let lineupStars = {};
  if (lineupRepos.length > 0) {
    const name = 'GitHub 라인업 별 수';
    // 저장소가 많아 여러 번에 나눠 묻는다. 한 번이 실패해도 이미 받은 별 수는 쓴다.
    const results = [];
    let firstError = null;
    for (const url of lineupSearchUrls(lineupRepos)) {
      try {
        results.push(await fetchJson(url));
      } catch (err) {
        firstError ??= err;
      }
    }
    lineupStars = starsFromSearch(results, lineupRepos);
    if (firstError) {
      failed.push({ name, error: reason(firstError) });
    } else {
      ok.push(name);
      // 요청은 됐는데 답에 없는 저장소: 이름이 바뀌었거나 없어졌을 수 있다. 조용히 빈칸으로 두지 않고 알린다.
      const missing = lineupRepos.filter((repo) => !(repo in lineupStars));
      if (missing.length > 0) {
        warnings.push(`라인업 저장소 ${missing.length}곳의 별 수를 받지 못했습니다(이름이 바뀌었는지 확인 필요): ${missing.join(', ')}`);
      }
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
      warnings.push(`README ${repos.length}개 중 ${missing}개를 읽지 못했습니다(그 저장소는 설명만 참고).`);
    }
  }

  // 4) AI 정리.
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

  // 뉴스는 국내 → 해외 순서로 맡긴다. 국내 탭에 싣기로 한 기사를 해외 후보에서 미리 빼야
  // 같은 기사가 두 탭에 나오지 않고, 해외 탭의 건수와 "오늘의 흐름"이 실제 목록과 어긋나지 않는다.
  async function newsWork() {
    const krOut = krCandidates.length > 0 ? await llm.run(KR_NEWS_ORDER, krNewsTask(krCandidates, { date, limit: DAILY.newsKr, covered: krPick.covered })) : null;
    const krByAi = krOut ? applyNews(krCandidates, krOut.data, krOut.by, DAILY.newsKr) : null;

    const worldCandidates = krByAi ? candidates.filter(notIn(krByAi.news)) : candidates;
    const newsOut = worldCandidates.length > 0 ? await llm.run(NEWS_ORDER, newsTask(worldCandidates, { date, limit: DAILY.news, covered: worldPick.covered })) : null;
    const worldByAi = newsOut ? applyNews(worldCandidates, newsOut.data, newsOut.by, DAILY.news) : null;

    // AI가 못 한 쪽은 원문 그대로 싣는다. 내용을 판단할 수 없으므로 매체와 제목으로 어림잡아 나눈다:
    //   국내 탭 = 국내 후보 가운데 제목이 해외 소식처럼 보이지 않는 것
    //   해외 탭 = 해외 전용 매체의 기사 + 국내외를 함께 다루는 매체의 기사 가운데 제목이 해외 소식처럼 보이는 것
    // 어느 쪽이든 다른 탭에 이미 실린 기사는 뺀다.
    const worldOnly = (item) => !poolsOf.get(item.sourceId)?.includes('kr');
    const krPool = krCandidates.filter(notIn(worldByAi?.news ?? []));
    const domesticLooking = krPool.filter((item) => !looksForeign(item.title));
    // 어림짐작이 후보를 모두 걸러 버렸으면(그날 기사 제목마다 해외 이름이 있는 경우) 탭을 비우지 않고 거르지 않은 목록을 쓴다.
    const kr = krByAi ?? plainNews(domesticLooking.length > 0 ? domesticLooking : krPool, DAILY.newsKr);
    const world =
      worldByAi ?? plainNews(worldCandidates.filter((item) => worldOnly(item) || looksForeign(item.title)).filter(notIn(kr.news)), DAILY.news);
    return { kr, world, usedAi: Boolean(krOut || newsOut) };
  }

  // 트렌드와 오늘의 개념은 뉴스와 상관없으므로 그동안 함께 진행한다.
  const [newsResult, trendsOut, conceptOut] = await Promise.all([
    newsWork(),
    repos.length > 0 ? llm.run(TRENDS_ORDER, trendsTask(repos, readmes)) : null,
    llm.run(conceptProviderOrder(date), conceptTask({ date, headlines, recentTerms, chapters })),
  ]);

  // 5) 조립. AI가 못 한 부분은 원문·기본 사전으로 채운다.
  const { kr, world } = newsResult;
  const briefing = world.briefing;
  const news = world.news;
  const trendSections = trendsOut ? applyTrends(sections, trendsOut.data, trendsOut.by, DAILY.trends) : plainTrends(sections, DAILY.trends);
  const concept = conceptOut
    ? applyConcept(conceptOut.data, conceptOut.by, date)
    : glossaryConcept(pickGlossaryConcept(date, glossary, recentTerms), date);

  if (!newsResult.usedAi && !trendsOut && !conceptOut) {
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
      shown, // 지금까지의 판에 실린 기사. 다음 실행이 다시 고르지 않도록 남기는 기록이다(앱은 쓰지 않는다)
    },
    concepts: recordConcept(history, concept),
  };
}

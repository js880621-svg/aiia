// 수집 → 선별 → AI 정리 → 데이터 조립 전체를, 가짜 네트워크와 가짜 AI로 돌려 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildEdition } from '../updater/pipeline.mjs';
import { createLlm } from '../updater/llm.mjs';

const NOW = new Date('2026-12-24T00:30:00.000Z'); // 한국 시간 12월 24일 09:30

const FEEDS = [
  { id: 'aitimes', name: 'AI타임스', url: 'https://feeds.test/aitimes', lang: 'ko', tz: '+09:00', focus: 'ai' },
  { id: 'openai', name: 'OpenAI', url: 'https://feeds.test/openai', lang: 'en', focus: 'ai' },
  { id: 'broken', name: '고장난 피드', url: 'https://feeds.test/broken', lang: 'en', focus: 'ai' },
];

const rss = (items) =>
  `<rss version="2.0"><channel><title>t</title>${items
    .map(
      (i) =>
        `<item><title>${i.title}</title><link>${i.link}</link><description>${i.desc}</description><pubDate>${i.date}</pubDate></item>`,
    )
    .join('')}</channel></rss>`;

const FEED_BODIES = {
  'https://feeds.test/aitimes': rss([
    { title: '국내 AI 기본법 시행', link: 'https://aitimes.test/1', desc: '시행령이 발표됐다.', date: '2026-12-24 08:00:00' },
    { title: 'AI 반도체 투자 확대', link: 'https://aitimes.test/2', desc: '투자 계획 발표.', date: '2026-12-24 07:00:00' },
  ]),
  'https://feeds.test/openai': rss([
    { title: 'A new reasoning model', link: 'https://openai.test/1', desc: 'Available today.', date: 'Wed, 23 Dec 2026 12:00:00 GMT' },
  ]),
};

function apiRepo(over = {}) {
  return {
    id: 1,
    full_name: 'a/fast',
    html_url: 'https://github.com/a/fast',
    description: 'An agent runtime',
    stargazers_count: 4000,
    language: 'Rust',
    topics: ['ai-agents'],
    created_at: '2026-12-14T00:30:00Z',
    pushed_at: '2026-12-23T00:00:00Z',
    fork: false,
    archived: false,
    ...over,
  };
}
const SEARCH_RESULT = {
  total_count: 2,
  incomplete_results: false,
  items: [
    apiRepo(),
    apiRepo({ id: 2, full_name: 'b/mcp-kit', html_url: 'https://github.com/b/mcp-kit', description: 'MCP server toolkit', stargazers_count: 2000 }),
  ],
};

const fetchText = async (url) => {
  if (FEED_BODIES[url]) return FEED_BODIES[url];
  if (url === 'https://feeds.test/broken') throw new Error('HTTP 429');
  if (url === 'https://api.github.com/repos/a/fast/readme') return '# Fast\n\nAn agent runtime written in Rust.';
  throw new Error('HTTP 404');
};
const fetchJson = async (url) => {
  if (url.startsWith('https://api.github.com/search/repositories')) return SEARCH_RESULT;
  throw new Error('HTTP 404');
};

const CHAPTERS = [{ id: 'ch1', title: 'AI란 무엇인가' }];
const GLOSSARY = [
  {
    term: '토큰',
    oneLine: '모델이 글을 다루는 최소 단위.',
    body: ['문단1', '문단2'],
    analogy: '레고 블록.',
    chapter: 'ch1',
    quiz: { q: '토큰이란?', choices: ['가', '나', '다'], answer: 0, why: '가.' },
  },
];

function base(over = {}) {
  return { now: NOW, feeds: FEEDS, chapters: CHAPTERS, glossary: GLOSSARY, history: [], fetchText, fetchJson, llm: createLlm({}), ...over };
}

// 과제 이름에 따라 준비된 답을 하는 가짜 AI. 받은 과제를 기록한다.
const CANNED = {
  news: {
    briefing: ['기본법이 시행됐다.', '반도체 투자가 늘었다.', '새 모델이 나왔다.'],
    picks: [
      { id: 'n3', titleKo: '새 추론 모델 공개', summaryKo: '오늘부터 쓸 수 있다.', whyKo: '추론 성능의 기준이 바뀐다.', tag: '모델' },
      { id: 'n1', titleKo: 'AI 기본법 시행', summaryKo: '시행령이 나왔다.', whyKo: '국내 규제의 출발점이다.', tag: '정책' },
    ],
  },
  trends: {
    items: [
      { id: 'a/fast', summaryKo: 'Rust로 만든 에이전트 실행기.', useKo: '에이전트를 직접 돌려 보려는 사람.', tag: '에이전트', skip: false },
      { id: 'b/mcp-kit', summaryKo: '', useKo: '', tag: '기타', skip: true },
    ],
  },
  concept: {
    term: '추론 모델',
    oneLine: '답하기 전에 단계적으로 생각하는 모델.',
    paragraphs: ['무엇인가.', '어떻게 동작하나.', '오늘 소식과의 연결.'],
    analogy: '풀이 과정을 적는 학생.',
    chapter: 'ch1',
    quiz: { question: '추론 모델의 특징은?', choices: ['가', '나', '다', '라'], answerIndex: 1, explanation: '나.' },
  },
};
function fakeProvider(id, model) {
  const tasks = [];
  return {
    id,
    label: id === 'openai' ? 'GPT' : 'Claude',
    model,
    tasks,
    async generate(task) {
      tasks.push(task);
      return { data: CANNED[task.name], model };
    },
  };
}

test('AI 없이: 뉴스·트렌드는 원문 그대로, 개념은 기본 사전에서 가져오고 그 사실을 경고로 남긴다', async () => {
  const { latest, concepts } = await buildEdition(base());

  assert.equal(latest.schema, 1);
  assert.equal(latest.date, '2026-12-24');
  assert.equal(latest.generatedAt, '2026-12-24T00:30:00.000Z');

  // 최근 순 후보: n1=aitimes/1(08:00 KST), n2=aitimes/2(07:00 KST), n3=openai/1 → 소스를 번갈아 싣는다
  assert.deepEqual(latest.news.map((n) => n.url), ['https://aitimes.test/1', 'https://openai.test/1', 'https://aitimes.test/2']);
  assert.ok(latest.news.every((n) => n.titleKo === null && n.summaryKo === null && n.by === null));
  assert.equal(latest.briefing, null);

  assert.deepEqual(
    latest.trends.sections.map((s) => [s.id, s.items.map((r) => r.id)]),
    [
      ['new', ['a/fast']],
      ['tools', ['b/mcp-kit']],
    ],
  );
  assert.equal(latest.trends.sections[0].items[0].summaryKo, null);

  assert.equal(latest.concept.term, '토큰');
  assert.equal(latest.concept.by, '기본 사전');
  assert.equal(latest.concept.date, '2026-12-24');
  assert.deepEqual(concepts, [latest.concept]);

  assert.ok(latest.meta.warnings.some((w) => /AI 요약 없이/.test(w)), latest.meta.warnings.join(' | '));
  assert.deepEqual(latest.meta.models, { openai: null, anthropic: null });
});

test('AI 사용: 뉴스는 GPT, 트렌드는 Claude가 먼저 맡고, 누가 썼는지 항목마다 표시한다', async () => {
  const openai = fakeProvider('openai', 'gpt-test');
  const anthropic = fakeProvider('anthropic', 'claude-test');
  const { latest } = await buildEdition(base({ llm: createLlm({ openai, anthropic }) }));

  assert.deepEqual(latest.news.map((n) => [n.url, n.titleKo, n.by]), [
    ['https://openai.test/1', '새 추론 모델 공개', 'gpt-test'],
    ['https://aitimes.test/1', 'AI 기본법 시행', 'gpt-test'],
  ]);
  assert.deepEqual(latest.briefing, { lines: ['기본법이 시행됐다.', '반도체 투자가 늘었다.', '새 모델이 나왔다.'], by: 'gpt-test' });

  // AI가 부적절하다고 표시한 b/mcp-kit은 빠지고, 빈 묶음도 사라진다
  assert.deepEqual(
    latest.trends.sections.map((s) => [s.id, s.items.map((r) => [r.id, r.summaryKo, r.by])]),
    [['new', [['a/fast', 'Rust로 만든 에이전트 실행기.', 'claude-test']]]],
  );

  // 2026-12-24의 개념은 Claude 차례
  assert.equal(latest.concept.term, '추론 모델');
  assert.equal(latest.concept.by, 'claude-test');
  assert.deepEqual(latest.concept.quiz, { q: '추론 모델의 특징은?', choices: ['가', '나', '다', '라'], answer: 1, why: '나.' });

  assert.deepEqual(openai.tasks.map((task) => task.name), ['news']);
  assert.deepEqual(anthropic.tasks.map((task) => task.name).sort(), ['concept', 'trends']);
  assert.deepEqual(latest.meta.models, { openai: 'gpt-test', anthropic: 'claude-test' });
  assert.ok(!latest.meta.warnings.some((w) => /실패|AI 요약 없이/.test(w)), latest.meta.warnings.join(' | '));
});

test('읽어 온 README와 최근에 다룬 개념을 AI에게 전달한다', async () => {
  const anthropic = fakeProvider('anthropic', 'claude-test');
  await buildEdition(
    base({ llm: createLlm({ anthropic }), history: [{ date: '2026-12-23', term: '임베딩' }] }),
  );
  const trends = anthropic.tasks.find((task) => task.name === 'trends');
  const concept = anthropic.tasks.find((task) => task.name === 'concept');
  assert.ok(trends.user.includes('An agent runtime written in Rust.'));
  assert.ok(concept.user.includes('임베딩'));
  assert.ok(concept.user.includes('국내 AI 기본법 시행'));
});

test('일부 피드가 실패해도 나머지로 만들고, 실패한 소스와 이유를 기록한다', async () => {
  const { latest } = await buildEdition(base());
  assert.deepEqual(latest.meta.sources.failed, [{ name: '고장난 피드', error: 'HTTP 429' }]);
  assert.deepEqual(latest.meta.sources.ok, ['AI타임스', 'OpenAI', 'GitHub 검색(general)', 'GitHub 검색(tools)']);
});

test('GitHub 검색이 실패하면 뉴스만으로 만들고 실패를 기록한다', async () => {
  const failingJson = async () => {
    throw new Error('HTTP 403');
  };
  const { latest } = await buildEdition(base({ fetchJson: failingJson }));
  assert.deepEqual(latest.trends.sections, []);
  assert.equal(latest.news.length, 3);
  assert.deepEqual(
    latest.meta.sources.failed.map((f) => f.name),
    ['고장난 피드', 'GitHub 검색(general)', 'GitHub 검색(tools)'],
  );
});

test('뉴스도 트렌드도 하나도 못 모으면 실패한다(어제 데이터를 빈 내용으로 덮어쓰지 않도록)', async () => {
  const offline = async () => {
    throw new Error('fetch failed');
  };
  await assert.rejects(buildEdition(base({ fetchText: offline, fetchJson: offline })), /수집/);
});

test('같은 날 다시 만들면 개념 기록에서 그날 항목만 바뀐다', async () => {
  const history = [
    { date: '2026-12-24', term: '옛 항목' },
    { date: '2026-12-23', term: 'RAG' },
  ];
  const { concepts } = await buildEdition(base({ history }));
  assert.deepEqual(concepts.map((c) => [c.date, c.term]), [
    ['2026-12-24', '토큰'],
    ['2026-12-23', 'RAG'],
  ]);
});

test('AI가 없으면 README를 읽지 않는다(GitHub API 한도를 아낀다)', async () => {
  const requested = [];
  const recording = async (url) => {
    requested.push(url);
    return fetchText(url);
  };
  const { latest } = await buildEdition(base({ fetchText: recording }));
  assert.ok(requested.includes('https://feeds.test/aitimes'), '피드는 읽어야 한다');
  assert.deepEqual(requested.filter((url) => url.includes('/readme')), []);
  assert.ok(!latest.meta.warnings.some((w) => /README/.test(w)));
});

test('README를 못 읽은 저장소가 있으면 경고에 개수를 남긴다', async () => {
  const { latest } = await buildEdition(base({ llm: createLlm({ anthropic: fakeProvider('anthropic', 'claude-test') }) }));
  // b/mcp-kit의 README는 404
  assert.ok(latest.meta.warnings.some((w) => /README/.test(w) && /1/.test(w)), latest.meta.warnings.join(' | '));
});

test('같은 날 다시 만들어도 기본 사전에서 고르는 개념은 바뀌지 않는다(오늘 것을 "이미 다룬 개념"으로 치지 않는다)', async () => {
  const second = { ...GLOSSARY[0], term: '임베딩' };
  // 2026-12-24는 20811일째이고 20811 % 2 = 1이므로, 사전이 두 개면 두 번째('임베딩') 차례다.
  const first = await buildEdition(base({ glossary: [GLOSSARY[0], second], history: [] }));
  assert.equal(first.latest.concept.term, '임베딩');
  const again = await buildEdition(base({ glossary: [GLOSSARY[0], second], history: first.concepts }));
  assert.equal(again.latest.concept.term, '임베딩');
  assert.deepEqual(again.concepts.map((c) => [c.date, c.term]), [['2026-12-24', '임베딩']]);
});

test('같은 날 다시 만들 때 AI에게 주는 "최근에 다룬 개념"에 오늘 것은 넣지 않는다', async () => {
  const anthropic = fakeProvider('anthropic', 'claude-test');
  await buildEdition(
    base({
      llm: createLlm({ anthropic }),
      history: [
        { date: '2026-12-24', term: '오늘이미만든개념' },
        { date: '2026-12-23', term: '어제의개념' },
      ],
    }),
  );
  const concept = anthropic.tasks.find((task) => task.name === 'concept');
  assert.ok(concept.user.includes('어제의개념'));
  assert.ok(!concept.user.includes('오늘이미만든개념'));
});

test('실행 전 확인에서 AI가 모두 탈락하면 README를 읽지 않고, 탈락 이유를 경고에 남긴다', async () => {
  const requested = [];
  const recording = async (url) => {
    requested.push(url);
    return fetchText(url);
  };
  const expired = {
    ...fakeProvider('openai', 'gpt-test'),
    async check() {
      throw Object.assign(new Error('API 키를 쓸 수 없음: Your API key has expired.'), { unavailable: true });
    },
  };
  const { latest } = await buildEdition(base({ fetchText: recording, llm: createLlm({ openai: expired }) }));
  assert.deepEqual(requested.filter((url) => url.includes('/readme')), []);
  assert.ok(latest.meta.warnings.some((w) => /expired/.test(w)), latest.meta.warnings.join(' | '));
  assert.ok(latest.meta.warnings.some((w) => /AI 요약 없이/.test(w)));
  assert.ok(latest.news.every((n) => n.by === null));
  assert.deepEqual(latest.meta.models, { openai: null, anthropic: null });
});

// ---------------------------------------------------------------- 국내 뉴스 / 해외 뉴스

// pools: 이 피드의 기사가 어느 탭의 후보가 되는가
const POOL_FEEDS = [
  { id: 'aitimes', name: 'AI타임스', url: 'https://feeds.test/aitimes', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['world', 'kr'] },
  { id: 'openai', name: 'OpenAI', url: 'https://feeds.test/openai', lang: 'en', focus: 'ai', pools: ['world'] },
  { id: 'yna', name: '연합뉴스', url: 'https://feeds.test/yna', lang: 'ko', focus: 'general', pools: ['kr'] },
];
const YNA_BODY = rss([
  { title: '고양시, AI 기반 교통신호 실증', link: 'https://yna.test/1', desc: 'AI로 신호를 조절한다.', date: 'Thu, 24 Dec 2026 08:30:00 +0900' },
  { title: '오늘의 날씨', link: 'https://yna.test/2', desc: '전국이 맑다.', date: 'Thu, 24 Dec 2026 08:10:00 +0900' },
]);
const poolFetchText = async (url) => (url === 'https://feeds.test/yna' ? YNA_BODY : fetchText(url));

// 국내 후보(최근 순): k1=yna/1(08:30), k2=aitimes/1(08:00), k3=aitimes/2(07:00). 날씨 기사는 AI와 무관해 빠진다.
CANNED.news_kr = {
  briefing: ['공공 분야에서 AI 실증이 늘고 있다.'],
  picks: [
    { id: 'k1', titleKo: '고양시, AI 교통신호 실증', summaryKo: 'AI로 신호를 조절한다.', whyKo: '교통 체증이 줄 수 있다.', tag: '공공·행정' },
    { id: 'k2', titleKo: 'AI 기본법 시행', summaryKo: '시행령이 나왔다.', whyKo: '국내 규제의 출발점이다.', tag: '정책·규제' },
  ],
};

test('AI 사용: 국내 뉴스는 Claude가 먼저 맡아 국내 탭에 싣고, 같은 기사는 해외 뉴스에서 뺀다', async () => {
  const openai = fakeProvider('openai', 'gpt-test');
  const anthropic = fakeProvider('anthropic', 'claude-test');
  const { latest } = await buildEdition(base({ feeds: POOL_FEEDS, fetchText: poolFetchText, llm: createLlm({ openai, anthropic }) }));

  assert.deepEqual(latest.newsKr.items.map((n) => [n.url, n.titleKo, n.whyKo, n.tag, n.by]), [
    ['https://yna.test/1', '고양시, AI 교통신호 실증', '교통 체증이 줄 수 있다.', '공공·행정', 'claude-test'],
    ['https://aitimes.test/1', 'AI 기본법 시행', '국내 규제의 출발점이다.', '정책·규제', 'claude-test'],
  ]);
  assert.deepEqual(latest.newsKr.briefing, { lines: ['공공 분야에서 AI 실증이 늘고 있다.'], by: 'claude-test' });

  // 해외 쪽 AI는 n3(openai/1)와 n1(aitimes/1)을 골랐지만, aitimes/1은 국내 탭에 실렸으므로 뺀다
  assert.deepEqual(latest.news.map((n) => n.url), ['https://openai.test/1']);

  assert.deepEqual(openai.tasks.map((task) => task.name), ['news']);
  assert.deepEqual(anthropic.tasks.map((task) => task.name).sort(), ['concept', 'news_kr', 'trends']);
});

test('AI 없이: 국내 뉴스는 국내 출처의 AI 기사를 원문 그대로 싣고, 해외 뉴스는 나머지로 채운다', async () => {
  const { latest } = await buildEdition(base({ feeds: POOL_FEEDS, fetchText: poolFetchText }));
  assert.deepEqual(latest.newsKr.items.map((n) => n.url), ['https://yna.test/1', 'https://aitimes.test/1', 'https://aitimes.test/2']);
  assert.ok(latest.newsKr.items.every((n) => n.summaryKo === null && n.by === null));
  assert.equal(latest.newsKr.briefing, null);
  assert.deepEqual(latest.news.map((n) => n.url), ['https://openai.test/1']);
});

test('pools 설정이 없는 피드는 해외 뉴스 후보로만 쓴다(국내 뉴스는 비어 있음)', async () => {
  const { latest } = await buildEdition(base());
  assert.deepEqual(latest.newsKr, { briefing: null, items: [] });
  assert.equal(latest.news.length, 3);
});

test('오늘의 개념을 고를 때 국내 기사 제목도 참고 자료로 준다', async () => {
  const anthropic = fakeProvider('anthropic', 'claude-test');
  await buildEdition(base({ feeds: POOL_FEEDS, fetchText: poolFetchText, llm: createLlm({ anthropic }) }));
  const concept = anthropic.tasks.find((task) => task.name === 'concept');
  assert.ok(concept.user.includes('고양시, AI 기반 교통신호 실증'));
});

// ---------------------------------------------------------------- 라인업(예전부터 많이 쓰는 것)의 별 수

const LINEUP_REPOS = ['tensorflow/tensorflow', 'pytorch/pytorch'];
const lineupFetchJson = async (url) => {
  if (url.includes('repo%3A')) {
    return { total_count: 2, items: [{ full_name: 'tensorflow/tensorflow', stargazers_count: 200227 }, { full_name: 'pytorch/pytorch', stargazers_count: 106284 }] };
  }
  return fetchJson(url);
};

test('라인업 저장소의 오늘 별 수를 받아 데이터에 싣는다', async () => {
  const { latest } = await buildEdition(base({ lineupRepos: LINEUP_REPOS, fetchJson: lineupFetchJson }));
  assert.deepEqual(latest.trends.lineupStars, { 'tensorflow/tensorflow': 200227, 'pytorch/pytorch': 106284 });
  assert.ok(latest.meta.sources.ok.includes('GitHub 라인업 별 수'));
});

test('라인업 별 수를 못 받아도 판은 만들고, 실패를 기록한다', async () => {
  const failing = async (url) => {
    if (url.includes('repo%3A')) throw new Error('HTTP 403');
    return fetchJson(url);
  };
  const { latest } = await buildEdition(base({ lineupRepos: LINEUP_REPOS, fetchJson: failing }));
  assert.deepEqual(latest.trends.lineupStars, {});
  assert.ok(latest.meta.sources.failed.some((f) => f.name === 'GitHub 라인업 별 수' && f.error === 'HTTP 403'));
  assert.equal(latest.news.length, 3);
});

test('라인업 목록을 주지 않으면 별 수를 묻지 않는다', async () => {
  const asked = [];
  const recording = async (url) => {
    asked.push(url);
    return fetchJson(url);
  };
  const { latest } = await buildEdition(base({ fetchJson: recording }));
  assert.deepEqual(asked.filter((url) => url.includes('repo%3A')), []);
  assert.deepEqual(latest.trends.lineupStars, {});
});

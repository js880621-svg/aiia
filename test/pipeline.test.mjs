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

const GLOSSARY = [
  {
    term: '토큰',
    oneLine: '모델이 글을 다루는 최소 단위.',
    body: ['문단1', '문단2'],
    analogy: '레고 블록.',
    quiz: { q: '토큰이란?', choices: ['가', '나', '다'], answer: 0, why: '가.' },
  },
];

function base(over = {}) {
  return { now: NOW, feeds: FEEDS, glossary: GLOSSARY, history: [], fetchText, fetchJson, llm: createLlm({}), ...over };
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
    quiz: { question: '추론 모델의 특징은?', choices: ['가', '나', '다', '라'], answerIndex: 1, explanation: '나.' },
  },
};
function fakeProvider(id, model, { failing = [], canned = CANNED } = {}) {
  const tasks = [];
  return {
    id,
    label: id === 'openai' ? 'GPT' : 'Claude',
    model,
    tasks,
    async generate(task) {
      tasks.push(task);
      if (failing.includes(task.name)) throw new Error('HTTP 500');
      return { data: canned[task.name], model };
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

test('한 주 안에서는 GitHub·README·트렌드 AI 호출 없이 지난 주간 목록을 쓰고 뉴스와 개념은 새로 만든다', async () => {
  const openai = fakeProvider('openai', 'gpt-test');
  const githubCalls = [];
  const textCalls = [];
  const lastIssue = { week: '2026-12-18', date: '2026-12-19', sections: [{ id: 'new', items: [{ name: 'a/old' }] }] };
  const { latest } = await buildEdition(base({
    lastIssue,
    llm: createLlm({ openai }),
    fetchJson: async (url) => { githubCalls.push(url); return SEARCH_RESULT; },
    fetchText: async (url) => { textCalls.push(url); return fetchText(url); },
  }));
  assert.equal(latest.date, '2026-12-24');
  assert.deepEqual(latest.trends, lastIssue);
  assert.deepEqual(githubCalls, []);
  assert.deepEqual(textCalls, FEEDS.map((feed) => feed.url));
  assert.deepEqual(openai.tasks.map((task) => task.name).sort(), ['concept', 'news']);
  assert.ok(latest.news.length);
  assert.equal(latest.concept.date, latest.date);
  assert.doesNotMatch(openai.tasks.find((task) => task.name === 'concept').user, /a\/old/);
});

test('한 주의 첫 실행에만 수집하고 같은 주에 다시 실행해도 주간 데이터가 달라지지 않는다', async () => {
  const openai = fakeProvider('openai', 'gpt-test');
  const llm = createLlm({ openai });
  const first = await buildEdition(base({ llm, lastIssue: { week: '2026-12-11', sections: [] } }));
  assert.equal(first.latest.trends.week, '2026-12-18');
  assert.equal(first.latest.trends.date, '2026-12-24');
  assert.ok(first.latest.trends.sections.length);
  const again = await buildEdition(base({ llm, previous: first.latest }));
  assert.deepEqual(again.latest.trends, first.latest.trends);
  assert.equal(openai.tasks.filter((task) => task.name === 'trends').length, 1);
  assert.equal(openai.tasks.filter((task) => task.name === 'concept').length, 2);
});

test('금요일 GitHub 수집이 실패해도 기존 목록을 지키며, 복구 뒤에 이번 주를 채운다', async () => {
  const previous = { trends: { week: '2026-12-11', date: '2026-12-11', sections: [{ id: 'new', items: [{ name: 'a/past' }] }] } };
  const failed = await buildEdition(base({ previous, fetchJson: async () => { throw new Error('HTTP 503'); } }));
  assert.deepEqual(failed.latest.trends, previous.trends);
  assert.ok(failed.latest.meta.warnings.some((line) => line.includes('다음 실행')));
  const recovered = await buildEdition(base({ previous: failed.latest }));
  assert.equal(recovered.latest.trends.week, '2026-12-18');
  assert.ok(recovered.latest.trends.sections[0].items.some((repo) => repo.id === 'a/fast'));
});

test('트렌드를 재사용하는 날에 뉴스 수집이 전부 끊기면 당일 판을 빈 뉴스로 덮지 않는다', async () => {
  await assert.rejects(buildEdition(base({ lastIssue: { week: '2026-12-18', sections: [] }, feeds: [] })), /수집/);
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

test('README 경고는 일어난 일만 적는다: AI가 소개를 쓰지 못한 날에도 "소개를 썼습니다"라고 하지 않는다', async () => {
  const failing = { id: 'anthropic', model: 'claude-test', generate: async () => { throw new Error('rate limited'); } };
  const { latest } = await buildEdition(base({ llm: createLlm({ anthropic: failing }) }));
  const readme = latest.meta.warnings.filter((w) => /README/.test(w));
  assert.equal(readme.length, 1, latest.meta.warnings.join(' | '));
  assert.doesNotMatch(readme[0], /썼습니다/);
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

test('1월 첫 7일 동안 뉴스 두 종류와 개념은 매일, 트렌드는 한 번만 요청한다', async () => {
  const tasks = [];
  const llm = {
    preflight: async () => {},
    available: () => true,
    models: () => ({}),
    warnings: [],
    async run(order, task) { tasks.push(task.name); return null; },
  };
  let previous;
  let searches = 0;
  for (let day = 1; day <= 8; day++) {
    const now = new Date(`2027-01-0${day}T05:17:00+09:00`);
    const { latest } = await buildEdition(base({
      now, previous, llm, feeds: POOL_FEEDS,
      fetchText: async (url) => {
        if (url.includes('/readme')) return 'test';
        const story = { title: 'AI ' + day + ' ' + url, link: url + '/' + day, desc: 'AI', date: now.toISOString() };
        return rss([story]);
      },
      fetchJson: async () => { searches++; return SEARCH_RESULT; },
    }));
    previous = latest;
    assert.equal(latest.trends.week, day === 8 ? '2027-01-08' : '2027-01-01');
    assert.equal(latest.date, `2027-01-0${day}`);
    assert.equal(searches, day === 8 ? 4 : 2);
    if (day === 7) {
      assert.equal(tasks.length, 22);
      for (const name of ['news', 'news_kr', 'concept']) assert.equal(tasks.filter((item) => item === name).length, 7);
      assert.equal(tasks.filter((name) => name === 'trends').length, 1);
    }
  }
  assert.equal(tasks.filter((name) => name === 'trends').length, 2);
});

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

  // 국내 탭에 실린 aitimes/1은 해외 후보에서 미리 빠진다. (준비된 답의 n1은 모르는 번호가 되어 버려진다.)
  assert.deepEqual(latest.news.map((n) => n.url), ['https://openai.test/1']);
  const worldTask = openai.tasks.find((task) => task.name === 'news');
  assert.ok(!worldTask.user.includes('국내 AI 기본법 시행'), '국내 탭에 실린 기사는 해외 과제의 후보에 없어야 한다');
  assert.ok(worldTask.user.includes('AI 반도체 투자 확대'), '국내 탭에 실리지 않은 기사는 해외 후보로 남는다');
  assert.ok(worldTask.user.includes('A new reasoning model'));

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

// ---------------------------------------------------------------- 국내/해외 나누기의 나머지 경우

test('국내 과제만 실패하면: AI가 정리한 해외 뉴스는 그대로 두고, 국내 탭의 원문 목록에서 그 기사를 뺀다', async () => {
  const openai = fakeProvider('openai', 'gpt-test', { failing: ['news_kr'] });
  const anthropic = fakeProvider('anthropic', 'claude-test', { failing: ['news_kr'] });
  const { latest } = await buildEdition(base({ feeds: POOL_FEEDS, fetchText: poolFetchText, llm: createLlm({ openai, anthropic }) }));

  // 해외: AI가 고른 두 건(n3, n1)이 요약과 함께 그대로 남는다
  assert.deepEqual(latest.news.map((n) => [n.url, n.titleKo, n.by]), [
    ['https://openai.test/1', '새 추론 모델 공개', 'gpt-test'],
    ['https://aitimes.test/1', 'AI 기본법 시행', 'gpt-test'],
  ]);
  // 국내: 원문 그대로. 해외 탭에 요약되어 실린 aitimes/1은 여기에 다시 싣지 않는다
  assert.deepEqual(latest.newsKr.items.map((n) => [n.url, n.by]), [
    ['https://yna.test/1', null],
    ['https://aitimes.test/2', null],
  ]);
  assert.equal(latest.newsKr.briefing, null);
  assert.ok(latest.meta.warnings.some((w) => /news_kr/.test(w)), latest.meta.warnings.join(' | '));
});

test('해외 과제만 실패하면: 국내 탭은 AI 정리 그대로, 해외 탭은 국내 탭에 실린 기사를 뺀 원문 목록', async () => {
  const openai = fakeProvider('openai', 'gpt-test', { failing: ['news'] });
  const anthropic = fakeProvider('anthropic', 'claude-test', { failing: ['news'] });
  const { latest } = await buildEdition(base({ feeds: POOL_FEEDS, fetchText: poolFetchText, llm: createLlm({ openai, anthropic }) }));
  assert.deepEqual(latest.newsKr.items.map((n) => [n.url, n.by]), [
    ['https://yna.test/1', 'claude-test'],
    ['https://aitimes.test/1', 'claude-test'],
  ]);
  // 해외: 해외 전용 피드의 기사만. (aitimes/2는 제목에 해외 이름이 없는 공용 피드 기사라 싣지 않는다.)
  assert.deepEqual(latest.news.map((n) => [n.url, n.by]), [['https://openai.test/1', null]]);
  assert.equal(latest.briefing, null);
});

// 피드를 여러 개 만들어 건수 한도와 탭 나누기를 함께 본다
function manyFeeds() {
  const feeds = [];
  const bodies = {};
  const add = (id, pools, lang, titles) => {
    const url = `https://feeds.test/${id}`;
    feeds.push({ id, name: id, url, lang, focus: 'ai', pools });
    bodies[url] = rss(
      titles.map((title, index) => ({
        title,
        link: `https://${id}.test/${index + 1}`,
        desc: 'AI 소식.',
        // 한국 시간 12월 24일 08:59, 08:58 … (피드 안에서 위에 있는 기사가 더 최근)
        date: `Wed, 23 Dec 2026 23:${String(59 - index).padStart(2, '0')}:00 GMT`,
      })),
    );
  };
  for (const id of ['w1', 'w2', 'w3']) add(id, ['world'], 'en', [1, 2, 3, 4, 5, 6].map((n) => `${id} world AI story ${n}`));
  add('shared', ['world', 'kr'], 'ko', ['오픈AI 새 모델 공개', '국내 병원 AI 판독 도입', '엔비디아 새 칩 발표', '서울시 AI 민원 상담 시작', '국내 AI 스타트업 투자 유치']);
  add('k1', ['kr'], 'ko', ['은행 AI 상담원 도입', 'AI 교과서 수업 시작', '구글 제미나이 새 기능', '물류센터 AI 로봇 가동', 'AI 면접 확산']);
  add('k2', ['kr'], 'ko', ['농가 AI 병해충 진단', 'AI 반도체 수출 늘었다', '공공기관 AI 문서 요약', '중소기업 AI 도입 지원', 'AI 사기 전화 주의보']);
  // 해외 전용 피드에 국내 탭과 제목이 같은 기사가 하나 있다(주소는 다르다)
  bodies['https://feeds.test/w1'] = bodies['https://feeds.test/w1'].replace('w1 world AI story 2', 'AI 반도체 수출 늘었다!');
  return { feeds, fetchText: async (url) => bodies[url] ?? fetchText(url) };
}

test('AI 없이: 국내 5건·해외 6건까지 싣고, 탭을 나누는 기준을 지키며, 같은 기사가 두 탭에 나오지 않는다', async () => {
  const { latest } = await buildEdition(base(manyFeeds()));
  const kr = latest.newsKr.items;
  const world = latest.news;

  assert.equal(kr.length, 5);
  assert.equal(world.length, 6, '국내 탭과 겹쳐 빠진 자리는 다른 후보로 채운다');

  // 국내: 국내 매체와 공용 매체의 기사 가운데 제목이 해외 소식처럼 보이지 않는 것만
  assert.ok(kr.every((n) => /^https:\/\/(k1|k2|shared)\.test\//.test(n.url)), kr.map((n) => n.url).join(' '));
  for (const foreign of ['오픈AI 새 모델 공개', '엔비디아 새 칩 발표', '구글 제미나이 새 기능']) {
    assert.ok(!kr.some((n) => n.title === foreign), `${foreign}는 국내 탭에 싣지 않는다`);
  }
  // 해외: 해외 전용 매체의 기사와, 공용 매체의 기사 가운데 제목이 해외 소식처럼 보이는 것만
  assert.ok(world.every((n) => /^https:\/\/(w1|w2|w3|shared)\.test\//.test(n.url)));
  // (공용 매체의 해외 소식 둘 가운데 6건 안에 드는 것은 더 최근인 하나다)
  const sharedInWorld = world.filter((n) => n.url.startsWith('https://shared.test/')).map((n) => n.title).sort();
  assert.deepEqual(sharedInWorld, ['오픈AI 새 모델 공개']);

  // 두 탭에 같은 주소도, 문장부호만 다른 같은 제목도 없다
  const krUrls = new Set(kr.map((n) => n.url));
  assert.ok(!world.some((n) => krUrls.has(n.url)));
  assert.ok(kr.some((n) => n.title === 'AI 반도체 수출 늘었다'));
  assert.ok(!world.some((n) => n.title.startsWith('AI 반도체 수출 늘었다')), '국내 탭에 실린 것과 제목이 같은 기사는 해외 탭에서 뺀다');
});

// 후보 번호(최근 순, 같은 시각이면 피드 순서): 해외 n1=w1/1, n2=w2/1, n3=w3/1, n4=shared/1, n5=w1/2, n6=w2/2, n7=w3/2, n8=shared/2, n9=w1/3 …
// 국내 k1=shared/1, k2=k1/1, k3=k2/1, k4=shared/2, k5=k1/2, k6=k2/2, k7=shared/3, k8=k1/3, k9=k2/3, k10=shared/4, k11=k1/4 …
test('AI 사용: AI가 더 많이 골라도 국내 5건·해외 6건까지만 싣고, AI에게도 그 건수까지만 고르라고 시킨다', async () => {
  const picks = (ids, tag) => ids.map((id) => ({ id, titleKo: `제목 ${id}`, summaryKo: `요약 ${id}`, whyKo: '', tag }));
  const canned = {
    ...CANNED,
    news_kr: { briefing: ['국내 흐름.'], picks: picks(['k2', 'k3', 'k5', 'k9', 'k11', 'k12', 'k14'], '기업 활용') }, // 국내 전용 매체의 기사 7건
    news: { briefing: ['해외 흐름.'], picks: picks(['n1', 'n2', 'n3', 'n6', 'n7', 'n9', 'n10', 'n11'], '모델') }, // 해외 전용 매체의 기사 8건
  };
  const openai = fakeProvider('openai', 'gpt-test', { canned });
  const anthropic = fakeProvider('anthropic', 'claude-test', { canned });
  const { latest } = await buildEdition(base({ ...manyFeeds(), llm: createLlm({ openai, anthropic }) }));

  assert.deepEqual(
    latest.newsKr.items.map((n) => n.url),
    ['https://k1.test/1', 'https://k2.test/1', 'https://k1.test/2', 'https://k2.test/3', 'https://k1.test/4'],
  );
  assert.deepEqual(
    latest.news.map((n) => n.url),
    ['https://w1.test/1', 'https://w2.test/1', 'https://w3.test/1', 'https://w2.test/2', 'https://w3.test/2', 'https://w1.test/3'],
  );
  assert.match(anthropic.tasks.find((task) => task.name === 'news_kr').user, /최대 5개/);
  assert.match(openai.tasks.find((task) => task.name === 'news').user, /최대 6개/);
});

// 저장소가 많은 검색 결과: 새 프로젝트 6개(a/r1이 별을 가장 빨리 모으고 a/r6이 가장 느리다)와 도구 5개(b/mcp1 … b/mcp5)
const MANY_REPOS = {
  items: [
    ...[1, 2, 3, 4, 5, 6].map((n) => apiRepo({ id: n, full_name: `a/r${n}`, html_url: `https://github.com/a/r${n}`, stargazers_count: 7000 - n * 1000 })),
    ...[1, 2, 3, 4, 5].map((n) =>
      apiRepo({ id: 10 + n, full_name: `b/mcp${n}`, html_url: `https://github.com/b/mcp${n}`, description: 'MCP server toolkit', stargazers_count: 7000 - n * 1000 }),
    ),
  ],
};
const manyReposJson = async (url) => (url.startsWith('https://api.github.com/search/repositories') ? MANY_REPOS : fetchJson(url));
const trendIds = (latest) => latest.trends.sections.map((section) => [section.id, section.items.map((repo) => repo.id)]);

test('AI 없이: 트렌드는 묶음마다 별을 빨리 모으는 순으로 3건까지만 싣는다', async () => {
  const { latest } = await buildEdition(base({ fetchJson: manyReposJson }));
  assert.deepEqual(trendIds(latest), [
    ['new', ['a/r1', 'a/r2', 'a/r3']],
    ['tools', ['b/mcp1', 'b/mcp2', 'b/mcp3']],
  ]);
});

test('AI 사용: 트렌드는 묶음마다 하나를 더 소개받아, AI가 뺀 저장소의 자리를 채우고 3건을 싣는다', async () => {
  const intro = (id, skip = false) => ({ id, summaryKo: skip ? '' : `${id} 소개`, useKo: '', tag: '기타', skip });
  const canned = {
    ...CANNED,
    trends: { items: [intro('a/r1'), intro('a/r2', true), intro('a/r3'), intro('a/r4'), intro('b/mcp1'), intro('b/mcp2'), intro('b/mcp3'), intro('b/mcp4')] },
  };
  const anthropic = fakeProvider('anthropic', 'claude-test', { canned });
  const { latest } = await buildEdition(base({ fetchJson: manyReposJson, llm: createLlm({ anthropic }) }));

  assert.deepEqual(trendIds(latest), [
    ['new', ['a/r1', 'a/r3', 'a/r4']], // AI가 뺀 a/r2의 자리를 넷째가 채운다
    ['tools', ['b/mcp1', 'b/mcp2', 'b/mcp3']], // 빠진 것이 없으면 넷째는 싣지 않는다
  ]);
  const task = anthropic.tasks.find((t) => t.name === 'trends');
  assert.ok(task.user.includes('[a/r4]') && task.user.includes('[b/mcp4]'), '묶음마다 넷째까지 소개를 맡긴다');
  assert.ok(!task.user.includes('[a/r5]') && !task.user.includes('[b/mcp5]'), '싣지 않을 다섯째부터는 소개를 맡기지 않는다');
});

test('국내 매체만 수집되고 GitHub도 실패해도 판은 만든다', async () => {
  const onlyYna = async (url) => {
    if (url === 'https://feeds.test/yna') return YNA_BODY;
    throw new Error('HTTP 503');
  };
  const failingJson = async () => {
    throw new Error('HTTP 403');
  };
  const { latest } = await buildEdition(base({ feeds: POOL_FEEDS, fetchText: onlyYna, fetchJson: failingJson }));
  assert.deepEqual(latest.newsKr.items.map((n) => n.url), ['https://yna.test/1']);
  assert.deepEqual(latest.news, []);
});

test('수집 실패 이유에 토큰처럼 보이는 글자가 섞여 있으면 가리고 남긴다(데이터 파일은 공개된다)', async () => {
  const leaking = async (url) => {
    if (url === 'https://feeds.test/broken') throw new Error('Headers.append: "Bearer ghp_abcdefghijklmnopqrstuvwxyz0123456789" is an invalid header value.');
    return fetchText(url);
  };
  const { latest } = await buildEdition(base({ fetchText: leaking }));
  const text = JSON.stringify(latest.meta.sources.failed);
  assert.ok(!text.includes('ghp_abcdefghijklmnopqrstuvwxyz0123456789'), text);
  assert.match(text, /가림/);
});

test('AI 없이: 국내 후보의 제목이 모두 해외 소식처럼 보여도 국내 탭을 비워 두지 않는다', async () => {
  const feeds = [{ id: 'kronly', name: '국내매체', url: 'https://feeds.test/kronly', lang: 'ko', focus: 'ai', pools: ['kr'] }];
  const body = rss([
    { title: '구글 제미나이 새 기능 공개', link: 'https://kronly.test/1', desc: 'AI 소식.', date: 'Wed, 23 Dec 2026 23:50:00 GMT' },
    { title: '오픈AI 새 모델 발표', link: 'https://kronly.test/2', desc: 'AI 소식.', date: 'Wed, 23 Dec 2026 23:40:00 GMT' },
  ]);
  const { latest } = await buildEdition(base({ feeds, fetchText: async (url) => (url === 'https://feeds.test/kronly' ? body : fetchText(url)) }));
  assert.deepEqual(latest.newsKr.items.map((n) => n.url), ['https://kronly.test/1', 'https://kronly.test/2']);
});

test('AI가 다루지 않은 저장소에도 종류를 알 수 있으면 일반적인 흐름 그림을 붙인다', async () => {
  const { latest } = await buildEdition(base());
  const mcp = latest.trends.sections.flatMap((s) => s.items).find((r) => r.id === 'b/mcp-kit');
  assert.equal(mcp.by, null);
  assert.equal(mcp.picture.type, 'flow');
  assert.ok(mcp.picture.steps.some((step) => /MCP/.test(step.label)), JSON.stringify(mcp.picture));
});

// ---------------------------------------------------------------- 앞선 날의 판에 실린 기사
//
// 하루 한 번 보는 앱이므로 어제 본 기사가 오늘 또 나오면 "업데이트가 안 됐다"로 보인다.
// 앞선 날의 판에 실린 기사는 후보에서 빼고, 지금까지 실린 기사의 기록(shown)을 새 판에 남겨 다음 실행이 이어받게 한다.

const shown = (url, title, titleKo = null) => ({ url, title, titleKo });

test('앞 판이 없으면 거르지 않고, 기록은 빈 채로 남긴다', async () => {
  const { latest } = await buildEdition(base());
  assert.deepEqual(latest.shown, []);
  assert.equal(latest.news.length, 3);
});

test('앞선 날의 판에 실린 기사는 다시 싣지 않고, AI에게는 이미 다룬 소식으로 알려 준다', async () => {
  const previous = {
    schema: 1,
    date: '2026-12-23',
    news: [shown('https://openai.test/1', 'A new reasoning model', '새 추론 모델 공개')],
    newsKr: { briefing: null, items: [] },
  };
  const openai = fakeProvider('openai', 'gpt-test');
  const { latest } = await buildEdition(base({ previous, llm: createLlm({ openai }) }));

  const task = openai.tasks.find((t) => t.name === 'news');
  assert.ok(!task.user.includes('제목: A new reasoning model'), '어제 실린 기사는 후보에 없어야 한다');
  assert.ok(task.user.includes('제목: 국내 AI 기본법 시행'));
  assert.match(task.user, /<이미 다룬 소식>\n- 새 추론 모델 공개\n<\/이미 다룬 소식>/);

  // 준비된 답은 n3(이제 없는 번호)과 n1을 고른다: 없는 번호는 버려지고 n1만 실린다
  assert.deepEqual(latest.news.map((n) => n.url), ['https://aitimes.test/1']);
  assert.deepEqual(latest.shown, [{ date: '2026-12-23', urls: ['https://openai.test/1'], titles: ['새 추론 모델 공개'] }]);
});

test('같은 날 다시 실행하면 오늘 이미 실린 기사는 빼지 않는다. 다만 기록에는 오늘 날짜로 남겨, 내일은 빼게 한다', async () => {
  const before = { date: '2026-12-23', urls: ['https://aitimes.test/2'], titles: ['AI 반도체 투자 확대'] };
  const previous = {
    schema: 1,
    date: '2026-12-24', // 오늘(NOW의 한국 날짜) 만든 판
    news: [shown('https://openai.test/1', 'A new reasoning model'), shown('https://gone.test/1', '지금은 피드에서 사라진 기사')],
    newsKr: { briefing: null, items: [] },
    shown: [before],
  };
  const { latest } = await buildEdition(base({ previous }));
  assert.deepEqual(latest.news.map((n) => n.url), ['https://aitimes.test/1', 'https://openai.test/1']);
  assert.deepEqual(latest.shown, [
    { date: '2026-12-24', urls: ['https://openai.test/1', 'https://gone.test/1'], titles: ['A new reasoning model', '지금은 피드에서 사라진 기사'] },
    before,
  ]);
});

test('새 기사가 없어 이미 실린 기사를 다시 후보로 삼은 탭에는 "이미 다룬 소식"을 알리지 않는다(알리면 고를 것이 없다는 지시가 된다)', async () => {
  const previous = {
    schema: 1,
    date: '2026-12-23',
    news: [
      shown('https://aitimes.test/1', '국내 AI 기본법 시행'),
      shown('https://aitimes.test/2', 'AI 반도체 투자 확대'),
      shown('https://openai.test/1', 'A new reasoning model'),
    ],
    newsKr: { briefing: null, items: [] },
  };
  const openai = fakeProvider('openai', 'gpt-test');
  const { latest } = await buildEdition(base({ previous, llm: createLlm({ openai }) }));
  const task = openai.tasks.find((t) => t.name === 'news');
  assert.ok(task.user.includes('제목: A new reasoning model'), '다시 후보가 되어야 한다');
  assert.ok(!task.user.includes('이미 다룬 소식'), task.user.slice(0, 400));
  assert.equal(latest.news.length, 2, 'AI가 고른 대로 실린다(원문 목록으로 떨어지지 않는다)');
  assert.ok(latest.news.every((n) => n.by === 'gpt-test'));
});

test('이어 달리기: 오늘 만든 판을 다음 날 앞 판으로 넘기면, 오늘 실린 기사는 다음 날 실리지 않는다', async () => {
  const first = await buildEdition(base());
  assert.equal(first.latest.news.length, 3);

  // 다음 날: 피드에는 어제 기사 셋이 그대로 있고 새 기사가 하나 더 있다
  const nextDay = {
    ...FEED_BODIES,
    'https://feeds.test/aitimes': rss([
      { title: '새로 나온 기사', link: 'https://aitimes.test/3', desc: '오늘 아침 소식.', date: '2026-12-25 08:00:00' },
      { title: '국내 AI 기본법 시행', link: 'https://aitimes.test/1', desc: '시행령이 발표됐다.', date: '2026-12-24 08:00:00' },
      { title: 'AI 반도체 투자 확대', link: 'https://aitimes.test/2', desc: '투자 계획 발표.', date: '2026-12-24 07:00:00' },
    ]),
  };
  const second = await buildEdition(
    base({
      now: new Date('2026-12-25T00:30:00.000Z'),
      previous: JSON.parse(JSON.stringify(first.latest)), // 파일에 썼다가 다시 읽은 것과 같게
      fetchText: async (url) => nextDay[url] ?? fetchText(url),
    }),
  );
  assert.deepEqual(second.latest.news.map((n) => n.url), ['https://aitimes.test/3']);
  assert.deepEqual(second.latest.shown.map((entry) => [entry.date, entry.urls.length]), [['2026-12-24', 3]]);
});

test('새 기사가 하나도 없는 날은 탭을 비우지 않고 이미 실린 기사를 다시 후보로 삼는다', async () => {
  const previous = {
    schema: 1,
    date: '2026-12-23',
    news: ['https://aitimes.test/1', 'https://aitimes.test/2', 'https://openai.test/1'].map((url) => shown(url, 't')),
    newsKr: { briefing: null, items: [] },
  };
  const { latest } = await buildEdition(base({ previous }));
  assert.equal(latest.news.length, 3);
  assert.ok(latest.meta.warnings.some((w) => /해외 뉴스: 새로 수집된 기사가 없어/.test(w)), latest.meta.warnings.join(' | '));
});

test('국내 뉴스도 앞선 날에 실린 기사는 다시 싣지 않는다', async () => {
  const feeds = [{ id: 'krwire', name: '국내 통신', url: 'https://feeds.test/aitimes', lang: 'ko', tz: '+09:00', focus: 'ai', pools: ['kr'] }];
  const previous = {
    schema: 1,
    date: '2026-12-23',
    news: [],
    newsKr: { briefing: null, items: [shown('https://aitimes.test/1', '국내 AI 기본법 시행')] },
  };
  const { latest } = await buildEdition(base({ feeds, previous }));
  assert.deepEqual(latest.newsKr.items.map((n) => n.url), ['https://aitimes.test/2']);
});

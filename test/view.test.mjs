// 앱 화면에 무엇을 어떻게 보여 줄지 정하는 계산(화면 그리기와 분리된 부분).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  safeUrl,
  formatCount,
  relativeTime,
  editionLabel,
  freshness,
  modelLabel,
  newsCard,
  repoCard,
  studyProgress,
  parseRoute,
  checkEdition,
  searchHash,
  dailyBasics,
  pickBasics,
  lineupByYear,
  buildSearchIndex,
  search,
  outsideLinks,
  showsEdition,
  guessLang,
  screenFor,
  allConcepts,
} from '../app/src/view.js';

// ---------- safeUrl ----------

test('safeUrl: http(s) 주소만 링크로 쓴다', () => {
  assert.equal(safeUrl('https://example.com/a?b=1'), 'https://example.com/a?b=1');
  assert.equal(safeUrl('http://example.com/'), 'http://example.com/');
});

test('safeUrl: 스크립트 주소 등은 링크로 쓰지 않는다', () => {
  assert.equal(safeUrl('javascript:alert(1)'), null);
  assert.equal(safeUrl('data:text/html,<script>alert(1)</script>'), null);
  assert.equal(safeUrl('/relative'), null);
  assert.equal(safeUrl(''), null);
  assert.equal(safeUrl(null), null);
});

// ---------- formatCount ----------

test('formatCount: 별 개수를 짧게 쓴다', () => {
  const cases = [
    [0, '0'],
    [950, '950'],
    [1000, '1k'],
    [1234, '1.2k'],
    [9949, '9.9k'],
    [9950, '10k'],
    [23703, '24k'],
    [41982, '42k'],
    [999499, '999k'],
    [1250000, '1.3M'],
  ];
  for (const [input, want] of cases) assert.equal(formatCount(input), want, String(input));
});

// ---------- relativeTime ----------

test('relativeTime: 지난 시간을 한국어로 쓴다', () => {
  const now = new Date('2026-12-24T07:00:00Z');
  const cases = [
    ['2026-12-24T06:59:30Z', '방금 전'],
    ['2026-12-24T06:15:00Z', '45분 전'],
    ['2026-12-24T04:00:00Z', '3시간 전'],
    ['2026-12-23T07:00:00Z', '1일 전'],
    ['2026-12-22T06:00:00Z', '2일 전'],
  ];
  for (const [iso, want] of cases) assert.equal(relativeTime(iso, now), want, iso);
});

test('relativeTime: 일주일이 넘으면 한국 날짜로 쓴다', () => {
  const now = new Date('2026-12-24T07:00:00Z');
  assert.equal(relativeTime('2026-12-10T12:00:00Z', now), '12월 10일');
  // 16:00 UTC는 한국 시간으로 다음 날 01:00
  assert.equal(relativeTime('2026-12-10T16:00:00Z', now), '12월 11일');
});

test('relativeTime: 미래 시각이나 잘못된 값에도 깨지지 않는다', () => {
  const now = new Date('2026-12-24T07:00:00Z');
  assert.equal(relativeTime('2026-12-24T07:30:00Z', now), '방금 전');
  assert.equal(relativeTime('not a date', now), '');
  assert.equal(relativeTime(null, now), '');
});

// ---------- editionLabel ----------

test('editionLabel: 판 날짜를 요일과 함께 쓴다', () => {
  assert.equal(editionLabel('2026-12-24'), '12월 24일 목요일');
  assert.equal(editionLabel('2027-01-03'), '1월 3일 일요일');
});

// ---------- freshness ----------

test('freshness: 같은 날 만든 판은 "오늘 HH:MM 업데이트"', () => {
  // 20:21 UTC = 한국 시간 다음 날 05:21
  assert.deepEqual(freshness('2026-12-23T20:21:00Z', new Date('2026-12-24T01:00:00Z')), {
    stale: false,
    text: '오늘 05:21 업데이트',
  });
});

test('freshness: 자정이 지났지만 30시간이 안 됐으면 "어제"로 쓰고 정상으로 본다', () => {
  assert.deepEqual(freshness('2026-12-23T20:21:00Z', new Date('2026-12-24T16:00:00Z')), {
    stale: false,
    text: '어제 05:21 업데이트',
  });
});

test('freshness: 30시간이 넘도록 새 판이 없으면 지연으로 본다', () => {
  assert.deepEqual(freshness('2026-12-23T20:21:00Z', new Date('2026-12-25T03:00:00Z')), {
    stale: true,
    text: '어제 05:21 업데이트',
  });
  assert.deepEqual(freshness('2026-12-23T20:21:00Z', new Date('2026-12-27T00:00:00Z')), {
    stale: true,
    text: '12월 24일 업데이트',
  });
});

test('freshness: 만든 시각을 읽을 수 없으면 지연으로 보고 그 사실을 알린다', () => {
  assert.deepEqual(freshness(undefined, new Date('2026-12-24T01:00:00Z')), {
    stale: true,
    text: '업데이트 시각을 알 수 없음',
  });
});

// ---------- modelLabel ----------

test('modelLabel: 모델 이름을 GPT/Claude로 줄여 쓴다', () => {
  assert.equal(modelLabel('gpt-6.3-astra'), 'GPT');
  assert.equal(modelLabel('claude-opus-5-6'), 'Claude');
  assert.equal(modelLabel('claude-opus-4-8'), 'Claude');
  assert.equal(modelLabel('기본 사전'), '기본 사전');
  assert.equal(modelLabel(null), null);
});

// ---------- newsCard ----------

const NOW = new Date('2026-12-24T07:00:00Z');
const NEWS_EN = {
  id: 'n1',
  title: 'OpenAI ships a new reasoning model',
  titleKo: '오픈AI, 새 추론 모델 출시',
  summaryKo: '오늘부터 쓸 수 있다.',
  whyKo: '추론 성능의 기준이 바뀐다.',
  tag: '모델',
  snippet: 'The model is available today.',
  url: 'https://example.com/1',
  source: 'OpenAI',
  lang: 'en',
  publishedAt: '2026-12-24T04:00:00Z',
  by: 'gpt-6.3-astra',
};

test('newsCard: AI가 정리한 영어 기사는 한국어 제목·요약을 보이고 원제목을 곁들인다', () => {
  assert.deepEqual(newsCard(NEWS_EN, NOW), {
    title: '오픈AI, 새 추론 모델 출시',
    original: 'OpenAI ships a new reasoning model',
    body: '오늘부터 쓸 수 있다.',
    bodyIsRaw: false,
    why: '추론 성능의 기준이 바뀐다.',
    tag: '모델',
    source: 'OpenAI',
    time: '3시간 전',
    url: 'https://example.com/1',
    by: 'GPT',
  });
});

test('newsCard: AI 요약이 없으면 원제목과 원문 발췌를 보이고, 발췌임을 표시한다', () => {
  const raw = { ...NEWS_EN, titleKo: null, summaryKo: null, whyKo: null, tag: null, by: null };
  assert.deepEqual(newsCard(raw, NOW), {
    title: 'OpenAI ships a new reasoning model',
    original: null,
    body: 'The model is available today.',
    bodyIsRaw: true,
    why: null,
    tag: null,
    source: 'OpenAI',
    time: '3시간 전',
    url: 'https://example.com/1',
    by: null,
  });
});

test('newsCard: 한국어 기사는 제목을 다듬었더라도 원제목을 따로 보이지 않는다', () => {
  const ko = { ...NEWS_EN, lang: 'ko', title: '오픈AI 새 추론모델 출시…"성능 2배"', titleKo: '오픈AI, 새 추론 모델 출시' };
  assert.equal(newsCard(ko, NOW).original, null);
});

test('newsCard: 발췌도 요약도 없으면 본문 없이, 위험한 주소는 링크 없이 보인다', () => {
  const bare = { ...NEWS_EN, summaryKo: null, snippet: '', url: 'javascript:alert(1)' };
  const card = newsCard(bare, NOW);
  assert.equal(card.body, null);
  assert.equal(card.bodyIsRaw, false);
  assert.equal(card.url, null);
});

// ---------- repoCard ----------

const REPO = {
  id: 'octo/tool',
  name: 'octo/tool',
  url: 'https://github.com/octo/tool',
  description: 'An agent runtime',
  stars: 23703,
  language: 'Rust',
  topics: ['ai-agents'],
  createdAt: '2026-12-19T00:00:00Z',
  ageDays: 5,
  starsPerDay: 4983,
  summaryKo: 'Rust로 만든 에이전트 실행기.',
  useKo: '에이전트를 직접 돌려 보려는 사람.',
  tag: '에이전트',
  by: 'claude-opus-5-6',
};

test('repoCard: 별 수·하루 평균·공개 기간·언어를 한 줄로 정리하고 AI 소개를 보인다', () => {
  assert.deepEqual(repoCard(REPO), {
    name: 'octo/tool',
    url: 'https://github.com/octo/tool',
    stats: ['별 24k', '하루 +4,983', '공개 5일째', 'Rust'],
    body: 'Rust로 만든 에이전트 실행기.',
    bodyIsRaw: false,
    use: '에이전트를 직접 돌려 보려는 사람.',
    tag: '에이전트',
    by: 'Claude',
  });
});

test('repoCard: AI 소개가 없으면 원래 설명을 보이고, 언어가 없으면 통계에서 뺀다', () => {
  const raw = { ...REPO, summaryKo: null, useKo: null, tag: null, by: null, language: null };
  assert.deepEqual(repoCard(raw), {
    name: 'octo/tool',
    url: 'https://github.com/octo/tool',
    stats: ['별 24k', '하루 +4,983', '공개 5일째'],
    body: 'An agent runtime',
    bodyIsRaw: true,
    use: null,
    tag: null,
    by: null,
  });
});

// ---------- studyProgress ----------

const CH = [{ id: 'ch1' }, { id: 'ch2' }, { id: 'ch3' }, { id: 'ch4' }];

test('studyProgress: 읽은 장 수와 다음에 읽을 장을 알려 준다(없는 장 id는 무시)', () => {
  assert.deepEqual(studyProgress(CH, ['ch1', 'ch3', 'zzz']), { done: 2, total: 4, percent: 50, next: { id: 'ch2' } });
});

test('studyProgress: 아무것도 안 읽었으면 첫 장, 다 읽었으면 다음 장 없음', () => {
  assert.deepEqual(studyProgress(CH, []), { done: 0, total: 4, percent: 0, next: { id: 'ch1' } });
  assert.deepEqual(studyProgress(CH, ['ch1', 'ch2', 'ch3', 'ch4']), { done: 4, total: 4, percent: 100, next: null });
});

// ---------- parseRoute ----------

const route = (over) => ({ tab: 'kr', sub: null, chapter: null, query: '', ...over });

test('parseRoute: 주소의 # 뒤를 읽어 탭을 정한다(첫 화면은 국내 뉴스)', () => {
  assert.deepEqual(parseRoute(''), route({}));
  assert.deepEqual(parseRoute('#/kr'), route({ tab: 'kr' }));
  assert.deepEqual(parseRoute('#/world'), route({ tab: 'world' }));
  assert.deepEqual(parseRoute('#/trends'), route({ tab: 'trends' }));
  assert.deepEqual(parseRoute('#/study'), route({ tab: 'study' }));
  assert.deepEqual(parseRoute('#/about'), route({ tab: 'about' }));
});

test('parseRoute: 예전 주소 #/news는 해외 뉴스로 보낸다', () => {
  assert.deepEqual(parseRoute('#/news'), route({ tab: 'world' }));
});

test('parseRoute: 탭 안의 화면(라인업, 기초 과정, 장)을 구분한다', () => {
  assert.deepEqual(parseRoute('#/trends/lineup'), route({ tab: 'trends', sub: 'lineup' }));
  assert.deepEqual(parseRoute('#/study/course'), route({ tab: 'study', sub: 'course' }));
  assert.deepEqual(parseRoute('#/study/ch3'), route({ tab: 'study', chapter: 'ch3' }));
  assert.deepEqual(parseRoute('#/trends/extra'), route({ tab: 'trends' }));
});

test('parseRoute: 검색어를 읽는다(한글, 띄어쓰기 포함)', () => {
  assert.deepEqual(parseRoute('#/search?q=CLI'), route({ tab: 'search', query: 'CLI' }));
  assert.deepEqual(parseRoute('#/search?q=%EC%97%90%EC%9D%B4%EC%A0%84%ED%8A%B8'), route({ tab: 'search', query: '에이전트' }));
  assert.deepEqual(parseRoute('#/search?q=GPU%20%EB%9C%BB'), route({ tab: 'search', query: 'GPU 뜻' }));
  assert.deepEqual(parseRoute('#/search'), route({ tab: 'search', query: '' }));
  assert.deepEqual(parseRoute('#/search?q=%E0%A4%A'), route({ tab: 'search', query: '' }));
});

test('parseRoute: 모르는 주소는 첫 화면(국내 뉴스)으로 보낸다', () => {
  assert.deepEqual(parseRoute('#/unknown'), route({}));
  assert.deepEqual(parseRoute('#garbage'), route({}));
});

test('searchHash: 검색어를 주소로 바꾼다(parseRoute가 되읽을 수 있게)', () => {
  assert.equal(searchHash('  GPU 뜻 '), '#/search?q=GPU%20%EB%9C%BB');
  assert.equal(parseRoute(searchHash('C++ & AI')).query, 'C++ & AI');
});

// ---------- dailyBasics ----------

// 주제 둘, 주제마다 용어 5개와 상식 5개(실제 묶음과 같은 모양)
const basic = (id) => ({ id });
const TWO_THEMES = [
  { id: 'd01', theme: '첫 주제', terms: ['t1', 't2', 't3', 't4', 't5'].map(basic), facts: ['f1', 'f2', 'f3', 'f4', 'f5'].map(basic) },
  { id: 'd02', theme: '둘째 주제', terms: ['t6', 't7', 't8', 't9', 't10'].map(basic), facts: ['f6', 'f7', 'f8', 'f9', 'f10'].map(basic) },
];
const idsOf = (items) => items.map((entry) => entry.id);

test('dailyBasics: 묶음의 순서대로 하루에 용어 3개와 상식 3개씩 나누고, 마지막 날에는 남은 것만 싣는다', () => {
  const days = dailyBasics(TWO_THEMES);
  assert.deepEqual(days.map((day) => idsOf(day.terms)), [['t1', 't2', 't3'], ['t4', 't5', 't6'], ['t7', 't8', 't9'], ['t10']]);
  assert.deepEqual(days.map((day) => idsOf(day.facts)), [['f1', 'f2', 'f3'], ['f4', 'f5', 'f6'], ['f7', 'f8', 'f9'], ['f10']]);
});

test('dailyBasics: 하루치가 두 주제에 걸치면 두 주제를 순서대로 적는다', () => {
  assert.deepEqual(
    dailyBasics(TWO_THEMES).map((day) => day.themes),
    [['첫 주제'], ['첫 주제', '둘째 주제'], ['둘째 주제'], ['둘째 주제']],
  );
});

// ---------- pickBasics ----------

test('pickBasics: 날짜가 하루 지날 때마다 다음 하루치로 넘어가고, 끝나면 처음으로 돌아온다', () => {
  const days = ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09', 'd10'].map((id) => ({ id }));
  // 2026-12-24는 1970-01-01부터 20811일째, 20811 % 10 = 1
  assert.equal(pickBasics(days, '2026-12-24').id, 'd02');
  assert.equal(pickBasics(days, '2026-12-25').id, 'd03');
  assert.equal(pickBasics(days, '2027-01-01').id, 'd10');
  assert.equal(pickBasics(days, '2027-01-02').id, 'd01');
});

// ---------- lineupByYear ----------

const LINEUP = [
  { repo: 'pytorch/pytorch', name: 'PyTorch', year: 2016 },
  { repo: 'tensorflow/tensorflow', name: 'TensorFlow', year: 2015 },
  // 같은 해에서는 별이 적은 것을 먼저 적어 둔다(정렬이 빠지면 테스트가 알아채도록)
  { repo: 'ggml-org/llama.cpp', name: 'llama.cpp', year: 2023 },
  { repo: 'ollama/ollama', name: 'Ollama', year: 2023 },
];

test('lineupByYear: 옛것부터 연도별로 묶고, 같은 해는 별이 많은 순으로 놓는다', () => {
  const stars = { 'pytorch/pytorch': 106284, 'tensorflow/tensorflow': 200227, 'ollama/ollama': 191247, 'ggml-org/llama.cpp': 140466 };
  assert.deepEqual(
    lineupByYear(LINEUP, stars).map((group) => [group.year, group.items.map((item) => [item.name, item.starsText])]),
    [
      [2015, [['TensorFlow', '별 200k']]],
      [2016, [['PyTorch', '별 106k']]],
      [2023, [['Ollama', '별 191k'], ['llama.cpp', '별 140k']]],
    ],
  );
});

test('lineupByYear: 별 수를 못 받은 날에도 목록은 나온다(별 수 칸만 비움, 적어 둔 순서 그대로)', () => {
  const groups = lineupByYear(LINEUP, undefined);
  assert.deepEqual(groups.map((group) => group.year), [2015, 2016, 2023]);
  assert.deepEqual(groups[2].items.map((item) => item.name), ['llama.cpp', 'Ollama']);
  assert.equal(groups[0].items[0].starsText, null);
  assert.equal(groups[0].items[0].url, 'https://github.com/tensorflow/tensorflow');
});

// ---------- 검색 ----------

const SETS = [
  {
    id: 'd01',
    theme: '컴퓨터와 대화하는 방법',
    terms: [
      { id: 'cli', term: 'CLI', full: 'Command Line Interface', reading: '씨엘아이', aliases: ['명령줄', '터미널'], oneLine: '글자로 명령을 입력하는 방식.', explain: '명령어를 한 줄씩 입력합니다.', example: '검은 창에 명령을 씁니다.' },
      { id: 'api', term: 'API', full: 'Application Programming Interface', reading: '에이피아이', aliases: ['오픈 API'], oneLine: '프로그램끼리 일을 부탁하는 창구.', explain: '정해진 형식으로 요청합니다.', example: '날씨 앱이 기온을 받아 옵니다.' },
      { id: 'cpu', term: 'CPU', full: 'Central Processing Unit', reading: '씨피유', aliases: ['프로세서'], oneLine: '명령을 처리하는 중심 부품.', explain: '만능 일꾼입니다.', example: '문서를 열 때 일합니다.' },
    ],
    facts: [{ id: 'f-d01-1', title: 'AI 에이전트는 글자 명령을 잘 다룹니다', explain: '터미널에서 일하는 이유입니다.' }],
  },
];
const CHAPTER_LIST = [{ id: 'ch8', title: 'AI는 어디서 돌아가나', summary: 'GPU, 데이터센터, API, 내 컴퓨터.', sections: [{ heading: '왜 GPU인가', paragraphs: ['단순한 계산을 동시에 처리합니다.'] }] }];
const DATA = {
  news: [{ id: 'n1', title: 'New CLI agent released', titleKo: '새 터미널 에이전트 출시', summaryKo: '명령줄에서 일하는 에이전트.', url: 'https://example.com/n1', source: 'Example' }],
  newsKr: { items: [{ id: 'k1', title: '가스안전공사, AI로 사고 예측', titleKo: null, summaryKo: null, snippet: '현장 점검에 도입.', url: 'https://example.com/k1', source: '연합뉴스' }] },
  trends: { sections: [{ id: 'new', items: [{ id: 'a/term-cli', name: 'a/term-cli', description: 'A terminal toolkit', summaryKo: '터미널 도구 모음.', url: 'https://github.com/a/term-cli' }] }] },
};
const INDEX = buildSearchIndex({ sets: SETS, chapters: CHAPTER_LIST, lineup: LINEUP, latest: DATA });
const groupOf = (result, kind) => result.groups.find((group) => group.kind === kind);

test('search: 용어 이름·읽는 법·다른 이름으로 찾고, 대소문자와 띄어쓰기를 가리지 않는다', () => {
  for (const query of ['CLI', 'cli', ' c l i ', '씨엘아이', '명령줄', 'command line']) {
    const result = search(INDEX, query);
    assert.equal(groupOf(result, 'term')?.items[0].item.id, 'cli', query);
  }
});

test('search: 결과를 종류별로 묶어 정해진 순서로 돌려준다', () => {
  const result = search(INDEX, 'CLI');
  assert.deepEqual(result.groups.map((group) => group.kind), ['term', 'world', 'trend']);
  assert.equal(groupOf(result, 'world').items[0].url, 'https://example.com/n1');
  assert.equal(groupOf(result, 'trend').items[0].url, 'https://github.com/a/term-cli');
});

test('search: 기초 과정의 장은 화면에서 부르는 이름("기초 과정")으로 묶는다', () => {
  assert.equal(groupOf(search(INDEX, '데이터센터'), 'chapter').label, '기초 과정');
});

test('search: 상식, 학습 장, 국내 뉴스, 라인업도 찾는다', () => {
  assert.equal(groupOf(search(INDEX, '글자 명령'), 'fact').items[0].item.id, 'f-d01-1');
  assert.equal(groupOf(search(INDEX, '데이터센터'), 'chapter').items[0].href, '#/study/ch8');
  assert.equal(groupOf(search(INDEX, '가스안전공사'), 'kr').items[0].url, 'https://example.com/k1');
  assert.equal(groupOf(search(INDEX, 'pytorch'), 'lineup').items[0].title, 'PyTorch');
});

test('search: 이름이 정확히 맞는 용어를 설명에만 나오는 용어보다 앞에 둔다', () => {
  const result = search(INDEX, 'API');
  assert.deepEqual(groupOf(result, 'term').items.map((entry) => entry.item.id), ['api']);
  const loose = search(INDEX, '명령');
  assert.equal(groupOf(loose, 'term').items[0].item.id, 'cli');
});

// 설명에만 "토큰"이 나오는 용어 8개 뒤에, 이름이 "토큰"인 용어를 맨 끝에 둔 목록
const term = (id, name, explain) => ({ id, term: name, full: '', reading: '', aliases: [], oneLine: '한 줄.', explain, example: '예.' });
const CROWDED = buildSearchIndex({
  sets: [
    {
      id: 'x',
      theme: 't',
      terms: [
        ...['가', '나', '다', '라', '마', '바', '사', '아'].map((name, i) => term(`m${i}`, `${name}용어`, '토큰을 세는 방법과 관련이 있습니다.')),
        term('token', '토큰', '모델이 글을 다루는 단위입니다.'),
      ],
      facts: [],
    },
  ],
});

test('search: 맞는 것이 많아도 이름이 맞는 항목이 맨 앞에 오고, 한 묶음에는 6건까지만 보이되 전체 건수를 알려 준다', () => {
  const result = search(CROWDED, '토큰');
  const terms = groupOf(result, 'term');
  assert.equal(terms.items[0].item.id, 'token', '목록의 맨 끝에 있어도 이름이 맞으면 첫째로 온다');
  assert.equal(terms.items.length, 6);
  assert.equal(terms.total, 9);
  assert.equal(result.total, 9);
});

test('search: 전체 건수는 묶음들의 건수를 더한 값이다', () => {
  const result = search(INDEX, 'CLI');
  assert.deepEqual(result.groups.map((group) => group.total), [1, 1, 1]);
  assert.equal(result.total, 3);
  assert.equal(search(INDEX, '없는말없는말').total, 0);
});

test('search: 검색어가 너무 짧아 찾지 않았으면 그 사실을 알려 준다(문장부호를 빼고 영문 한 글자만 남는 C++, C# 포함)', () => {
  for (const query of ['a', 'C', 'C++', 'C#', ' x ']) {
    const result = search(INDEX, query);
    assert.equal(result.tooShort, true, query);
    assert.deepEqual(result.groups, []);
  }
  for (const query of ['', 'CLI', '없는말없는말', '칩']) assert.equal(search(INDEX, query).tooShort, false, JSON.stringify(query));
});

test('search: 한 글자 다른 용어를 권하는 것은 짧은 영문 검색어(6자까지)뿐이다', () => {
  const index = buildSearchIndex({ sets: [{ id: 'x', theme: 't', terms: [term('a', 'chatbots', '설명.'), term('b', 'tokens', '설명.')], facts: [] }] });
  assert.deepEqual(search(index, 'tokenz').suggestions, ['tokens']); // 6자
  assert.deepEqual(search(index, 'chatbotz').suggestions, []); // 8자: 긴 말은 오타보다 다른 낱말일 가능성이 크다
});

test('search: 오타로 보이는 짧은 영문 검색어에는 한 글자 다른 용어를 권한다(CPI → CLI, API, CPU)', () => {
  const result = search(INDEX, 'CPI');
  assert.equal(groupOf(result, 'term'), undefined);
  assert.deepEqual(result.suggestions.sort(), ['API', 'CLI', 'CPU']);
});

test('search: 정확히 맞는 용어가 있으면 다른 용어를 권하지 않는다', () => {
  assert.deepEqual(search(INDEX, 'CPU').suggestions, []);
});

test('search: 빈 검색어, 너무 짧은 영문 한 글자, 없는 말은 결과가 없다', () => {
  for (const query of ['', '   ', 'a', '없는말없는말']) {
    const result = search(INDEX, query);
    assert.deepEqual(result.groups, [], JSON.stringify(query));
  }
});

test('outsideLinks: 검색어를 넣은 바깥 검색 주소를 만든다(유튜브는 인기순, GitHub는 별순)', () => {
  const links = outsideLinks('MCP 서버');
  assert.deepEqual(links.map((link) => link.id), ['youtube', 'github', 'google', 'naver']);
  // 유튜브의 정렬은 정확한 조회수 순서가 아니므로 "조회수순"이라고 약속하지 않는다
  assert.doesNotMatch(links[0].label, /조회수 ?순|조회수 많은/);
  assert.match(links[0].label, /인기/);
  const byId = Object.fromEntries(links.map((link) => [link.id, link.url]));
  assert.equal(byId.youtube, 'https://www.youtube.com/results?search_query=AI%20MCP%20%EC%84%9C%EB%B2%84&sp=CAMSAhAB');
  assert.equal(byId.github, 'https://github.com/search?q=MCP%20%EC%84%9C%EB%B2%84&type=repositories&s=stars&o=desc');
  assert.equal(byId.google, 'https://www.google.com/search?q=MCP%20%EC%84%9C%EB%B2%84');
  assert.equal(byId.naver, 'https://search.naver.com/search.naver?query=MCP%20%EC%84%9C%EB%B2%84');
});

test('outsideLinks: 유튜브에는 "AI"를 붙여 찾고(API만 찾으면 동요가 먼저 나온다), 이미 AI가 있으면 붙이지 않는다', () => {
  const youtubeQuery = (query) => outsideLinks(query).find((link) => link.id === 'youtube').query;
  assert.equal(youtubeQuery('API'), 'AI API');
  assert.equal(youtubeQuery('토큰'), 'AI 토큰');
  assert.equal(youtubeQuery('AI 에이전트'), 'AI 에이전트');
  assert.equal(youtubeQuery('생성형 ai'), '생성형 ai');
  assert.equal(youtubeQuery('AI가 하는 일'), 'AI가 하는 일');
  assert.equal(youtubeQuery('인공지능 역사'), '인공지능 역사');
  assert.equal(youtubeQuery('training'), 'AI training'); // 낱말 속의 ai는 AI가 아니다
  assert.equal(outsideLinks('API').find((link) => link.id === 'github').query, 'API');
});

// ---------- checkEdition ----------

const EDITION = {
  schema: 1,
  date: '2026-12-24',
  generatedAt: '2026-12-23T20:21:00Z',
  briefing: null,
  news: [],
  trends: { sections: [] },
  concept: { term: '토큰', oneLine: '…', body: ['…'], quiz: { q: '?', choices: ['가', '나', '다'], answer: 0, why: '…' } },
  meta: { models: { openai: null, anthropic: null }, sources: { ok: [], failed: [] }, warnings: [] },
};

test('checkEdition: 올바른 판이면 문제없음(null)', () => {
  assert.equal(checkEdition(EDITION), null);
});

test('checkEdition: 이 앱이 모르는 형식 번호면 알려 준다', () => {
  assert.match(checkEdition({ ...EDITION, schema: 2 }), /형식/);
});

test('checkEdition: 화면을 그리는 데 꼭 필요한 부분이 빠졌으면 알려 준다', () => {
  assert.match(checkEdition({ ...EDITION, news: undefined }), /뉴스/);
  assert.match(checkEdition({ ...EDITION, trends: {} }), /트렌드/);
  assert.match(checkEdition({ ...EDITION, concept: null }), /개념/);
  assert.match(checkEdition({ ...EDITION, date: undefined }), /날짜/);
  assert.match(checkEdition(null), /형식/);
  assert.match(checkEdition('<!doctype html>'), /형식/);
});

// ---------- showsEdition, guessLang ----------

test('showsEdition: 기초 과정 목록과 각 장은 받아 온 판과 무관한 화면이다(새 판이 와도 다시 그릴 필요가 없다)', () => {
  assert.equal(showsEdition(parseRoute('#/study/ch3')), false);
  assert.equal(showsEdition(parseRoute('#/study/course')), false);
  for (const hash of ['', '#/kr', '#/world', '#/trends', '#/trends/lineup', '#/study', '#/search?q=API', '#/about']) {
    assert.equal(showsEdition(parseRoute(hash)), true, hash);
  }
});

test('guessLang: 번역되지 않은 글의 언어를 글자로 어림잡는다(한국어면 페이지 기본값이라 null)', () => {
  assert.equal(guessLang('A local-first macOS computer-use agent'), 'en');
  assert.equal(guessLang('AI渗透 是面向授权资产的 Web 安全评估工具包'), 'zh');
  assert.equal(guessLang('ローカルで動くエージェント'), 'ja');
  assert.equal(guessLang('日本語の説明とkana なし漢字'), 'ja');
  assert.equal(guessLang('맥에서 돌아가는 에이전트 (macOS agent)'), null);
  assert.equal(guessLang(''), 'en');
});

// ---------- 검색: 영문은 낱말의 첫머리에서만, 개념도 찾기, 언어 표시

const NEWS_INDEX = buildSearchIndex({
  latest: {
    news: [
      { title: 'Sam Altman proposes a new federal government agency', titleKo: null, snippet: 'Small, Gemma-sized models help.', url: 'https://example.com/a', source: 'X', lang: 'en' },
      { title: 'LG솔루션, AI 악용한 해킹 피해', titleKo: null, snippet: '', url: 'https://example.com/b', source: 'Y', lang: 'ko' },
      { title: '챗GPT로 과제하는 대학생', titleKo: null, snippet: 'AI agents are everywhere', url: 'https://example.com/c', source: 'Z', lang: 'ko' },
    ],
    trends: { sections: [{ id: 'new', items: [{ id: 'x/y', name: 'x/y', description: 'A local-first agent', summaryKo: null, url: 'https://github.com/x/y' }] }] },
  },
});
const urlsFor = (query) => search(NEWS_INDEX, query).groups.flatMap((group) => group.items.map((entry) => entry.url));

test('search: 영문·숫자 검색어는 낱말의 첫머리에서만 찾는다("LG"가 "federal government"나 "Small, Gemma"에 걸리지 않는다)', () => {
  assert.deepEqual(urlsFor('LG'), ['https://example.com/b']);
  assert.deepEqual(urlsFor('lg'), ['https://example.com/b']);
  assert.deepEqual(urlsFor('gent'), [], '낱말의 중간은 찾지 않는다');
});

test('search: 한글 뒤에 붙은 영문도 낱말의 첫머리로 보고, 낱말의 앞부분만 넣어도 찾는다', () => {
  assert.deepEqual(urlsFor('gpt'), ['https://example.com/c']); // "챗GPT"
  assert.deepEqual(urlsFor('agent').sort(), ['https://example.com/c', 'https://github.com/x/y']); // "agents", "agent"
  assert.deepEqual(urlsFor('federal government'), ['https://example.com/a']); // 여러 낱말
  assert.deepEqual(urlsFor('local first'), ['https://github.com/x/y']); // "local-first"
});

test('search: 한글 검색어는 예전처럼 글의 어디에 있든 찾는다', () => {
  assert.deepEqual(urlsFor('해킹'), ['https://example.com/b']);
  assert.deepEqual(urlsFor('과제'), ['https://example.com/c']);
});

test('buildSearchIndex: 번역되지 않은 제목·설명에는 언어를 적어 둔다(화면 낭독기가 맞는 발음으로 읽게)', () => {
  const byUrl = Object.fromEntries(NEWS_INDEX.map((entry) => [entry.url, entry]));
  assert.equal(byUrl['https://example.com/a'].lang, 'en');
  assert.equal(byUrl['https://example.com/b'].lang ?? null, null);
  assert.equal(byUrl['https://github.com/x/y'].subLang, 'en');
});

test('search: 오늘의 개념과 지난 개념도 찾는다', () => {
  const index = buildSearchIndex({
    concepts: [
      { date: '2026-12-24', term: 'AI 에이전트(AI Agent)', oneLine: '목표를 위해 행동을 고르는 AI.', body: ['도구를 씁니다.'], analogy: '비서와 같습니다.' },
      { date: '2026-12-20', term: '양자화', oneLine: '숫자의 정밀도를 낮춥니다.', body: ['모델이 작아집니다.'] },
    ],
  });
  const found = groupOf(search(index, 'AI 에이전트(AI Agent)'), 'concept');
  assert.equal(found.label, '오늘의 개념 · 지난 개념');
  assert.equal(found.items[0].item.date, '2026-12-24');
  assert.equal(groupOf(search(index, '정밀도'), 'concept').items[0].item.term, '양자화');
  assert.equal(groupOf(search(index, 'agent'), 'concept').items[0].item.date, '2026-12-24');
});

test('search: 묶음의 순서는 용어, 상식, 개념, 기초 과정, 국내, 해외, 트렌드, 라인업이다', () => {
  const index = buildSearchIndex({
    sets: SETS,
    chapters: [{ id: 'ch1', title: '명령을 내리는 법', summary: '명령.', sections: [] }],
    lineup: [{ repo: 'a/b', name: '명령 도구', year: 2020, summary: '명령.', use: '명령.' }],
    concepts: [{ date: '2026-12-24', term: '명령어', oneLine: '명령.', body: [] }],
    latest: {
      news: [{ title: '명령 소식', url: 'https://example.com/w', source: 'W' }],
      newsKr: { items: [{ title: '명령 국내 소식', url: 'https://example.com/k', source: 'K' }] },
      trends: { sections: [{ id: 'new', items: [{ id: 'q/명령', name: 'q/명령', description: '명령', url: 'https://github.com/q/x' }] }] },
    },
  });
  assert.deepEqual(search(index, '명령').groups.map((group) => group.kind), ['term', 'fact', 'concept', 'chapter', 'kr', 'world', 'trend', 'lineup']);
});

// ---------- 검토에서 나온 것들 ----------

test('parseRoute: 주소로 들어온 검색어는 검색창과 같은 길이(60자)까지만 받는다(아주 긴 검색어가 앱을 멈추지 않게)', () => {
  const long = parseRoute('#/search?q=' + 'a'.repeat(5000));
  assert.equal(long.query.length, 60);
  assert.doesNotThrow(() => search(INDEX, long.query));
  assert.doesNotThrow(() => search(INDEX, 'a'.repeat(5000)), '검색 함수 자체도 긴 입력에 멈추지 않는다');
});

test('search: 영문으로 시작해 한글이 붙은 검색어도 낱말의 첫머리에서만 찾는다("AI의"가 "OpenAI의"에 걸리지 않는다)', () => {
  const index = buildSearchIndex({
    lineup: [
      { repo: 'o/whisper', name: 'Whisper', year: 2022, summary: 'OpenAI의 음성 인식 모델.', use: '받아쓰기.' },
      { repo: 'p/q', name: 'Tool', year: 2023, summary: '요즘 AI의 힘을 보여 준다. API는 쉽다.', use: '써 본다.' },
    ],
  });
  const names = (query) => search(index, query).groups.flatMap((group) => group.items.map((entry) => entry.title));
  assert.deepEqual(names('AI의'), ['Tool']);
  assert.deepEqual(names('PI는'), []);
  assert.deepEqual(names('API는'), ['Tool']);
  assert.deepEqual(names('음성 인식'), ['Whisper'], '한글로 시작하는 검색어는 글의 어디에 있든 찾는다');
});

const NO_EDITION = [
  { loading: true, hasEdition: false },
  { loading: false, hasEdition: false },
];

test('screenFor: 받아 온 판이 없어도(받는 중이든 받지 못했든) 앱에 들어 있는 내용은 보여 준다', () => {
  for (const data of NO_EDITION) {
    assert.equal(screenFor(parseRoute('#/study'), data), 'study');
    assert.equal(screenFor(parseRoute('#/study/course'), data), 'study');
    assert.equal(screenFor(parseRoute('#/study/ch3'), data), 'chapter');
    assert.equal(screenFor(parseRoute('#/trends/lineup'), data), 'lineup');
    assert.equal(screenFor(parseRoute('#/about'), data), 'about');
    assert.equal(screenFor(parseRoute('#/search?q=API'), data), 'search');
  }
});

test('screenFor: 판이 있어야 하는 화면은 받는 중이면 자리 표시를, 받지 못했으면 오류 안내를 보인다', () => {
  for (const hash of ['', '#/kr', '#/world', '#/trends']) assert.equal(screenFor(parseRoute(hash), NO_EDITION[0]), 'loading', hash);
  for (const hash of ['', '#/kr', '#/world']) assert.equal(screenFor(parseRoute(hash), NO_EDITION[1]), 'error', hash);
  // 트렌드 탭은 오류 안내와 함께 "꾸준히 쓰는 것"으로 가는 길을 남긴다
  assert.equal(screenFor(parseRoute('#/trends'), NO_EDITION[1]), 'trends-error');
});

test('screenFor: 판을 받았으면 탭대로 보인다(이미 보여 주던 판이 있으면 다시 받는 중에도 그대로)', () => {
  for (const data of [{ loading: false, hasEdition: true }, { loading: true, hasEdition: true }]) {
    assert.equal(screenFor(parseRoute('#/kr'), data), 'news');
    assert.equal(screenFor(parseRoute('#/world'), data), 'news');
    assert.equal(screenFor(parseRoute('#/trends'), data), 'trends');
    assert.equal(screenFor(parseRoute('#/trends/lineup'), data), 'lineup');
    assert.equal(screenFor(parseRoute('#/study'), data), 'study');
  }
});

test('allConcepts: 오늘의 개념과 지난 개념을 날짜가 겹치지 않게 새것부터 모은다', () => {
  const today = { date: '2026-12-24', term: '오늘' };
  const list = [{ date: '2026-12-24', term: '오늘(목록에 든 것)' }, { date: '2026-12-20', term: '지난' }];
  assert.deepEqual(allConcepts({ date: '2026-12-24', concept: today }, list).map((c) => c.term), ['오늘', '지난']);
  assert.deepEqual(allConcepts(null, list).map((c) => c.term), ['오늘(목록에 든 것)', '지난'], '판이 없으면 목록만');
  // 개념에 날짜가 없으면 판의 날짜로 견준다
  assert.deepEqual(allConcepts({ date: '2026-12-24', concept: { term: '오늘' } }, list).map((c) => c.term), ['오늘', '지난']);
});

test('allConcepts: 목록이 깨져 있어도(목록이 아님, 빈 칸) 멈추지 않는다', () => {
  assert.deepEqual(allConcepts(null, null), []);
  assert.deepEqual(allConcepts(null, { not: 'a list' }), []);
  assert.deepEqual(allConcepts(null, [null, 'x', { date: '2026-12-20', term: '지난' }]).map((c) => c.term), ['지난']);
});

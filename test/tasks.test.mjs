import { test } from 'node:test';
import assert from 'node:assert/strict';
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
} from '../updater/tasks.mjs';

const CANDIDATES = [
  {
    id: 'n1',
    title: 'OpenAI ships a new reasoning model',
    url: 'https://example.com/1',
    publishedAt: '2026-12-24T01:00:00.000Z',
    snippet: 'The model is available today.',
    source: 'OpenAI',
    sourceId: 'openai',
    lang: 'en',
    focus: 'ai',
  },
  {
    id: 'n2',
    title: '국내 AI 기본법 시행',
    url: 'https://example.com/2',
    publishedAt: '2026-12-24T00:00:00.000Z',
    snippet: '시행령이 발표됐다.',
    source: 'AI타임스',
    sourceId: 'aitimes',
    lang: 'ko',
    focus: 'ai',
  },
  {
    id: 'n3',
    title: 'Hugging Face speeds up small models',
    url: 'https://example.com/3',
    publishedAt: '2026-12-23T20:00:00.000Z',
    snippet: '',
    source: 'Hugging Face',
    sourceId: 'huggingface',
    lang: 'en',
    focus: 'ai',
  },
];

const pick = (id, over = {}) => ({ id, titleKo: `제목 ${id}`, summaryKo: `요약 ${id}`, whyKo: `이유 ${id}`, tag: '모델', ...over });

function repo(id, over = {}) {
  return {
    id,
    name: id,
    url: `https://github.com/${id}`,
    description: `${id} description`,
    stars: 1000,
    language: 'Python',
    topics: ['ai'],
    createdAt: '2026-12-14T12:00:00Z',
    ageDays: 10,
    starsPerDay: 100,
    ...over,
  };
}
const SECTIONS = [
  { id: 'new', label: '새로 뜨는 AI 프로젝트', items: [repo('a/one'), repo('a/two')] },
  { id: 'tools', label: '플러그인 · MCP · 에이전트 도구', items: [repo('b/mcp')] },
];
const REPOS = SECTIONS.flatMap((s) => s.items);

const CHAPTERS = [
  { id: 'ch1', title: 'AI란 무엇인가' },
  { id: 'ch5', title: '언어 모델과 토큰' },
];

function conceptData(over = {}) {
  return {
    term: '컨텍스트 윈도우',
    oneLine: '모델이 한 번에 볼 수 있는 글의 최대 분량.',
    paragraphs: ['무엇인가.', '어떻게 동작하나.', '오늘 소식과의 연결.'],
    analogy: '책상 위에 펼쳐 둘 수 있는 종이의 양과 같다.',
    chapter: 'ch5',
    quiz: { question: '컨텍스트 윈도우란?', choices: ['가', '나', '다', '라'], answerIndex: 2, explanation: '다가 맞다.' },
    ...over,
  };
}

// OpenAI의 strict 구조화 출력은 모든 객체에 additionalProperties:false와
// "모든 속성이 required"를 요구한다. 어기면 요청이 400으로 거절된다.
function assertStrictSchema(schema, path = '$') {
  if (schema.type === 'object') {
    assert.equal(schema.additionalProperties, false, `${path}: additionalProperties`);
    assert.deepEqual([...schema.required].sort(), Object.keys(schema.properties).sort(), `${path}: required`);
    for (const [key, child] of Object.entries(schema.properties)) assertStrictSchema(child, `${path}.${key}`);
  }
  if (schema.type === 'array') assertStrictSchema(schema.items, `${path}[]`);
}

// ---------- 뉴스 ----------

test('newsTask: 프롬프트에 모든 후보의 id·제목·발췌가 들어간다', () => {
  const { user } = newsTask(CANDIDATES, { date: '2026-12-24' });
  for (const candidate of CANDIDATES) {
    assert.ok(user.includes(candidate.id), candidate.id);
    assert.ok(user.includes(candidate.title), candidate.title);
  }
  assert.ok(user.includes('The model is available today.'));
  assert.ok(user.includes('시행령이 발표됐다.'));
});

test('newsTask.validate: 후보에 없는 id와 중복 id는 버리고 순서는 지킨다', () => {
  const { validate } = newsTask(CANDIDATES, { date: '2026-12-24' });
  const result = validate({ briefing: ['한 줄'], picks: [pick('n2'), pick('n9'), pick('n2'), pick('n1'), pick('n3')] });
  assert.deepEqual(result.picks.map((p) => p.id), ['n2', 'n1', 'n3']);
});

test('newsTask.validate: 제목이나 요약이 비어 있는 선택은 버린다', () => {
  const { validate } = newsTask([...CANDIDATES, { ...CANDIDATES[0], id: 'n4' }], { date: '2026-12-24' });
  const result = validate({
    briefing: [],
    picks: [pick('n1'), pick('n2', { summaryKo: '   ' }), pick('n3'), pick('n4', { titleKo: '' })],
  });
  assert.deepEqual(result.picks.map((p) => p.id), ['n1', 'n3']);
});

test('newsTask.validate: 쓸 수 있는 선택이 너무 적으면 오류(다른 AI에게 넘기기 위해)', () => {
  const { validate } = newsTask(CANDIDATES, { date: '2026-12-24' });
  assert.throws(() => validate({ briefing: [], picks: [pick('n9')] }), /뉴스/);
  assert.throws(() => validate({ briefing: [] }), /뉴스/);
});

test('newsTask.validate: briefing은 빈 줄을 빼고 3줄까지만 남긴다', () => {
  const { validate } = newsTask(CANDIDATES, { date: '2026-12-24' });
  const result = validate({ briefing: ['가', '  ', '나', '다', '라'], picks: [pick('n1'), pick('n2'), pick('n3')] });
  assert.deepEqual(result.briefing, ['가', '나', '다']);
});

test('applyNews: AI가 정한 순서로 싣되, 주소·출처·날짜·원제목은 수집한 값 그대로 쓴다', () => {
  const data = {
    briefing: ['줄1', '줄2', '줄3'],
    picks: [
      { id: 'n2', titleKo: 'AI 기본법 시행', summaryKo: '요약2', whyKo: '이유2', tag: '정책' },
      { id: 'n1', titleKo: '오픈AI, 새 추론 모델 출시', summaryKo: '요약1', whyKo: '이유1', tag: '모델' },
    ],
  };
  assert.deepEqual(applyNews(CANDIDATES, data, 'gpt-x'), {
    briefing: { lines: ['줄1', '줄2', '줄3'], by: 'gpt-x' },
    news: [
      {
        id: 'n2',
        title: '국내 AI 기본법 시행',
        titleKo: 'AI 기본법 시행',
        summaryKo: '요약2',
        whyKo: '이유2',
        tag: '정책',
        snippet: '시행령이 발표됐다.',
        url: 'https://example.com/2',
        source: 'AI타임스',
        lang: 'ko',
        publishedAt: '2026-12-24T00:00:00.000Z',
        by: 'gpt-x',
      },
      {
        id: 'n1',
        title: 'OpenAI ships a new reasoning model',
        titleKo: '오픈AI, 새 추론 모델 출시',
        summaryKo: '요약1',
        whyKo: '이유1',
        tag: '모델',
        snippet: 'The model is available today.',
        url: 'https://example.com/1',
        source: 'OpenAI',
        lang: 'en',
        publishedAt: '2026-12-24T01:00:00.000Z',
        by: 'gpt-x',
      },
    ],
  });
});

test('applyNews: limit개까지만 싣고, briefing이 비면 null', () => {
  const data = { briefing: [], picks: [pick('n1'), pick('n2'), pick('n3')] };
  const result = applyNews(CANDIDATES, data, 'gpt-x', 2);
  assert.deepEqual(result.news.map((n) => n.id), ['n1', 'n2']);
  assert.equal(result.briefing, null);
});

test('applyNews·plainNews: 한도를 주지 않으면 건수를 자르지 않는다(몇 건을 실을지는 부르는 쪽이 정한다)', () => {
  const many = Array.from({ length: 13 }, (_, index) => ({ ...CANDIDATES[0], id: `n${index + 1}`, url: `https://example.com/m${index + 1}`, sourceId: `s${index + 1}` }));
  const data = { briefing: [], picks: many.map((candidate) => pick(candidate.id)) };
  assert.equal(applyNews(many, data, 'gpt-x').news.length, 13);
  assert.equal(plainNews(many).news.length, 13);
});

test('plainNews: AI 없이도 같은 형태로 싣는다(요약 칸은 null)', () => {
  const result = plainNews(CANDIDATES);
  assert.equal(result.briefing, null);
  assert.deepEqual(result.news[0], {
    id: 'n1',
    title: 'OpenAI ships a new reasoning model',
    titleKo: null,
    summaryKo: null,
    whyKo: null,
    tag: null,
    snippet: 'The model is available today.',
    url: 'https://example.com/1',
    source: 'OpenAI',
    lang: 'en',
    publishedAt: '2026-12-24T01:00:00.000Z',
    by: null,
  });
  assert.equal(result.news.length, 3);
});

// ---------- 국내 뉴스 ----------

const KR_CANDIDATES = [
  { ...CANDIDATES[1], id: 'k1', title: '가스안전공사, AI로 가스 사고 예측', snippet: '현장 점검에 AI를 도입했다.' },
  { ...CANDIDATES[1], id: 'k2', title: '직장인 업무 파고든 AI…조직 차원 활용은 20%', snippet: '설문 결과가 나왔다.', url: 'https://example.com/k2' },
  { ...CANDIDATES[1], id: 'k3', title: 'LG 계열사, AI 악용 해킹 피해', snippet: '피해 규모를 조사 중이다.', url: 'https://example.com/k3' },
];
const krPick = (id, over = {}) => ({ id, titleKo: `제목 ${id}`, summaryKo: `요약 ${id}`, whyKo: `영향 ${id}`, tag: '기업 활용', ...over });

test('krNewsTask: 프롬프트에 모든 후보의 id·제목·발췌가 들어간다', () => {
  const { user } = krNewsTask(KR_CANDIDATES, { date: '2026-12-24' });
  for (const candidate of KR_CANDIDATES) {
    assert.ok(user.includes(candidate.id), candidate.id);
    assert.ok(user.includes(candidate.title), candidate.title);
    assert.ok(user.includes(candidate.snippet), candidate.snippet);
  }
});

test('뉴스 과제: 앞선 날에 이미 다룬 소식을 주면, 그 제목들과 "같은 사건은 새 내용이 있을 때만 고른다"는 지시가 후보보다 앞에 들어간다', () => {
  const covered = ['새 추론 모델 공개', 'AI 기본법 시행'];
  const tasks = [newsTask(CANDIDATES, { date: '2026-12-24', covered }), krNewsTask(KR_CANDIDATES, { date: '2026-12-24', covered })];
  for (const task of tasks) {
    assert.match(task.user, /<이미 다룬 소식>\n- 새 추론 모델 공개\n- AI 기본법 시행\n<\/이미 다룬 소식>/, task.name);
    assert.match(task.user, /새로 밝혀진 내용이 있을 때만/, task.name);
    assert.ok(task.user.indexOf('<이미 다룬 소식>') < task.user.indexOf('<후보>'), task.name);
  }
});

test('뉴스 과제: 이미 다룬 소식이 없으면 그 대목을 넣지 않는다', () => {
  const tasks = [newsTask(CANDIDATES, { date: '2026-12-24' }), krNewsTask(KR_CANDIDATES, { date: '2026-12-24', covered: [] })];
  for (const task of tasks) assert.ok(!task.user.includes('이미 다룬 소식'), task.name);
});

test('krNewsTask.validate: 후보에 없는 id·중복·빈 요약은 버리고, 국내용 분류가 아니면 분류를 비운다', () => {
  const { validate } = krNewsTask(KR_CANDIDATES, { date: '2026-12-24' });
  const result = validate({
    briefing: ['한 줄'],
    picks: [krPick('k3', { tag: '보안·사고' }), krPick('k9'), krPick('k3'), krPick('k1', { tag: '모델' }), krPick('k2', { summaryKo: ' ' })],
  });
  assert.deepEqual(result.picks.map((p) => [p.id, p.tag]), [
    ['k3', '보안·사고'],
    ['k1', null],
  ]);
});

test('krNewsTask.validate: 기준에 맞는 기사가 하나뿐이면 하나만 골라도 받아들인다("적으면 적게 골라도 된다"고 시켰으므로)', () => {
  const many = Array.from({ length: 6 }, (_, index) => ({ ...KR_CANDIDATES[0], id: `k${index + 1}`, url: `https://example.com/k${index + 1}` }));
  const result = krNewsTask(many, { date: '2026-12-24' }).validate({ briefing: ['한 줄.'], picks: [pick('k3', { tag: '생활' })] });
  assert.deepEqual(result.picks.map((p) => p.id), ['k3']);
  assert.throws(() => krNewsTask(many, { date: '2026-12-24' }).validate({ briefing: [], picks: [] }), /뉴스 선택/);
});

test('krNewsTask.validate: 쓸 수 있는 선택이 너무 적으면 오류(다른 AI에게 넘기기 위해)', () => {
  const { validate } = krNewsTask(KR_CANDIDATES, { date: '2026-12-24' });
  assert.throws(() => validate({ briefing: [], picks: [krPick('k9')] }), /뉴스/);
});

test('applyNews: 국내 뉴스도 같은 형태로 합친다(영향은 whyKo 칸)', () => {
  const data = { briefing: ['국내 한 줄'], picks: [{ id: 'k3', titleKo: 'LG 계열사 해킹 피해', summaryKo: '요약', whyKo: '기업 보안에 주는 영향', tag: '보안·사고' }] };
  const result = applyNews(KR_CANDIDATES, data, 'gpt-x', 8);
  assert.equal(result.news[0].whyKo, '기업 보안에 주는 영향');
  assert.equal(result.news[0].url, 'https://example.com/k3');
  assert.deepEqual(result.briefing, { lines: ['국내 한 줄'], by: 'gpt-x' });
});

// ---------- 트렌드 ----------

test('trendsTask: 프롬프트에 모든 저장소의 이름·설명과, 읽어 온 README가 들어간다', () => {
  const readmes = new Map([['a/one', 'README 앞부분 글자']]);
  const { user } = trendsTask(REPOS, readmes);
  for (const r of REPOS) {
    assert.ok(user.includes(r.id), r.id);
    assert.ok(user.includes(r.description), r.description);
  }
  assert.ok(user.includes('README 앞부분 글자'));
});

test('trendsTask.validate: 모르는 저장소와 설명이 빈 항목은 버린다', () => {
  const { validate } = trendsTask(REPOS);
  const result = validate({
    items: [
      { id: 'a/one', summaryKo: '설명1', useKo: '용도1', tag: '에이전트', skip: false },
      { id: 'zzz/unknown', summaryKo: '설명', useKo: '용도', tag: '기타', skip: false },
      { id: 'a/two', summaryKo: '  ', useKo: '', tag: '기타', skip: false },
      { id: 'b/mcp', summaryKo: '', useKo: '', tag: '기타', skip: true },
    ],
  });
  assert.deepEqual(result.items.map((i) => i.id), ['a/one', 'b/mcp']);
});

test('trendsTask.validate: 저장소의 절반도 다루지 못했으면 오류', () => {
  const { validate } = trendsTask(REPOS);
  assert.throws(
    () => validate({ items: [{ id: 'a/one', summaryKo: '설명1', useKo: '용도1', tag: '에이전트', skip: false }] }),
    /트렌드/,
  );
  assert.throws(() => validate({}), /트렌드/);
});

test('applyTrends: 설명을 붙이고, AI가 부적절하다고 표시한 저장소와 빈 묶음은 뺀다', () => {
  const data = {
    items: [
      { id: 'a/one', summaryKo: '설명1', useKo: '용도1', tag: '에이전트', skip: false },
      { id: 'b/mcp', summaryKo: '', useKo: '', tag: '기타', skip: true },
    ],
  };
  const result = applyTrends(SECTIONS, data, 'claude-x');
  assert.deepEqual(
    result.map((s) => [s.id, s.items.map((r) => r.id)]),
    [['new', ['a/one', 'a/two']]],
  );
  assert.deepEqual(result[0].items[0], { ...repo('a/one'), summaryKo: '설명1', useKo: '용도1', tag: '에이전트', picture: null, by: 'claude-x' });
  // AI가 언급하지 않은 저장소는 설명 없이 남긴다
  assert.deepEqual(result[0].items[1], { ...repo('a/two'), summaryKo: null, useKo: null, tag: null, picture: null, by: null });
});

// 한 묶음에 저장소 넷. intro는 검증을 거친 AI의 답 한 건이다
const FOUR = [{ id: 'new', label: '새로 뜨는 AI 프로젝트', items: [repo('a/one'), repo('a/two'), repo('a/three'), repo('a/four')] }];
const intro = (id, skip = false) => ({ id, skip, summaryKo: skip ? '' : `${id} 소개`, useKo: '', tag: '기타', picture: null });

test('applyTrends: 묶음마다 limit개까지만 싣는다. AI가 뺀 저장소의 자리는 그다음 저장소가 채운다', () => {
  const none = { items: ['a/one', 'a/two', 'a/three', 'a/four'].map((id) => intro(id)) };
  assert.deepEqual(applyTrends(FOUR, none, 'gpt-x', 3)[0].items.map((r) => r.id), ['a/one', 'a/two', 'a/three']);

  const second = { items: [intro('a/one'), intro('a/two', true), intro('a/three'), intro('a/four')] };
  assert.deepEqual(applyTrends(FOUR, second, 'gpt-x', 3)[0].items.map((r) => r.id), ['a/one', 'a/three', 'a/four']);
});

test('plainTrends: 묶음마다 limit개까지만 싣는다', () => {
  assert.deepEqual(plainTrends(FOUR, 3)[0].items.map((r) => r.id), ['a/one', 'a/two', 'a/three']);
});

const STEPS = [
  { icon: 'mic', label: '음성 명령' },
  { icon: 'agent', label: 'AI가 판단' },
  { icon: 'click', label: '컴퓨터 조작' },
];

test('trendsTask.validate: 흐름 그림을 다듬어 남기고, 쓸 수 없는 그림은 비운다(소개 글은 살린다)', () => {
  const { validate } = trendsTask(REPOS);
  const result = validate({
    items: [
      { id: 'a/one', summaryKo: '설명1', useKo: '용도1', tag: '에이전트', skip: false, picture: { steps: STEPS } },
      { id: 'a/two', summaryKo: '설명2', useKo: '용도2', tag: '앱', skip: false, picture: { steps: [{ icon: 'unicorn', label: '하나뿐' }] } },
    ],
  });
  assert.deepEqual(result.items[0].picture, { type: 'flow', steps: STEPS });
  assert.equal(result.items[1].picture, null);
  assert.equal(result.items[1].summaryKo, '설명2');
});

test('applyTrends: AI가 그린 흐름 그림을 저장소에 붙인다', () => {
  const picture = { type: 'flow', steps: STEPS };
  const data = { items: [{ id: 'a/one', skip: false, summaryKo: '설명1', useKo: '용도1', tag: '에이전트', picture }] };
  assert.deepEqual(applyTrends(SECTIONS, data, 'claude-x')[0].items[0].picture, picture);
});

test('trendsTask: 그림에 쓸 아이콘은 앱에 있는 것만 고르게 한다', async () => {
  const { ICON_NAMES } = await import('../app/src/icons.js');
  const { schema } = trendsTask(REPOS);
  const icons = schema.properties.items.items.properties.picture.properties.steps.items.properties.icon.enum;
  assert.ok(icons.length >= 30);
  assert.ok(icons.every((name) => ICON_NAMES.includes(name)));
});

test('trendsTask: 화면 조작용 아이콘(화살표, 닫기 등)은 그림에 쓰지 못하게 한다', () => {
  const offered = trendsTask(REPOS).schema.properties.items.items.properties.picture.properties.steps.items.properties.icon.enum;
  for (const name of ['external', 'right', 'left', 'down', 'arrow', 'loop', 'info', 'check', 'cross']) {
    assert.ok(!offered.includes(name), `${name}은 그림용 아이콘이 아니다`);
  }
  assert.ok(offered.includes('agent') && offered.includes('model'));
});

test('plainTrends: AI 없이도 같은 형태로 싣는다(소개 칸은 null, 그림은 종류를 알 때만 일반 그림)', () => {
  const result = plainTrends(SECTIONS);
  assert.deepEqual(result.map((s) => s.id), ['new', 'tools']);

  // 이름만으로는 종류를 알 수 없는 저장소: 그림 없음
  assert.deepEqual(result[0].items[0], { ...repo('a/one'), summaryKo: null, useKo: null, tag: null, picture: null, by: null });

  // 이름에 mcp가 있는 저장소: MCP의 일반적인 흐름 그림
  const { picture, ...rest } = result[1].items[0];
  assert.deepEqual(rest, { ...repo('b/mcp'), summaryKo: null, useKo: null, tag: null, by: null });
  assert.equal(picture.type, 'flow');
  assert.ok(picture.steps.some((step) => /MCP/.test(step.label)));
});

// ---------- 오늘의 개념 ----------

function conceptInput(over = {}) {
  return { date: '2026-12-24', headlines: ['OpenAI ships a new reasoning model'], recentTerms: ['토큰', 'RAG'], chapters: CHAPTERS, ...over };
}

test('conceptTask: 프롬프트에 오늘 소식과 최근에 다룬 개념이 들어간다', () => {
  const { user } = conceptTask(conceptInput());
  assert.ok(user.includes('OpenAI ships a new reasoning model'));
  assert.ok(user.includes('토큰'));
  assert.ok(user.includes('RAG'));
});

test('conceptTask: 출력 형식의 chapter는 기초 과정의 장 id와 none만 허용한다', () => {
  const { schema } = conceptTask(conceptInput());
  assert.deepEqual(schema.properties.chapter.enum, ['ch1', 'ch5', 'none']);
});

test('conceptTask.validate: 올바른 응답은 통과한다', () => {
  const { validate } = conceptTask(conceptInput());
  assert.equal(validate(conceptData()).term, '컨텍스트 윈도우');
});

test('conceptTask.validate: 최근에 다룬 개념이면 거절한다(대소문자·공백 무시)', () => {
  const { validate } = conceptTask(conceptInput());
  assert.throws(() => validate(conceptData({ term: ' rag ' })), /개념/);
});

test('conceptTask.validate: 정답 번호가 보기 범위를 벗어나면 거절한다', () => {
  const { validate } = conceptTask(conceptInput());
  assert.throws(() => validate(conceptData({ quiz: { ...conceptData().quiz, answerIndex: 4 } })), /개념/);
  assert.throws(() => validate(conceptData({ quiz: { ...conceptData().quiz, answerIndex: -1 } })), /개념/);
  assert.throws(() => validate(conceptData({ quiz: { ...conceptData().quiz, answerIndex: 1.5 } })), /개념/);
});

test('conceptTask.validate: 이름·정의·본문이 비어 있으면 거절한다', () => {
  const { validate } = conceptTask(conceptInput());
  assert.throws(() => validate(conceptData({ term: '  ' })), /개념/);
  assert.throws(() => validate(conceptData({ oneLine: '' })), /개념/);
  assert.throws(() => validate(conceptData({ paragraphs: [' ', ''] })), /개념/);
});

test('applyConcept: 앱이 쓰는 형태로 바꾼다', () => {
  assert.deepEqual(applyConcept(conceptData(), 'claude-x', '2026-12-24'), {
    date: '2026-12-24',
    term: '컨텍스트 윈도우',
    oneLine: '모델이 한 번에 볼 수 있는 글의 최대 분량.',
    body: ['무엇인가.', '어떻게 동작하나.', '오늘 소식과의 연결.'],
    analogy: '책상 위에 펼쳐 둘 수 있는 종이의 양과 같다.',
    chapter: 'ch5',
    quiz: { q: '컨텍스트 윈도우란?', choices: ['가', '나', '다', '라'], answer: 2, why: '다가 맞다.' },
    by: 'claude-x',
  });
});

test('applyConcept: 맞는 장이 없으면(none) chapter는 null', () => {
  assert.equal(applyConcept(conceptData({ chapter: 'none' }), 'claude-x', '2026-12-24').chapter, null);
});

test('glossaryConcept: 기본 사전의 항목에 날짜와 출처를 붙인다', () => {
  const entry = {
    term: '토큰',
    oneLine: '모델이 글을 다루는 최소 단위.',
    body: ['문단1', '문단2'],
    analogy: '레고 블록.',
    chapter: 'ch5',
    quiz: { q: '토큰이란?', choices: ['가', '나', '다'], answer: 0, why: '가.' },
  };
  assert.deepEqual(glossaryConcept(entry, '2026-12-24'), { date: '2026-12-24', ...entry, by: '기본 사전' });
});

// ---------- 출력 형식 ----------

test('세 과제의 출력 형식은 strict 구조화 출력 규칙(추가 속성 금지, 전부 required)을 지킨다', () => {
  const schemas = [
    newsTask(CANDIDATES, { date: '2026-12-24' }).schema,
    krNewsTask(KR_CANDIDATES, { date: '2026-12-24' }).schema,
    trendsTask(REPOS).schema,
    conceptTask(conceptInput()).schema,
  ];
  for (const schema of schemas) {
    assert.equal(schema.type, 'object');
    assertStrictSchema(schema);
  }
});

test('과제 이름은 영문·숫자·밑줄·붙임표만 쓴다(구조화 출력 형식 이름으로 보내기 때문)', () => {
  const names = [
    newsTask(CANDIDATES, { date: '2026-12-24' }).name,
    krNewsTask(KR_CANDIDATES, { date: '2026-12-24' }).name,
    trendsTask(REPOS).name,
    conceptTask(conceptInput()).name,
  ];
  for (const name of names) assert.match(name, /^[a-zA-Z0-9_-]{1,64}$/);
  assert.equal(new Set(names).size, names.length, '이름이 서로 달라야 경고에서 구분된다');
});

test('지시문은 "공부" 대신 "학습"이라는 말을 쓰고, AI에게도 그렇게 쓰라고 시킨다', () => {
  const tasks = [newsTask(CANDIDATES, { date: '2026-12-24' }), krNewsTask(KR_CANDIDATES, { date: '2026-12-24' }), trendsTask(REPOS), conceptTask(conceptInput())];
  for (const task of tasks) {
    assert.match(task.system, /'공부'[^.]*'학습'/, `${task.name}: 낱말 규칙`);
    assert.doesNotMatch(task.system.replace(/'공부'/g, '') + task.user, /공부/, `${task.name}: 지시문 본문`);
  }
});

test('trendsTask: 토픽에 mcp 같은 말이 있어도 AI와 관련된 기능이 보이지 않으면 건너뛰라고 시킨다', () => {
  assert.match(trendsTask(REPOS).user, /토픽[^.]*(mcp|MCP)[^.]*(설명|README)[^.]*true/s);
});

test('applyTrends: AI가 그림을 못 그렸거나 그 저장소를 빼먹었으면 종류별 일반 그림을 대신 붙인다', () => {
  const sections = [{ id: 'tools', label: '도구', items: [repo('b/mcp-kit', { description: 'MCP server toolkit' }), repo('c/agent-x', { description: 'An agent runtime' })] }];
  const data = { items: [{ id: 'b/mcp-kit', skip: false, summaryKo: 'MCP 도구 모음.', useKo: '', tag: 'MCP', picture: null }] };
  const [section] = applyTrends(sections, data, 'gpt-test');
  const [covered, omitted] = section.items;
  assert.equal(covered.by, 'gpt-test');
  assert.ok(covered.picture?.steps.some((step) => /MCP/.test(step.label)), 'AI가 그림을 못 그린 저장소');
  assert.equal(omitted.by, null);
  assert.ok(omitted.picture?.steps.length >= 2, 'AI가 빼먹은 저장소');
});

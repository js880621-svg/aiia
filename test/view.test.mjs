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
} from '../app/js/view.js';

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

test('parseRoute: 주소의 # 뒤를 읽어 탭과 장을 정한다', () => {
  assert.deepEqual(parseRoute(''), { tab: 'news', chapter: null });
  assert.deepEqual(parseRoute('#/news'), { tab: 'news', chapter: null });
  assert.deepEqual(parseRoute('#/trends'), { tab: 'trends', chapter: null });
  assert.deepEqual(parseRoute('#/study'), { tab: 'study', chapter: null });
  assert.deepEqual(parseRoute('#/study/ch3'), { tab: 'study', chapter: 'ch3' });
});

test('parseRoute: 모르는 주소는 뉴스 탭으로 보낸다', () => {
  assert.deepEqual(parseRoute('#/unknown'), { tab: 'news', chapter: null });
  assert.deepEqual(parseRoute('#garbage'), { tab: 'news', chapter: null });
  assert.deepEqual(parseRoute('#/trends/extra'), { tab: 'trends', chapter: null });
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

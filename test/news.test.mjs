import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAiRelated, selectCandidates, fallbackNews } from '../updater/news.mjs';

const NOW = new Date('2026-12-24T12:00:00.000Z');
const hoursAgo = (h) => new Date(NOW.getTime() - h * 3600e3).toISOString();

let seq = 0;
function item(over = {}) {
  seq += 1;
  return {
    title: `AI 기사 ${seq}`,
    url: `https://example.com/${seq}`,
    publishedAt: hoursAgo(1),
    snippet: '',
    source: 'A',
    sourceId: 'a',
    lang: 'ko',
    focus: 'ai',
    ...over,
  };
}
const urls = (list) => list.map((i) => i.url);

// ---------- isAiRelated ----------

test('isAiRelated: AI 관련 한국어·영어 표현을 알아본다', () => {
  for (const text of [
    'OpenAI, 새 추론 모델 공개',
    'Claude Opus 5.5 벤치마크',
    '생성형 AI가 바꾸는 업무',
    'How LLM agents plan their work',
    'A new machine learning method for chips',
    '인공지능 기본법 시행령 발표',
  ]) {
    assert.equal(isAiRelated(text), true, text);
  }
});

test('isAiRelated: 단어 속에 우연히 들어간 ai 글자에는 속지 않는다', () => {
  for (const text of [
    'Datasette Edit (Datasette Advent Day 23)',
    'Visual Studio Code, rebuilt in Rust',
    'He said the repair is available again',
    '오늘 서울 날씨는 맑음',
  ]) {
    assert.equal(isAiRelated(text), false, text);
  }
});

// ---------- selectCandidates ----------

test('selectCandidates: 36시간보다 오래된 기사는 뺀다', () => {
  const fresh = item({ url: 'https://example.com/fresh', publishedAt: hoursAgo(2) });
  const old = item({ url: 'https://example.com/old', publishedAt: hoursAgo(50) });
  assert.deepEqual(urls(selectCandidates([old, fresh], { now: NOW, minCount: 1 })), ['https://example.com/fresh']);
});

test('selectCandidates: 기사가 모자라면 72시간, 그래도 모자라면 7일까지 넓힌다', () => {
  const items = [
    item({ url: 'https://example.com/h2', publishedAt: hoursAgo(2) }),
    item({ url: 'https://example.com/h50', publishedAt: hoursAgo(50) }),
    item({ url: 'https://example.com/h100', publishedAt: hoursAgo(100) }),
    item({ url: 'https://example.com/h200', publishedAt: hoursAgo(200) }),
  ];
  assert.deepEqual(urls(selectCandidates(items, { now: NOW, minCount: 2 })), [
    'https://example.com/h2',
    'https://example.com/h50',
  ]);
  assert.deepEqual(urls(selectCandidates(items, { now: NOW, minCount: 3 })), [
    'https://example.com/h2',
    'https://example.com/h50',
    'https://example.com/h100',
  ]);
});

test('selectCandidates: 7일보다 오래된 기사는 아무리 모자라도 넣지 않는다', () => {
  const items = [item({ url: 'https://example.com/h200', publishedAt: hoursAgo(200) })];
  assert.deepEqual(selectCandidates(items, { now: NOW, minCount: 5 }), []);
});

test('selectCandidates: 미래 날짜(시계·시간대 오류)와 날짜 없는 기사는 뺀다', () => {
  const future = item({ url: 'https://example.com/future', publishedAt: hoursAgo(-3) });
  const undated = item({ url: 'https://example.com/undated', publishedAt: null });
  const ok = item({ url: 'https://example.com/ok', publishedAt: hoursAgo(1) });
  assert.deepEqual(urls(selectCandidates([future, undated, ok], { now: NOW, minCount: 1 })), ['https://example.com/ok']);
});

test('selectCandidates: 같은 주소의 기사는 하나만 남긴다(더 최근 것)', () => {
  const newer = item({ url: 'https://example.com/same', title: '새 모델 공개 (수정)', publishedAt: hoursAgo(1) });
  const older = item({ url: 'https://example.com/same', title: '새 모델 공개', publishedAt: hoursAgo(5) });
  const result = selectCandidates([older, newer], { now: NOW, minCount: 1 });
  assert.deepEqual(result.map((i) => i.title), ['새 모델 공개 (수정)']);
});

test('selectCandidates: 문장부호·띄어쓰기만 다른 같은 제목은 하나만 남긴다', () => {
  const a = item({ url: 'https://a.example.com/1', title: 'OpenAI, 새 모델 공개!', publishedAt: hoursAgo(1), sourceId: 'a' });
  const b = item({ url: 'https://b.example.com/9', title: 'openai 새 모델  공개', publishedAt: hoursAgo(2), sourceId: 'b' });
  assert.deepEqual(urls(selectCandidates([a, b], { now: NOW, minCount: 1 })), ['https://a.example.com/1']);
});

test('selectCandidates: 일반 기술 피드의 기사는 AI 관련일 때만 남긴다', () => {
  const offTopic = item({ url: 'https://example.com/off', title: 'Datasette Edit (Datasette Advent Day 23)', focus: 'general' });
  const onTopic = item({ url: 'https://example.com/on', title: 'Claude Opus 5.5 벤치마크', focus: 'general' });
  const inSnippet = item({ url: 'https://example.com/snip', title: '올해의 도구', snippet: 'LLM 에이전트를 위한 도구 모음', focus: 'general' });
  const aiFeed = item({ url: 'https://example.com/aifeed', title: '테슬라, 사이버캡 인도', focus: 'ai' });
  assert.deepEqual(
    urls(selectCandidates([offTopic, onTopic, inSnippet, aiFeed], { now: NOW, minCount: 1 })).sort(),
    ['https://example.com/aifeed', 'https://example.com/on', 'https://example.com/snip'],
  );
});

test('selectCandidates: 한 소스에서 너무 많이 뽑지 않는다(최근 것부터 perSource개)', () => {
  const fromA = [1, 2, 3, 4, 5, 6, 7, 8].map((h) => item({ url: `https://a.example.com/h${h}`, publishedAt: hoursAgo(h), sourceId: 'a' }));
  const fromB = item({ url: 'https://b.example.com/h9', publishedAt: hoursAgo(9), sourceId: 'b' });
  assert.deepEqual(urls(selectCandidates([...fromA, fromB], { now: NOW, minCount: 1, perSource: 3 })), [
    'https://a.example.com/h1',
    'https://a.example.com/h2',
    'https://a.example.com/h3',
    'https://b.example.com/h9',
  ]);
});

test('selectCandidates: 최근 순으로 정렬하고 n1부터 번호를 붙이며 limit까지만 남긴다', () => {
  const items = [5, 1, 3, 2, 4].map((h) => item({ url: `https://example.com/h${h}`, publishedAt: hoursAgo(h), sourceId: `s${h}` }));
  const result = selectCandidates(items, { now: NOW, minCount: 1, limit: 3 });
  assert.deepEqual(
    result.map((i) => [i.id, i.url]),
    [
      ['n1', 'https://example.com/h1'],
      ['n2', 'https://example.com/h2'],
      ['n3', 'https://example.com/h3'],
    ],
  );
});

// ---------- fallbackNews ----------

test('fallbackNews: AI 요약이 없을 때 소스를 번갈아 가며 고른다', () => {
  const candidates = [
    { id: 'n1', sourceId: 'a' },
    { id: 'n2', sourceId: 'a' },
    { id: 'n3', sourceId: 'a' },
    { id: 'n4', sourceId: 'b' },
    { id: 'n5', sourceId: 'c' },
  ];
  assert.deepEqual(fallbackNews(candidates, 3).map((i) => i.id), ['n1', 'n4', 'n5']);
  assert.deepEqual(fallbackNews(candidates, 5).map((i) => i.id), ['n1', 'n4', 'n5', 'n2', 'n3']);
});

test('selectCandidates: 번호 앞 글자를 바꿀 수 있다(국내 후보는 k1, k2 …)', () => {
  const items = [
    item({ url: 'https://example.com/ka', publishedAt: hoursAgo(1) }),
    item({ url: 'https://example.com/kb', publishedAt: hoursAgo(2) }),
  ];
  assert.deepEqual(selectCandidates(items, { now: NOW, minCount: 1, idPrefix: 'k' }).map((i) => i.id), ['k1', 'k2']);
});

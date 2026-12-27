import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isAiRelated, selectCandidates, fallbackNews, looksForeign, sameStory } from '../updater/news.mjs';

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

test('fallbackNews: 한도를 주지 않으면 후보를 모두 싣는다(몇 건을 실을지는 부르는 쪽이 정한다)', () => {
  const candidates = Array.from({ length: 13 }, (_, index) => ({ id: `n${index + 1}`, sourceId: `s${index % 3}` }));
  assert.equal(fallbackNews(candidates).length, 13);
});

test('selectCandidates: 번호 앞 글자를 바꿀 수 있다(국내 후보는 k1, k2 …)', () => {
  const items = [
    item({ url: 'https://example.com/ka', publishedAt: hoursAgo(1) }),
    item({ url: 'https://example.com/kb', publishedAt: hoursAgo(2) }),
  ];
  assert.deepEqual(selectCandidates(items, { now: NOW, minCount: 1, idPrefix: 'k' }).map((i) => i.id), ['k1', 'k2']);
});

test('isAiRelated: AI라는 말이 없어도 AI 사고·국내 AI 서비스 이름으로 알아본다(국내 뉴스의 기준에 꼭 필요한 기사들)', () => {
  for (const text of [
    '딥페이크 성범죄 피해 급증',
    '딥보이스 이용한 보이스피싱 주의',
    '네이버 하이퍼클로바X, 은행 상담에 도입',
    '챗지피티로 과제 내는 대학생 늘어',
    '자율주행 버스 시범 운행 시작',
    '물류센터에 휴머노이드 투입',
    'Deepfake scams hit banks',
    'Police warn of deepfakes in elections',
  ]) {
    assert.equal(isAiRelated(text), true, text);
  }
});

test('looksForeign: 제목에 해외 기업·나라 이름이 있고 국내 이름이 없으면 해외 소식으로 본다(AI 없이 탭을 나눌 때만 쓰는 어림짐작)', () => {
  for (const title of [
    '오픈AI 새 모델 공개',
    '엔비디아, 휴머노이드 제어 기술 발표',
    '일본은행 총재 "AI가 금리 변수"',
    '구글 제미나이서 고객 관리까지',
    'Google ships a new model',
    "GPT-에이다, '편집 가능' 애니메이션·게임 공개", // 회사 이름 없이 모델 이름만 나오는 제목
  ]) {
    assert.equal(looksForeign(title), true, title);
  }
  for (const title of [
    '넥센타이어, AI로 타이어 설계',
    '국내 병원 AI 판독 도입',
    '삼성전자, 오픈AI와 데이터센터 협력', // 해외 이름이 있어도 국내 기업의 일이면 국내 소식
    '카카오, 한국어 특화 KoGPT 새 버전 공개',
    '정부, 미국과 AI 협력 논의',
    '메타버스 교실 수업 확대', // "메타"는 낱말 일부
    '신규 인도 물량 AI로 예측', // "인도"는 나라 이름으로 치지 않는다
  ]) {
    assert.equal(looksForeign(title), false, title);
  }
});

test('sameStory: 주소가 같거나, 문장부호·띄어쓰기만 다른 같은 제목이면 같은 기사로 본다', () => {
  const same = sameStory([{ url: 'https://a.test/1', title: 'AI 반도체, 수출 늘었다' }]);
  assert.equal(same({ url: 'https://a.test/1', title: '다른 제목' }), true);
  assert.equal(same({ url: 'https://b.test/9', title: 'AI 반도체 수출 늘었다!' }), true);
  assert.equal(same({ url: 'https://b.test/9', title: 'AI 반도체 수출 줄었다' }), false);
  assert.equal(sameStory([])({ url: 'https://a.test/1', title: '제목' }), false);
});

test('isAiRelated: 자율주행·휴머노이드 같은 약한 낱말은 제목에 있을 때만 AI 기사로 본다(발췌에 스치듯 나온 것으로는 부족)', () => {
  assert.equal(isAiRelated('현대차 신차 가격 공개 자율주행 옵션 포함', '현대차 신차 가격 공개'), false);
  assert.equal(isAiRelated('자율주행 버스 시범 운행 시작 내년부터 운행한다', '자율주행 버스 시범 운행 시작'), true);
  assert.equal(isAiRelated('공장에 휴머노이드 투입 생산 라인에서 일한다', '공장에 휴머노이드 투입'), true);
  // 강한 낱말은 발췌에만 있어도 된다
  assert.equal(isAiRelated('신제품 공개 인공지능 비서를 탑재했다', '신제품 공개'), true);
});

test('isAiRelated: "초거대"는 AI·모델과 함께 쓰일 때만 알아본다', () => {
  assert.equal(isAiRelated('초거대 블랙홀 관측'), false);
  assert.equal(isAiRelated('초거대 AI 모델 공개'), true);
  assert.equal(isAiRelated('초거대언어모델 경쟁'), true);
});

test('selectCandidates: 일반 매체 기사가 발췌에서만 자율주행을 스치듯 언급하면 후보에서 뺀다', () => {
  const picked = selectCandidates(
    [
      item({ title: '현대차 신차 가격 공개', snippet: '자율주행 옵션 포함', focus: 'general' }),
      item({ title: '국내 병원 AI 판독 도입', snippet: '', focus: 'general' }),
    ],
    { now: NOW },
  );
  assert.deepEqual(picked.map((i) => i.title), ['국내 병원 AI 판독 도입']);
});

test('looksForeign: 해외 정부·시장 이야기에 섞인 흔한 낱말(정부, 경기, 대전)에 속지 않는다', () => {
  for (const title of [
    '미국 정부, AI 반도체 수출 규제 강화',
    '중국 정부, 생성형 AI 규제안 발표',
    '트럼프 정부 AI 행정명령',
    '엔비디아 1분기 실적, 경기 둔화에도 호조',
    '오픈AI·구글, AI 대전 격화',
  ]) {
    assert.equal(looksForeign(title), true, title);
  }
  for (const title of ['정부, 구글과 AI 인재 양성 협약', '경기도, 구글과 AI 행정 서비스 도입', '대전시, 엔비디아와 AI 교육 협약']) {
    assert.equal(looksForeign(title), false, title);
  }
});

test('looksForeign: 보통 낱말 속에 들어 있는 글자(애플리케이션, 인텔리전스, 기대만큼, 메타인지)를 해외 이름으로 보지 않는다', () => {
  for (const title of ['AI 애플리케이션 개발 플랫폼 출시', '비즈니스 인텔리전스에 AI 접목', 'AI 도입 효과 기대만큼 크지 않다', '메타인지 학습 돕는 AI 튜터']) {
    assert.equal(looksForeign(title), false, title);
  }
  for (const title of ['애플, 시리에 새 AI 탑재', '인텔, AI 칩 공개', '대만 TSMC, AI 칩 증산', '메타, 새 AI 안경 공개']) {
    assert.equal(looksForeign(title), true, title);
  }
});

test('looksForeign: 날짜나 보통 낱말의 끝 글자(25일, 이미, 회의 중)를 나라 이름의 줄임말로 보지 않는다', () => {
  for (const title of ['25일 정부, 오픈AI와 업무협약', '이미 정부 부처 챗GPT 도입', '회의 중 국회 챗GPT 논란']) {
    assert.equal(looksForeign(title), false, title);
  }
  // 줄임말로 쓰인 경우는 그대로 해외로 본다
  for (const title of ['미 정부, 오픈AI와 계약', '일 정부, 구글과 AI 협력', '美 정부, 엔비디아 AI 칩 수출 규제', '미국 정부, 오픈AI와 계약']) {
    assert.equal(looksForeign(title), true, title);
  }
});

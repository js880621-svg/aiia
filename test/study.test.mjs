import { test } from 'node:test';
import assert from 'node:assert/strict';
import { kstDate, pickGlossaryConcept, recordConcept, conceptProviderOrder } from '../updater/study.mjs';

const GLOSSARY = [{ term: '토큰' }, { term: '임베딩' }, { term: 'RAG' }];

test('kstDate: UTC 시각을 한국 날짜로 바꾼다', () => {
  // 20:17 UTC = 다음 날 05:17 KST
  assert.equal(kstDate(new Date('2026-12-23T20:17:00Z')), '2026-12-24');
  assert.equal(kstDate(new Date('2026-12-24T14:59:59Z')), '2026-12-24');
  assert.equal(kstDate(new Date('2026-12-24T15:00:00Z')), '2026-12-25');
});

test('pickGlossaryConcept: 날짜가 하루 지날 때마다 다음 용어로 넘어간다', () => {
  // 2026-12-24는 1970-01-01부터 20811일째, 20811 % 3 = 0
  assert.equal(pickGlossaryConcept('2026-12-24', GLOSSARY, []).term, '토큰');
  assert.equal(pickGlossaryConcept('2026-12-25', GLOSSARY, []).term, '임베딩');
  assert.equal(pickGlossaryConcept('2026-12-26', GLOSSARY, []).term, 'RAG');
  assert.equal(pickGlossaryConcept('2026-12-27', GLOSSARY, []).term, '토큰');
});

test('pickGlossaryConcept: 이미 다룬 용어는 건너뛴다(대소문자 무시)', () => {
  assert.equal(pickGlossaryConcept('2026-12-24', GLOSSARY, ['토큰']).term, '임베딩');
  assert.equal(pickGlossaryConcept('2026-12-26', GLOSSARY, ['rag']).term, '토큰');
});

test('pickGlossaryConcept: 전부 다뤘으면 순서대로 다시 돈다', () => {
  assert.equal(pickGlossaryConcept('2026-12-25', GLOSSARY, ['토큰', '임베딩', 'RAG']).term, '임베딩');
});

test('recordConcept: 새 개념을 맨 앞에 넣는다', () => {
  const history = [{ date: '2026-12-23', term: '토큰' }];
  assert.deepEqual(recordConcept(history, { date: '2026-12-24', term: '임베딩' }), [
    { date: '2026-12-24', term: '임베딩' },
    { date: '2026-12-23', term: '토큰' },
  ]);
});

test('recordConcept: 같은 날짜를 다시 만들면 그날 것을 바꿔 넣는다(중복 없음)', () => {
  const history = [
    { date: '2026-12-24', term: '토큰' },
    { date: '2026-12-23', term: 'RAG' },
  ];
  assert.deepEqual(recordConcept(history, { date: '2026-12-24', term: '임베딩' }), [
    { date: '2026-12-24', term: '임베딩' },
    { date: '2026-12-23', term: 'RAG' },
  ]);
});

test('recordConcept: 보관 한도를 넘으면 오래된 것부터 버린다', () => {
  const history = [
    { date: '2026-12-23', term: 'b' },
    { date: '2026-12-22', term: 'a' },
  ];
  assert.deepEqual(recordConcept(history, { date: '2026-12-24', term: 'c' }, 2), [
    { date: '2026-12-24', term: 'c' },
    { date: '2026-12-23', term: 'b' },
  ]);
});

test('recordConcept: 원래 배열은 바꾸지 않는다', () => {
  const history = [{ date: '2026-12-23', term: '토큰' }];
  recordConcept(history, { date: '2026-12-24', term: '임베딩' });
  assert.deepEqual(history, [{ date: '2026-12-23', term: '토큰' }]);
});

test('conceptProviderOrder: 오늘의 개념은 GPT와 Claude가 하루씩 번갈아 맡는다', () => {
  // 20811일째(홀수) → Claude 먼저, 다음 날(짝수) → GPT 먼저
  assert.deepEqual(conceptProviderOrder('2026-12-24'), ['anthropic', 'openai']);
  assert.deepEqual(conceptProviderOrder('2026-12-25'), ['openai', 'anthropic']);
});

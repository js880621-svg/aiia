// 손으로 쓴 학습 내용의 "형태"를 지킨다. 앱은 이 형태를 믿고 화면을 그린다.
// (정답 번호가 보기 범위를 벗어나면 퀴즈가 어떤 보기를 골라도 오답이 된다.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHAPTERS } from '../app/js/curriculum.js';
import { GLOSSARY } from '../updater/glossary.mjs';
import { FEEDS } from '../updater/config.mjs';

const filled = (value) => typeof value === 'string' && value.trim().length > 0;

function assertQuiz(quiz, where) {
  assert.ok(filled(quiz.q), `${where}: 문제`);
  assert.equal(quiz.choices.length, 4, `${where}: 보기는 4개`);
  assert.ok(quiz.choices.every(filled), `${where}: 빈 보기`);
  assert.equal(new Set(quiz.choices).size, 4, `${where}: 같은 보기가 두 번`);
  assert.ok(Number.isInteger(quiz.answer) && quiz.answer >= 0 && quiz.answer < 4, `${where}: 정답 번호 ${quiz.answer}`);
  assert.ok(filled(quiz.why), `${where}: 해설`);
}

test('기초 과정: 장 id가 겹치지 않고 ch1부터 차례로 붙어 있다', () => {
  assert.deepEqual(
    CHAPTERS.map((chapter) => chapter.id),
    CHAPTERS.map((_, index) => `ch${index + 1}`),
  );
});

test('기초 과정: 모든 장에 제목·요약·본문·핵심 정리·퀴즈가 있다', () => {
  for (const chapter of CHAPTERS) {
    const where = chapter.id;
    assert.ok(filled(chapter.part) && filled(chapter.title) && filled(chapter.summary), `${where}: 머리말`);
    assert.ok(Number.isInteger(chapter.minutes) && chapter.minutes > 0, `${where}: 읽는 시간`);
    assert.ok(chapter.sections.length >= 3, `${where}: 본문 단락 수`);
    for (const section of chapter.sections) {
      assert.ok(filled(section.heading), `${where}: 소제목`);
      assert.ok(section.paragraphs.length >= 1 && section.paragraphs.every(filled), `${where}: 문단`);
    }
    assert.equal(chapter.points.length, 3, `${where}: 핵심 정리는 3개`);
    assert.ok(chapter.points.every(filled), `${where}: 빈 핵심 정리`);
    assert.ok(chapter.quiz.length >= 1, `${where}: 퀴즈`);
    chapter.quiz.forEach((quiz, index) => assertQuiz(quiz, `${where} 퀴즈 ${index + 1}`));
  }
});

test('기본 사전: 용어가 겹치지 않고, 각 항목이 오늘의 개념으로 쓸 수 있는 형태다', () => {
  const chapterIds = new Set(CHAPTERS.map((chapter) => chapter.id));
  const terms = GLOSSARY.map((entry) => entry.term.toLowerCase());
  assert.equal(new Set(terms).size, terms.length, '겹치는 용어');
  for (const entry of GLOSSARY) {
    const where = entry.term;
    assert.ok(filled(entry.term) && filled(entry.oneLine) && filled(entry.analogy), `${where}: 머리말`);
    assert.ok(entry.body.length >= 2 && entry.body.every(filled), `${where}: 본문`);
    assert.ok(entry.chapter === null || chapterIds.has(entry.chapter), `${where}: 없는 장 ${entry.chapter}`);
    assertQuiz(entry.quiz, where);
  }
});

test('피드 목록: id가 겹치지 않고, 주소는 https이며, 분류 값이 올바르다', () => {
  const ids = FEEDS.map((feed) => feed.id);
  assert.equal(new Set(ids).size, ids.length, '겹치는 id');
  for (const feed of FEEDS) {
    assert.ok(feed.url.startsWith('https://'), `${feed.id}: ${feed.url}`);
    assert.ok(['ai', 'general'].includes(feed.focus), `${feed.id}: focus ${feed.focus}`);
    assert.ok(['ko', 'en'].includes(feed.lang), `${feed.id}: lang ${feed.lang}`);
    assert.ok(filled(feed.name), `${feed.id}: 이름`);
  }
});

test('피드 목록: 피드마다 어느 탭(해외/국내)의 후보인지 정해져 있고, 두 탭 모두 출처가 충분하다', () => {
  for (const feed of FEEDS) {
    assert.ok(Array.isArray(feed.pools) && feed.pools.length > 0, `${feed.id}: pools`);
    assert.ok(feed.pools.every((pool) => ['world', 'kr'].includes(pool)), `${feed.id}: pools ${feed.pools}`);
  }
  const inPool = (pool) => FEEDS.filter((feed) => feed.pools.includes(pool));
  assert.ok(inPool('world').length >= 8, '해외 뉴스 출처가 8곳 이상');
  assert.ok(inPool('kr').length >= 8, '국내 뉴스 출처가 8곳 이상');
  assert.ok(inPool('kr').every((feed) => feed.lang === 'ko'), '국내 뉴스 출처는 한국어 매체');
});

// ---------- 기초 용어·상식 묶음 (학습 탭에 날마다 한 묶음씩 나온다) ----------

import { BASIC_SETS } from '../app/js/basics.js';
import { ICON_NAMES } from '../app/js/icons.js';
import { checkPicture } from '../app/js/picture.js';

const chars = (text) => Array.from(text).length;

test('기초 묶음: 주제 10개, 주제마다 용어 5개와 상식 5개', () => {
  assert.deepEqual(
    BASIC_SETS.map((set) => set.id),
    ['d01', 'd02', 'd03', 'd04', 'd05', 'd06', 'd07', 'd08', 'd09', 'd10'],
  );
  for (const set of BASIC_SETS) {
    assert.ok(filled(set.theme), `${set.id}: 주제 이름`);
    assert.equal(set.terms.length, 5, `${set.id}: 용어 수`);
    assert.equal(set.facts.length, 5, `${set.id}: 상식 수`);
  }
});

test('기초 묶음: id가 전체에서 겹치지 않는다', () => {
  const ids = BASIC_SETS.flatMap((set) => [...set.terms, ...set.facts].map((item) => item.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('기초 묶음: 용어는 화면에 들어가는 길이이고, 검색용 다른 이름이 있다', () => {
  for (const term of BASIC_SETS.flatMap((set) => set.terms)) {
    const where = term.id;
    assert.match(term.id, /^[a-z0-9-]+$/, `${where}: id`);
    assert.ok(filled(term.term) && filled(term.oneLine) && filled(term.explain) && filled(term.example), `${where}: 빈 칸`);
    assert.equal(typeof term.full, 'string', `${where}: full`);
    assert.equal(typeof term.reading, 'string', `${where}: reading`);
    assert.ok(chars(term.oneLine) <= 48, `${where}: 한 줄 정의 ${chars(term.oneLine)}자`);
    assert.ok(chars(term.explain) <= 180, `${where}: 설명 ${chars(term.explain)}자`);
    assert.ok(chars(term.example) <= 80, `${where}: 예 ${chars(term.example)}자`);
    assert.ok(Array.isArray(term.aliases) && term.aliases.length >= 1 && term.aliases.every(filled), `${where}: 다른 이름`);
  }
});

test('기초 묶음: 상식은 한 문장 제목과 짧은 설명으로 되어 있다', () => {
  for (const set of BASIC_SETS) {
    set.facts.forEach((fact, index) => {
      assert.equal(fact.id, `f-${set.id}-${index + 1}`);
      assert.ok(filled(fact.title) && chars(fact.title) <= 36, `${fact.id}: 제목 ${chars(fact.title)}자`);
      assert.ok(filled(fact.explain) && chars(fact.explain) <= 200, `${fact.id}: 설명 ${chars(fact.explain)}자`);
    });
  }
});

test('기초 묶음: 모든 항목에 규칙에 맞는 그림이 있고, 주제마다 그림 형태가 세 가지 이상이다', () => {
  for (const set of BASIC_SETS) {
    const types = new Set();
    for (const item of [...set.terms, ...set.facts]) {
      assert.equal(checkPicture(item.picture, ICON_NAMES), null, `${item.id}: ${JSON.stringify(item.picture)}`);
      types.add(item.picture.type);
    }
    assert.ok(types.size >= 3, `${set.id}: 그림 형태 ${types.size}가지`);
  }
});

// ---------- 라인업 (예전부터 지금까지 많이 쓰는 것) ----------

import { LINEUP } from '../app/js/lineup.js';

test('라인업: 저장소가 겹치지 않고, 옛것부터 연도 순으로 적혀 있다', () => {
  const repos = LINEUP.map((entry) => entry.repo);
  assert.equal(new Set(repos).size, repos.length);
  assert.ok(repos.every((repo) => /^[\w.-]+\/[\w.-]+$/.test(repo)), '저장소 이름 형태');
  const years = LINEUP.map((entry) => entry.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  assert.ok(years.every((year) => Number.isInteger(year) && year >= 2005 && year <= 2030));
});

test('라인업: 항목마다 이름·종류·설명·쓰임새와 규칙에 맞는 그림이 있다', () => {
  for (const entry of LINEUP) {
    const where = entry.repo;
    assert.ok(filled(entry.name) && filled(entry.kind), `${where}: 이름·종류`);
    assert.ok(filled(entry.summary) && chars(entry.summary) <= 90, `${where}: 설명 ${chars(entry.summary)}자`);
    assert.ok(filled(entry.use) && chars(entry.use) <= 70, `${where}: 쓰임새 ${chars(entry.use)}자`);
    assert.equal(checkPicture(entry.picture, ICON_NAMES), null, `${where}: ${JSON.stringify(entry.picture)}`);
  }
});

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

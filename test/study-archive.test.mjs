import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { dailySet, studyMonth, studyMonths, termsById, yesterday } from '../app/src/study.js';
import { archiveStudy } from '../updater/archive.mjs';

test('월 목록은 첫 발행일부터 어제까지다. 1월 1일에는 12월까지 보인다', () => {
  assert.deepEqual(studyMonths(yesterday('2026-12-24')), []);
  assert.deepEqual(studyMonths(yesterday('2027-01-01')), ['2026-12']);
  assert.deepEqual(studyMonths(yesterday('2027-01-02')), ['2027-01', '2026-12']);
  assert.deepEqual(studyMonths('2028-02-29').slice(0, 4), ['2028-02', '2028-01', '2027-12', '2027-11']);
});

test('12월 보관 파일과 오프라인 달력은 당일 공개한 순서와 수량이 같다', async () => {
  const saved = JSON.parse(await readFile(new URL('../app/data/study/2026-12.json', import.meta.url), 'utf8'));
  const rebuilt = studyMonth('2026-12', '2026-12-31');
  assert.equal(saved.month, '2026-12');
  assert.deepEqual(Object.keys(saved.days), Object.keys(rebuilt.days));
  assert.deepEqual(Object.values(saved.days).map((day) => day.terms.length), [5, 5, 5, 5, 3, 3, 3, 5]);
  assert.deepEqual(saved.days['2026-12-24'].terms, ['cpu', 'gpu', 'ram', 'server', 'cloud']);
  assert.deepEqual(saved.days['2026-12-28'].terms, ['training', 'parameter', 'fine-tuning']);
  assert.deepEqual(saved.days['2026-12-29'].terms, ['inference', 'system-prompt', 'rag']);
  assert.deepEqual(saved.days['2026-12-30'].terms, ['tool-use', 'ai-agent', 'mcp']);
  assert.deepEqual(saved.days['2026-12-31'].terms, ['open-source', 'repository', 'library', 'framework', 'ide']);
  for (const [date, day] of Object.entries(saved.days)) {
    assert.deepEqual(day.terms, rebuilt.days[date].terms);
    assert.equal(termsById(day.terms).length, day.terms.length);
    assert.equal(day.concept.date, date);
    assert.ok(day.concept.quiz?.q && day.concept.body.length);
  }
});

test('평년과 윤년의 2월, 작은 달과 큰 달에 없는 날짜가 생기지 않는다', () => {
  for (const [month, length] of [['2027-02', 28], ['2028-02', 29], ['2027-04', 30], ['2027-12', 31]]) {
    const { days } = studyMonth(month, '2029-01-01');
    assert.equal(Object.keys(days).length, length);
    for (const [date, day] of Object.entries(days)) {
      assert.equal(new Set(day.terms).size, 5);
      assert.deepEqual(termsById(day.terms), dailySet(date).terms);
      assert.equal(day.concept, undefined);
    }
  }
});

test('월말 갱신이 빠져도 다음 갱신에 이전 달을 복원하고, 발행한 용어와 오래된 개념을 유지한다', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'aiia-study-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const changes = [];
  const write = async (file, data) => {
    changes.push(path.basename(file));
    await writeFile(file, JSON.stringify(data));
  };
  const read = async (month) => JSON.parse(await readFile(path.join(dir, 'study', month + '.json'), 'utf8'));
  const before = { date: '2026-12-30', term: '이전' };
  const last = { date: '2026-12-31', term: '마지막' };
  const next = { date: '2027-01-02', term: '새해' };
  await archiveStudy(dir, before.date, [before], write);
  await archiveStudy(dir, next.date, [next, last], write);
  assert.deepEqual((await readdir(path.join(dir, 'study'))).sort(), ['2026-12.json', '2027-01.json']);
  const december = await read('2026-12');
  assert.deepEqual(december.days[before.date].concept, before);
  assert.deepEqual(december.days[last.date].concept, last);
  const january = await read('2027-01');
  assert.equal(january.days['2027-01-01'].terms.length, 5);
  assert.equal(january.days['2027-01-01'].concept, undefined);
  assert.deepEqual(january.days[next.date].concept, next);
  changes.length = 0;
  await archiveStudy(dir, next.date, [next], write);
  assert.deepEqual(changes, [], '같은 날 재실행은 파일을 늘리지 않는다');
  await archiveStudy(dir, next.date, [{ ...next, term: '수정' }], write);
  assert.deepEqual(changes, ['2027-01.json']);
  assert.equal((await read('2027-01')).days[next.date].concept.term, '수정');
  assert.deepEqual(await read('2026-12'), december);
});

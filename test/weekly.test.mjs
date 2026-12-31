import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fridayOf, trendPeriod, isIssueDate, weekNumber } from '../app/src/weekly.js';
import { openArchive } from '../updater/archive.mjs';
import { kstDate } from '../updater/study.mjs';
import { buildTrendQueries } from '../updater/github.mjs';

test('주간 트렌드는 한국 시간 금요일 0시에 새 주가 된다', () => {
  const at = (time) => fridayOf(kstDate(new Date(time)));
  assert.equal(at('2026-12-31T14:59:59Z'), '2026-12-25');
  assert.equal(at('2026-12-31T15:00:00Z'), '2027-01-01');
  assert.equal(at('2027-01-07T14:59:59Z'), '2027-01-01');
  assert.equal(at('2027-01-07T15:00:00Z'), '2027-01-08');
  assert.equal(at('2027-01-31T21:15:00Z'), '2027-01-29');
  assert.equal(at('2028-01-01T20:17:00Z'), '2027-12-31');
});

test('지난 7일 범위는 연말과 윤일에도 빈틈없이 이어진다', () => {
  assert.deepEqual(trendPeriod('2027-01-01'), { start: '2026-12-25', last: '2026-12-31' });
  assert.deepEqual(trendPeriod('2027-01-08'), { start: '2027-01-01', last: '2027-01-07' });
  assert.deepEqual(trendPeriod('2028-03-03'), { start: '2028-02-25', last: '2028-03-02' });
  assert.deepEqual(buildTrendQueries(new Date('2027-01-01T06:00:00+09:00')), buildTrendQueries(new Date('2027-01-04T08:00:00+09:00')));
});

test('1월 다섯 번째 금요일도 보관하고 날짜가 아닌 경로는 받지 않는다', () => {
  for (const bad of ['../x', '2026-12-25', '2027-01-02', '2027-01-32', '2027-02-29', '2027-01-01/', null, 1]) {
    assert.equal(isIssueDate(bad), false);
  }
  assert.ok(isIssueDate('2027-01-29'));
  assert.equal(weekNumber('2027-01-29'), 5);
  assert.equal(weekNumber('2027-02-05'), 1);
});

test('보관 파일은 주 1회 쓰고 새 실행에서도 지난 달과 작년 목록을 유지한다', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'aiia-weekly-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const dates = ['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '2027-02-05', '2028-01-07'];
  const issue = (week) => ({ week, date: week, sections: [{ id: 'new', items: [{ id: week }] }] });
  const write = (file, value) => writeFile(file, JSON.stringify(value), { flag: 'wx' });
  const archive = await openArchive(dir);
  assert.deepEqual((await archive.publish(issue(null), write)).weeks, []);
  assert.deepEqual((await archive.publish(issue('2026-12-25'), write)).weeks, []);
  for (const [index, date] of dates.entries()) {
    const run = await openArchive(dir);
    if (index) assert.deepEqual(run.lastIssue, issue(dates[index - 1]));
    const result = await run.publish(issue(date), write);
    assert.deepEqual(result.weeks, dates.slice(0, index + 1));
    assert.deepEqual(await run.publish(result, write), result);
    const saved = JSON.parse(await readFile(path.join(dir, 'trends', `${date}.json`), 'utf8'));
    assert.deepEqual(saved, issue(date), '주간 파일에 보관 목록을 중첩하지 않는다');
  }
});

test('배포 재시도로 최신호만 남은 경우 같은 주에는 그대로 쓰고, 달이 바뀌어도 이전 주를 복구한다', async (t) => {
  const dir = await mkdtemp(path.join(tmpdir(), 'aiia-weekly-retry-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const write = (file, value) => writeFile(file, JSON.stringify(value), { flag: 'wx' });
  const issue = (week) => ({ week, date: week, sections: [{ id: 'tools', items: [{ id: week }] }] });
  const first = issue('2027-01-22');
  const missing = issue('2027-01-29');
  const next = issue('2027-02-05');
  await (await openArchive(dir, first)).publish(first, write);
  const run = await openArchive(dir, { ...missing, weeks: [first.week, missing.week] });
  assert.equal(run.lastIssue.week, missing.week);
  assert.deepEqual((await run.publish(next, write)).weeks, [first.week, missing.week, next.week]);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, 'trends', '2027-01-29.json'), 'utf8')), missing);
  assert.deepEqual((await openArchive(dir)).lastIssue, next);
});

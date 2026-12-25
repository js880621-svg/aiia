// 앞서 나온 판들에 실린 기사 기록(updater/shown.mjs). 같은 기사를 다음 날 또 싣지 않기 위한 것이다.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { coveredTitles, notShown, shownRecord } from '../updater/shown.mjs';

const url = (n) => `https://news.test/${n}`;
const story = (n, extra = {}) => ({ url: url(n), title: `Title ${n}`, titleKo: `제목 ${n}`, ...extra });
const edition = (date, { kr = [], world = [], shown } = {}) => ({
  schema: 1,
  date,
  news: world,
  newsKr: { briefing: null, items: kr },
  ...(shown ? { shown } : {}),
});
const day = (date, numbers, titles = numbers.map((n) => `제목 ${n}`)) => ({ date, urls: numbers.map(url), titles });

test('앞 판이 없으면(첫 실행) 기록도 없다', () => {
  assert.deepEqual(shownRecord(null, '2026-12-25'), []);
  assert.deepEqual(shownRecord(undefined, '2026-12-25'), []);
});

test('앞 판에 실린 국내·해외 기사를 그 판의 날짜로 기록한다(제목은 한국어 제목, 없으면 원제)', () => {
  const previous = edition('2026-12-24', { kr: [story(1)], world: [story(2), story(3, { titleKo: null })] });
  assert.deepEqual(shownRecord(previous, '2026-12-25'), [
    { date: '2026-12-24', urls: [url(1), url(2), url(3)], titles: ['제목 1', '제목 2', 'Title 3'] },
  ]);
});

test('날마다 쌓고, 최근 날짜부터 늘어놓는다', () => {
  const previous = edition('2026-12-24', { world: [story(2)], shown: [day('2026-12-23', [1])] });
  assert.deepEqual(shownRecord(previous, '2026-12-25'), [day('2026-12-24', [2]), day('2026-12-23', [1])]);
});

test('같은 날 다시 실행할 때: 앞서 만든 오늘 판의 기사도 오늘 날짜로 적어 둔다(내일은 다시 싣지 않도록)', () => {
  // 오늘 두 번째 실행: 앞 판은 오늘 첫 실행이 만든 것
  const first = edition('2026-12-25', { world: [story(8), story(9)], shown: [day('2026-12-24', [1])] });
  const second = shownRecord(first, '2026-12-25');
  assert.deepEqual(second, [day('2026-12-25', [8, 9]), day('2026-12-24', [1])]);

  // 오늘 세 번째 실행: 두 번째 판에는 9번이 빠지고 10번이 들어왔다. 빠진 9번도 기록에 남아 있어야 한다
  const third = shownRecord(edition('2026-12-25', { world: [story(8), story(10)], shown: second }), '2026-12-25');
  assert.deepEqual(third, [day('2026-12-25', [8, 10, 9]), day('2026-12-24', [1])]);

  // 다음 날 첫 실행: 어제 한 번이라도 실린 기사는 모두 "앞선 날에 실린 기사"다
  const nextDay = shownRecord(edition('2026-12-25', { world: [story(8), story(10)], shown: third }), '2026-12-26');
  assert.deepEqual(nextDay[0], day('2026-12-25', [8, 10, 9]));
  const fresh = notShown(nextDay, '2026-12-26');
  assert.deepEqual([8, 9, 10, 1, 11].map((n) => fresh({ url: url(n) })), [false, false, false, false, true]);
});

test('7일보다 오래된 기록은 버린다(후보를 가장 넓게 잡는 때가 7일이다)', () => {
  const previous = edition('2026-12-24', {
    world: [story(3)],
    shown: [day('2026-12-18', [2], []), day('2026-12-17', [1], [])],
  });
  assert.deepEqual(
    shownRecord(previous, '2026-12-25').map((entry) => entry.date),
    ['2026-12-24', '2026-12-18'],
  );
});

test('제목은 오늘과 그 앞의 이틀 것만 남기고, 주소는 모두 남긴다(앱이 받는 파일이 커지지 않게)', () => {
  const previous = edition('2026-12-24', {
    world: [story(3)],
    shown: [day('2026-12-23', [2]), day('2026-12-22', [1])],
  });
  assert.deepEqual(shownRecord(previous, '2026-12-25'), [
    day('2026-12-24', [3]),
    day('2026-12-23', [2]),
    day('2026-12-22', [1], []),
  ]);

  // 같은 날 다시 실행할 때는 오늘 것에 더해 앞의 이틀 것도 남는다(내일 AI에게 알려 줄 것은 오늘·어제 것)
  const sameDay = edition('2026-12-25', { world: [story(4)], shown: shownRecord(previous, '2026-12-25') });
  assert.deepEqual(shownRecord(sameDay, '2026-12-25'), [
    day('2026-12-25', [4]),
    day('2026-12-24', [3]),
    day('2026-12-23', [2]),
    day('2026-12-22', [1], []),
  ]);
});

test('같은 날짜의 기록이 둘이면 하나로 합치고, 같은 주소는 한 번만 적는다', () => {
  const previous = edition('2026-12-24', {
    world: [story(1), story(2)],
    shown: [day('2026-12-24', [2, 3])],
  });
  assert.deepEqual(shownRecord(previous, '2026-12-25'), [
    { date: '2026-12-24', urls: [url(1), url(2), url(3)], titles: ['제목 1', '제목 2', '제목 3'] },
  ]);
});

test('앞 판의 모양이 예상과 달라도 멈추지 않고, 쓸 수 있는 것만 쓴다', () => {
  assert.deepEqual(shownRecord({ date: '2026-12-24', news: 'x', newsKr: null }, '2026-12-25'), []);
  assert.deepEqual(shownRecord('not an edition', '2026-12-25'), []);

  const odd = {
    date: 20261224, // 날짜가 글자가 아님: 이 판의 기사는 어느 날 것인지 알 수 없어 넣지 않는다
    news: [story(9)],
    shown: [null, 'x', { date: 5, urls: [url(8)] }, { date: '2026-12-23', urls: [url(1), 7, ''], titles: 'x' }, { date: '2026-12-22', urls: [] }],
  };
  assert.deepEqual(shownRecord(odd, '2026-12-25'), [{ date: '2026-12-23', urls: [url(1)], titles: [] }]);

  // 주소가 없는 기사는 건너뛴다
  const noUrl = edition('2026-12-24', { world: [{ title: 'no url' }, null, story(2)] });
  assert.deepEqual(shownRecord(noUrl, '2026-12-25'), [day('2026-12-24', [2])]);

  // 날짜가 오늘보다 뒤인 기록(시계가 틀렸던 실행)은 버린다
  assert.deepEqual(shownRecord(edition('2026-12-27', { world: [story(1)] }), '2026-12-25'), []);
});

test('notShown: 오늘보다 앞선 날에 실린 기사만 걸러 낸다. 오늘 앞서 실린 기사는 거르지 않는다', () => {
  const record = [day('2026-12-25', [5]), day('2026-12-24', [1]), day('2026-12-23', [2], [])];
  const fresh = notShown(record, '2026-12-25');
  assert.equal(fresh({ url: url(1) }), false);
  assert.equal(fresh({ url: url(2) }), false);
  assert.equal(fresh({ url: url(3) }), true);
  assert.equal(fresh({ url: url(5) }), true, '같은 날 다시 실행해도 오늘의 주요 기사가 사라지면 안 된다');
  assert.equal(notShown([], '2026-12-25')({ url: url(1) }), true);
});

test('coveredTitles: AI에게 알려 줄 "이미 다룬 소식" 제목. 앞선 날 것만, 최근 날 것부터, 정한 개수까지', () => {
  const record = [day('2026-12-25', [9]), day('2026-12-24', [3, 4]), day('2026-12-23', [1, 2]), day('2026-12-22', [0], [])];
  assert.deepEqual(coveredTitles(record, '2026-12-25'), ['제목 3', '제목 4', '제목 1', '제목 2']);
  assert.deepEqual(coveredTitles(record, '2026-12-25', 3), ['제목 3', '제목 4', '제목 1']);
  assert.deepEqual(coveredTitles([], '2026-12-25'), []);
});

test('coveredTitles: 제목은 한 줄로 줄이고, 너무 길면 자르고, 빈 것과 겹치는 것은 뺀다', () => {
  const long = '가'.repeat(300);
  const record = [{ date: '2026-12-24', urls: [url(1)], titles: ['  줄이\n바뀌는\t제목  ', '', '   ', long, '줄이 바뀌는 제목'] }];
  const titles = coveredTitles(record, '2026-12-25');
  assert.deepEqual(titles.slice(0, 1), ['줄이 바뀌는 제목']);
  assert.equal(titles.length, 2);
  assert.ok(titles[1].length <= 120, `길이 ${titles[1].length}`);
});

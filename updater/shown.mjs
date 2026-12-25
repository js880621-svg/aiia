// 앞서 나온 판들에 실린 기사 기록.
//
// 하루 한 번 보는 앱이라, 어제 실린 기사가 오늘 또 실리면 "업데이트가 안 됐다"로 보인다. 후보는 지난 36시간의
// 기사에서 고르므로(news.mjs), 기록이 없으면 어제 고른 기사가 오늘도 후보에 남아 다시 뽑힌다.
// 그래서 판마다 "지금까지 실린 기사"를 날짜별로 적어 두고(latest.json의 shown), 다음 실행이 이어받는다.
//
// 기록의 모양: [{ date: '2026-12-24', urls: [...], titles: [...] }, ...]  최근 날짜부터.
// 따로 파일을 두지 않고 latest.json 안에 넣는다: 판과 기록이 언제나 한 커밋으로 함께 움직인다.
//
// 거르는 것은 "오늘보다 앞선 날"에 실린 기사뿐이다. 오늘 앞서 만든 판의 기사는 기록에만 남기고 거르지 않는다:
// 같은 날 다시 실행할 때 그것까지 빼면 오늘의 주요 기사가 사라지고 덜 중요한 기사로 바뀐다.
// (기록에 남겨 두므로, 다시 실행하면서 빠진 기사도 내일은 "어제 실린 기사"로 걸러진다.)

const DAY = 24 * 3600e3;
const KEEP_DAYS = 7; // 후보를 가장 넓게 잡는 때가 7일이므로(news.mjs의 windowsHours) 그만큼 기억한다
const TITLE_DAYS = 2; // 제목은 AI에게 "이미 다룬 소식"으로 알려 줄 최근 이틀 것만 남긴다(앱이 받는 파일이 커지지 않게)
const TITLE_LENGTH = 120;

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const strings = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item !== '') : []);
const unique = (values) => [...new Set(values)];

/** 제목을 한 줄로 줄인다. */
const oneLine = (title) => String(title).replace(/\s+/g, ' ').trim().slice(0, TITLE_LENGTH);

/** 판에 실린 기사(국내 + 해외) 가운데 주소가 있는 것 */
function storiesOf(edition) {
  const lists = [edition?.newsKr?.items, edition?.news].filter(Array.isArray);
  return lists.flat().filter((item) => item !== null && typeof item === 'object' && typeof item.url === 'string' && item.url !== '');
}

/**
 * 앞 판을 보고 "지금까지 실린 기사" 기록을 만든다: 앞 판이 이어받은 기록에, 앞 판에 실린 기사를 그 판의 날짜로 더한다.
 * 7일보다 오래된 기록은 버리고, 제목은 오늘 것과 그 앞의 이틀 것만 남긴다.
 * 앞 판이 없거나 모양이 달라도 멈추지 않고, 쓸 수 있는 것만 쓴다.
 *
 * @param previous 직전 latest.json의 내용. 없으면 null
 * @param {string} date 지금 만드는 판의 날짜(한국 날짜, YYYY-MM-DD)
 * @returns {{ date: string, urls: string[], titles: string[] }[]} 최근 날짜부터
 */
export function shownRecord(previous, date) {
  const cutoff = new Date(Date.parse(`${date}T00:00:00Z`) - KEEP_DAYS * DAY).toISOString().slice(0, 10);
  const byDate = new Map(); // 날짜 → { urls, titles }
  const add = (day, urls, titles) => {
    if (!isDate(day) || day > date || day < cutoff) return;
    const entry = byDate.get(day) ?? { urls: [], titles: [] };
    entry.urls.push(...urls);
    entry.titles.push(...titles);
    byDate.set(day, entry);
  };

  if (previous !== null && typeof previous === 'object') {
    const stories = storiesOf(previous);
    add(
      previous.date,
      stories.map((item) => item.url),
      stories.map((item) => item.titleKo || item.title).filter((title) => typeof title === 'string' && title !== ''),
    );
    for (const entry of Array.isArray(previous.shown) ? previous.shown : []) {
      if (entry === null || typeof entry !== 'object') continue;
      add(entry.date, strings(entry.urls), strings(entry.titles));
    }
  }

  const record = [...byDate]
    .map(([day, entry]) => ({ date: day, urls: unique(entry.urls), titles: unique(entry.titles) }))
    .filter((entry) => entry.urls.length > 0)
    .sort((a, b) => (a.date < b.date ? 1 : -1));
  // 제목을 남길 가장 오래된 날짜: 오늘보다 앞선 날 가운데 최근 TITLE_DAYS번째
  const oldestWithTitles = record.filter((entry) => entry.date < date)[TITLE_DAYS - 1]?.date ?? '';
  return record.map((entry) => (entry.date >= oldestWithTitles ? entry : { ...entry, titles: [] }));
}

/** 오늘(date)보다 앞선 날에 실린 기사를 걸러 내는 거름망(주소로 견준다). */
export function notShown(record, date) {
  const urls = new Set(record.filter((entry) => entry.date < date).flatMap((entry) => entry.urls));
  return (item) => !urls.has(item.url);
}

/**
 * AI에게 알려 줄 "이미 다룬 소식" 제목: 오늘보다 앞선 날에 실린 것, 최근 날 것부터 limit개까지.
 * 주소가 다른 기사라도 같은 사건을 다시 다룬 것이면 독자에게는 같은 소식이다. 그것은 제목을 본 AI가 가려낸다.
 */
export function coveredTitles(record, date, limit = 40) {
  const titles = record.filter((entry) => entry.date < date).flatMap((entry) => entry.titles);
  return unique(titles.map(oneLine).filter(Boolean)).slice(0, limit);
}

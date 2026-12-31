// 배포일은 한국 날짜로 적는다. 금요일 실행이 늦어져도 수집 기간과 보관할 달은 같다.
const DAY = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);

export const FIRST_WEEK = '2027-01-01';

export function fridayOf(date) {
  const day = new Date(date);
  return iso(day.getTime() - ((day.getUTCDay() + 2) % 7) * DAY);
}

export function trendPeriod(friday) {
  const end = Date.parse(friday);
  return { start: iso(end - 7 * DAY), last: iso(end - DAY) };
}

export function isIssueDate(value) {
  if (typeof value !== 'string' || value < FIRST_WEEK || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return Number.isFinite(Date.parse(value)) && fridayOf(value) === value;
}

// 한 달에 금요일이 5번 있는 경우와 한 주를 건너뛴 경우에도 번호를 유지한다.
export const weekNumber = (friday) => Math.ceil(Number(friday.slice(8)) / 7);

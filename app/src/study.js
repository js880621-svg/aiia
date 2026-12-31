// 앱과 매일 실행하는 갱신 작업이 같은 한국 날짜(YYYY-MM-DD)를 쓴다.
import { BASIC_SETS } from './basics.js';

const DAY = 86400000;
const FIRST_DATE = '2026-12-24';
const FIRST_FIVE = '2026-12-31';
const terms = new Map(BASIC_SETS.flatMap((set) => set.terms.map((term) => [term.id, term])));
export const termsById = (ids) => ids.map((id) => terms.get(id)).filter(Boolean);
export const yesterday = (today) => new Date(Date.parse(today) - DAY).toISOString().slice(0, 10);

// 12월 31일에 이미 보이던 '개발자들의 도구 상자'에 나머지 두 용어를 이어 붙인다.
const start = BASIC_SETS.findIndex((set) => set.id === 'd07');
export function dailySet(date) {
  const offset = start + (Date.parse(date) - Date.parse(FIRST_FIVE)) / DAY;
  const count = BASIC_SETS.length;
  return BASIC_SETS[((offset % count) + count) % count];
}

// 첫 주에 실제로 실렸던 순서. 이후에도 월 파일을 못 받았을 때 같은 기록을 복원할 수 있다.
function publishedIds(date) {
  if (date >= FIRST_FIVE) return dailySet(date).terms.map((term) => term.id);
  const day = Date.parse(date) / DAY;
  if (date < '2026-12-28') return BASIC_SETS[day % 10].terms.map((term) => term.id);
  const index = (day % 17) * 3;
  return [...terms.keys()].slice(index, index + 3);
}

// 마지막으로 포함할 날부터 첫 발행 달까지. 매월 1일의 지난 학습은 전월부터 보여 준다.
export function studyMonths(through) {
  const months = [];
  for (let date = through; date >= FIRST_DATE; date = yesterday(date.slice(0, 7) + '-01')) {
    months.push(date.slice(0, 7));
  }
  return months;
}

// 월별로 용어 ID만 저장한다. 누락된 날만 계산하고, 이미 발행한 날의 순서는 바꾸지 않는다.
// 개념은 그날 실제로 발행한 본문과 퀴즈가 있을 때만 보관한다.
export function studyMonth(month, through, saved, concepts = []) {
  const byDate = new Map(concepts.map((concept) => [concept.date, concept]));
  const days = {};
  for (let day = 1; day <= 31; day++) {
    const date = `${month}-${String(day).padStart(2, '0')}`;
    if (date > through || new Date(date).getUTCDate() !== day) break;
    if (date < FIRST_DATE) continue;
    const record = saved?.days?.[date];
    const ids = record?.terms;
    const concept = byDate.get(date) ?? record?.concept;
    days[date] = {
      terms: Array.isArray(ids) && ids.length ? ids : publishedIds(date),
      ...(concept?.date === date && concept.term ? { concept } : {}),
    };
  }
  return { month, days };
}

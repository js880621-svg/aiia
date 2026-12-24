// "오늘의 개념" 관련 날짜 계산과 기록 관리.

const DAY = 864e5;
const KST_OFFSET = 9 * 3600e3; // 한국은 서머타임이 없어서 항상 UTC+9

/** 주어진 시각의 한국 날짜(YYYY-MM-DD). */
export function kstDate(now) {
  return new Date(now.getTime() + KST_OFFSET).toISOString().slice(0, 10);
}

function dayNumber(dateStr) {
  const [year, month, day] = dateStr.split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / DAY);
}

const normalizeTerm = (term) => String(term).trim().toLowerCase();

/**
 * AI가 개념을 못 만들었을 때 쓰는 기본 사전 선택.
 * 날짜마다 다음 용어로 넘어가고, 이미 다룬 용어는 건너뛴다. 전부 다뤘으면 처음부터 다시 돈다.
 */
export function pickGlossaryConcept(dateStr, glossary, usedTerms = []) {
  const used = new Set(usedTerms.map(normalizeTerm));
  const start = dayNumber(dateStr) % glossary.length;
  for (let offset = 0; offset < glossary.length; offset += 1) {
    const entry = glossary[(start + offset) % glossary.length];
    if (!used.has(normalizeTerm(entry.term))) return entry;
  }
  return glossary[start];
}

/** 개념 기록에 새 항목을 맨 앞에 넣는다. 같은 날짜가 이미 있으면 바꿔 넣는다. */
export function recordConcept(history, entry, max = 400) {
  return [entry, ...history.filter((item) => item.date !== entry.date)].slice(0, max);
}

/** 오늘의 개념을 먼저 맡을 AI. GPT와 Claude가 하루씩 번갈아 맡는다. */
export function conceptProviderOrder(dateStr) {
  return dayNumber(dateStr) % 2 === 0 ? ['openai', 'anthropic'] : ['anthropic', 'openai'];
}

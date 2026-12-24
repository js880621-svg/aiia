// 수집한 기사에서 "오늘의 후보"를 고른다: 최근 것, 중복 없이, 소스가 한쪽으로 쏠리지 않게.

const HOUR = 3600e3;

// 대소문자를 구분해야 하는 약어 (said, available 같은 단어 속 글자에 속지 않도록 단어 경계를 쓴다)
const AI_ACRONYMS = /\b(?:AI|A\.I\.|AGI|LLMs?|GPT|RAG|MCP|xAI)\b|GPT-?\d/;
const AI_WORDS = new RegExp(
  [
    '\\bOpenAI\\b', '\\bChatGPT\\b', '\\bAnthropic\\b', '\\bClaude\\b', '\\bGemini\\b', '\\bDeepMind\\b',
    '\\bLlama\\b', '\\bMistral\\b', '\\bDeepSeek\\b', '\\bCopilot\\b', '\\bCodex\\b', '\\bHugging Face\\b',
    '\\bagents?\\b', '\\bagentic\\b', '\\bchatbots?\\b', '\\bneural\\b', '\\btransformers?\\b', '\\bdiffusion\\b',
    '\\bmachine learning\\b', '\\bdeep learning\\b', '\\blanguage models?\\b', '\\bgenerative\\b',
    '\\bfine-?tun', '\\bprompt(?:ing| engineering| injection)\\b', '\\binference\\b', '\\bembeddings?\\b',
    '인공지능', '머신러닝', '딥러닝', '생성형', '에이전트', '챗봇', '언어 ?모델', '프롬프트', '파인튜닝',
    '임베딩', '신경망', '오픈AI', '앤트로픽', '클로드', '제미나이', '챗GPT',
  ].join('|'),
  'i',
);

/** 글에 AI 관련 표현이 있는가. 일반 기술 피드에서 AI 기사만 골라낼 때 쓴다. */
export function isAiRelated(text) {
  const value = String(text ?? '');
  return AI_ACRONYMS.test(value) || AI_WORDS.test(value);
}

const titleKey = (title) => String(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

function capPerSource(items, perSource) {
  const counts = new Map();
  return items.filter((item) => {
    const count = counts.get(item.sourceId) ?? 0;
    counts.set(item.sourceId, count + 1);
    return count < perSource;
  });
}

/**
 * 기사 후보를 고른다.
 * - 날짜가 없거나 미래인 기사는 뺀다(미래 날짜는 시계·시간대 오류다).
 * - 일반 기술 피드(focus: 'general')의 기사는 AI 관련일 때만 남긴다.
 * - 같은 주소, 문장부호만 다른 같은 제목은 하나만 남긴다(더 최근 것).
 * - 36시간 안의 기사로 minCount개를 못 채우면 72시간, 7일로 넓힌다.
 * - 한 소스에서 perSource개까지만, 전체 limit개까지만 남기고 번호를 붙인다(n1, n2 … 앞 글자는 idPrefix).
 */
export function selectCandidates(
  items,
  { now, windowsHours = [36, 72, 168], minCount = 8, perSource = 6, limit = 40, idPrefix = 'n' } = {},
) {
  const nowMs = now.getTime();
  const usable = items
    .filter((item) => item.publishedAt && Date.parse(item.publishedAt) <= nowMs + HOUR)
    .filter((item) => item.focus !== 'general' || isAiRelated(`${item.title} ${item.snippet}`))
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));

  const seenUrls = new Set();
  const seenTitles = new Set();
  const unique = [];
  for (const item of usable) {
    const key = titleKey(item.title);
    if (seenUrls.has(item.url) || (key && seenTitles.has(key))) continue;
    seenUrls.add(item.url);
    if (key) seenTitles.add(key);
    unique.push(item);
  }

  let picked = [];
  for (const hours of windowsHours) {
    const inWindow = unique.filter((item) => nowMs - Date.parse(item.publishedAt) <= hours * HOUR);
    picked = capPerSource(inWindow, perSource);
    if (picked.length >= minCount) break;
  }
  return picked.slice(0, limit).map((item, index) => ({ id: `${idPrefix}${index + 1}`, ...item }));
}

/** AI 요약을 못 만들었을 때 쓰는 선택: 소스를 번갈아 가며 최근 순으로 limit개. */
export function fallbackNews(candidates, limit = 12) {
  const queues = new Map();
  for (const candidate of candidates) {
    if (!queues.has(candidate.sourceId)) queues.set(candidate.sourceId, []);
    queues.get(candidate.sourceId).push(candidate);
  }
  const picked = [];
  let took = true;
  while (picked.length < limit && took) {
    took = false;
    for (const queue of queues.values()) {
      if (queue.length > 0 && picked.length < limit) {
        picked.push(queue.shift());
        took = true;
      }
    }
  }
  return picked;
}

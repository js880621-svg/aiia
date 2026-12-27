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
    // "AI"라는 말 없이 나오는 AI 사고·서비스 이름. 일반 매체의 국내 기사(딥페이크 피해, 국내 AI 서비스 도입)를
    // 여기서 놓치면 뒤에서 AI가 고를 기회도 없다.
    '\\bdeepfakes?\\b', '\\bPerplexity\\b',
    '딥페이크', '딥보이스', '챗지피티', '코파일럿', '퍼플렉시티', '초거대 ?(?:AI|인공지능|언어|모델)',
    '하이퍼클로바', '클로바X', '카나나', '에이닷', '엑사원', '뤼튼', '업스테이지',
  ].join('|'),
  'i',
);
// 제목에 있을 때만 AI 기사로 보는 낱말. 발췌에는 스치듯 나오는 일이 많아서(자동차 기사의 "자율주행 옵션"),
// 발췌까지 보면 AI와 무관한 기사가 그 매체의 후보 자리를 차지한다.
const TITLE_ONLY_WORDS = /자율주행|휴머노이드|로보택시|\bself-driving\b|\brobotaxis?\b|\bhumanoids?\b/i;

/**
 * 글에 AI 관련 표현이 있는가. 일반 기술 피드에서 AI 기사만 골라낼 때 쓴다.
 * text는 살펴볼 글 전체(제목 + 발췌), title은 그 가운데 제목이다(따로 주지 않으면 글 전체를 제목으로 본다).
 */
export function isAiRelated(text, title = text) {
  const value = String(text ?? '');
  return AI_ACRONYMS.test(value) || AI_WORDS.test(value) || TITLE_ONLY_WORDS.test(String(title ?? ''));
}

/** 제목을 비교용으로 줄인다: 대소문자·띄어쓰기·문장부호를 무시한다. */
export const titleKey = (title) => String(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

/** 이미 실린 기사 목록을 주면, 어떤 기사가 그중 하나와 같은 기사인지(같은 주소 또는 같은 제목) 알려 주는 함수를 만든다. */
export function sameStory(published) {
  const urls = new Set(published.map((item) => item.url));
  const titles = new Set(published.map((item) => titleKey(item.title)).filter(Boolean));
  return (item) => urls.has(item.url) || titles.has(titleKey(item.title));
}

// AI 없이 국내/해외 탭을 나눠야 할 때만 쓰는 어림짐작용 이름들. 빠진 이름이 있어도 큰일은 아니다
// (AI가 정리하는 평소에는 쓰지 않는다). 보통 낱말 속의 글자에 속지 않도록 몇 군데는 앞뒤 글자를 본다:
// 애플리케이션(애플), 인텔리전스(인텔), 기대만큼(대만), 메타버스·메타인지(메타).
const FOREIGN_NAMES = new RegExp(
  [
    '오픈AI', 'OpenAI', 'GPT', '구글', 'Google', '제미나이', 'Gemini', '앤트로픽', 'Anthropic', '클로드', 'Claude',
    '메타(?![버데인분휴포])', '마이크로소프트', 'Microsoft', '\\bMS\\b', '애플(?!리케이션|릿)', 'Apple', '아마존', 'Amazon', '\\bAWS\\b',
    '엔비디아', 'Nvidia', '테슬라', 'Tesla', 'xAI', '머스크', '올트먼', '딥시크', 'DeepSeek', '화웨이', '알리바바', '바이두', '텐센트',
    '바이트댄스', '소프트뱅크', '세일즈포스', '오라클', 'IBM', '인텔(?!리)', '퀄컴', '팔란티어', '퍼플렉시티', '미스트랄', '허깅페이스',
    '미국', '중국', '일본', '유럽', '영국', '(?<![가-힣])대만', '독일', '프랑스', '\\bEU\\b', '백악관', '트럼프', '실리콘밸리',
  ].join('|'),
  'i',
);
// "정부", "국회", "교육부"는 앞에 나라 이름이 붙지 않았을 때만 우리나라의 것으로 본다("미국 정부", "트럼프 정부"는 아니다).
// 한 글자 줄임말(미·일·중)은 낱말로 따로 쓰였을 때만 나라로 본다. "25일 정부", "이미 정부", "회의 중 국회"는 국내 이야기다.
const ABROAD_BEFORE =
  '(?<!(?:미국|중국|일본|영국|유럽|독일|프랑스|대만|러시아|트럼프|바이든|美|中|日) ?|(?<![가-힣0-9])(?:미|일) ?|(?<![가-힣0-9])중)';
const DOMESTIC_NAMES = new RegExp(
  [
    '국내', '한국', '우리나라', `${ABROAD_BEFORE}(?:정부|국회|교육부)`, '과기정통부', '개인정보위', '금융위', '방통위', '공정위',
    '서울', '경기도', '부산', '인천', '대구', '광주', '대전시', '대전광역시', '울산', '세종', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주',
    '삼성', 'LG', 'SK', '현대', '네이버', '카카오', 'KT\\b', '롯데', '한화', '포스코', '신한', 'KB', '하나은행', '하나금융', '우리은행',
    '농협', '토스', '쿠팡', '배달의민족', '당근', '업스테이지', '뤼튼', '리벨리온', '퓨리오사', '크래프톤', '넥슨', '넷마블', '두산',
  ].join('|'),
);

/**
 * 제목만 보고 해외 소식처럼 보이는지 어림잡는다: 해외 기업·나라 이름이 있고 국내 이름은 없을 때.
 * AI가 기사를 고르지 못한 날, 원문 목록을 국내/해외 탭으로 나누는 데만 쓴다.
 */
export function looksForeign(title) {
  const value = String(title ?? '');
  return FOREIGN_NAMES.test(value) && !DOMESTIC_NAMES.test(value);
}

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
    .filter((item) => item.focus !== 'general' || isAiRelated(`${item.title} ${item.snippet}`, item.title))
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

/** AI 요약을 못 만들었을 때 쓰는 선택: 소스를 번갈아 가며 최근 순으로 limit개(주지 않으면 전부). */
export function fallbackNews(candidates, limit = Infinity) {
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

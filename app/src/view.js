// 화면에 무엇을 어떻게 보여 줄지 정하는 계산. DOM을 건드리지 않아서 Node에서도 테스트할 수 있다.

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const KST_OFFSET = 9 * HOUR; // 한국은 서머타임이 없어서 항상 UTC+9
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const STALE_AFTER = 30 * HOUR; // 하루 한 번 갱신되므로, 30시간 넘게 새 판이 없으면 지연이다

const pad2 = (n) => String(n).padStart(2, '0');
const trimZero = (text) => text.replace(/\.0$/, '');

/** 링크로 써도 안전한 http(s) 주소면 그대로, 아니면 null. (수집한 주소를 그대로 믿지 않는다.) */
export function safeUrl(url) {
  if (typeof url !== 'string') return null;
  try {
    const { protocol } = new URL(url);
    return protocol === 'https:' || protocol === 'http:' ? url : null;
  } catch {
    return null;
  }
}

/** 23703 → "24k", 1234 → "1.2k" */
export function formatCount(n) {
  if (n < 1000) return String(n);
  if (n < 9950) return `${trimZero((Math.round(n / 100) / 10).toFixed(1))}k`;
  if (n < 999500) return `${Math.round(n / 1000)}k`;
  return `${trimZero((Math.round(n / 100000) / 10).toFixed(1))}M`;
}

/** "3시간 전", "2일 전". 일주일이 넘으면 한국 날짜("12월 10일"). */
export function relativeTime(iso, now) {
  const time = Date.parse(iso ?? '');
  if (Number.isNaN(time)) return '';
  const seconds = Math.max(0, (now.getTime() - time) / 1000);
  if (seconds < 60) return '방금 전';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}분 전`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}시간 전`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}일 전`;
  const kst = new Date(time + KST_OFFSET);
  return `${kst.getUTCMonth() + 1}월 ${kst.getUTCDate()}일`;
}

/** "2026-12-24" → "12월 24일 목요일" */
export function editionLabel(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  return `${month}월 ${day}일 ${weekday}요일`;
}

/** 이 판이 언제 만들어졌는지와, 갱신이 늦어지고 있는지. */
export function freshness(generatedAt, now) {
  const made = Date.parse(generatedAt ?? '');
  if (Number.isNaN(made)) return { stale: true, text: '업데이트 시각을 알 수 없음' };

  const madeKst = new Date(made + KST_OFFSET);
  const dayNumber = (ms) => Math.floor((ms + KST_OFFSET) / DAY);
  const daysApart = dayNumber(now.getTime()) - dayNumber(made);
  const clock = `${pad2(madeKst.getUTCHours())}:${pad2(madeKst.getUTCMinutes())}`;

  let text;
  if (daysApart <= 0) text = `오늘 ${clock} 업데이트`;
  else if (daysApart === 1) text = `어제 ${clock} 업데이트`;
  else text = `${madeKst.getUTCMonth() + 1}월 ${madeKst.getUTCDate()}일 업데이트`;

  return { stale: now.getTime() - made > STALE_AFTER, text };
}

/** 모델 이름을 화면용으로 줄인다: "gpt-6.3-astra" → "GPT" */
export function modelLabel(by) {
  if (!by) return null;
  if (/claude/i.test(by)) return 'Claude';
  if (/gpt|openai/i.test(by)) return 'GPT';
  return by;
}

/** 뉴스 한 건을 화면에 보일 내용으로 바꾼다. AI 요약이 없으면 원문 제목과 발췌를 쓴다. */
export function newsCard(item, now) {
  return {
    title: item.titleKo || item.title,
    original: item.titleKo && item.lang !== 'ko' ? item.title : null,
    body: item.summaryKo || item.snippet || null,
    bodyIsRaw: !item.summaryKo && Boolean(item.snippet),
    why: item.whyKo || null,
    tag: item.tag || null,
    source: item.source,
    time: relativeTime(item.publishedAt, now),
    url: safeUrl(item.url),
    by: modelLabel(item.by),
  };
}

/** 저장소 한 개를 화면에 보일 내용으로 바꾼다. */
export function repoCard(repo) {
  const stats = [
    `별 ${formatCount(repo.stars)}`,
    `하루 +${repo.starsPerDay.toLocaleString('ko-KR')}`,
    `공개 ${repo.ageDays}일째`,
  ];
  if (repo.language) stats.push(repo.language);
  return {
    name: repo.name,
    url: safeUrl(repo.url),
    stats,
    body: repo.summaryKo || repo.description || null,
    bodyIsRaw: !repo.summaryKo && Boolean(repo.description),
    use: repo.useKo || null,
    tag: repo.tag || null,
    by: modelLabel(repo.by),
  };
}

/** 기초 과정 진도: 읽은 장 수, 비율, 다음에 읽을 장. */
export function studyProgress(chapters, doneIds) {
  const doneSet = new Set(doneIds);
  const done = chapters.filter((chapter) => doneSet.has(chapter.id)).length;
  return {
    done,
    total: chapters.length,
    percent: chapters.length > 0 ? Math.round((done / chapters.length) * 100) : 0,
    next: chapters.find((chapter) => !doneSet.has(chapter.id)) ?? null,
  };
}


/** 받은 데이터가 이 앱이 그릴 수 있는 판인지 확인한다. 문제없으면 null, 있으면 그 이유. */
export function checkEdition(data) {
  if (data === null || typeof data !== 'object' || data.schema !== 1) {
    return '데이터 형식이 이 앱과 맞지 않습니다.';
  }
  if (typeof data.date !== 'string') return '판의 날짜가 없습니다.';
  if (!Array.isArray(data.news)) return '뉴스 목록이 없습니다.';
  if (!Array.isArray(data.trends?.sections)) return '트렌드 목록이 없습니다.';
  if (data.concept === null || typeof data.concept !== 'object') return '오늘의 개념이 없습니다.';
  return null;
}

// ---------------------------------------------------------------- 화면 주소

const TABS = ['kr', 'world', 'trends', 'study', 'search', 'about'];
const MAX_QUERY = 60; // 검색창의 maxlength와 같다. 주소로는 더 긴 검색어가 들어올 수 있어 여기서도 자른다

function readQuery(queryString) {
  const match = /(?:^|&)q=([^&]*)/.exec(queryString);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1].replace(/\+/g, ' ')).trim().slice(0, MAX_QUERY);
  } catch {
    return ''; // 깨진 주소
  }
}

/**
 * 주소의 # 뒤를 읽어 어느 화면인지 정한다.
 *   #/kr 국내 뉴스(첫 화면) · #/world 해외 뉴스 · #/trends · #/trends/lineup
 *   #/study · #/study/course · #/study/ch3 · #/search?q=검색어 · #/about
 * 모르는 주소는 첫 화면으로, 예전 주소 #/news는 해외 뉴스로 보낸다.
 */
export function parseRoute(hash) {
  const raw = String(hash ?? '').replace(/^#\/?/, '');
  const [path, queryString = ''] = raw.split('?');
  const [first, second] = path.split('/');
  const tab = first === 'news' ? 'world' : first;
  const route = { tab: 'kr', sub: null, chapter: null, query: '' };
  if (!TABS.includes(tab)) return route;
  route.tab = tab;
  if (tab === 'trends' && second === 'lineup') route.sub = 'lineup';
  if (tab === 'study' && second === 'course') route.sub = 'course';
  else if (tab === 'study' && second) route.chapter = second;
  if (tab === 'search') route.query = readQuery(queryString);
  return route;
}

/** 오늘 판(받아 온 데이터)을 보여 주는 화면인가. 기초 과정 목록과 각 장은 앱에 들어 있는 고정 내용만 보여 준다. */
export function showsEdition(route) {
  return !(route.chapter || (route.tab === 'study' && route.sub === 'course'));
}

/**
 * 지금 그릴 화면의 이름. loading은 판을 받는 중인가, hasEdition은 보여 줄 판이 있는가.
 * 소개·검색·학습(오늘의 학습, 기초 과정, 각 장)·라인업은 앱에 들어 있는 내용이 있으므로 판이 없어도 그린다.
 * 뉴스와 "요즘 뜨는 것"은 판이 있어야 한다: 받는 중이면 'loading', 받지 못했으면 'error'
 * (트렌드 탭은 라인업으로 가는 길을 남겨 두는 'trends-error').
 */
export function screenFor(route, { loading, hasEdition }) {
  if (route.tab === 'about' || route.tab === 'search') return route.tab;
  if (route.chapter) return 'chapter';
  if (route.tab === 'study') return 'study';
  if (route.tab === 'trends' && route.sub === 'lineup') return 'lineup';
  if (!hasEdition) {
    if (loading) return 'loading';
    return route.tab === 'trends' ? 'trends-error' : 'error';
  }
  return route.tab === 'trends' ? 'trends' : 'news';
}

/**
 * 번역되지 않은 글(저장소의 원래 설명 등)이 어느 언어인지 글자로 어림잡는다.
 * 화면 낭독기가 맞는 발음으로 읽게 lang 속성에 쓴다. 한국어면 페이지 기본값이므로 null.
 */
export function guessLang(text) {
  const value = String(text ?? '');
  if (/[가-힣]/.test(value)) return null;
  if (/[\u3040-\u30ff]/.test(value)) return 'ja'; // 가나가 섞여 있으면 일본어
  if (/[\u4e00-\u9fff]/.test(value)) return 'zh';
  return 'en';
}

/** 검색어를 검색 화면 주소로 바꾼다. */
export function searchHash(query) {
  return `#/search?q=${encodeURIComponent(String(query ?? '').trim())}`;
}

// ---------------------------------------------------------------- 하루치 기초 상식·용어, 라인업, 개념

/**
 * 오늘의 개념(받아 온 판 latest에 들어 있다)과 지난 개념 목록(concepts)을 날짜가 겹치지 않게 모은다. 새것부터.
 * 판이 없으면 목록만 돌려준다. 목록이 깨져 있으면(목록이 아님, 빈 칸) 쓸 수 있는 것만 쓴다.
 */
export function allConcepts(latest, concepts) {
  const list = Array.isArray(concepts) ? concepts.filter((concept) => concept !== null && typeof concept === 'object') : [];
  const today = latest?.concept ?? null;
  if (!today) return list;
  const date = today.date ?? latest.date;
  return [today, ...list.filter((concept) => concept.date !== date)];
}

function dayNumber(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / DAY);
}

// 하루에 보는 기초 상식의 수이자 용어의 수. 주제 하나(5개씩)를 하루에 다 보기에는 많아 나눠 본다.
export const BASICS_PER_DAY = 3;

/**
 * 기초 묶음(주제마다 용어 5개와 상식 5개)을 순서대로 이어 하루치(용어 3개와 상식 3개)로 다시 나눈다.
 * 하루치가 두 주제에 걸치면 themes에 두 주제가 순서대로 들어간다. 마지막 날에는 남은 것만 든다.
 */
export function dailyBasics(sets) {
  const withTheme = (key) => sets.flatMap((set) => set[key].map((item) => ({ item, theme: set.theme })));
  const terms = withTheme('terms');
  const facts = withTheme('facts');
  const days = [];
  for (let start = 0; start < Math.max(terms.length, facts.length); start += BASICS_PER_DAY) {
    const dayTerms = terms.slice(start, start + BASICS_PER_DAY);
    const dayFacts = facts.slice(start, start + BASICS_PER_DAY);
    days.push({
      themes: [...new Set([...dayFacts, ...dayTerms].map((entry) => entry.theme))],
      terms: dayTerms.map((entry) => entry.item),
      facts: dayFacts.map((entry) => entry.item),
    });
  }
  return days;
}

/** 그날의 하루치(dailyBasics가 나눈 것 가운데 하나). 날마다 다음 것으로 넘어가고 끝나면 처음으로 돌아온다. */
export function pickBasics(days, dateStr) {
  return days[dayNumber(dateStr) % days.length];
}

/**
 * "예전부터 지금까지 많이 쓰는 것" 목록을 옛것부터 연도별로 묶는다.
 * stars는 { 'owner/repo': 별 수 } (그날 받은 값). 못 받은 날에는 별 수 칸만 비운다.
 */
export function lineupByYear(lineup, stars) {
  const groups = new Map();
  for (const entry of lineup) {
    const count = stars?.[entry.repo] ?? null;
    const item = {
      ...entry,
      url: `https://github.com/${entry.repo}`,
      stars: count,
      starsText: count === null ? null : `별 ${formatCount(count)}`,
    };
    if (!groups.has(entry.year)) groups.set(entry.year, []);
    groups.get(entry.year).push(item);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([year, items]) => ({ year, items: items.sort((a, b) => (b.stars ?? 0) - (a.stars ?? 0)) }));
}

// ---------------------------------------------------------------- 검색 (앱 안의 내용만, 기기 안에서)

const GROUPS = [
  ['term', '기초 용어'],
  ['fact', '기초 상식'],
  ['concept', '오늘의 개념 · 지난 개념'],
  ['chapter', '기초 과정'],
  ['kr', '오늘의 국내 뉴스'],
  ['world', '오늘의 해외 뉴스'],
  ['trend', '요즘 뜨는 저장소'],
  ['lineup', '꾸준히 쓰는 도구'],
];
const PER_GROUP = 6;

// 대소문자·띄어쓰기·문장부호를 무시하고 비교한다
const fold = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');

// 영문·숫자 검색어는 낱말의 첫머리에서만 찾아야 한다. 띄어쓰기를 다 없앤 글에서 그냥 찾으면
// "LG"가 "federal government"(…l g…)에 걸린다. 그래서 영문·숫자 낱말이 시작하는 자리마다 표시를 넣은 글을 따로 둔다:
//   "federal government" → "⟂federal⟂government",  "챗GPT로" → "챗⟂gpt로"   (⟂는 아래의 START)
const START = '\u0001';
const mark = (text) =>
  String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[a-z0-9]+/g, `${START}$&`)
    .replace(/[^\p{L}\p{N}\u0001]+/gu, '');

// 찾을 항목 하나. names는 이름(제목, 다른 이름들), body는 설명 글이다.
function searchable(kind, names, body, rest) {
  const list = names.flat().filter((name) => typeof name === 'string' && name.trim() !== '');
  return { kind, ...rest, keys: list.map(fold).filter(Boolean), keyMarks: list.map(mark), text: fold(body), textMark: mark(body) };
}

/**
 * 검색할 수 있게 앱 안의 내용을 한 줄씩 정리한다.
 * sets 기초 묶음, chapters 기초 과정, lineup 라인업, concepts 오늘의 개념과 지난 개념, latest 오늘 판(뉴스·트렌드).
 */
export function buildSearchIndex({ sets = [], chapters = [], lineup = [], concepts = [], latest = null }) {
  const entries = [];
  for (const set of sets) {
    for (const item of set.terms) {
      entries.push(
        searchable('term', [item.term, item.full, item.reading, item.aliases ?? []], `${item.oneLine} ${item.explain} ${item.example}`, { item, name: item.term }),
      );
    }
    for (const item of set.facts) entries.push(searchable('fact', [item.title], item.explain, { item }));
  }
  for (const concept of concepts) {
    const body = `${concept.oneLine ?? ''} ${(concept.body ?? []).join(' ')} ${concept.analogy ?? ''}`;
    entries.push(searchable('concept', [concept.term], body, { item: concept }));
  }
  for (const chapter of chapters) {
    const body = (chapter.sections ?? []).map((section) => `${section.heading} ${section.paragraphs.join(' ')}`).join(' ');
    entries.push(
      searchable('chapter', [chapter.title], `${chapter.summary} ${body}`, { title: chapter.title, sub: chapter.summary, href: `#/study/${chapter.id}` }),
    );
  }
  const addNews = (kind, items) => {
    for (const item of items ?? []) {
      const url = safeUrl(item.url);
      if (!url) continue;
      entries.push(
        searchable(kind, [item.titleKo, item.title], `${item.summaryKo ?? ''} ${item.snippet ?? ''}`, {
          title: item.titleKo || item.title,
          sub: item.source,
          url,
          // 번역되지 않은 제목이면 그 언어(화면 낭독기가 맞는 발음으로 읽게)
          lang: !item.titleKo && item.lang && item.lang !== 'ko' ? item.lang : null,
        }),
      );
    }
  };
  addNews('kr', latest?.newsKr?.items);
  addNews('world', latest?.news);
  for (const section of latest?.trends?.sections ?? []) {
    for (const repo of section.items) {
      const url = safeUrl(repo.url);
      if (!url) continue;
      entries.push(
        searchable('trend', [repo.name, String(repo.name).split('/')[1]], `${repo.description ?? ''} ${repo.summaryKo ?? ''}`, {
          title: repo.name,
          sub: repo.summaryKo || repo.description,
          subLang: repo.summaryKo ? null : guessLang(repo.description),
          url,
        }),
      );
    }
  }
  for (const entry of lineup) {
    entries.push(
      searchable('lineup', [entry.name, entry.repo, String(entry.repo).split('/')[1]], `${entry.summary ?? ''} ${entry.use ?? ''}`, {
        title: entry.name,
        sub: entry.summary ?? '',
        url: `https://github.com/${entry.repo}`,
      }),
    );
  }
  return entries;
}

// wordStart: 검색어가 영문·숫자로 시작할 때, 낱말의 첫머리에서 시작하는 것만 찾는 정규식. 한글로 시작하는 검색어면 null.
function score(entry, q, wordStart) {
  if (entry.keys.includes(q)) return 100; // 이름이 정확히 같음
  if (entry.keys.some((key) => key.startsWith(q))) return 80;
  if (wordStart) {
    if (entry.keyMarks.some((key) => wordStart.test(key))) return 60;
    return wordStart.test(entry.textMark) ? 20 : 0;
  }
  if (entry.keys.some((key) => key.includes(q))) return 60;
  return entry.text.includes(q) ? 20 : 0; // 설명에만 나옴
}

// 두 낱말이 글자 하나만 다른가(바꾸기·빼기·넣기 한 번)
function oneEditApart(a, b) {
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (a.length < b.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) === 1;
}

/**
 * 검색한다. 결과는 종류별 묶음(정해진 순서)이고, 묶음 안에서는 이름이 맞는 것이 설명에만 나오는 것보다 앞선다.
 * 한 묶음에는 PER_GROUP건까지만 싣고, 실제로 맞은 건수는 total에 적는다(묶음별, 전체).
 * 맞는 용어가 없고 검색어가 짧은 영문이면, 글자 하나만 다른 용어를 권한다(오타 대비: CPI → CLI, API, CPU).
 * 문장부호를 빼고 영문·숫자 한 글자만 남는 검색어는 찾지 않고 tooShort로 알린다(한 글자는 거의 모든 항목에 들어 있다).
 */
export function search(index, query) {
  const q = fold(query).slice(0, MAX_QUERY);
  const isAscii = /^[a-z0-9]+$/.test(q);
  const nothing = { groups: [], suggestions: [], total: 0, tooShort: false };
  if (q.length === 0) return nothing;
  if (isAscii && q.length < 2) return { ...nothing, tooShort: true };

  // 영문·숫자로 시작하는 검색어: 낱말이 시작하는 자리에서, 낱말 사이의 경계를 건너뛰며 맞춘다("commandline" ↔ "command line").
  // 뒤에 한글이 붙어도("AI의") 마찬가지다. 그러지 않으면 "OpenAI의"에 걸린다. q에는 글자와 숫자만 남아 있어 그대로 정규식에 쓴다.
  const wordStart = /^[a-z0-9]/.test(q) ? new RegExp(START + Array.from(q).join(`${START}?`)) : null;
  const scored = index.map((entry) => ({ entry, points: score(entry, q, wordStart) })).filter((hit) => hit.points > 0);
  const groups = [];
  for (const [kind, label] of GROUPS) {
    const hits = scored.filter((hit) => hit.entry.kind === kind).sort((a, b) => b.points - a.points);
    if (hits.length > 0) groups.push({ kind, label, total: hits.length, items: hits.slice(0, PER_GROUP).map((hit) => hit.entry) });
  }

  const namedTermFound = scored.some((hit) => hit.entry.kind === 'term' && hit.points >= 60);
  const suggestions = [];
  if (!namedTermFound && isAscii && q.length <= 6) {
    for (const entry of index) {
      if (entry.kind !== 'term') continue;
      const name = fold(entry.name);
      if (/^[a-z0-9]+$/.test(name) && oneEditApart(q, name) && !suggestions.includes(entry.name)) suggestions.push(entry.name);
    }
  }
  return { groups, suggestions, total: scored.length, tooShort: false };
}

// 낱말로 쓰인 AI("AI 에이전트", "AI가")나 인공지능이 이미 들어 있는가. "training" 속의 ai는 아니다.
const MENTIONS_AI = /(?:^|[^a-z])ai(?![a-z])|인공지능/i;

/**
 * 앱 밖에서 더 찾아보는 주소. 유튜브는 인기순, GitHub는 별 많은 저장소 순으로 열린다.
 * 유튜브의 인기순은 예전의 "조회수순"이 바뀐 것으로, 조회수가 많은 영상이 앞에 오지만 시청 시간 등도 함께 반영되어
 * 정확한 조회수 순서는 아니다(2026-12-24에 열어서 확인). 그래서 "조회수순"이라고 적지 않는다.
 * 유튜브에는 "AI"를 붙여 찾는다. "API"만 넣으면 이름이 같은 노래·게임 영상이 앞을 채운다.
 */
export function outsideLinks(query) {
  const plain = String(query ?? '').trim();
  const forVideos = MENTIONS_AI.test(plain) ? plain : `AI ${plain}`;
  const q = encodeURIComponent(plain);
  return [
    { id: 'youtube', label: '유튜브에서 인기 영상 보기 (조회수 반영)', query: forVideos, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(forVideos)}&sp=CAMSAhAB` },
    { id: 'github', label: 'GitHub에서 별 많은 저장소 보기', query: plain, url: `https://github.com/search?q=${q}&type=repositories&s=stars&o=desc` },
    { id: 'google', label: '구글에서 찾기', query: plain, url: `https://www.google.com/search?q=${q}` },
    { id: 'naver', label: '네이버에서 찾기', query: plain, url: `https://search.naver.com/search.naver?query=${q}` },
  ];
}

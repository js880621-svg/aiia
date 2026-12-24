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

function readQuery(queryString) {
  const match = /(?:^|&)q=([^&]*)/.exec(queryString);
  if (!match) return '';
  try {
    return decodeURIComponent(match[1].replace(/\+/g, ' ')).trim();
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

/** 검색어를 검색 화면 주소로 바꾼다. */
export function searchHash(query) {
  return `#/search?q=${encodeURIComponent(String(query ?? '').trim())}`;
}

// ---------------------------------------------------------------- 하루 묶음, 라인업

function dayNumber(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return Math.round(Date.UTC(year, month - 1, day) / DAY);
}

/** 그날의 기초 묶음(용어 5 + 상식 5). 날마다 다음 주제로 넘어가고 끝나면 처음으로 돌아온다. */
export function pickBasics(sets, dateStr) {
  return sets[dayNumber(dateStr) % sets.length];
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
  ['chapter', '학습 과정'],
  ['kr', '오늘의 국내 뉴스'],
  ['world', '오늘의 해외 뉴스'],
  ['trend', '요즘 뜨는 저장소'],
  ['lineup', '꾸준히 쓰는 도구'],
];
const PER_GROUP = 6;

// 대소문자·띄어쓰기·문장부호를 무시하고 비교한다
const fold = (text) => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const keysOf = (...values) => values.flat().map(fold).filter(Boolean);

/** 검색할 수 있게 앱 안의 내용을 한 줄씩 정리한다. */
export function buildSearchIndex({ sets = [], chapters = [], lineup = [], latest = null }) {
  const entries = [];
  for (const set of sets) {
    for (const item of set.terms) {
      entries.push({
        kind: 'term',
        item,
        name: item.term,
        keys: keysOf(item.term, item.full, item.reading, item.aliases ?? []),
        text: fold(`${item.oneLine} ${item.explain} ${item.example}`),
      });
    }
    for (const item of set.facts) {
      entries.push({ kind: 'fact', item, keys: keysOf(item.title), text: fold(item.explain) });
    }
  }
  for (const chapter of chapters) {
    const body = (chapter.sections ?? []).map((section) => `${section.heading} ${section.paragraphs.join(' ')}`).join(' ');
    entries.push({
      kind: 'chapter',
      title: chapter.title,
      sub: chapter.summary,
      href: `#/study/${chapter.id}`,
      keys: keysOf(chapter.title),
      text: fold(`${chapter.summary} ${body}`),
    });
  }
  const addNews = (kind, items) => {
    for (const item of items ?? []) {
      const url = safeUrl(item.url);
      if (!url) continue;
      entries.push({
        kind,
        title: item.titleKo || item.title,
        sub: item.source,
        url,
        keys: keysOf(item.titleKo, item.title),
        text: fold(`${item.summaryKo ?? ''} ${item.snippet ?? ''}`),
      });
    }
  };
  addNews('kr', latest?.newsKr?.items);
  addNews('world', latest?.news);
  for (const section of latest?.trends?.sections ?? []) {
    for (const repo of section.items) {
      const url = safeUrl(repo.url);
      if (!url) continue;
      entries.push({
        kind: 'trend',
        title: repo.name,
        sub: repo.summaryKo || repo.description,
        url,
        keys: keysOf(repo.name, String(repo.name).split('/')[1]),
        text: fold(`${repo.description ?? ''} ${repo.summaryKo ?? ''}`),
      });
    }
  }
  for (const entry of lineup) {
    entries.push({
      kind: 'lineup',
      title: entry.name,
      sub: entry.summary ?? '',
      url: `https://github.com/${entry.repo}`,
      keys: keysOf(entry.name, entry.repo, String(entry.repo).split('/')[1]),
      text: fold(`${entry.summary ?? ''} ${entry.use ?? ''}`),
    });
  }
  return entries;
}

function score(entry, q) {
  if (entry.keys.includes(q)) return 100; // 이름이 정확히 같음
  if (entry.keys.some((key) => key.startsWith(q))) return 80;
  if (entry.keys.some((key) => key.includes(q))) return 60;
  if (entry.text.includes(q)) return 20; // 설명에만 나옴
  return 0;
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
 * 맞는 용어가 없고 검색어가 짧은 영문이면, 글자 하나만 다른 용어를 권한다(오타 대비: CPI → CLI, API, CPU).
 */
export function search(index, query) {
  const q = fold(query);
  const isAscii = /^[a-z0-9]+$/.test(q);
  if (q.length === 0 || (isAscii && q.length < 2)) return { groups: [], suggestions: [] };

  const scored = index.map((entry) => ({ entry, points: score(entry, q) })).filter((hit) => hit.points > 0);
  const groups = [];
  for (const [kind, label] of GROUPS) {
    const hits = scored.filter((hit) => hit.entry.kind === kind).sort((a, b) => b.points - a.points);
    if (hits.length > 0) groups.push({ kind, label, items: hits.slice(0, PER_GROUP).map((hit) => hit.entry) });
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
  return { groups, suggestions };
}

// 낱말로 쓰인 AI("AI 에이전트", "AI가")나 인공지능이 이미 들어 있는가. "training" 속의 ai는 아니다.
const MENTIONS_AI = /(?:^|[^a-z])ai(?![a-z])|인공지능/i;

/**
 * 앱 밖에서 더 찾아보는 주소. 유튜브는 조회수 많은 영상 순, GitHub는 별 많은 저장소 순으로 열린다.
 * 유튜브에는 "AI"를 붙여 찾는다. 조회수순이라 "API"만 넣으면 이름이 같은 노래·게임 영상이 앞을 채운다.
 */
export function outsideLinks(query) {
  const plain = String(query ?? '').trim();
  const forVideos = MENTIONS_AI.test(plain) ? plain : `AI ${plain}`;
  const q = encodeURIComponent(plain);
  return [
    { id: 'youtube', label: '유튜브에서 조회수 많은 영상 보기', query: forVideos, url: `https://www.youtube.com/results?search_query=${encodeURIComponent(forVideos)}&sp=CAMSAhAB` },
    { id: 'github', label: 'GitHub에서 별 많은 저장소 보기', query: plain, url: `https://github.com/search?q=${q}&type=repositories&s=stars&o=desc` },
    { id: 'google', label: '구글에서 찾기', query: plain, url: `https://www.google.com/search?q=${q}` },
    { id: 'naver', label: '네이버에서 찾기', query: plain, url: `https://search.naver.com/search.naver?query=${q}` },
  ];
}

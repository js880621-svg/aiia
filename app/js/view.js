// 화면에 무엇을 어떻게 보여 줄지 정하는 계산. DOM을 건드리지 않아서 Node에서도 테스트할 수 있다.

const HOUR = 3600e3;
const DAY = 24 * HOUR;
const KST_OFFSET = 9 * HOUR; // 한국은 서머타임이 없어서 항상 UTC+9
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const TABS = ['news', 'trends', 'study'];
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

/** 주소의 # 뒤("#/study/ch3")를 탭과 장으로 바꾼다. 모르는 주소는 뉴스 탭. */
export function parseRoute(hash) {
  const [tab, sub] = String(hash ?? '').replace(/^#\/?/, '').split('/');
  if (!TABS.includes(tab)) return { tab: 'news', chapter: null };
  return { tab, chapter: tab === 'study' && sub ? sub : null };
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

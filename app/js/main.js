// 화면을 그리는 부분. 계산은 view.js, 읽은 장 기록은 store.js, 고정 학습 내용은 curriculum.js에 있다.
//
// 수집한 글(제목, 발췌, AI 요약)은 모두 "글자"로만 넣는다(textContent / append).
// HTML로 해석해 넣지 않으므로 글 속에 태그가 섞여 있어도 실행되지 않는다.
import { CHAPTERS } from './curriculum.js';
import { loadDone, toggleDone } from './store.js';
import {
  checkEdition,
  editionLabel,
  freshness,
  modelLabel,
  newsCard,
  parseRoute,
  repoCard,
  studyProgress,
} from './view.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const ICONS = {
  external: ['M7 7h10v10', 'M7 17 17 7'],
  check: ['M20 6 9 17l-5-5'],
  cross: ['M18 6 6 18', 'm6 6 12 12'],
  right: ['m9 18 6-6-6-6'],
  left: ['m15 18-6-6 6-6'],
};
const TAB_TITLES = { news: '뉴스', trends: '트렌드', study: '공부' };
const RELOAD_AFTER = 15 * 60 * 1000; // 앱으로 돌아왔을 때 이만큼 지났으면 새 판이 있는지 확인한다

const main = document.getElementById('main');
const editionEl = document.getElementById('edition');
const statusEl = document.getElementById('status');
const tabLinks = [...document.querySelectorAll('.tabbar a')];

// 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 이번 방문 동안만 기억한다.
const storage = (() => {
  try {
    window.localStorage.getItem('aiia.done');
    return window.localStorage;
  } catch {
    return { getItem: () => null, setItem: () => {} };
  }
})();

const state = {
  loading: true,
  latest: null,
  concepts: [],
  error: null,
  loadedAt: 0,
  done: loadDone(storage),
};

// ---------------------------------------------------------------- DOM 도우미

function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value == null || value === false) continue;
    if (key === 'class') el.className = value;
    else if (key === 'text') el.textContent = value;
    else if (key.startsWith('on')) el.addEventListener(key.slice(2), value);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  el.append(...children.flat(2).filter((child) => child != null && child !== false && child !== ''));
  return el;
}

function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const d of ICONS[name]) {
    const path = document.createElementNS(SVG_NS, 'path');
    path.setAttribute('d', d);
    svg.append(path);
  }
  return svg;
}

/** 새 탭으로 여는 바깥 링크. 주소가 안전하지 않으면(null) 링크 없이 글자만 보인다. */
function externalLink(url, props, ...children) {
  if (!url) return h('span', props, children);
  return h(
    'a',
    { ...props, href: url, target: '_blank', rel: 'noopener noreferrer' },
    children,
    icon('external'),
    h('span', { class: 'sr-only', text: ' (새 탭에서 열림)' }),
  );
}

const labeled = (label, text) => [h('span', { class: 'label', text: label }), text];
const chapterNumber = (id) => CHAPTERS.findIndex((chapter) => chapter.id === id) + 1;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function shortDate(dateStr) {
  const [, month, day] = String(dateStr).split('-').map(Number);
  return `${month}월 ${day}일`;
}

// ---------------------------------------------------------------- 데이터

async function fetchJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
  return response.json();
}

async function loadData() {
  try {
    const latest = await fetchJson('./data/latest.json');
    const problem = checkEdition(latest);
    if (problem) throw new Error(problem);
    state.latest = latest;
    state.error = null;
  } catch (error) {
    // 이미 보여 주던 판이 있으면 그대로 두고, 없을 때만 오류 화면을 보인다.
    if (!state.latest) state.error = error;
  }
  try {
    const concepts = await fetchJson('./data/concepts.json');
    state.concepts = Array.isArray(concepts) ? concepts : [];
  } catch {
    // 지난 개념 목록은 없어도 나머지 화면을 쓸 수 있으므로 비워 두고 넘어간다.
  }
  state.loading = false;
  state.loadedAt = Date.now();
}

// ---------------------------------------------------------------- 공통 조각

function renderHeader() {
  if (!state.latest) {
    editionEl.textContent = '';
    statusEl.textContent = state.loading ? '불러오는 중' : '';
    statusEl.classList.remove('is-stale');
    return;
  }
  const fresh = freshness(state.latest.generatedAt, new Date());
  const parts = [];
  if (fresh.stale) parts.push('새 판이 늦어지고 있습니다');
  parts.push(fresh.text);
  if (!navigator.onLine) parts.push('오프라인');
  editionEl.textContent = editionLabel(state.latest.date);
  statusEl.textContent = parts.join(' · ');
  statusEl.classList.toggle('is-stale', fresh.stale);
}

function skeleton() {
  return h(
    'div',
    { class: 'skeleton', role: 'status', 'aria-label': '불러오는 중' },
    [0, 1, 2].map(() =>
      h('div', { class: 'skeleton-item' }, h('div', { class: 'bar w30' }), h('div', { class: 'bar w90' }), h('div', { class: 'bar w70' })),
    ),
  );
}

function errorNotice() {
  const error = state.error ?? new Error('알 수 없는 오류');
  let message = '오늘 판을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.';
  if (error.status === 404) {
    message = '아직 만들어진 판이 없습니다. 업데이트 작업이 한 번 실행되면 여기에 나타납니다.';
  } else if (!navigator.onLine) {
    message = '인터넷에 연결되어 있지 않고, 저장해 둔 판도 없습니다.';
  }
  return h(
    'div',
    { class: 'notice', role: 'alert' },
    h('h2', { text: '내용을 불러오지 못했습니다' }),
    h('p', { text: message }),
    h('p', { class: 'notice-detail', text: error.message }),
    h('button', { type: 'button', class: 'button', onclick: reload }, '다시 시도'),
  );
}

function emptyNote(text) {
  return h('p', { class: 'empty', text });
}

function infoPanel(latest) {
  const { models, sources, warnings } = latest.meta ?? {};
  const rows = [];
  const made = new Date(latest.generatedAt);
  if (!Number.isNaN(made.getTime())) {
    const when = new Intl.DateTimeFormat('ko-KR', {
      timeZone: 'Asia/Seoul',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(made);
    rows.push(['만든 시각', `${when} (한국 시간)`]);
  }
  rows.push(['GPT', models?.openai ?? '사용 안 함'], ['Claude', models?.anthropic ?? '사용 안 함']);
  if (sources?.ok?.length) rows.push(['수집한 곳', sources.ok.join(', ')]);

  return h(
    'details',
    { class: 'info' },
    h('summary', { text: '이 판에 대한 정보' }),
    h('dl', {}, rows.map(([term, value]) => [h('dt', { text: term }), h('dd', { text: value })])),
    sources?.failed?.length > 0 &&
      h(
        'div',
        { class: 'info-block' },
        h('p', { class: 'info-heading', text: '수집하지 못한 곳' }),
        h('ul', {}, sources.failed.map((failure) => h('li', { text: `${failure.name}: ${failure.error}` }))),
      ),
    warnings?.length > 0 &&
      h(
        'div',
        { class: 'info-block' },
        h('p', { class: 'info-heading', text: '알아 둘 점' }),
        h('ul', {}, warnings.map((warning) => h('li', { text: warning }))),
      ),
    h('p', {
      class: 'info-note',
      text: '요약과 소개는 AI가 쓴 글이라 틀릴 수 있습니다. 중요한 내용은 원문에서 확인하세요.',
    }),
  );
}

// ---------------------------------------------------------------- 뉴스

function newsArticle(item, now) {
  const card = newsCard(item, now);
  const foreign = item.lang && item.lang !== 'ko' ? item.lang : null;
  let credit = 'AI 요약 없음';
  if (card.by) credit = `${card.by} 요약`;
  else if (card.bodyIsRaw) credit = '원문 발췌 · AI 요약 없음';

  return h(
    'article',
    { class: 'news' },
    h(
      'p',
      { class: 'meta' },
      card.tag && h('span', { class: 'tag', text: card.tag }),
      h('span', { text: card.source }),
      card.time && h('time', { datetime: item.publishedAt, text: card.time }),
    ),
    h('h3', { class: 'news-title', lang: item.titleKo ? null : foreign }, externalLink(card.url, {}, card.title)),
    card.original && h('p', { class: 'original', lang: foreign, text: card.original }),
    card.body && h('p', { class: card.bodyIsRaw ? 'body is-raw' : 'body', lang: card.bodyIsRaw ? foreign : null, text: card.body }),
    card.why && h('p', { class: 'callout' }, labeled('왜 중요한가', card.why)),
    h('p', { class: 'credit', text: credit }),
  );
}

function newsView() {
  const { latest } = state;
  const now = new Date();
  const lines = latest.briefing?.lines ?? [];
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '뉴스' }),
    lines.length > 0 &&
      h(
        'section',
        { class: 'briefing', 'aria-labelledby': 'briefing-title' },
        h('h3', { id: 'briefing-title', text: '오늘의 흐름' }),
        h('ol', {}, lines.map((line) => h('li', { text: line }))),
        latest.briefing.by && h('p', { class: 'credit', text: `${modelLabel(latest.briefing.by)} 정리` }),
      ),
    latest.news.length > 0
      ? h('ol', { class: 'plain-list' }, latest.news.map((item) => h('li', {}, newsArticle(item, now))))
      : emptyNote('오늘은 모은 뉴스가 없습니다.'),
    infoPanel(latest),
  );
}

// ---------------------------------------------------------------- 트렌드

function repoArticle(repo, rank) {
  const card = repoCard(repo);
  const [owner, name] = card.name.split('/');
  return h(
    'article',
    { class: 'repo' },
    h('p', { class: 'rank', 'aria-hidden': 'true', text: String(rank).padStart(2, '0') }),
    h(
      'div',
      { class: 'repo-main' },
      h(
        'h3',
        { class: 'repo-title' },
        externalLink(card.url, {}, name ? [h('span', { class: 'owner', text: `${owner}/` }), name] : card.name),
      ),
      h('p', { class: 'meta' }, card.stats.map((stat) => h('span', { text: stat }))),
      card.body && h('p', { class: card.bodyIsRaw ? 'body is-raw' : 'body', text: card.body }),
      card.use && h('p', { class: 'callout' }, labeled('이럴 때', card.use)),
      h(
        'p',
        { class: 'credit' },
        card.tag && h('span', { class: 'tag', text: card.tag }),
        card.by ? `${card.by} 소개` : '원래 설명 · AI 소개 없음',
      ),
    ),
  );
}

function trendsView() {
  const { latest } = state;
  const sections = latest.trends.sections;
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '트렌드' }),
    h('p', {
      class: 'lede',
      text: 'GitHub에 최근 공개되어 별을 빠르게 모으고 있는 저장소입니다. 별이 많다고 품질이 보증되지는 않습니다.',
    }),
    sections.length > 0
      ? sections.map((section) =>
          h(
            'section',
            { class: 'group' },
            h('h3', { class: 'group-title', text: section.label }),
            h('ol', { class: 'plain-list' }, section.items.map((repo, index) => h('li', {}, repoArticle(repo, index + 1)))),
          ),
        )
      : emptyNote('오늘은 모은 저장소가 없습니다.'),
    infoPanel(latest),
  );
}

// ---------------------------------------------------------------- 퀴즈

function quizBlock(quiz) {
  const result = h('p', { class: 'quiz-result', role: 'status' });
  const retry = h('button', { type: 'button', class: 'text-button', hidden: true, onclick: reset }, '다시 풀기');
  const buttons = quiz.choices.map((choice, index) =>
    h(
      'button',
      { type: 'button', class: 'choice', onclick: () => answer(index) },
      h('span', { class: 'choice-num', 'aria-hidden': 'true', text: String(index + 1) }),
      h('span', { class: 'choice-text', text: choice }),
    ),
  );

  function answer(picked) {
    const correct = picked === quiz.answer;
    buttons.forEach((button, index) => {
      button.disabled = true;
      if (index === quiz.answer) {
        button.classList.add('is-correct');
        button.append(h('span', { class: 'choice-mark' }, icon('check'), '정답'));
      } else if (index === picked) {
        button.classList.add('is-wrong');
        button.append(h('span', { class: 'choice-mark' }, icon('cross'), '내 선택'));
      }
    });
    result.textContent = correct ? `맞았습니다. ${quiz.why}` : `정답은 ${quiz.answer + 1}번입니다. ${quiz.why}`;
    result.classList.add(correct ? 'is-correct' : 'is-wrong');
    retry.hidden = false;
    retry.focus({ preventScroll: true });
  }

  function reset() {
    for (const button of buttons) {
      button.disabled = false;
      button.classList.remove('is-correct', 'is-wrong');
      button.querySelector('.choice-mark')?.remove();
    }
    result.textContent = '';
    result.className = 'quiz-result';
    retry.hidden = true;
    buttons[0].focus({ preventScroll: true });
  }

  return h(
    'div',
    { class: 'quiz' },
    h('p', { class: 'quiz-question', text: quiz.q }),
    h('div', { class: 'choices', role: 'group', 'aria-label': '보기' }, buttons),
    result,
    retry,
  );
}

// ---------------------------------------------------------------- 공부

function conceptDetail(concept) {
  const related = CHAPTERS.find((chapter) => chapter.id === concept.chapter);
  return [
    (concept.body ?? []).map((paragraph) => h('p', { class: 'body', text: paragraph })),
    concept.analogy && h('p', { class: 'callout' }, labeled('비유', concept.analogy)),
    concept.quiz && h('div', { class: 'quiz-wrap' }, h('p', { class: 'kicker', text: '확인 문제' }), quizBlock(concept.quiz)),
    related &&
      h(
        'a',
        { class: 'row-link', href: `#/study/${related.id}` },
        h('span', {}, labeled('관련 장', `${chapterNumber(related.id)}. ${related.title}`)),
        icon('right'),
      ),
  ];
}

function todayConcept(concept) {
  const by = modelLabel(concept.by);
  return h(
    'article',
    { class: 'concept' },
    h('p', { class: 'kicker', text: '오늘의 개념' }),
    h('h3', { class: 'concept-term', text: concept.term }),
    h('p', { class: 'concept-line', text: concept.oneLine }),
    conceptDetail(concept),
    by && h('p', { class: 'credit', text: by === '기본 사전' ? '기본 사전에서 가져옴' : `${by} 작성` }),
  );
}

function chapterList() {
  const progress = studyProgress(CHAPTERS, state.done);
  const doneSet = new Set(state.done);
  const groups = [];
  for (const chapter of CHAPTERS) {
    const last = groups.at(-1);
    if (last && last.part === chapter.part) last.chapters.push(chapter);
    else groups.push({ part: chapter.part, chapters: [chapter] });
  }

  return h(
    'section',
    { class: 'group' },
    h('h3', { class: 'group-title', text: '기초 과정' }),
    h(
      'div',
      { class: 'progress' },
      h('progress', { max: progress.total, value: progress.done, 'aria-label': '기초 과정 진도' }),
      h('span', { text: `${progress.total}장 중 ${progress.done}장 읽음` }),
    ),
    progress.next &&
      h(
        'a',
        { class: 'row-link is-primary', href: `#/study/${progress.next.id}` },
        h(
          'span',
          {},
          labeled(progress.done === 0 ? '시작하기' : '이어서 읽기', `${chapterNumber(progress.next.id)}. ${progress.next.title}`),
        ),
        icon('right'),
      ),
    groups.map((group) => [
      h('h4', { class: 'part-title', text: group.part }),
      h(
        'ol',
        { class: 'plain-list' },
        group.chapters.map((chapter) => {
          const isDone = doneSet.has(chapter.id);
          return h(
            'li',
            {},
            h(
              'a',
              { class: 'chapter-row', href: `#/study/${chapter.id}` },
              h('span', { class: 'chapter-num', 'aria-hidden': 'true', text: String(chapterNumber(chapter.id)) }),
              h(
                'span',
                { class: 'chapter-text' },
                h('span', { class: 'chapter-title', text: chapter.title }),
                h('span', { class: 'chapter-summary', text: chapter.summary }),
              ),
              isDone
                ? h('span', { class: 'chapter-state is-done' }, icon('check'), '읽음')
                : h('span', { class: 'chapter-state', text: `${chapter.minutes}분` }),
            ),
          );
        }),
      ),
    ]),
  );
}

function pastConcepts() {
  const past = state.concepts.filter((concept) => concept.date !== state.latest.date).slice(0, 60);
  if (past.length === 0) return null;
  return h(
    'section',
    { class: 'group' },
    h('h3', { class: 'group-title', text: '지난 개념' }),
    h(
      'ul',
      { class: 'plain-list' },
      past.map((concept) =>
        h(
          'li',
          {},
          h(
            'details',
            { class: 'past' },
            h(
              'summary',
              {},
              h('span', { class: 'past-term', text: concept.term }),
              h('span', { class: 'past-date', text: shortDate(concept.date) }),
              h('span', { class: 'past-line', text: concept.oneLine }),
            ),
            h('div', { class: 'past-body' }, conceptDetail(concept)),
          ),
        ),
      ),
    ),
  );
}

function studyView() {
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '공부' }),
    todayConcept(state.latest.concept),
    chapterList(),
    pastConcepts(),
  );
}

function chapterView(id) {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
  const back = h('a', { class: 'back-link', href: '#/study' }, icon('left'), '공부');
  if (index === -1) {
    return h('section', { class: 'view' }, back, h('div', { class: 'notice' }, h('h2', { text: '없는 장입니다' }), h('p', { text: '목록으로 돌아가 다시 골라 주세요.' })));
  }
  const chapter = CHAPTERS[index];
  const next = CHAPTERS[index + 1];

  const doneButton = h('button', { type: 'button', class: 'button done-button' });
  const paintDone = () => {
    const isDone = state.done.includes(chapter.id);
    doneButton.setAttribute('aria-pressed', String(isDone));
    doneButton.replaceChildren(icon('check'), isDone ? '읽음으로 표시했습니다' : '다 읽었어요');
  };
  doneButton.addEventListener('click', () => {
    state.done = toggleDone(storage, chapter.id);
    paintDone();
  });
  paintDone();

  return h(
    'article',
    { class: 'view chapter' },
    back,
    h('p', { class: 'kicker', text: `${index + 1}장 · ${chapter.part} · 읽는 데 ${chapter.minutes}분` }),
    h('h2', { class: 'chapter-heading', text: chapter.title }),
    h('p', { class: 'concept-line', text: chapter.summary }),
    chapter.sections.map((section) =>
      h('section', { class: 'chapter-section' }, h('h3', { text: section.heading }), section.paragraphs.map((paragraph) => h('p', { class: 'body', text: paragraph }))),
    ),
    h('section', { class: 'points' }, h('h3', { text: '핵심 정리' }), h('ul', {}, chapter.points.map((point) => h('li', { text: point })))),
    h(
      'section',
      { class: 'chapter-section' },
      h('h3', { text: '확인 문제' }),
      chapter.quiz.map((quiz) => quizBlock(quiz)),
    ),
    h(
      'div',
      { class: 'chapter-actions' },
      doneButton,
      next
        ? h('a', { class: 'row-link', href: `#/study/${next.id}` }, h('span', {}, labeled('다음 장', `${index + 2}. ${next.title}`)), icon('right'))
        : h('a', { class: 'row-link', href: '#/study' }, h('span', {}, labeled('마지막 장입니다', '목록으로 돌아가기')), icon('right')),
    ),
  );
}

// ---------------------------------------------------------------- 화면 전환

const scrollMemory = new Map();
let currentKey = null;

function buildView(route) {
  if (state.loading) return skeleton();
  if (!state.latest) return errorNotice();
  if (route.chapter) return chapterView(route.chapter);
  if (route.tab === 'trends') return trendsView();
  if (route.tab === 'study') return studyView();
  return newsView();
}

function render() {
  const route = parseRoute(window.location.hash);
  const key = route.chapter ? `study/${route.chapter}` : route.tab;
  const sameRoute = key === currentKey;
  const scrollY = window.scrollY;
  if (currentKey !== null && !sameRoute) scrollMemory.set(currentKey, scrollY);

  renderHeader();
  main.replaceChildren(buildView(route));
  for (const link of tabLinks) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const chapter = route.chapter && CHAPTERS.find((item) => item.id === route.chapter);
  document.title = `${chapter ? chapter.title : TAB_TITLES[route.tab]} · AIIA`;

  if (sameRoute) {
    window.scrollTo(0, scrollY);
  } else {
    // 탭은 보던 위치로 돌아가고, 장은 항상 처음부터 읽는다.
    window.scrollTo(0, route.chapter ? 0 : (scrollMemory.get(key) ?? 0));
    if (currentKey !== null) main.focus({ preventScroll: true });
  }
  currentKey = key;
}

async function reload() {
  state.loading = !state.latest;
  render();
  await loadData();
  render();
}

window.addEventListener('hashchange', render);
window.addEventListener('online', renderHeader);
window.addEventListener('offline', renderHeader);

// 하루 지나 앱으로 돌아왔을 때 새 판을 받아 온다.
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || Date.now() - state.loadedAt < RELOAD_AFTER) return;
  const before = state.latest?.generatedAt;
  await loadData();
  if (state.latest?.generatedAt !== before) render();
  else renderHeader();
});

// 지금 보고 있는 탭을 다시 누르면 맨 위로 올라간다.
for (const link of tabLinks) {
  link.addEventListener('click', () => {
    const route = parseRoute(window.location.hash);
    if (!route.chapter && route.tab === link.dataset.tab) {
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  });
}

render();
await loadData();
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('오프라인 저장 기능을 켜지 못했습니다:', error);
  });
}

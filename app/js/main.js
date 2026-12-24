// 화면을 그리는 부분. 계산은 view.js, 그림 규칙은 picture.js, 읽은 장 기록은 store.js,
// 고정 학습 내용은 curriculum.js·basics.js·lineup.js에 있다.
//
// 수집한 글(제목, 발췌, AI 요약)은 모두 "글자"로만 넣는다(textContent / append).
// HTML로 해석해 넣지 않으므로 글 속에 태그가 섞여 있어도 실행되지 않는다.
import { BASIC_SETS } from './basics.js';
import { CHAPTERS } from './curriculum.js';
import { ICONS, ICON_NAMES } from './icons.js';
import { LINEUP } from './lineup.js';
import { checkPicture, describePicture } from './picture.js';
import { loadDone, toggleDone } from './store.js';
import {
  buildSearchIndex,
  checkEdition,
  editionLabel,
  freshness,
  lineupByYear,
  modelLabel,
  newsCard,
  outsideLinks,
  parseRoute,
  pickBasics,
  repoCard,
  search,
  searchHash,
  studyProgress,
} from './view.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RELOAD_AFTER = 15 * 60 * 1000; // 앱으로 돌아왔을 때 이만큼 지났으면 새 판이 있는지 확인한다
const TAB_TITLES = { kr: '국내 뉴스', world: '해외 뉴스', trends: '트렌드', study: '학습', search: '검색', about: '소개' };

const main = document.getElementById('main');
const editionEl = document.getElementById('edition');
const statusEl = document.getElementById('status');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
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
  index: buildSearchIndex({ sets: BASIC_SETS, chapters: CHAPTERS, lineup: LINEUP, latest: null }),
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
  el.append(...children.flat(3).filter((child) => child != null && child !== false && child !== ''));
  return el;
}

function icon(name) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'icon');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  for (const [tag, attrs] of ICONS[name] ?? ICONS.box) {
    const shape = document.createElementNS(SVG_NS, tag);
    for (const [key, value] of Object.entries(attrs)) shape.setAttribute(key, value);
    svg.append(shape);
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
const classes = (...names) => names.filter(Boolean).join(' ');
const chapterNumber = (id) => CHAPTERS.findIndex((chapter) => chapter.id === id) + 1;
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const todayInKorea = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

function shortDate(dateStr) {
  const [, month, day] = String(dateStr).split('-').map(Number);
  return `${month}월 ${day}일`;
}

/** 탭 안에서 화면을 고르는 두 칸짜리 선택 막대. */
function segments(label, options, currentHref) {
  return h(
    'nav',
    { class: 'segments', 'aria-label': label },
    options.map(([href, text]) => h('a', { href, 'aria-current': href === currentHref ? 'page' : null, text })),
  );
}

// ---------------------------------------------------------------- 그림

function stepsRow(steps) {
  const cells = [];
  steps.forEach((step, index) => {
    if (index > 0) cells.push(h('li', { class: 'pic-arrow' }, icon('arrow')));
    cells.push(h('li', { class: 'pic-step' }, h('span', { class: 'pic-icon' }, icon(step.icon)), h('span', { class: 'pic-label', text: step.label })));
  });
  return h('ol', { class: 'pic-steps' }, cells);
}

function sideEl(side) {
  return h(
    'div',
    { class: 'pic-side' },
    h('p', { class: 'pic-side-title' }, h('span', { class: 'pic-icon' }, icon(side.icon)), side.title),
    h('ul', {}, side.points.map((point) => h('li', { text: point }))),
  );
}

/**
 * 그림 데이터를 화면 요소로 바꾼다. 규칙에 맞지 않는 그림은 그리지 않는다.
 * 화면 낭독기에는 그림 전체를 한 문장(describePicture)으로 읽어 준다.
 */
function pictureEl(picture) {
  if (!picture || checkPicture(picture, ICON_NAMES) !== null) return null;
  let body;
  switch (picture.type) {
    case 'flow':
      body = stepsRow(picture.steps);
      break;
    case 'cycle':
      body = [stepsRow(picture.steps), h('p', { class: 'pic-loop' }, icon('loop'), '처음으로 돌아가 되풀이')];
      break;
    case 'compare':
      body = h('div', { class: 'pic-sides' }, sideEl(picture.left), sideEl(picture.right));
      break;
    case 'nest':
      body = picture.layers.reduceRight(
        (inner, layer) => h('div', { class: 'pic-layer' }, h('span', { class: 'pic-layer-name', text: layer }), inner),
        null,
      );
      break;
    default:
      body = [h('p', { class: 'pic-whole', text: picture.whole }), h('ul', { class: 'pic-parts' }, picture.parts.map((part) => h('li', { text: part })))];
  }
  // 낭독기에는 그림 전체를 한 덩어리(img)로 알려 준다. 그림 아래 설명 줄도 그 문장에 들어 있다.
  return h(
    'div',
    { class: `pic pic-${picture.type}`, role: 'img', 'aria-label': describePicture(picture) },
    body,
    picture.caption && h('p', { class: 'pic-caption', text: picture.caption }),
  );
}

/**
 * 목록 한 칸의 공통 틀: (순번) + 머리(제목 줄) + 그림 + 본문.
 * 좁은 화면에서는 제목 바로 아래에, 넓은 화면에서는 글 옆에 그림이 놓인다(styles.css).
 */
function card({ rank = null, head, picture = null, text }) {
  const pic = pictureEl(picture);
  return h(
    'article',
    { class: classes('card', rank && 'has-rank', pic && 'has-pic') },
    rank && h('p', { class: 'rank', 'aria-hidden': 'true', text: rank }),
    h('div', { class: 'card-head' }, head),
    pic && h('div', { class: 'card-pic' }, pic),
    h('div', { class: 'card-text' }, text),
  );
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
  state.index = buildSearchIndex({ sets: BASIC_SETS, chapters: CHAPTERS, lineup: LINEUP, latest: state.latest });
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

// ---------------------------------------------------------------- 뉴스 (국내 / 해외)

const NEWS_COPY = {
  kr: {
    heading: '국내 뉴스',
    lede: '지금 한국에서 AI가 어떻게 쓰이고 있고, 어떤 영향을 주는지 보여 주는 소식입니다.',
    briefing: '오늘 한국의 AI',
    why: '어떤 영향',
    empty: '아직 국내 뉴스가 준비되지 않았습니다. 다음 업데이트부터 나타납니다.',
  },
  world: {
    heading: '해외 뉴스',
    lede: null,
    briefing: '오늘의 흐름',
    why: '왜 중요한가',
    empty: '오늘은 모은 해외 뉴스가 없습니다.',
  },
};

function newsArticle(item, now, whyLabel) {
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
    card.why && h('p', { class: 'callout' }, labeled(whyLabel, card.why)),
    h('p', { class: 'credit', text: credit }),
  );
}

function newsView(kind) {
  const { latest } = state;
  const copy = NEWS_COPY[kind];
  const items = kind === 'kr' ? (latest.newsKr?.items ?? []) : latest.news;
  const briefing = kind === 'kr' ? latest.newsKr?.briefing : latest.briefing;
  const lines = briefing?.lines ?? [];
  const now = new Date();
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: copy.heading }),
    copy.lede && h('p', { class: 'lede', text: copy.lede }),
    lines.length > 0 &&
      h(
        'section',
        { class: 'briefing', 'aria-labelledby': 'briefing-title' },
        h('h3', { id: 'briefing-title', text: copy.briefing }),
        h('ol', {}, lines.map((line) => h('li', { text: line }))),
        briefing.by && h('p', { class: 'credit', text: `${modelLabel(briefing.by)} 정리` }),
      ),
    items.length > 0
      ? h('ol', { class: 'plain-list news-list' }, items.map((item) => h('li', {}, newsArticle(item, now, copy.why))))
      : emptyNote(copy.empty),
    infoPanel(latest),
  );
}

// ---------------------------------------------------------------- 트렌드

function repoArticle(repo, rank) {
  const view = repoCard(repo);
  const [owner, name] = view.name.split('/');
  return card({
    rank: String(rank).padStart(2, '0'),
    head: [
      h('h4', { class: 'repo-title' }, externalLink(view.url, {}, name ? [h('span', { class: 'owner', text: `${owner}/` }), name] : view.name)),
      h('p', { class: 'meta' }, view.stats.map((stat) => h('span', { text: stat }))),
    ],
    picture: repo.picture,
    text: [
      view.body && h('p', { class: view.bodyIsRaw ? 'body is-raw' : 'body', text: view.body }),
      view.use && h('p', { class: 'callout' }, labeled('이럴 때', view.use)),
      h('p', { class: 'credit' }, view.tag && h('span', { class: 'tag', text: view.tag }), view.by ? `${view.by} 소개` : '원래 설명 · AI 소개 없음'),
    ],
  });
}

function lineupEntry(entry) {
  return card({
    head: [
      h('h4', { class: 'repo-title' }, externalLink(entry.url, {}, entry.name)),
      h('p', { class: 'meta' }, h('span', { text: entry.kind }), entry.starsText && h('span', { text: entry.starsText })),
    ],
    picture: entry.picture,
    text: [h('p', { class: 'body', text: entry.summary }), h('p', { class: 'callout' }, labeled('이럴 때', entry.use))],
  });
}

const trendsSwitcher = (sub) =>
  segments(
    '트렌드 종류',
    [
      ['#/trends', '요즘 뜨는 것'],
      ['#/trends/lineup', '꾸준히 쓰는 것'],
    ],
    sub === 'lineup' ? '#/trends/lineup' : '#/trends',
  );

// 라인업은 앱에 들어 있는 고정 내용이라 오늘 판이 없어도(오프라인 첫 방문) 보여 줄 수 있다. 별 수만 오늘 판에서 온다.
function lineupView() {
  const groups = lineupByYear(LINEUP, state.latest?.trends?.lineupStars);
  const hasStars = groups.some((group) => group.items.some((item) => item.starsText));
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '트렌드: 꾸준히 쓰는 것' }),
    trendsSwitcher('lineup'),
    h('p', {
      class: 'lede',
      text: `예전부터 지금까지 많은 사람이 써 온 AI 도구를 공개된 해 순서로 골랐습니다.${hasStars ? ' 별 수는 오늘 GitHub에서 받은 값입니다.' : ''}`,
    }),
    h(
      'ol',
      { class: 'timeline' },
      groups.map((group) =>
        h(
          'li',
          { class: 'timeline-year' },
          h('h3', { class: 'year', text: `${group.year}년` }),
          h('ul', { class: 'plain-list' }, group.items.map((entry) => h('li', {}, lineupEntry(entry)))),
        ),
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
    h('h2', { class: 'sr-only', text: '트렌드: 요즘 뜨는 것' }),
    trendsSwitcher(null),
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

// ---------------------------------------------------------------- 학습: 기초 상식·용어, 오늘의 개념

function termCard(term) {
  const sub = [term.full, term.reading].filter(Boolean).join(' · ');
  return card({
    head: [
      h('h4', { class: 'basic-title', text: term.term }),
      sub && h('p', { class: 'basic-sub', text: sub }),
      h('p', { class: 'basic-line', text: term.oneLine }),
    ],
    picture: term.picture,
    text: [h('p', { class: 'body', text: term.explain }), h('p', { class: 'callout' }, labeled('예를 들면', term.example))],
  });
}

function factCard(fact, number = null) {
  return card({
    rank: number && String(number),
    head: h('h4', { class: 'basic-title is-fact', text: fact.title }),
    picture: fact.picture,
    text: h('p', { class: 'body', text: fact.explain }),
  });
}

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

function pastConcepts() {
  const today = state.latest?.date;
  const past = state.concepts.filter((concept) => concept.date !== today).slice(0, 60);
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
    h('h3', { class: 'group-title', text: '기초 과정 10장' }),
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

function studyView(sub) {
  const switcher = segments(
    '학습 종류',
    [
      ['#/study', '오늘의 학습'],
      ['#/study/course', '기초 과정'],
    ],
    sub === 'course' ? '#/study/course' : '#/study',
  );

  if (sub === 'course') {
    return h('section', { class: 'view' }, h('h2', { class: 'sr-only', text: '학습: 기초 과정' }), switcher, chapterList());
  }

  const basics = pickBasics(BASIC_SETS, state.latest?.date ?? todayInKorea());
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '학습: 오늘의 학습' }),
    switcher,
    h('p', { class: 'theme' }, labeled('오늘의 주제', basics.theme)),
    h(
      'section',
      { class: 'group' },
      h('h3', { class: 'group-title', text: 'AI 기초 상식 5' }),
      h('ol', { class: 'plain-list' }, basics.facts.map((fact, index) => h('li', {}, factCard(fact, index + 1)))),
    ),
    h(
      'section',
      { class: 'group' },
      h('h3', { class: 'group-title', text: 'AI 기초 용어 5' }),
      h('ol', { class: 'plain-list' }, basics.terms.map((term) => h('li', {}, termCard(term)))),
    ),
    state.latest && todayConcept(state.latest.concept),
    pastConcepts(),
  );
}

function chapterView(id) {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
  const back = h('a', { class: 'back-link', href: '#/study/course' }, icon('left'), '기초 과정');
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
        : h('a', { class: 'row-link', href: '#/study/course' }, h('span', {}, labeled('마지막 장입니다', '목록으로 돌아가기')), icon('right')),
    ),
  );
}

// ---------------------------------------------------------------- 검색

function resultLink(entry) {
  const title = h('span', { class: 'result-title', text: entry.title });
  const sub = entry.sub && h('span', { class: 'result-sub', text: entry.sub });
  if (entry.href) return h('a', { class: 'result', href: entry.href }, h('span', { class: 'result-text' }, title, sub), icon('right'));
  return h(
    'a',
    { class: 'result', href: entry.url, target: '_blank', rel: 'noopener noreferrer' },
    h('span', { class: 'result-text' }, title, sub),
    icon('external'),
    h('span', { class: 'sr-only', text: ' (새 탭에서 열림)' }),
  );
}

function searchView(query) {
  if (!query) {
    return h(
      'section',
      { class: 'view' },
      h('h2', { class: 'view-heading', text: '검색' }),
      h('p', { class: 'lede', text: '위 검색창에 궁금한 말을 넣어 보세요. 기초 용어와 상식, 학습 과정, 오늘의 뉴스, 트렌드에서 찾습니다.' }),
      h('p', { class: 'chips' }, ['GUI', 'CLI', 'API', 'MCP', '토큰', '에이전트'].map((word) => h('a', { class: 'chip', href: searchHash(word), text: word }))),
    );
  }

  const { groups, suggestions } = search(state.index, query);
  const count = groups.reduce((sum, group) => sum + group.items.length, 0);
  let summary = `앱 안에서 ${count}건을 찾았습니다.`;
  if (count === 0) {
    summary = /^[a-z0-9]$/i.test(query)
      ? '영문과 숫자는 두 글자 이상 넣어 주세요.'
      : '앱 안에는 맞는 내용이 없습니다. 아래 링크로 밖에서 찾아볼 수 있습니다.';
  }
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'view-heading' }, h('span', { class: 'query', text: query }), ' 검색 결과'),
    h('p', { class: 'lede', role: 'status', text: summary }),
    suggestions.length > 0 &&
      h(
        'p',
        { class: 'chips' },
        h('span', { class: 'chips-label', text: '혹시 이 용어를 찾으셨나요?' }),
        suggestions.map((word) => h('a', { class: 'chip', href: searchHash(word), text: word })),
      ),
    groups.map((group) =>
      h(
        'section',
        { class: 'group' },
        h('h3', { class: 'group-title', text: group.label }),
        group.kind === 'term' || group.kind === 'fact'
          ? h('ol', { class: 'plain-list' }, group.items.map((entry) => h('li', {}, group.kind === 'term' ? termCard(entry.item) : factCard(entry.item))))
          : h('ul', { class: 'plain-list' }, group.items.map((entry) => h('li', {}, resultLink(entry)))),
      ),
    ),
    h(
      'section',
      { class: 'group' },
      h('h3', { class: 'group-title', text: '밖에서 더 찾기' }),
      h(
        'ul',
        { class: 'plain-list' },
        outsideLinks(query).map((link) => h('li', {}, resultLink({ title: link.label, sub: `"${link.query}"`, url: link.url }))),
      ),
      h('p', { class: 'info-note', text: '바깥 사이트는 새 탭에서 열립니다. 조회수·별 순 정렬은 각 사이트의 기능입니다.' }),
    ),
  );
}

// ---------------------------------------------------------------- AIIA 소개

function aboutView() {
  const letters = [
    ['AI', '인공지능', '빠르게 변화하는 AI 기술과 최신 뉴스'],
    ['I', '인사이트', '기술의 흐름을 읽고 미래를 바라보는 통찰력'],
    ['A', '아카데미', '체계적인 학습을 통한 개인의 성장'],
  ];
  const tabs = [
    ['국내 뉴스', '지금 한국에서 AI가 어떻게 쓰이고 어떤 영향을 주는지'],
    ['해외 뉴스', '세계의 새 모델, 제품, 연구, 정책'],
    ['트렌드', '요즘 뜨는 저장소와, 예전부터 꾸준히 쓰이는 도구'],
    ['학습', '날마다 기초 상식 5개와 용어 5개, 오늘의 개념, 기초 과정 10장'],
  ];
  return h(
    'article',
    { class: 'view about' },
    h('p', { class: 'kicker', text: 'AIIA 소개' }),
    h('h2', { class: 'chapter-heading', lang: 'en', text: 'AI Insight Academy' }),
    h('p', { class: 'concept-line', text: '매일, AI를 읽다.' }),
    h('p', {
      class: 'body',
      text: 'AIIA(아이아)는 Artificial Intelligence Insight Academy의 약자로, 매일 새롭게 등장하는 AI 뉴스와 트렌드를 한곳에 모아 누구나 쉽게 이해하고 학습할 수 있도록 돕는 AI 지식 플랫폼입니다.',
    }),
    h('p', { class: 'body', text: '정보가 통찰이 되고, 통찰이 나의 경쟁력이 되는 과정을 함께합니다.' }),
    h(
      'section',
      { class: 'points' },
      h('h3', { text: '이름에 담긴 뜻' }),
      h('dl', { class: 'letters' }, letters.map(([letter, name, meaning]) => [h('dt', {}, h('span', { class: 'letter', text: letter }), name), h('dd', { text: meaning })])),
    ),
    h(
      'section',
      { class: 'chapter-section' },
      h('h3', { text: '무엇을 볼 수 있나' }),
      h('dl', { class: 'letters' }, tabs.map(([name, meaning]) => [h('dt', { text: name }), h('dd', { text: meaning })])),
      h('p', { class: 'body', text: '내용은 하루에 한 번, 새벽에 자동으로 새로 만들어집니다. 최신 뉴스부터 트렌드, 실전 학습까지 담은 나만의 AI 지식 플랫폼입니다.' }),
    ),
    state.latest && infoPanel(state.latest),
    h('p', { class: 'info-note' }, '아이콘은 Lucide의 것을 씁니다. ', h('a', { href: './licenses/lucide.txt', target: '_blank', rel: 'noopener noreferrer', text: '라이선스 보기' })),
  );
}

// ---------------------------------------------------------------- 화면 전환

const scrollMemory = new Map();
let currentKey = null;

function buildView(route) {
  if (route.tab === 'about') return aboutView();
  if (route.tab === 'search') return searchView(route.query);
  if (route.chapter) return chapterView(route.chapter);
  if (state.loading) return skeleton();
  if (route.tab === 'study') return studyView(route.sub);
  if (route.tab === 'trends' && route.sub === 'lineup') return lineupView();
  if (!state.latest) return errorNotice();
  if (route.tab === 'trends') return trendsView();
  return newsView(route.tab);
}

function titleFor(route) {
  if (route.chapter) return CHAPTERS.find((chapter) => chapter.id === route.chapter)?.title ?? TAB_TITLES.study;
  if (route.tab === 'search' && route.query) return `${route.query} 검색`;
  return TAB_TITLES[route.tab];
}

function render() {
  const route = parseRoute(window.location.hash);
  const key = [route.tab, route.sub, route.chapter, route.query].filter(Boolean).join('/');
  const sameRoute = key === currentKey;
  const scrollY = window.scrollY;
  if (currentKey !== null && !sameRoute) scrollMemory.set(currentKey, scrollY);

  renderHeader();
  main.replaceChildren(buildView(route));
  for (const link of tabLinks) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${titleFor(route)} · AIIA`;
  if (route.tab === 'search') searchInput.value = route.query;
  else if (document.activeElement !== searchInput) searchInput.value = '';

  if (sameRoute) {
    window.scrollTo(0, scrollY);
  } else {
    // 목록 화면은 보던 위치로 돌아가고, 장과 검색 결과는 항상 처음부터 본다.
    const fromTop = Boolean(route.chapter) || route.tab === 'search';
    window.scrollTo(0, fromTop ? 0 : (scrollMemory.get(key) ?? 0));
    if (currentKey !== null && document.activeElement !== searchInput) main.focus({ preventScroll: true });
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

// 검색: 주소만 바꾸면 화면 전환이 검색 결과를 그린다. (입력한 말은 어디로도 보내지 않고 기기 안에서만 찾는다.)
searchForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const query = searchInput.value.trim();
  if (!query) {
    searchInput.focus();
    return;
  }
  searchInput.blur(); // 휴대폰 자판을 내린다
  window.location.hash = searchHash(query);
});

// 탭 막대의 아이콘을 그리고, 지금 보고 있는 탭을 다시 누르면 맨 위로 올라가게 한다.
for (const link of tabLinks) {
  link.prepend(icon(link.dataset.icon));
  link.addEventListener('click', () => {
    const route = parseRoute(window.location.hash);
    if (!route.chapter && !route.sub && route.tab === link.dataset.tab) {
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  });
}
searchForm.querySelector('button').prepend(icon('search'));

render();
await loadData();
render();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch((error) => {
    console.warn('오프라인 저장 기능을 켜지 못했습니다:', error);
  });
}

// 화면을 그리는 부분. 계산은 view.js, 그림 규칙은 picture.js, 기기에 남기는 기록은 store.js,
// 고정 학습 내용은 curriculum.js·basics.js에 있다.
//
// 수집한 글(제목, 발췌, AI 요약)은 모두 "글자"로만 넣는다(textContent / append).
// HTML로 해석해 넣지 않으므로 글 속에 태그가 섞여 있어도 실행되지 않는다.
import { BASIC_SETS } from './basics.js';
import { CHAPTERS, LEVELS } from './curriculum.js';
import { ICONS, ICON_NAMES } from './icons.js';
import { FIRST_WEEK, fridayOf, isIssueDate, trendPeriod, weekNumber } from './weekly.js';
import { checkPicture, describePicture } from './picture.js';
import { createRetry } from './retry.js';
import { loadDone, markReloaded, pickStorage, reloadedRecently, saveResume, takeResume, toggleDone } from './store.js';
import {
  BASICS_PER_DAY,
  allConcepts,
  buildSearchIndex,
  checkEdition,
  dailyBasics,
  editionLabel,
  freshness,
  guessLang,
  modelLabel,
  newsCard,
  outsideLinks,
  parseRoute,
  pickBasics,
  repoCard,
  screenFor,
  search,
  searchHash,
  showsEdition,
  studyProgress,
} from './view.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const RELOAD_AFTER = 15 * 60 * 1000; // 앱으로 돌아왔을 때 이만큼 지났으면 새 판이 있는지 확인한다
const RELOAD_GAP = 60 * 1000; // 화면을 스스로 새로 읽은 뒤 이만큼 지나기 전에는 다시 스스로 새로 읽지 않는다
const SAVED_MARK = 'X-AIIA-Saved'; // 서비스 워커(sw.js)가 저장해 둔 판으로 답할 때 붙이는 표시
const TAB_TITLES = { kr: '국내 뉴스', world: '해외 뉴스', trends: '트렌드', study: '학습', search: '검색', about: '소개' };
const BASIC_DAYS = dailyBasics(BASIC_SETS); // 기초 용어를 하루치로 나눈 것. 날마다 하나씩 차례로 나온다

const main = document.getElementById('main');
const editionEl = document.getElementById('edition');
const statusEl = document.getElementById('status');
const searchForm = document.getElementById('search-form');
const searchInput = document.getElementById('search-input');
const tabLinks = [...document.querySelectorAll('.tabbar a')];

// 브라우저 저장소를 못 쓰는 환경(사생활 보호 모드 등)에서는 이번 방문 동안만 기억한다.
const storage = pickStorage(() => window.localStorage);
// 탭이 열려 있는 동안만 남는 저장소. 화면을 새로 읽기 전에 보던 자리를 여기에 적어 둔다.
const session = pickStorage(() => window.sessionStorage);

const state = {
  loading: true,
  latest: null,
  concepts: [],
  error: null,
  loadedAt: 0,
  unconfirmed: false, // 지난번에 새 판을 네트워크에서 받지 못했다(저장해 둔 판을 보여 주는 중이거나 오류 화면)
  done: loadDone(storage),
  index: [],
};

/** 검색할 내용을 다시 정리한다. 앱에 든 고정 내용은 언제나, 뉴스·트렌드·개념은 받아 온 만큼 들어간다. */
function rebuildIndex() {
  state.index = buildSearchIndex({
    sets: BASIC_SETS,
    chapters: CHAPTERS,
    concepts: allConcepts(state.latest, state.concepts),
    latest: state.latest,
  });
}
rebuildIndex();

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

// 화면 낭독기용 안내. 영어 제목(lang="en") 안에 들어가도 한국어로 읽히게 언어를 적어 둔다.
const newTabNote = () => h('span', { class: 'sr-only', lang: 'ko', text: ' (새 탭에서 열림)' });

/** 새 탭으로 여는 바깥 링크. 주소가 안전하지 않으면(null) 링크 없이 글자만 보인다. */
function externalLink(url, props, ...children) {
  if (!url) return h('span', props, children);
  return h(
    'a',
    { ...props, href: url, target: '_blank', rel: 'noopener noreferrer' },
    children,
    icon('external'),
    newTabNote(),
  );
}

const labeled = (label, text) => [h('span', { class: 'label', text: label }), text];
const classes = (...names) => names.filter(Boolean).join(' ');
const courseLink = (level) => `#/study/course/${level.id}`;
const chapterLevel = (chapter) => LEVELS.find((level) => level.chapters.includes(chapter));
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const todayInKorea = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

function shortDate(dateStr) {
  const [, month, day] = String(dateStr).split('-').map(Number);
  return `${month}월 ${day}일`;
}

/** 탭 안에서 화면을 고르는 선택 막대. */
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

/** 받은 내용(data)과, 그것이 서비스 워커가 저장해 둔 판인지(saved: 연결이 끊겼거나 느려 새 판을 받지 못했다)를 돌려준다. */
async function fetchJson(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
  return { data: await response.json(), saved: response.headers.has(SAVED_MARK) };
}

// 새 판을 받지 못했을 때 조금 뒤에 다시 받아 보는 시간표(retry.js).
// 앱으로 돌아온 순간에는 휴대폰의 연결이 아직 잡히지 않은 일이 흔해서, 한 번 받아 보고 말면 어제 판에 머문다.
const retry = createRetry({
  schedule: (task, ms) => window.setTimeout(task, ms),
  cancel: (id) => window.clearTimeout(id),
  run: () => refreshQuietly(),
});

async function fetchEdition() {
  let confirmed = false; // 이번에 네트워크에서 판을 받았는가
  try {
    const { data: latest, saved } = await fetchJson('./data/latest.json');
    const problem = checkEdition(latest);
    if (problem) throw new Error(problem);
    state.latest = latest;
    state.error = null;
    confirmed = !saved;
  } catch (error) {
    // 이미 보여 주던 판이 있으면 그대로 두고, 없을 때만 오류 화면을 보인다.
    if (!state.latest) state.error = error;
  }
  try {
    const { data: concepts } = await fetchJson('./data/concepts.json');
    state.concepts = Array.isArray(concepts) ? concepts.filter((concept) => concept !== null && typeof concept === 'object') : [];
  } catch {
    // 지난 개념 목록은 없어도 나머지 화면을 쓸 수 있으므로 비워 두고 넘어간다.
  }
  try {
    rebuildIndex();
  } catch (error) {
    // 받은 내용이 예상과 다른 모양이어도 검색만 예전 그대로 두고, 화면은 "불러오는 중"에서 벗어나게 한다.
    console.warn('검색할 내용을 정리하지 못했습니다:', error);
  }
  state.loading = false;
  state.loadedAt = Date.now();
  // 받지 못했으면 조금 뒤에 다시 받아 본다. 받았으면 걸어 둔 것을 거둔다.
  state.unconfirmed = !confirmed;
  retry.settle(confirmed);
}

// 판을 받는다. 받는 중에 또 부르면(다시 받아 보기와 "앱으로 돌아옴"이 겹칠 때) 같은 일을 함께 기다린다.
// 따로따로 받으면 늦게 끝난 쪽의 옛 답이 먼저 끝난 쪽의 새 판을 덮어쓸 수 있다.
let loadingData = null;
function loadData() {
  loadingData ??= fetchEdition().finally(() => {
    loadingData = null;
  });
  return loadingData;
}

// ---------------------------------------------------------------- 공통 조각

function renderHeader() {
  // 받아 두고 아직 그리지 않은 새 판이 있으면(아래 editionWaiting), 보이는 목록과 맞지 않게 이 줄만 먼저 바꾸지 않는다.
  if (editionWaiting) return;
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
  else if (state.unconfirmed) parts.push('저장해 둔 판'); // 새 판을 받지 못했다. 곧 다시 받아 본다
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
    plain: '오늘은 AI가 기사를 고르지 못했습니다. 국내 매체의 AI 관련 기사를 원문 제목과 발췌 그대로 보여 줍니다.',
    empty: '아직 국내 뉴스가 준비되지 않았습니다. 다음 업데이트부터 나타납니다.',
  },
  world: {
    heading: '해외 뉴스',
    lede: null,
    briefing: '오늘의 흐름',
    why: '왜 중요한가',
    plain: '오늘은 AI가 기사를 정리하지 못했습니다. 원문 제목과 발췌를 그대로 보여 줍니다.',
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
  // AI가 한 건도 정리하지 못한 날은 탭의 기준대로 고른 목록이 아니므로, 소개 글 대신 그 사실을 적는다.
  const lede = items.length > 0 && !items.some((item) => item.by) ? copy.plain : copy.lede;
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: copy.heading }),
    lede && h('p', { class: 'lede', text: lede }),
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
      view.body && h('p', { class: view.bodyIsRaw ? 'body is-raw' : 'body', lang: view.bodyIsRaw ? guessLang(view.body) : null, text: view.body }),
      view.use && h('p', { class: 'callout' }, labeled('이럴 때', view.use)),
      h('p', { class: 'credit' }, view.tag && h('span', { class: 'tag', text: view.tag }), view.by ? `${view.by} 소개` : '원래 설명 · AI 소개 없음'),
    ],
  });
}

function trendSections(sections) {
  if (!sections.length) return emptyNote('이번 주에는 소개할 저장소가 없습니다.');
  return sections.map((section) =>
    h('section', { class: 'group' },
      h('h3', { class: 'group-title', text: section.label }),
      h('ol', { class: 'plain-list' }, section.items.map((repo, index) => h('li', {}, repoArticle(repo, index + 1)))),
    ),
  );
}

function monthPicker(weeks, selected) {
  const months = [...new Set(weeks.map((week) => week.slice(0, 7)))];
  const years = [...new Set(months.map((month) => month.slice(0, 4)))];
  const year = selected?.slice(0, 4) ?? years.at(-1) ?? FIRST_WEEK.slice(0, 4);
  const yearLink = (step, arrow) => {
    const target = years[years.indexOf(year) + step];
    if (!target) return null;
    const month = months.filter((key) => key.startsWith(target)).at(-1);
    return h('a', { href: `#/trends/${month}`, 'aria-label': `${target}년 보기` }, icon(arrow));
  };
  return h(
    'nav', { class: 'archive-nav', 'aria-label': '트렌드 월별 모아보기' },
    h('div', { class: 'archive-top' },
      h('h2', { text: '주간 트렌드' }),
      h('div', { class: 'archive-year' }, yearLink(-1, 'left'), `${year}년`, yearLink(1, 'right')),
      h('a', { class: 'latest-week', href: '#/trends', 'aria-current': !selected ? 'page' : null, text: '최신호' }),
    ),
    h('div', { class: 'months' }, Array.from({ length: 12 }, (_, index) => {
      const text = `${index + 1}월`;
      const key = `${year}-${String(index + 1).padStart(2, '0')}`;
      return months.includes(key)
        ? h('a', { href: `#/trends/${key}`, text, 'aria-current': selected === key ? 'page' : null })
        : h('span', { text, 'aria-disabled': true });
    })),
  );
}

function periodLabel(week) {
  const { start, last } = trendPeriod(week);
  return `${shortDate(start)} ~ ${shortDate(last)} 공개`;
}

// 월을 열었을 때만 그달의 주간 파일을 받는다. 요청이 늦게 끝나도 다른 달의 화면은 건드리지 않는다.
function archivedWeek(week, current) {
  const row = h('li');
  async function load() {
    row.replaceChildren(h('p', { class: 'empty', role: 'status', text: `${shortDate(week)} 트렌드를 불러오는 중입니다.` }));
    try {
      const issue = week === current.week ? current : (await fetchJson(`./data/trends/${week}.json`)).data;
      if (issue.week !== week || !Array.isArray(issue.sections)) throw new Error('주간 트렌드의 날짜나 목록이 맞지 않습니다.');
      const names = issue.sections.flatMap((section) => section.items.map((item) => item.name.split('/').at(-1)));
      row.replaceChildren(
        h('details', { class: 'week' },
          h('summary', {},
            h('span', { class: 'week-title' }, `${weekNumber(week)}주차`, h('time', { datetime: week, text: shortDate(week) })),
            h('span', { class: 'week-names', text: names.join(' · ') || '선정된 저장소 없음' }),
            icon('right'),
          ),
          h('p', { class: 'lede', text: periodLabel(week) }),
          trendSections(issue.sections),
        ),
      );
    } catch {
      row.replaceChildren(h('p', { class: 'empty' }, `${shortDate(week)} 트렌드를 불러오지 못했습니다. `,
        h('button', { type: 'button', class: 'text-button', onclick: load }, '다시 시도')));
    }
  }
  load();
  return row;
}

function trendsView(month) {
  const { latest } = state;
  const { trends } = latest;
  const weeks = Array.isArray(trends.weeks) ? [...new Set(trends.weeks.filter(isIssueDate))].sort() : [];
  const picker = monthPicker(weeks, month);
  if (month) {
    const issues = weeks.filter((week) => week.startsWith(month));
    const [year, number] = month.split('-');
    return h('section', { class: 'view' }, picker,
      h('h3', { class: 'group-title archive-title', text: `${year}년 ${Number(number)}월 모아보기 · ${issues.length}주` }),
      issues.length
        ? h('ol', { class: 'plain-list' }, issues.map((week) => archivedWeek(week, trends)))
        : emptyNote('아직 이달에 발행한 트렌드가 없습니다.'),
    );
  }
  // 전환일 전의 일간 판도 읽을 수 있지만 주간 보관 기록에는 넣지 않는다.
  const weekly = isIssueDate(trends.week);
  const heading = weekly
    ? `${shortDate(trends.week)} · ${weekNumber(trends.week)}주차`
    : `${shortDate(trends.date ?? latest.date)} 트렌드`;
  const schedule = weekly
    ? `${periodLabel(trends.week)} · 매주 금요일 업데이트`
    : '2027년 1월 1일부터 매주 금요일에 새 목록을 발행합니다. 지난 목록은 위에서 월별로 볼 수 있습니다.';
  return h('section', { class: 'view' }, picker,
    h('div', { class: 'issue-intro' },
      h('h3', { text: heading }),
      h('p', { text: schedule }),
    ),
    trends.week !== fridayOf(latest.date) && latest.date >= FIRST_WEEK &&
      h('p', { class: 'lede', text: '이번 주 목록을 아직 받지 못해 지난 트렌드를 보여 드립니다.' }),
    trendSections(trends.sections),
    h('p', { class: 'info-note', text: 'GitHub에서 공개 후 하루 평균 별 수가 빠르게 늘어난 순으로 골랐습니다. 별 수는 발행 당시 기준입니다.' }),
    infoPanel(latest),
  );
}

// ---------------------------------------------------------------- 퀴즈

let quizCount = 0;

function quizBlock(quiz) {
  quizCount += 1;
  const resultId = `quiz-result-${quizCount}`;
  const result = h('p', { class: 'quiz-result', id: resultId, role: 'status' });
  // 답을 고르면 초점이 이 단추로 옮겨 온다. 그때 결과 글도 함께 읽히도록 설명으로 이어 둔다.
  const retry = h('button', { type: 'button', class: 'text-button', hidden: true, 'aria-describedby': resultId, onclick: reset }, '다시 풀기');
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

// ---------------------------------------------------------------- 학습: 기초 용어, 오늘의 개념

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

function conceptDetail(concept) {
  return [
    (concept.body ?? []).map((paragraph) => h('p', { class: 'body', text: paragraph })),
    concept.analogy && h('p', { class: 'callout' }, labeled('비유', concept.analogy)),
    concept.quiz && h('div', { class: 'quiz-wrap' }, h('p', { class: 'kicker', text: '확인 문제' }), quizBlock(concept.quiz)),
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

/** 눌러서 펴 보는 개념 한 줄. 지난 개념 목록과 검색 결과에서 쓴다. */
function conceptItem(concept) {
  return h(
    'details',
    { class: 'past' },
    h(
      'summary',
      {},
      h('span', { class: 'past-term', text: concept.term }),
      concept.date && h('span', { class: 'past-date', text: shortDate(concept.date) }),
      h('span', { class: 'past-line', text: concept.oneLine }),
    ),
    h('div', { class: 'past-body' }, conceptDetail(concept)),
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
    h('ul', { class: 'plain-list' }, past.map((concept) => h('li', {}, conceptItem(concept)))),
  );
}

// 오늘의 개념은 받아 온 판에 들어 있다. 판을 받는 중이거나 받지 못했을 때 그 자리에 놓는 안내.
function conceptPending() {
  if (state.loading) return h('p', { class: 'empty', role: 'status', text: '오늘의 개념을 불러오는 중입니다.' });
  return h(
    'div',
    { class: 'empty' },
    h('p', { text: '오늘의 개념을 불러오지 못했습니다. 위의 기초 용어는 인터넷 없이도 볼 수 있습니다.' }),
    h('button', { type: 'button', class: 'text-button', onclick: reload }, '다시 시도'),
  );
}

function chapterList(level) {
  const { chapters } = level;
  const chapterNumber = (chapter) => chapters.indexOf(chapter) + 1;
  const progress = studyProgress(chapters, state.done);
  const nextLevel = LEVELS[LEVELS.indexOf(level) + 1];
  const doneSet = new Set(state.done);
  const groups = [];
  for (const chapter of chapters) {
    const last = groups.at(-1);
    if (last && last.part === chapter.part) last.chapters.push(chapter);
    else groups.push({ part: chapter.part, chapters: [chapter] });
  }

  return h(
    'section',
    { class: 'group' },
    h('h3', { class: 'group-title', text: `${level.name} 과정` }),
    h(
      'div',
      { class: 'progress' },
      h('progress', { max: progress.total, value: progress.done, 'aria-label': `${level.name} 과정 진도` }),
      h('span', { text: `${progress.total}장 중 ${progress.done}장 읽음` }),
    ),
    progress.next &&
      h(
        'a',
        { class: 'row-link is-primary', href: `#/study/${progress.next.id}` },
        h(
          'span',
          {},
          labeled(progress.done === 0 ? '시작하기' : '이어서 읽기', `${chapterNumber(progress.next)}. ${progress.next.title}`),
        ),
        icon('right'),
      ),
    !progress.next && nextLevel &&
      h('a', { class: 'row-link is-primary', href: courseLink(nextLevel) }, '다음 단계 · ' + nextLevel.name + ' 과정', icon('right')),
    !progress.next && !nextLevel && h('p', { class: 'lede', text: '고급 과정을 모두 읽었습니다.' }),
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
              h('span', { class: 'chapter-num', 'aria-hidden': 'true', text: String(chapterNumber(chapter)) }),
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

function studyView(sub, levelId) {
  const switcher = segments(
    '학습 종류',
    [
      ['#/study', '오늘의 학습'],
      ['#/study/course', '단계별 과정'],
    ],
    sub === 'course' ? '#/study/course' : '#/study',
  );

  if (sub === 'course') {
    // 단계 선택은 자유롭게, 기본 주소로 들어오면 아직 읽지 않은 첫 단계에서 이어 본다.
    const level = LEVELS.find((item) => item.id === levelId)
      ?? LEVELS.find((item) => studyProgress(item.chapters, state.done).next)
      ?? LEVELS.at(-1);
    const levels = segments('학습 단계', LEVELS.map((item) => [courseLink(item), item.name]), courseLink(level));
    return h('section', { class: 'view' }, h('h2', { class: 'sr-only', text: '단계별 과정' }), switcher, levels, chapterList(level));
  }

  // 저장된 판의 날짜에 관계없이 한국 날짜를 기준으로 매일 바꾼다.
  const basics = pickBasics(BASIC_DAYS, todayInKorea());
  // 한 바퀴의 마지막 날에는 남은 것만 나온다. "하루 3개씩"이라고만 적으면 빠진 것처럼 보이므로 그날은 알려 준다.
  const leftover = basics.terms.length < BASICS_PER_DAY ? ` 오늘은 마지막 날이라 남은 ${basics.terms.length}개만 나옵니다.` : '';
  return h(
    'section',
    { class: 'view' },
    h('h2', { class: 'sr-only', text: '학습: 오늘의 학습' }),
    switcher,
    h('p', { class: 'theme' }, labeled('오늘의 주제', basics.themes.join(' · '))),
    h('p', {
      class: 'theme-note',
      text: `기초 용어를 하루 ${BASICS_PER_DAY}개씩 차례로 봅니다. ${BASIC_DAYS.length}일 가운데 ${BASIC_DAYS.indexOf(basics) + 1}일째이고, 끝까지 가면 처음부터 다시 봅니다.${leftover}`,
    }),
    h(
      'section',
      { class: 'group' },
      h('h3', { class: 'group-title', text: `AI 기초 용어 ${basics.terms.length}` }),
      h('ol', { class: 'plain-list' }, basics.terms.map((term) => h('li', {}, termCard(term)))),
    ),
    state.latest ? todayConcept(state.latest.concept) : conceptPending(),
    pastConcepts(),
  );
}

function chapterView(id) {
  const index = CHAPTERS.findIndex((chapter) => chapter.id === id);
  const chapter = CHAPTERS[index];
  const level = chapterLevel(chapter);
  const back = h('a', { class: 'back-link', href: level ? courseLink(level) : '#/study/course' }, icon('left'), level ? level.name + ' 과정' : '단계별 과정');
  if (index === -1) {
    return h('section', { class: 'view' }, back, h('div', { class: 'notice' }, h('h2', { text: '없는 장입니다' }), h('p', { text: '목록으로 돌아가 다시 골라 주세요.' })));
  }
  const number = level.chapters.indexOf(chapter) + 1;
  const next = CHAPTERS[index + 1];
  const nextLevel = chapterLevel(next);

  const doneButton = h('button', { type: 'button', class: 'button done-button' });
  const paintDone = () => {
    const isDone = state.done.includes(chapter.id);
    doneButton.setAttribute('aria-pressed', String(isDone));
    doneButton.replaceChildren(icon('check'), isDone ? '읽음으로 표시했습니다' : '다 읽었어요');
  };
  doneButton.addEventListener('click', () => {
    state.done = toggleDone(storage, chapter.id, state.done);
    paintDone();
  });
  paintDone();

  return h(
    'article',
    { class: 'view chapter' },
    back,
    h('p', { class: 'kicker', text: `${level.name} ${number}장 · ${chapter.part} · 읽는 데 ${chapter.minutes}분` }),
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
        ? h('a', { class: 'row-link', href: `#/study/${next.id}` }, h('span', {}, labeled(nextLevel === level ? '다음 장' : `다음 단계 · ${nextLevel.name}`, next.title)), icon('right'))
        : h('a', { class: 'row-link', href: courseLink(level) }, h('span', {}, labeled('마지막 장입니다', '목록으로 돌아가기')), icon('right')),
    ),
  );
}

// ---------------------------------------------------------------- 검색

function resultLink(entry) {
  // 번역되지 않은 제목·설명에는 그 언어를 적어 둔다(화면 낭독기가 맞는 발음으로 읽게)
  const title = h('span', { class: 'result-title', lang: entry.lang, text: entry.title });
  const sub = entry.sub && h('span', { class: 'result-sub', lang: entry.subLang, text: entry.sub });
  if (entry.href) return h('a', { class: 'result', href: entry.href }, h('span', { class: 'result-text' }, title, sub), icon('right'));
  return h(
    'a',
    { class: 'result', href: entry.url, target: '_blank', rel: 'noopener noreferrer' },
    h('span', { class: 'result-text' }, title, sub),
    icon('external'),
    newTabNote(),
  );
}

/** 검색 결과 한 묶음의 목록. 용어와 개념은 내용을 바로 보여 주고, 나머지는 그 화면이나 원문으로 가는 링크다. */
function resultList(group) {
  const show = { term: (entry) => termCard(entry.item), concept: (entry) => conceptItem(entry.item) }[group.kind];
  const inline = group.kind === 'term';
  return h(inline ? 'ol' : 'ul', { class: 'plain-list' }, group.items.map((entry) => h('li', {}, show ? show(entry) : resultLink(entry))));
}

function searchView(query) {
  if (!query) {
    return h(
      'section',
      { class: 'view' },
      h('h2', { class: 'view-heading', text: '검색' }),
      h('p', { class: 'lede', text: '위 검색창에 궁금한 말을 넣어 보세요. 기초 용어, 오늘의 개념과 지난 개념, 단계별 과정, 오늘의 뉴스, 주간 트렌드에서 찾습니다.' }),
      h('p', { class: 'chips' }, ['GUI', 'CLI', 'API', 'MCP', '토큰', '에이전트'].map((word) => h('a', { class: 'chip', href: searchHash(word), text: word }))),
    );
  }

  const { groups, suggestions, total, tooShort } = search(state.index, query);
  const shown = groups.reduce((sum, group) => sum + group.items.length, 0);
  let summary = `앱 안에서 ${total}건을 찾았습니다.`;
  if (tooShort) summary = '영문과 숫자는 두 글자 이상 넣어 주세요.';
  else if (total === 0) summary = '앱 안에는 맞는 내용이 없습니다. 아래 링크로 밖에서 찾아볼 수 있습니다.';
  else if (shown < total) summary += ' 건수가 많은 종류는 잘 맞는 것부터 일부만 보여 줍니다.';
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
        h('h3', { class: 'group-title', text: group.total > group.items.length ? `${group.label} · ${group.total}건 중 ${group.items.length}건` : group.label }),
        resultList(group),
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
      h('p', { class: 'info-note', text: '유튜브는 한국어 검색어를 더해 국내 영상 위주로 찾습니다. 다른 언어의 영상도 나올 수 있습니다.' }),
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
    ['트렌드', '지난 한 주에 공개된 AI 프로젝트와 도구를 금요일마다 소개합니다. 지난 주간 목록은 월별로 모아 봅니다.'],
    ['학습', `기초 용어 하루 최대 ${BASICS_PER_DAY}개, 오늘의 개념과 퀴즈, 기초부터 고급까지 ${CHAPTERS.length}장의 단계별 과정`],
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
      h('p', { class: 'body', text: '뉴스와 오늘의 개념은 매일 아침, 트렌드는 매주 금요일에 갱신합니다.' }),
    ),
    state.latest && infoPanel(state.latest),
    h('p', { class: 'info-note' }, '아이콘은 Lucide의 것을 씁니다. ', h('a', { href: './licenses/lucide.txt', target: '_blank', rel: 'noopener noreferrer', text: '라이선스 보기' })),
  );
}

// ---------------------------------------------------------------- 화면 전환

const scrollMemory = new Map();
let currentKey = null;
let renderedDay = null; // 화면을 마지막으로 그린 날(한국 날짜). 날이 바뀌면 오늘의 학습을 다시 그린다
// 화면을 새로 읽기 전에 보던 화면과 자리({ key, y }). 같은 화면이 다 그려지면 그 자리로 돌아가고 잊는다.
let resume = takeResume(session);

const routeKey = (route) => [route.tab, route.sub, route.level, route.chapter, route.query].filter(Boolean).join('/');
const isStudyHome = (route) => route.tab === 'study' && !route.sub && !route.chapter;

// 단계별 과정과 각 장은 오프라인에서도 열리고 새 판을 받아도 다시 그리지 않는다.
function buildView(route) {
  switch (screenFor(route, { loading: state.loading, hasEdition: Boolean(state.latest) })) {
    case 'about':
      return aboutView();
    case 'search':
      return searchView(route.query);
    case 'chapter':
      return chapterView(route.chapter);
    case 'study':
      return studyView(route.sub, route.level);
    case 'loading':
      return skeleton();
    case 'error':
      return errorNotice();
    case 'trends':
      return trendsView(route.sub);
    default:
      return newsView(route.tab);
  }
}

function titleFor(route) {
  if (route.chapter) return CHAPTERS.find((chapter) => chapter.id === route.chapter)?.title ?? TAB_TITLES.study;
  if (route.tab === 'search' && route.query) return `${route.query} 검색`;
  return TAB_TITLES[route.tab];
}

function render() {
  const route = parseRoute(window.location.hash);
  const key = routeKey(route);
  const sameRoute = key === currentKey;
  const scrollY = window.scrollY;
  if (currentKey !== null && !sameRoute) scrollMemory.set(currentKey, scrollY);
  if (resume && resume.key !== key) resume = null; // 새로 읽기 전과 다른 화면이다

  editionWaiting = false; // 지금 그리는 것이 받아 둔 가장 새 판이다
  renderHeader();
  main.replaceChildren(buildView(route));
  for (const link of tabLinks) {
    if (link.dataset.tab === route.tab) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  document.title = `${titleFor(route)} · AIIA`;
  // 검색창의 글자를 주소와 맞춘다. 사용자가 입력하고 있으면 건드리지 않는다: 같은 화면을 다시 그리는 중이거나,
  // 화면 코드가 뜨기도 전에(검색창은 HTML에 이미 있다) 무언가를 적어 둔 첫 그리기일 때.
  const typing = document.activeElement === searchInput && (sameRoute || (currentKey === null && searchInput.value !== ''));
  if (!typing) searchInput.value = route.tab === 'search' ? route.query : '';

  if (resume) {
    // 새로 읽기 전에 보던 자리로 돌아간다. 판을 기다리는 화면은 아직 짧으므로, 판을 받아 다 그릴 때까지 기억해 둔다.
    window.scrollTo(0, resume.y);
    if (!state.loading || !showsEdition(route)) resume = null;
  } else if (sameRoute) {
    window.scrollTo(0, scrollY);
  } else {
    // 목록 화면은 보던 위치로 돌아가고, 장과 검색 결과는 항상 처음부터 본다.
    const fromTop = Boolean(route.chapter) || route.tab === 'search';
    window.scrollTo(0, fromTop ? 0 : (scrollMemory.get(key) ?? 0));
    if (currentKey !== null && document.activeElement !== searchInput) main.focus({ preventScroll: true });
  }
  currentKey = key;
  renderedDay = todayInKorea();
}

/**
 * 판을 새로 받은 뒤 화면을 고친다. 판과 무관한 화면(단계별 과정, 각 장)은 머리글만 고치고 그대로 둔다:
 * 다시 그리면 풀고 있던 퀴즈가 지워진다.
 */
function renderAfterLoad() {
  if (showsEdition(parseRoute(window.location.hash))) render();
  else renderHeader();
}

// "다시 시도" 단추. 받는 동안 다른 화면(예: 읽던 장)으로 옮겨 갔을 수 있으므로, 끝난 뒤에는 판을 보여 주는 화면만 다시 그린다.
async function reload() {
  state.loading = !state.latest;
  render();
  await loadData();
  renderAfterLoad();
}

// 받아 온 새 판을 그린다. 다른 판의 "같은 자리"는 뜻이 없으므로 처음부터 보여 준다.
// 판과 무관한 화면(단계별 과정, 각 장)은 머리글만 고치고 자리도 그대로 둔다.
function drawNewEdition() {
  editionWaiting = false;
  renderAfterLoad();
  if (!showsEdition(parseRoute(window.location.hash))) return;
  window.scrollTo(0, 0);
  rememberPlace(); // 앱이 가려진 동안 그렸다면, 가려질 때 적어 둔 자리는 옛 판의 것이다
}

// 새 판이 있는지 받아 보고, 판이 바뀌었으면 바로 화면에 반영한다(반영했으면 true). 앱으로 막 돌아왔을 때 쓴다.
async function refresh() {
  const before = state.latest?.generatedAt;
  await loadData();
  if (state.latest?.generatedAt === before) return false;
  drawNewEdition();
  return true;
}

// 읽는 사람을 건드리지 않고 새 판 반영하기.
//
// 다시 받아 보기(시간표, 연결이 돌아옴)는 사용자가 읽고 있는 도중에 끝난다. 아래로 내려가 읽는 중에 목록을 통째로
// 바꾸면 보던 기사가 사라지고, 누르려던 자리에 다른 기사가 온다. 그래서 맨 위 줄(업데이트 시각)이 보이는 동안에만
// 바로 바꾸고(무엇이 바뀌었는지 눈에 보인다), 아니면 받아 두기만 했다가 맨 위로 돌아오거나 다른 화면으로 가거나
// 앱이 가려질 때 그린다.
let editionWaiting = false; // 새 판을 받아 두었지만 아직 그리지 않았다

const topInView = () => statusEl.getBoundingClientRect().bottom > 0;

async function refreshQuietly() {
  const before = state.latest?.generatedAt;
  await loadData();
  if (state.latest?.generatedAt === before) {
    renderHeader(); // 판은 그대로여도 맨 위 줄의 "저장해 둔 판" 표시는 바뀌었을 수 있다
    return;
  }
  const reading = showsEdition(parseRoute(window.location.hash)) && document.visibilityState === 'visible' && !topInView();
  if (reading) editionWaiting = true;
  else drawNewEdition();
}

/** 받아 두기만 한 새 판이 있으면 그린다. */
function showWaitingEdition() {
  if (editionWaiting) drawNewEdition();
}

// 지금 보고 있는 화면과 자리를 적어 둔다. 화면을 새로 읽으면(새 버전 반영, 브라우저가 가려 둔 탭을 되살릴 때) 여기로 돌아온다.
// 판을 기다리느라 아직 되돌리지 못한 자리(resume)가 있으면 그것을 다시 적는다. 그때의 화면은 짧은 자리 표시뿐이라
// 지금 위치를 적으면 맨 위가 되어 버린다.
function rememberPlace() {
  if (currentKey === null) return;
  saveResume(session, currentKey, resume?.key === currentKey ? resume.y : window.scrollY);
}

// ---------------------------------------------------------------- 새 버전 반영 (서비스 워커)
//
// 앱 파일은 서비스 워커가 저장해 둔 "한 벌"에서 열린다(sw.js). 새 배포가 있으면 브라우저가 뒤에서 새 한 벌을 받아 두고,
// 다 뜬 이 화면이 새 워커에게 "이제 맡아도 된다"고 알린다(아래 startWorker). 워커가 바뀌어도 이미 열려 있는 화면은
// 옛 파일 그대로이므로, 화면을 한 번 새로 읽어 새 한 벌로 넘어간다. 읽고 있던 사람을 방해하지 않도록,
// 이미 무언가를 누른 뒤라면 앱이 가려질 때(다른 앱·탭으로 갈 때)로 미룬다. 보던 자리는 적어 두었다가 되돌린다.
//
// 아래 듣는 귀들은 판을 받기(loadData) 전에 달아 둔다. 판을 받는 몇 초 사이에 워커가 바뀌거나 사용자가 화면을
// 누르는 것도 놓치지 않기 위해서다.
const workers = 'serviceWorker' in navigator ? navigator.serviceWorker : null;
let controlled = Boolean(workers?.controller); // 처음 방문이면 false: 지금 화면이 방금 받은 최신이다
let touched = false;
let newVersionReady = false;

for (const type of ['pointerdown', 'keydown', 'wheel']) {
  window.addEventListener(
    type,
    () => {
      touched = true;
      resume = null; // 사용자가 직접 움직이기 시작했으면 예전 자리로 끌고 가지 않는다
    },
    { once: true, passive: true },
  );
}

function reloadApp() {
  rememberPlace();
  markReloaded(session, Date.now());
  window.location.reload();
}

workers?.addEventListener('controllerchange', () => {
  if (!controlled) {
    controlled = true; // 처음 설치된 워커가 이 화면을 맡았을 뿐이다. 새로 읽을 것이 없다
    return;
  }
  newVersionReady = true;
  // 아직 아무것도 누르지 않았거나 화면이 가려져 있으면 바로 새로 읽는다. 방금 스스로 새로 읽은 직후라면
  // (무언가 잘못되어 되풀이되는 경우) 다음 기회로 미룬다.
  const unnoticed = !touched || document.visibilityState === 'hidden';
  if (unnoticed && !reloadedRecently(session, Date.now(), RELOAD_GAP)) reloadApp();
});

async function startWorker() {
  if (!workers) return;
  try {
    // 워커가 이미 일하고 있는데도 이 화면을 맡고 있지 않다면(강력 새로고침으로 연 화면), 처음 방문이 아니다.
    // 다음에 워커가 이 화면을 맡는 것은 새 버전이 자리를 잡았다는 뜻이므로, 그때는 새로 읽어야 한다.
    const existing = await workers.getRegistration();
    if (existing?.active?.state === 'activated' && !workers.controller) controlled = true;

    const registration = await workers.register('./sw.js');
    // 설치를 마치고 기다리는 워커에게 자리를 잡아도 된다고 알린다. 이 화면은 이미 다 떴으므로(모듈을 모두 받았다)
    // 지금 워커가 바뀌어도 옛 파일과 새 파일이 섞이지 않는다.
    const promote = (worker) => {
      if (!worker) return;
      const tell = () => {
        if (worker.state === 'installed') worker.postMessage('skipWaiting');
      };
      worker.addEventListener('statechange', tell);
      tell();
    };
    promote(registration.waiting);
    promote(registration.installing);
    registration.addEventListener('updatefound', () => promote(registration.installing));
  } catch (error) {
    console.warn('오프라인 저장 기능을 켜지 못했습니다:', error);
  }
}

// ---------------------------------------------------------------- 듣는 귀

window.addEventListener('hashchange', render);
window.addEventListener('online', async () => {
  // 연결이 돌아왔다. 새 판을 받지 못한 채였다면(저장해 둔 판, 오류 화면) 기다리지 않고 지금 다시 받아 본다.
  if (state.unconfirmed || !state.latest) {
    retry.reset();
    await refreshQuietly();
    return;
  }
  renderHeader();
});
window.addEventListener('offline', renderHeader);
// 받아 두기만 한 새 판은 맨 위 줄이 다시 보일 때 그린다.
window.addEventListener(
  'scroll',
  () => {
    if (editionWaiting && topInView()) showWaitingEdition();
  },
  { passive: true },
);
window.addEventListener('pagehide', rememberPlace);

document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') {
    // 앱이 가려진다. 받아 두기만 한 새 판이 있으면 지금 그린다: 돌아오면 새 판의 처음부터 보인다.
    showWaitingEdition();
    // 휴대폰은 가려 둔 앱을 말없이 닫기도 하므로 보던 자리를 지금 적어 둔다.
    rememberPlace();
    if (newVersionReady) reloadApp();
    return;
  }
  if (newVersionReady) {
    reloadApp(); // 가려질 때 새로 읽지 못한 경우
    return;
  }
  showWaitingEdition(); // 가려질 때 그리지 못한 경우
  // 앱을 닫지 않고 며칠씩 쓰는 경우에도 새 배포를 알아채도록, 돌아올 때마다 확인을 부탁한다.
  workers?.getRegistration().then((registration) => registration?.update()).catch(() => {});

  // 한참 지나 돌아왔으면 새 판을 받아 온다. 지난번에 새 판을 받지 못했으면(저장해 둔 판을 보여 주는 중) 기다리지 않고
  // 바로 다시 받는다. 날이 바뀌었으면 오늘의 학습도 다음 하루치로 넘어간다.
  const dayChanged = renderedDay !== todayInKorea();
  if (state.unconfirmed || !state.latest || Date.now() - state.loadedAt >= RELOAD_AFTER) {
    retry.reset();
    if (await refresh()) return;
  }
  if (dayChanged && isStudyHome(parseRoute(window.location.hash))) render();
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
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // 새 탭·새 창으로 열기
    const route = parseRoute(window.location.hash);
    if (!route.chapter && !route.sub && route.tab === link.dataset.tab) {
      // 이미 이 탭이다. 주소를 바꾸면(예: 주소 없이 연 첫 화면 → #/kr) 화면을 다시 그리면서 올라가던 것이 멈추므로,
      // 이동은 막고 맨 위로만 올린다.
      event.preventDefault();
      window.scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
  });
}
searchForm.querySelector('button').prepend(icon('search'));

// 보던 위치는 이 앱이 화면마다 기억했다가 되돌린다. 브라우저가 따로 되돌리면 둘이 엇갈린다.
if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

// ---------------------------------------------------------------- 시작

render();
try {
  await loadData();
  renderAfterLoad();
} finally {
  // 판을 받다가 무슨 일이 생겨도 워커는 등록한다(오프라인 저장, 다음 배포로 넘어가는 길).
  startWorker();
}

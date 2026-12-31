// 화면 코드(app/src/main.js)를 가짜 화면에서 실제로 돌려 본다. 보는 것은 "판을 받는 흐름"뿐이다:
// 새 판을 받지 못했을 때 다시 받아 보기, 연결이 돌아왔을 때, 앱으로 돌아왔을 때, 읽는 중에는 목록을 바꾸지 않기.
// 화면이 어떻게 보이는지는 브라우저에서 확인한다. 여기서는 요청 횟수, 걸어 둔 시간표, 맨 위 줄, 그려진 목록이 어느 판인지를 본다.
// 맨 끝에서는 오늘의 학습에 하루 분량(AI 용어 5개)만 그려지는지도 본다.
//
// main.js는 불러오는 순간 화면을 그리기 시작하므로, 경우마다 가짜 화면을 새로 만들고 main.js를 새로 불러온다.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BASIC_SETS } from '../app/src/basics.js';

const MAIN = new URL('../app/src/main.js', import.meta.url).href;
const realNow = Date.now;
const MINUTE = 60 * 1000;

// ---------------------------------------------------------------- 시험용 판

function edition(date, generatedAt, word) {
  const item = (id, title) => ({
    id,
    title,
    titleKo: title,
    summaryKo: '요약입니다.',
    whyKo: null,
    tag: null,
    snippet: '',
    url: `https://news.test/${id}`,
    source: '시험 매체',
    lang: 'ko',
    publishedAt: generatedAt,
    by: 'gpt-test',
  });
  return {
    schema: 1,
    date,
    generatedAt,
    briefing: null,
    news: [item('n1', `${word} 해외 기사`)],
    newsKr: { briefing: null, items: [item('k1', `${word} 국내 기사`)] },
    trends: { sections: [] },
    concept: {
      term: `${word} 개념`,
      oneLine: '한 줄 설명.',
      body: ['본문.'],
      analogy: '비유.',
      chapter: 'ch1', // 예전 판의 필드가 남아 있어도 관련 장은 그리지 않는다
      quiz: { q: '문제?', choices: ['가', '나'], answer: 0, why: '풀이.' },
      date,
      by: 'gpt-test',
    },
    meta: { models: { openai: 'gpt-test', anthropic: null }, sources: { ok: [], failed: [] }, warnings: [] },
  };
}
const OLD = edition('2026-12-24', '2026-12-24T14:33:00.000Z', '어제');
const NEW = edition('2026-12-25', '2026-12-24T20:52:00.000Z', '오늘');
const SAVED_LABEL = '저장해 둔 판';

// ---------------------------------------------------------------- 가짜 화면

class El {
  constructor(tag) {
    this.tag = tag;
    this.children = [];
    this.attrs = {};
    this.dataset = {};
    this.listeners = {};
    this.className = '';
    this.textContent = '';
    this.value = '';
    this.draws = 0;
    this.classList = { add() {}, remove() {}, toggle() {}, contains: () => false };
  }
  setAttribute(key, value) {
    this.attrs[key] = value;
  }
  removeAttribute(key) {
    delete this.attrs[key];
  }
  addEventListener(type, listener) {
    (this.listeners[type] ??= []).push(listener);
  }
  append(...kids) {
    this.children.push(...kids);
  }
  prepend(...kids) {
    this.children.unshift(...kids);
  }
  replaceChildren(...kids) {
    this.children = kids;
    this.draws += 1;
  }
  querySelector() {
    return new El('x');
  }
  querySelectorAll() {
    return [];
  }
  getBoundingClientRect() {
    return { top: 0, bottom: 0 };
  }
  focus() {}
  blur() {}
  remove() {}
  /** 이 요소 아래에 그려진 글자 전부 */
  get text() {
    return [this.textContent, ...this.children.map((kid) => (typeof kid === 'string' ? kid : kid.text))].join(' ');
  }
}

function memoryStorage() {
  const data = new Map();
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: (key) => data.delete(key),
  };
}

const turn = () => new Promise((resolve) => setImmediate(resolve));
async function settle() {
  for (let i = 0; i < 20; i += 1) await turn();
}

let cases = 0;

/**
 * 앱을 연다. plan은 latest.json 요청에 차례로 내줄 답이다:
 *   { fresh: 판 }   네트워크에서 받은 새 판
 *   { saved: 판 }   서비스 워커가 저장해 둔 판으로 답함(새 판을 받지 못했다는 표시가 붙는다)
 *   { status: 503 } 서버 오류
 *   { fail: true }  연결 실패
 *   gate: 약속     이 약속이 끝날 때까지 답을 미룬다(받는 중인 상태를 만든다)
 * plan이 바닥나면 연결 실패로 답한다.
 * now는 앱을 여는 시각이다.
 */
async function open(t, plan, { hash = '#/kr', now = '2026-12-25T05:00:00.000Z', archive = {}, study = {}, concepts = [] } = {}) {
  cases += 1;
  const timers = new Map();
  let nextTimer = 1;
  const elements = new Map();
  const listeners = { document: {}, window: {} };
  const el = (id) => {
    if (!elements.has(id)) elements.set(id, Object.assign(new El('div'), { id }));
    return elements.get(id);
  };

  const world = {
    now: Date.parse(now),
    scrollY: 0,
    requests: 0, // latest.json을 요청한 횟수
    weeklyRequests: [],
    studyRequests: [],
    conceptRequests: 0,
    plan: [...plan],
    status: () => el('status').textContent,
    editionLabel: () => el('edition').textContent,
    screen: () => el('main').text,
    draws: () => el('main').draws,
    /** 걸려 있는 일들이 기다리는 시간 */
    waiting: () => [...timers.values()].map((timer) => timer.ms),
    /** 걸려 있는 일을 실행한다(그 시간이 지났다) */
    async fire() {
      const [[id, timer]] = [...timers];
      timers.delete(id);
      timer.task();
      await settle();
    },
    async emit(target, type) {
      for (const listener of listeners[target][type] ?? []) listener({});
      await settle();
    },
    online: () => world.emit('window', 'online'),
    async show() {
      globalThis.document.visibilityState = 'visible';
      await world.emit('document', 'visibilitychange');
    },
    async hide() {
      globalThis.document.visibilityState = 'hidden';
      await world.emit('document', 'visibilitychange');
    },
    async scroll(y) {
      world.scrollY = y;
      await world.emit('window', 'scroll');
    },
    async go(nextHash) {
      globalThis.window.location.hash = nextHash;
      await world.emit('window', 'hashchange');
    },
  };

  // 맨 위 줄(업데이트 시각)은 문서의 위쪽 40~60px에 있다: 그보다 더 내려가면 화면에서 보이지 않는다
  el('status').getBoundingClientRect = () => ({ top: 40 - world.scrollY, bottom: 60 - world.scrollY });

  globalThis.document = {
    visibilityState: 'visible',
    activeElement: null,
    title: '',
    getElementById: el,
    querySelectorAll: () => [],
    createElement: (tag) => new El(tag),
    createElementNS: (ns, tag) => new El(tag),
    addEventListener: (type, listener) => (listeners.document[type] ??= []).push(listener),
  };
  globalThis.window = {
    localStorage: memoryStorage(),
    sessionStorage: memoryStorage(),
    location: { hash, reload() {} },
    history: {},
    get scrollY() {
      return world.scrollY;
    },
    scrollTo(x, y) {
      world.scrollY = typeof x === 'object' ? (x.top ?? 0) : y;
    },
    matchMedia: () => ({ matches: false }),
    addEventListener: (type, listener) => (listeners.window[type] ??= []).push(listener),
    setTimeout(task, ms) {
      const id = nextTimer;
      nextTimer += 1;
      timers.set(id, { task, ms });
      return id;
    },
    clearTimeout: (id) => timers.delete(id),
  };
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
  Date.now = () => world.now;
  t.after(() => {
    Date.now = realNow;
  });

  globalThis.fetch = async (input) => {
    if (String(input).includes('concepts.json')) {
      world.conceptRequests += 1;
      return new Response(JSON.stringify(concepts));
    }
    if (String(input).includes('data/study/')) {
      const month = input.split('/').at(-1).slice(0, -5);
      world.studyRequests.push(month);
      const content = await study[month];
      return content ? new Response(JSON.stringify(content)) : new Response('', { status: 404 });
    }
    if (String(input).includes('data/trends/')) {
      const week = input.split('/').at(-1).slice(0, -5);
      world.weeklyRequests.push(week);
      if (!archive[week]) return new Response('', { status: 404 });
      return new Response(JSON.stringify(archive[week]));
    }
    world.requests += 1;
    const step = world.plan.shift() ?? { fail: true };
    if (step.gate) await step.gate;
    if (step.fail) throw new TypeError('Failed to fetch');
    if (step.status) return new Response('unavailable', { status: step.status });
    const marked = step.saved ? { 'X-AIIA-Saved': '1' } : {};
    return new Response(JSON.stringify(step.fresh ?? step.saved), { status: 200, headers: marked });
  };

  // 받는 중인 채로 시작하는 경우도 있으므로 끝나기를 기다리지 않는다. 불러오다 난 오류는 테스트 실패로 드러낸다.
  world.loaded = import(`${MAIN}?case=${cases}`);
  world.loaded.catch(() => {});
  await settle();
  return world;
}

function gate() {
  let open;
  const promise = new Promise((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

// ---------------------------------------------------------------- 받았을 때 / 받지 못했을 때

test('네트워크에서 판을 받았으면 표시도 없고, 다시 받아 볼 일도 걸지 않는다', async (t) => {
  const app = await open(t, [{ fresh: NEW }]);
  await app.loaded;
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.equal(app.editionLabel(), '12월 25일 금요일');
  assert.ok(!app.status().includes(SAVED_LABEL), app.status());
  assert.deepEqual(app.waiting(), []);
  assert.equal(app.requests, 1);
});

test('저장해 둔 판으로 답을 받았으면 표시를 달고 4초 뒤 다시 받아 본다. 새 판을 받으면 목록이 바뀌고 표시가 사라진다', async (t) => {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await app.loaded;
  assert.ok(app.screen().includes('어제 국내 기사'));
  assert.equal(app.editionLabel(), '12월 24일 목요일');
  assert.ok(app.status().includes(SAVED_LABEL), app.status());
  assert.deepEqual(app.waiting(), [4000]);

  await app.fire();
  assert.equal(app.requests, 2);
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.ok(!app.screen().includes('어제 국내 기사'));
  assert.equal(app.editionLabel(), '12월 25일 금요일');
  assert.ok(!app.status().includes(SAVED_LABEL), app.status());
  assert.deepEqual(app.waiting(), []);
});

test('다시 받아 보아도 저장해 둔 판이면 표시를 그대로 두고 다음 차례를 건다(15초, 60초, 그 뒤로 5분마다)', async (t) => {
  const app = await open(t, [{ saved: OLD }, { saved: OLD }, { fail: true }, { saved: OLD }, { saved: OLD }]);
  await app.loaded;
  const draws = app.draws();
  const seen = [];
  for (let round = 0; round < 4; round += 1) {
    await app.fire();
    seen.push(app.waiting()[0]);
    assert.ok(app.status().includes(SAVED_LABEL), app.status());
  }
  assert.deepEqual(seen, [15000, 60000, 5 * MINUTE, 5 * MINUTE]);
  assert.equal(app.draws(), draws, '판이 그대로면 목록을 다시 그리지 않는다(읽는 사람을 건드리지 않는다)');
});

test('저장해 둔 판도 없고 받지도 못했으면(오류 화면) 스스로 다시 받아 보아 회복한다', async (t) => {
  const app = await open(t, [{ status: 503 }, { fresh: NEW }]);
  await app.loaded;
  assert.ok(app.screen().includes('내용을 불러오지 못했습니다'), app.screen());
  assert.deepEqual(app.waiting(), [4000]);

  await app.fire();
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.deepEqual(app.waiting(), []);
});

// ---------------------------------------------------------------- 연결이 돌아왔을 때 / 앱으로 돌아왔을 때

test('연결이 돌아오면: 새 판을 받지 못한 채였으면 기다리지 않고 바로 받고, 이미 받았으면 받지 않는다', async (t) => {
  const waiting = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await waiting.loaded;
  await waiting.online();
  assert.equal(waiting.requests, 2);
  assert.ok(waiting.screen().includes('오늘 국내 기사'));
  assert.deepEqual(waiting.waiting(), [], '받았으니 걸어 둔 일을 거둔다');

  const confirmed = await open(t, [{ fresh: NEW }]);
  await confirmed.loaded;
  await confirmed.online();
  assert.equal(confirmed.requests, 1);
});

test('앱으로 돌아왔을 때: 지난번에 받지 못했으면 15분이 지나지 않았어도 바로 다시 받는다', async (t) => {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await app.loaded;
  app.now += 10 * 1000;
  await app.show();
  assert.equal(app.requests, 2);
  assert.ok(app.screen().includes('오늘 국내 기사'));
});

test('앱으로 돌아왔을 때: 지난번에 받았으면 15분이 지나야 다시 받는다', async (t) => {
  const app = await open(t, [{ fresh: OLD }, { fresh: NEW }]);
  await app.loaded;
  app.now += 5 * MINUTE;
  await app.show();
  assert.equal(app.requests, 1);

  app.now += 11 * MINUTE;
  await app.show();
  assert.equal(app.requests, 2);
  assert.ok(app.screen().includes('오늘 국내 기사'));
  assert.equal(app.editionLabel(), '12월 25일 금요일');
});

test('받는 중에 또 받을 일이 겹치면(연결이 돌아옴 + 앱으로 돌아옴) 요청은 하나만 나간다', async (t) => {
  const slow = gate();
  const app = await open(t, [{ saved: OLD }, { fresh: NEW, gate: slow.promise }]);
  await app.loaded;

  await app.online(); // 두 번째 요청이 나가서 받는 중
  assert.equal(app.requests, 2);
  await app.show();
  await app.online();
  assert.equal(app.requests, 2, '받는 중인 요청을 함께 기다린다');

  slow.open();
  await settle();
  assert.ok(app.screen().includes('오늘 국내 기사'));
  assert.deepEqual(app.waiting(), []);
});

// ---------------------------------------------------------------- 읽는 중에는 목록을 바꾸지 않는다
//
// 다시 받아 보기(시간표, 연결이 돌아옴)는 사용자가 읽고 있는 도중에 끝난다. 아래로 내려가 읽는 중에 목록이 통째로
// 바뀌면 보던 기사가 사라지고, 누르려던 자리에 다른 기사가 온다. 맨 위 줄(업데이트 시각)이 보이는 동안에만 바로 바꾸고,
// 그렇지 않으면 맨 위로 돌아오거나 다른 화면으로 가거나 앱이 가려질 때 바꾼다.

async function readingOld(t) {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await app.loaded;
  await app.scroll(900); // 아래로 내려가 읽는 중
  const draws = app.draws();
  await app.fire(); // 4초 뒤 다시 받아 보니 새 판이 왔다
  assert.equal(app.requests, 2);
  assert.equal(app.draws(), draws, '읽는 중에는 목록을 다시 그리지 않는다');
  assert.ok(app.screen().includes('어제 국내 기사'));
  assert.equal(app.scrollY, 900);
  // 맨 위 줄도 보이는 목록에 맞춰 그대로 둔다
  assert.equal(app.editionLabel(), '12월 24일 목요일');
  assert.ok(app.status().includes(SAVED_LABEL), app.status());
  return app;
}

test('아래로 내려가 읽는 중에 새 판이 오면 목록을 그대로 두고, 맨 위로 돌아오면 바꾼다', async (t) => {
  const app = await readingOld(t);

  await app.scroll(600); // 조금 올라왔지만 맨 위 줄은 아직 보이지 않는다
  assert.ok(app.screen().includes('어제 국내 기사'));

  await app.scroll(20); // 맨 위 줄이 보인다
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.equal(app.editionLabel(), '12월 25일 금요일');
  assert.ok(!app.status().includes(SAVED_LABEL), app.status());
  assert.equal(app.requests, 2, '다시 받지 않고, 받아 둔 판을 그린다');
});

test('읽는 중에 미뤄 둔 새 판은 앱이 가려질 때 바꾸고, 돌아오면 처음부터 보인다', async (t) => {
  const app = await readingOld(t);
  await app.hide();
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.equal(app.scrollY, 0);
  assert.equal(app.editionLabel(), '12월 25일 금요일');

  app.now += 60 * 1000;
  await app.show();
  assert.equal(app.requests, 2, '방금 받았으므로 돌아와서 또 받지 않는다');
});

test('미뤄 둔 새 판이 있는 동안에는 맨 위 줄만 먼저 새 판으로 바꾸지 않는다(보이는 목록과 맞아야 한다)', async (t) => {
  const app = await readingOld(t);
  await app.emit('window', 'offline'); // 맨 위 줄을 다시 쓰게 하는 다른 일이 일어났다
  assert.equal(app.editionLabel(), '12월 24일 목요일');
  assert.ok(app.screen().includes('어제 국내 기사'));

  await app.scroll(0);
  assert.equal(app.editionLabel(), '12월 25일 금요일');
});

test('읽는 중에 미뤄 둔 새 판은 다른 탭으로 가면 보인다', async (t) => {
  const app = await readingOld(t);
  await app.go('#/world');
  assert.ok(app.screen().includes('오늘 해외 기사'), app.screen());
  assert.equal(app.editionLabel(), '12월 25일 금요일');
});

test('연결이 돌아와 받은 새 판도, 읽는 중이면 미룬다', async (t) => {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await app.loaded;
  await app.scroll(900);
  await app.online();
  assert.equal(app.requests, 2);
  assert.ok(app.screen().includes('어제 국내 기사'));
  await app.scroll(0);
  assert.ok(app.screen().includes('오늘 국내 기사'));
});

test('앱으로 돌아온 순간에 받은 새 판은 내려가 있던 자리와 상관없이 바로 바꾼다(막 돌아온 사람은 아직 읽고 있지 않다)', async (t) => {
  const app = await open(t, [{ fresh: OLD }, { fresh: NEW }]);
  await app.loaded;
  await app.scroll(900);
  await app.hide();
  app.now += 16 * MINUTE;
  await app.show();
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.equal(app.scrollY, 0, '다른 판의 같은 자리는 뜻이 없다: 새 판은 처음부터 보여 준다');
});

test('앱이 가려진 동안 받아 온 새 판은 바로 그려 두고, 돌아오면 처음부터 보인다', async (t) => {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }]);
  await app.loaded;
  await app.scroll(900);
  await app.hide();
  await app.fire(); // 가려진 동안 4초 뒤의 다시 받아 보기가 새 판을 받았다
  assert.ok(app.screen().includes('오늘 국내 기사'), app.screen());
  assert.equal(app.scrollY, 0);
});

test('판과 무관한 화면(지난 개념)을 읽는 중에 새 판이 와도 그 화면과 자리는 그대로 둔다', async (t) => {
  const app = await open(t, [{ saved: OLD }, { fresh: NEW }], { hash: '#/study/concepts', concepts: [OLD.concept] });
  await app.loaded;
  await app.scroll(20); // 맨 위 줄이 보이는 자리
  const draws = app.draws();
  await app.fire();
  assert.equal(app.requests, 2);
  assert.equal(app.draws(), draws, '풀던 퀴즈가 지워지지 않게 다시 그리지 않는다');
  assert.equal(app.scrollY, 20);
  assert.equal(app.editionLabel(), '12월 25일 금요일', '맨 위 줄은 새 판에 맞춘다');
});

// ---------------------------------------------------------------- 오늘의 학습: 하루 분량
//
const termsOn = (app) => BASIC_SETS.flatMap((set) => set.terms).filter((term) => app.screen().includes(term.oneLine)).map((term) => term.id);

test('오늘의 학습에 그날의 AI 용어 5개와 개념 퀴즈만 그리고 월별 자료는 요청하지 않는다', async (t) => {
  const app = await open(t, [{ fresh: NEW }], { hash: '#/study', now: '2026-12-31T05:00:00Z' });
  await app.loaded;
  assert.deepEqual(termsOn(app), ['open-source', 'repository', 'library', 'framework', 'ide']);
  assert.match(app.screen(), /오늘의 학습.*지난 AI 용어.*지난 개념.*개발자들의 도구 상자.*AI 용어 5.*오늘의 개념.*오늘 개념.*확인 문제/);
  assert.doesNotMatch(app.screen(), /기초 상식|기초 용어|관련 장|단계별 과정|17일/);
  assert.deepEqual(app.studyRequests, []);
  assert.equal(app.conceptRequests, 0);
});

test('옛 과정 링크도 인터넷 연결 없이 오늘의 AI 용어 5개로 열린다', async (t) => {
  const app = await open(t, [{ fail: true }], { hash: '#/study/course', now: '2027-01-03T01:00:00Z' });
  await app.loaded;
  for (const hash of ['#/study/course/basic', '#/study/ch18', '#/study']) {
    await app.go(hash);
    assert.equal(termsOn(app).length, 5);
    assert.match(app.screen(), /AI 용어 5.*오늘의 개념을 불러오지 못했습니다/);
    assert.doesNotMatch(app.screen(), /단계별|읽음|고급 과정/);
  }
});

test('한국 시간 자정에 주제와 월이 함께 바뀐다. 지난 학습에는 오늘이 나오지 않는다', async (t) => {
  const app = await open(t, [{ fresh: NEW }], { hash: '#/study', now: '2026-12-31T14:55:00Z' });
  await app.loaded;
  assert.equal(termsOn(app)[0], 'open-source');
  await app.hide();
  app.now += 10 * MINUTE;
  await app.show();
  assert.equal(termsOn(app)[0], 'multimodal');
  assert.equal(app.requests, 1);
  await app.go('#/study/terms');
  assert.deepEqual(app.studyRequests, ['2026-12']);
  assert.match(app.screen(), /12월 31일.*오픈소스.*12월 30일.*12월 24일/);
  assert.doesNotMatch(app.screen(), /1월 1일|12월 23일/);
  assert.deepEqual(termsOn(app), [], '펼치기 전에는 카드 본문과 그림을 만들지 않는다');
});

test('한 달의 실제 용어와 개념을 한 번만 요청하고, 날짜순으로 어제까지 보여 준다', async (t) => {
  const study = { '2026-12': { month: '2026-12', days: {
    '2026-12-29': { terms: ['cpu', 'gpu', 'ram'], concept: { ...OLD.concept, date: '2026-12-29' } },
    '2026-12-30': { terms: ['cli','api','gui'], concept: { ...NEW.concept, date: '2026-12-30' } },
    '2026-12-31': { terms: ['ide'], concept: { term: '미래', date: '2026-12-31' } },
  } } };
  const app = await open(t, [{ fresh: NEW }], { hash: '#/study/terms', now: '2026-12-31T05:00:00Z', study });
  await app.loaded;
  assert.match(app.screen(), /12월 30일.*3개.*CLI · API · GUI.*12월 29일.*CPU · GPU · 메모리\(RAM\)/);
  assert.doesNotMatch(app.screen(), /12월 31일|오늘 개념/);
  await app.go('#/study/concepts/2026-12');
  assert.deepEqual(app.studyRequests, ['2026-12']);
  assert.match(app.screen(), /오늘 개념.*12월 30일.*확인 문제.*어제 개념.*12월 29일/);
  assert.doesNotMatch(app.screen(), /미래|12월 31일|단계별 과정/);
});

test('연도와 월을 고르면 해당 월만 읽는다. 늦게 도착한 다른 달의 응답은 현재 목록에 영향을 주지 않는다', async (t) => {
  const pending = gate();
  const app = await open(t, [{ fresh: NEW }], {
    hash: '#/study/terms/2026-12', now: '2027-02-08T01:00:00Z', study: { '2026-12': pending.promise },
  });
  await app.loaded;
  await app.go('#/study/terms/2027-01');
  assert.deepEqual(app.studyRequests, ['2026-12', '2027-01']);
  assert.match(app.screen(), /1월 31일.*1월 1일/);
  pending.open();
  await settle();
  assert.doesNotMatch(app.screen(), /12월 31일|2월 1일/);
  await app.go('#/study/terms/2035-11');
  assert.deepEqual(app.studyRequests.at(-1), '2027-02');
  assert.match(app.screen(), /2월 7일/);
  assert.doesNotMatch(app.screen(), /2월 8일|1월 31일/);
});

test('월 파일이 없으면 지난 용어를 복원하고, 저장된 개념은 해당 달만 보여 준다', async (t) => {
  const app = await open(t, [{ fresh: NEW }], { hash: '#/study', concepts: [NEW.concept, OLD.concept] });
  await app.loaded;
  await app.go('#/study/terms');
  assert.match(app.screen(), /12월 24일.*CPU · GPU/);
  await app.go('#/study/concepts');
  assert.match(app.screen(), /어제 개념.*12월 24일/);
  assert.doesNotMatch(app.screen(), /오늘 개념/);
});

test('지난 학습은 한 달만 받아 보고 검색할 때 최근 개념을 불러온다', async (t) => {
  const study = { '2026-12': { month: '2026-12', days: { [OLD.date]: { terms: ['cli'], concept: OLD.concept } } } };
  const app = await open(t, [{ fresh: NEW }], { hash: '#/study/concepts', study, concepts: [OLD.concept] });
  await app.loaded;
  assert.match(app.screen(), /어제 개념/);
  assert.equal(app.conceptRequests, 0);
  await app.go('#/search?q=어제');
  assert.match(app.screen(), /어제 개념/);
  assert.equal(app.conceptRequests, 1);
  await app.go('#/search?q=CLI');
  assert.equal(app.conceptRequests, 1);
});

test('지난 형식의 판과 검색 결과에 관련 장과 고정 도구가 다시 나타나지 않는다', async (t) => {
  const app = await open(t, [{ fresh: NEW }], { hash: '#/trends/lineup' });
  await app.loaded;
  assert.match(app.screen(), /주간 트렌드.*1월.*12월.*2027년 1월 1일/);
  assert.doesNotMatch(app.screen(), /꾸준히 쓰는/);
  await app.go('#/search?q=개념');
  assert.match(app.screen(), /오늘 개념/);
  assert.doesNotMatch(app.screen(), /관련 장|꾸준히 쓰는|기초 상식/);
  await app.go('#/search?q=CLI');
  assert.match(app.screen(), /유튜브에서 한국어 영상 찾기.*AI CLI 한국어/);
});

test('월별 목록은 선택한 달만 요청하고 최신 주를 재사용한다. 한 주가 없어도 다른 주는 보인다', async (t) => {
  const issue = (week, name) => ({ week, date: week, sections: [{ id: 'new', label: '프로젝트', items: [
    { name: `org/${name}`, url: 'https://github.com/org/example', stars: 91, ageDays: 3, starsPerDay: 30 },
  ] }] });
  const latest = edition('2027-01-29', '2027-01-29T00:00:00Z', '금요일');
  const archive = {
    '2027-01-01': issue('2027-01-01', 'first'),
    '2027-01-15': issue('2027-01-15', 'third'),
    '2027-01-22': issue('2027-01-22', 'fourth'),
  };
  const weeks = ['2027-01-01', '2027-01-08', '2027-01-15', '2027-01-22', '2027-01-29', '../invalid'];
  latest.trends = { ...issue('2027-01-29', 'last'), weeks };
  const app = await open(t, [{ fresh: latest }], { hash: '#/trends', archive });
  await app.loaded;
  assert.match(app.screen(), /5주차.*1월 22일 ~ 1월 28일 공개.*last/);
  assert.deepEqual(app.weeklyRequests, []);
  await app.go('#/trends/2027-01');
  assert.deepEqual(app.weeklyRequests, weeks.slice(0, 4));
  assert.match(app.screen(), /1월 모아보기 · 5주.*1주차.*first.*다시 시도.*3주차.*third.*4주차.*fourth.*5주차.*last/);
  await app.go('#/trends/2027-02');
  assert.match(app.screen(), /아직 이달에 발행한 트렌드가 없습니다/);
  assert.equal(app.weeklyRequests.length, 4);
});

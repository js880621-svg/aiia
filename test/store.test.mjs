// 읽은 장 기록(기기 안에만 저장).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDone, toggleDone, pickStorage, saveResume, takeResume, markReloaded, reloadedRecently } from '../app/src/store.js';

// localStorage와 같은 방식으로 동작하는 저장소
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
    },
    removeItem: (key) => {
      data.delete(key);
    },
  };
}

const brokenStorage = {
  getItem() {
    throw new Error('SecurityError: storage is disabled');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
  removeItem() {
    throw new Error('SecurityError: storage is disabled');
  },
};

test('loadDone: 저장된 것이 없으면 빈 목록', () => {
  assert.deepEqual(loadDone(memoryStorage()), []);
});

test('loadDone: 저장된 목록을 그대로 돌려준다', () => {
  assert.deepEqual(loadDone(memoryStorage({ 'aiia.done': '["ch1","ch3"]' })), ['ch1', 'ch3']);
});

test('loadDone: 저장된 값이 깨졌거나 목록이 아니면 빈 목록으로 본다', () => {
  assert.deepEqual(loadDone(memoryStorage({ 'aiia.done': '{not json' })), []);
  assert.deepEqual(loadDone(memoryStorage({ 'aiia.done': '{"ch1":true}' })), []);
  assert.deepEqual(loadDone(memoryStorage({ 'aiia.done': '["ch1",42,null]' })), ['ch1']);
});

test('toggleDone: 안 읽은 장은 추가하고, 읽은 장은 빼며, 결과를 저장한다', () => {
  const storage = memoryStorage();
  assert.deepEqual(toggleDone(storage, 'ch2'), ['ch2']);
  assert.deepEqual(toggleDone(storage, 'ch5'), ['ch2', 'ch5']);
  assert.deepEqual(loadDone(storage), ['ch2', 'ch5']);
  assert.deepEqual(toggleDone(storage, 'ch2'), ['ch5']);
  assert.deepEqual(loadDone(storage), ['ch5']);
});

test('저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서도 앱이 멈추지 않는다', () => {
  assert.deepEqual(loadDone(brokenStorage), []);
  assert.deepEqual(toggleDone(brokenStorage, 'ch1'), ['ch1']);
});

// ---------- pickStorage: 브라우저 저장소를 못 쓰면 이번 방문 동안만 기억하는 저장소로 바꾼다 ----------

test('pickStorage: 브라우저 저장소를 읽고 쓸 수 있으면 그것을 쓴다', () => {
  const real = { ...memoryStorage({ 'aiia.done': '["ch1"]' }), removeItem() {} };
  assert.equal(pickStorage(() => real), real);
});

test('pickStorage: 저장소가 막혀 있으면(접근 자체가 오류) 방문 동안만 기억하는 저장소를 준다', () => {
  const storage = pickStorage(() => {
    throw new Error('SecurityError');
  });
  assert.deepEqual(toggleDone(storage, 'ch1'), ['ch1']);
  assert.deepEqual(toggleDone(storage, 'ch2'), ['ch1', 'ch2'], '앞에서 표시한 장이 남아 있어야 한다');
  assert.deepEqual(toggleDone(storage, 'ch2'), ['ch1'], '읽음 표시를 되돌릴 수 있어야 한다');
  assert.deepEqual(loadDone(storage), ['ch1']);
});

test('pickStorage: 읽기는 되는데 쓰기가 막힌 저장소도 방문 동안만 기억하는 저장소로 바꾼다', () => {
  const readOnly = {
    getItem: () => null,
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {},
  };
  const storage = pickStorage(() => readOnly);
  assert.notEqual(storage, readOnly);
  toggleDone(storage, 'ch1');
  assert.deepEqual(toggleDone(storage, 'ch2'), ['ch1', 'ch2']);
});

test('pickStorage: 쓰기만 막힌 저장소라도 이미 저장된 기록은 읽어 와서 이어 간다', () => {
  const full = {
    getItem: (key) => (key === 'aiia.done' ? '["ch1","ch2"]' : null),
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {},
  };
  const storage = pickStorage(() => full);
  assert.deepEqual(loadDone(storage), ['ch1', 'ch2'], '읽은 장이 0개로 보이면 안 된다');
  assert.deepEqual(toggleDone(storage, 'ch3'), ['ch1', 'ch2', 'ch3']);
});

test('toggleDone: 방문 도중에 저장이 막혀도, 화면이 들고 있는 목록을 넘겨주면 표시를 되돌리고 이어 갈 수 있다', () => {
  let fail = false;
  const data = new Map();
  const flaky = {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      if (fail) throw new Error('QuotaExceededError');
      data.set(key, String(value));
    },
  };
  let done = toggleDone(flaky, 'ch1', []);
  fail = true; // 여기서부터 저장이 안 된다
  done = toggleDone(flaky, 'ch2', done);
  assert.deepEqual(done, ['ch1', 'ch2']);
  done = toggleDone(flaky, 'ch2', done);
  assert.deepEqual(done, ['ch1'], '저장하지 못한 표시도 되돌릴 수 있어야 한다');
  done = toggleDone(flaky, 'ch3', done);
  assert.deepEqual(done, ['ch1', 'ch3']);
});

// ---------------------------------------------------------------- 보던 자리 (화면을 새로 읽은 뒤 돌아가기)

test('saveResume/takeResume: 보던 화면과 자리를 적어 두었다가 꺼낸다', () => {
  const storage = memoryStorage();
  saveResume(storage, 'study/ch3', 1234.6);
  assert.deepEqual(takeResume(storage), { key: 'study/ch3', y: 1235 });
});

test('takeResume: 한 번 꺼내면 지운다(다음에 열 때 엉뚱한 자리로 가지 않게)', () => {
  const storage = memoryStorage();
  saveResume(storage, 'kr', 800);
  takeResume(storage);
  assert.equal(takeResume(storage), null);
  assert.equal(storage.data.size, 0);
});

test('takeResume: 적어 둔 것이 없거나 깨진 값이면 null', () => {
  assert.equal(takeResume(memoryStorage()), null);
  for (const raw of ['{', 'null', '[]', '"kr"', '{"key":"kr"}', '{"key":5,"y":10}', '{"key":"kr","y":"10"}', '{"key":"kr","y":-5}', '{"key":"kr","y":null}']) {
    assert.equal(takeResume(memoryStorage({ 'aiia.resume': raw })), null, raw);
  }
});

test('saveResume: 위치는 0 이상의 정수로 적는다', () => {
  const storage = memoryStorage();
  saveResume(storage, 'kr', -3);
  assert.deepEqual(takeResume(storage), { key: 'kr', y: 0 });
});

test('saveResume/takeResume: 저장소가 막혀 있어도 멈추지 않는다', () => {
  assert.doesNotThrow(() => saveResume(brokenStorage, 'kr', 10));
  assert.equal(takeResume(brokenStorage), null);
});

test('reloadedRecently: 화면을 스스로 새로 읽은 지 얼마 안 됐는지 안다(새로 읽기가 되풀이되는 것을 막는 데 쓴다)', () => {
  const storage = memoryStorage();
  const now = Date.parse('2026-12-24T03:00:00Z');
  assert.equal(reloadedRecently(storage, now, 60_000), false, '적어 둔 적이 없으면 아니다');
  markReloaded(storage, now);
  assert.equal(reloadedRecently(storage, now + 59_000, 60_000), true);
  assert.equal(reloadedRecently(storage, now + 61_000, 60_000), false);
  assert.equal(reloadedRecently(storage, now - 5_000, 60_000), false, '시계가 뒤로 간 경우에는 막지 않는다');
});

test('reloadedRecently: 저장소가 막혀 있거나 값이 깨졌으면 막지 않는다', () => {
  assert.doesNotThrow(() => markReloaded(brokenStorage, 1));
  assert.equal(reloadedRecently(brokenStorage, 1000, 60_000), false);
  assert.equal(reloadedRecently(memoryStorage({ 'aiia.reloadedAt': 'abc' }), 1000, 60_000), false);
});

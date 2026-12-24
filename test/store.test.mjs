// 읽은 장 기록(기기 안에만 저장).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDone, toggleDone } from '../app/js/store.js';

// localStorage와 같은 방식으로 동작하는 저장소
function memoryStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => {
      data.set(key, String(value));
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

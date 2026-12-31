// 화면 위치와 새로고침 기록(이 탭에만 저장).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickStorage, saveResume, takeResume, markReloaded, reloadedRecently } from '../app/src/store.js';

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

test('pickStorage: 브라우저 저장소를 읽고 쓸 수 있으면 그것을 쓴다', () => {
  const real = memoryStorage();
  assert.equal(pickStorage(() => real), real);
  assert.equal(real.data.size, 0);
});

test('pickStorage: 접근이나 쓰기가 막히면 이번 방문 동안 메모리에 보관한다', () => {
  for (const getStorage of [
    () => { throw new Error('SecurityError'); },
    () => brokenStorage,
    () => ({ ...memoryStorage(), setItem: brokenStorage.setItem }),
  ]) {
    const storage = pickStorage(getStorage);
    saveResume(storage, 'study', 100);
    assert.deepEqual(takeResume(storage), { key: 'study', y: 100 });
    assert.equal(takeResume(storage), null);
  }
});

// ---------------------------------------------------------------- 보던 자리 (화면을 새로 읽은 뒤 돌아가기)

test('saveResume/takeResume: 보던 화면과 자리를 적어 두었다가 꺼낸다', () => {
  const storage = memoryStorage();
  saveResume(storage, 'study/terms/2026-12', 1234.6);
  assert.deepEqual(takeResume(storage), { key: 'study/terms/2026-12', y: 1235 });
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

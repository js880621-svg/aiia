// 새 판을 받지 못했을 때 다시 받아 보는 시간표(app/src/retry.js).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createRetry } from '../app/src/retry.js';

/** 가짜 시계와 함께 시간표를 만든다. 걸어 둔 일은 테스트가 직접 실행한다(fire). */
function setup() {
  let nextId = 1;
  const timers = new Map(); // id → { task, ms }
  const world = {
    runs: 0,
    /** 지금 걸려 있는 일들이 기다리는 시간 */
    waiting: () => [...timers.values()].map((timer) => timer.ms),
    /** 걸려 있는 일을 실행한다(그 시간이 지났다) */
    fire() {
      const [[id, timer]] = [...timers];
      timers.delete(id);
      timer.task();
    },
  };
  world.retry = createRetry({
    schedule: (task, ms) => {
      const id = nextId;
      nextId += 1;
      timers.set(id, { task, ms });
      return id;
    },
    cancel: (id) => timers.delete(id),
    run: () => {
      world.runs += 1;
    },
  });
  return world;
}

test('새 판을 받았으면 다시 받아 볼 일을 걸지 않는다', () => {
  const world = setup();
  world.retry.settle(true);
  assert.deepEqual(world.waiting(), []);
});

test('새 판을 받지 못했으면 4초, 15초, 60초 뒤에 다시 받아 보고, 그래도 안 되면 5분마다 받아 본다', () => {
  const world = setup();

  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [4000]);
  world.fire();
  assert.equal(world.runs, 1);
  assert.deepEqual(world.waiting(), [], '받아 보는 동안에는 걸려 있는 일이 없다');

  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [15000]);
  world.fire();

  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [60000]);
  world.fire();
  assert.equal(world.runs, 3);

  // 연결이 오래 끊겨 있다가 브라우저가 알려 주지 않고 돌아오는 경우(지하철 등)에도, 앱을 켜 둔 채로 새 판을 받게 된다
  for (let round = 0; round < 3; round += 1) {
    world.retry.settle(false);
    assert.deepEqual(world.waiting(), [5 * 60 * 1000]);
    world.fire();
  }
  assert.equal(world.runs, 6);
});

test('다시 받아 보아 새 판을 받았으면 그만두고, 나중에 또 못 받으면 처음 간격부터 다시 한다', () => {
  const world = setup();
  world.retry.settle(false);
  world.fire();
  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [15000]);

  world.retry.settle(true);
  assert.deepEqual(world.waiting(), [], '걸어 둔 일을 거둔다');

  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [4000]);
});

test('기다리는 사이에 다른 까닭으로 받아 본 결과가 와도 일이 둘 걸리지 않는다', () => {
  const world = setup();
  world.retry.settle(false);
  world.retry.settle(false); // 예: 걸어 둔 시간이 되기 전에 사용자가 앱으로 돌아와서 받아 보았다
  assert.deepEqual(world.waiting(), [15000]);
});

test('reset: 앱으로 돌아오거나 연결이 돌아오면 걸어 둔 일을 거두고 처음부터 다시 센다', () => {
  const world = setup();
  for (let round = 0; round < 3; round += 1) {
    world.retry.settle(false);
    world.fire();
  }
  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [5 * 60 * 1000], '빠른 세 번을 다 쓰고 느린 간격으로 넘어간 상태');

  world.retry.reset();
  world.retry.settle(false);
  assert.deepEqual(world.waiting(), [4000]);

  world.retry.reset();
  assert.deepEqual(world.waiting(), [], '걸어 둔 일도 거둔다');
});

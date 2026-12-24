// "그림"(설명용 도식)의 형태 규칙과 글자 설명.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICON_NAMES } from '../app/src/icons.js';
import { checkPicture, describePicture, cleanFlow } from '../app/src/picture.js';

const FLOW = { type: 'flow', steps: [{ icon: 'user', label: '사용자' }, { icon: 'agent', label: 'AI 에이전트' }, { icon: 'tool', label: '도구 실행' }] };
const CYCLE = { type: 'cycle', steps: [{ icon: 'target', label: '예측' }, { icon: 'scale', label: '정답과 비교' }, { icon: 'gear', label: '조금 수정' }] };
const COMPARE = {
  type: 'compare',
  left: { icon: 'window', title: 'GUI', points: ['그림을 눌러 조작', '배우기 쉽다'] },
  right: { icon: 'terminal', title: 'CLI', points: ['글자로 명령', '자동화에 좋다'] },
};
const NEST = { type: 'nest', layers: ['인공지능', '머신러닝', '딥러닝', 'LLM'] };
const PIECES = { type: 'pieces', whole: '인공지능을 공부한다', parts: ['인공', '지능', '을', '공부', '한다'] };

test('checkPicture: 다섯 가지 그림 형태가 모두 통과한다', () => {
  for (const picture of [FLOW, CYCLE, COMPARE, NEST, PIECES]) {
    assert.equal(checkPicture(picture, ICON_NAMES), null, picture.type);
  }
});

test('checkPicture: 짧은 설명(caption)은 붙여도 된다', () => {
  assert.equal(checkPicture({ ...FLOW, caption: '사람 대신 AI가 도구를 쓴다' }, ICON_NAMES), null);
});

test('checkPicture: 모르는 형태·없는 아이콘·빈 글자는 이유와 함께 거절한다', () => {
  assert.match(checkPicture({ type: 'pie' }, ICON_NAMES), /형태/);
  assert.match(checkPicture(null, ICON_NAMES), /형태/);
  assert.match(checkPicture({ ...FLOW, steps: [{ icon: 'unicorn', label: '가' }, { icon: 'user', label: '나' }] }, ICON_NAMES), /아이콘/);
  assert.match(checkPicture({ ...FLOW, steps: [{ icon: 'user', label: '  ' }, { icon: 'user', label: '나' }] }, ICON_NAMES), /글자/);
});

test('checkPicture: 개수 한도(흐름 2~4단계, 순환 3~4단계, 겹침 2~4겹, 조각 2~7개, 비교 요점 1~3개)를 지킨다', () => {
  const step = { icon: 'user', label: '가' };
  assert.match(checkPicture({ type: 'flow', steps: [step] }, ICON_NAMES), /단계/);
  assert.match(checkPicture({ type: 'flow', steps: [step, step, step, step, step] }, ICON_NAMES), /단계/);
  assert.match(checkPicture({ type: 'cycle', steps: [step, step] }, ICON_NAMES), /단계/);
  assert.match(checkPicture({ type: 'nest', layers: ['하나'] }, ICON_NAMES), /겹/);
  assert.match(checkPicture({ type: 'nest', layers: ['1', '2', '3', '4', '5'] }, ICON_NAMES), /겹/);
  assert.match(checkPicture({ type: 'pieces', whole: '가나', parts: ['가나'] }, ICON_NAMES), /조각/);
  assert.match(checkPicture({ ...COMPARE, left: { ...COMPARE.left, points: [] } }, ICON_NAMES), /요점/);
  assert.match(checkPicture({ ...COMPARE, right: { ...COMPARE.right, points: ['1', '2', '3', '4'] } }, ICON_NAMES), /요점/);
});

test('checkPicture: 좁은 화면에 들어가도록 글자 수 한도를 지킨다', () => {
  const long = '가'.repeat(15);
  assert.match(checkPicture({ type: 'flow', steps: [{ icon: 'user', label: long }, { icon: 'user', label: '나' }] }, ICON_NAMES), /길/);
  assert.match(checkPicture({ type: 'nest', layers: ['가'.repeat(13), '나'] }, ICON_NAMES), /길/);
  assert.match(checkPicture({ ...FLOW, caption: '가'.repeat(41) }, ICON_NAMES), /길/);
  assert.equal(checkPicture({ type: 'flow', steps: [{ icon: 'user', label: '가'.repeat(14) }, { icon: 'user', label: '나' }] }, ICON_NAMES), null);
});

test('describePicture: 화면을 못 보는 사람을 위해 그림을 글로 풀어 쓴다', () => {
  assert.equal(describePicture(FLOW), '그림: 사용자 → AI 에이전트 → 도구 실행');
  assert.equal(describePicture(CYCLE), '그림: 예측 → 정답과 비교 → 조금 수정 → 다시 예측 (반복)');
  assert.equal(describePicture(COMPARE), '그림: GUI(그림을 눌러 조작, 배우기 쉽다) 대 CLI(글자로 명령, 자동화에 좋다)');
  assert.equal(describePicture(NEST), '그림: 인공지능 안에 머신러닝, 그 안에 딥러닝, 그 안에 LLM');
  assert.equal(describePicture(PIECES), '그림: "인공지능을 공부한다"를 조각으로 나누면 인공 / 지능 / 을 / 공부 / 한다');
});

test('describePicture: 짧은 설명이 있으면 뒤에 붙인다', () => {
  assert.equal(describePicture({ ...NEST, caption: '안쪽일수록 좁은 뜻' }), '그림: 인공지능 안에 머신러닝, 그 안에 딥러닝, 그 안에 LLM. 안쪽일수록 좁은 뜻');
});

// ---------- cleanFlow: AI가 만든 흐름 그림을 다듬는다 ----------

test('cleanFlow: 올바른 단계는 흐름 그림으로 만든다', () => {
  assert.deepEqual(cleanFlow({ steps: FLOW.steps }, ICON_NAMES), FLOW);
});

test('cleanFlow: 모르는 아이콘은 상자 아이콘으로 바꾸고, 글자는 다듬고 한도에서 자른다', () => {
  const result = cleanFlow(
    { steps: [{ icon: 'unicorn', label: '  음성 입력  ' }, { icon: 'agent', label: '아주아주 길고 긴 단계 이름입니다 정말로' }] },
    ICON_NAMES,
  );
  assert.deepEqual(result, {
    type: 'flow',
    steps: [{ icon: 'box', label: '음성 입력' }, { icon: 'agent', label: '아주아주 길고 긴 단계…' }],
  });
  assert.equal(checkPicture(result, ICON_NAMES), null);
});

test('cleanFlow: 빈 단계는 버리고, 네 단계까지만 쓴다', () => {
  const step = (label) => ({ icon: 'user', label });
  const result = cleanFlow({ steps: [step('1'), step(' '), step('2'), step('3'), step('4'), step('5')] }, ICON_NAMES);
  assert.deepEqual(result.steps.map((s) => s.label), ['1', '2', '3', '4']);
});

test('cleanFlow: 쓸 수 있는 단계가 둘보다 적거나 형태가 틀리면 그림 없음(null)', () => {
  assert.equal(cleanFlow({ steps: [{ icon: 'user', label: '하나' }] }, ICON_NAMES), null);
  assert.equal(cleanFlow({ steps: 'nope' }, ICON_NAMES), null);
  assert.equal(cleanFlow(null, ICON_NAMES), null);
  assert.equal(cleanFlow({}, ICON_NAMES), null);
});

test('checkPicture: 형태마다 글자 수 한도가 있다 — 한도까지는 받고, 한 글자라도 넘으면 거절한다', () => {
  const side = (over) => ({ ...COMPARE, left: { ...COMPARE.left, ...over } });
  const cases = [
    ['비교 제목 12자', (n) => side({ title: '가'.repeat(n) }), 12],
    ['비교 요점 18자', (n) => side({ points: ['가'.repeat(n)] }), 18],
    ['조각의 전체 24자', (n) => ({ ...PIECES, whole: '가'.repeat(n) }), 24],
    ['조각 8자', (n) => ({ ...PIECES, parts: ['가'.repeat(n), '나'] }), 8],
    ['단계 이름 14자', (n) => ({ type: 'flow', steps: [{ icon: 'user', label: '가'.repeat(n) }, { icon: 'user', label: '나' }] }), 14],
    ['겹 이름 12자', (n) => ({ type: 'nest', layers: ['가'.repeat(n), '나'] }), 12],
    ['설명 40자', (n) => ({ ...FLOW, caption: '가'.repeat(n) }), 40],
  ];
  for (const [name, make, limit] of cases) {
    assert.equal(checkPicture(make(limit), ICON_NAMES), null, `${name}: 한도까지는 받아야 한다`);
    assert.match(checkPicture(make(limit + 1), ICON_NAMES), /길/, `${name}: 한도를 넘으면 거절해야 한다`);
  }
});

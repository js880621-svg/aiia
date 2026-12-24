import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createLlm } from '../updater/llm.mjs';

// 받은 과제를 기록하고, 정해 둔 동작(성공 값 또는 예외)을 하는 가짜 AI
function provider(id, behavior) {
  const calls = [];
  return {
    id,
    label: id === 'openai' ? 'GPT' : 'Claude',
    model: `${id}-model`,
    calls,
    async generate(task) {
      calls.push(task);
      return behavior(task);
    },
  };
}

const ok = (data, model) => async () => ({ data, model });
const fail = (message, extra = {}) => async () => {
  throw Object.assign(new Error(message), extra);
};

function task(over = {}) {
  return { name: 'news', system: '지시', user: '입력', schema: { type: 'object' }, validate: (data) => data, ...over };
}

test('run: 순서의 첫 AI가 성공하면 그 결과와 실제 모델 이름을 돌려주고 다음 AI는 부르지 않는다', async () => {
  const openai = provider('openai', ok({ n: 1 }, 'gpt-x'));
  const anthropic = provider('anthropic', ok({ n: 2 }, 'claude-x'));
  const llm = createLlm({ openai, anthropic });
  assert.deepEqual(await llm.run(['openai', 'anthropic'], task()), { data: { n: 1 }, by: 'gpt-x' });
  assert.equal(anthropic.calls.length, 0);
  assert.deepEqual(llm.warnings, []);
});

test('run: 순서를 바꾸면 다른 AI가 먼저 맡는다', async () => {
  const llm = createLlm({
    openai: provider('openai', ok({ n: 1 }, 'gpt-x')),
    anthropic: provider('anthropic', ok({ n: 2 }, 'claude-x')),
  });
  assert.deepEqual(await llm.run(['anthropic', 'openai'], task()), { data: { n: 2 }, by: 'claude-x' });
});

test('run: 첫 AI가 실패하면 다음 AI로 넘어가고, 어떤 과제에서 누가 왜 실패했는지 경고를 남긴다', async () => {
  const llm = createLlm({
    openai: provider('openai', fail('HTTP 500 서버 오류')),
    anthropic: provider('anthropic', ok({ n: 2 }, 'claude-x')),
  });
  assert.deepEqual(await llm.run(['openai', 'anthropic'], task()), { data: { n: 2 }, by: 'claude-x' });
  assert.equal(llm.warnings.length, 1);
  assert.match(llm.warnings[0], /news/);
  assert.match(llm.warnings[0], /GPT/);
  assert.match(llm.warnings[0], /HTTP 500 서버 오류/);
});

test('run: 결과가 검증을 통과하지 못하면 다음 AI로 넘어간다', async () => {
  const llm = createLlm({
    openai: provider('openai', ok({ bad: true }, 'gpt-x')),
    anthropic: provider('anthropic', ok({ bad: false }, 'claude-x')),
  });
  const validate = (data) => {
    if (data.bad) throw new Error('유효한 항목이 부족');
    return data;
  };
  assert.deepEqual(await llm.run(['openai', 'anthropic'], task({ validate })), { data: { bad: false }, by: 'claude-x' });
  assert.match(llm.warnings[0], /유효한 항목이 부족/);
});

test('run: 검증이 정리해서 돌려준 값을 결과로 쓴다', async () => {
  const llm = createLlm({ openai: provider('openai', ok({ raw: 1, junk: 2 }, 'gpt-x')) });
  const validate = (data) => ({ raw: data.raw });
  assert.deepEqual(await llm.run(['openai'], task({ validate })), { data: { raw: 1 }, by: 'gpt-x' });
});

test('run: 설정되지 않은 AI는 경고 없이 건너뛴다', async () => {
  const llm = createLlm({ anthropic: provider('anthropic', ok({ n: 2 }, 'claude-x')) });
  assert.deepEqual(await llm.run(['openai', 'anthropic'], task()), { data: { n: 2 }, by: 'claude-x' });
  assert.deepEqual(llm.warnings, []);
});

test('run: 모두 실패하면 null을 돌려주고 경고는 AI마다 하나씩 남긴다', async () => {
  const llm = createLlm({
    openai: provider('openai', fail('시간 초과')),
    anthropic: provider('anthropic', fail('거절됨')),
  });
  assert.equal(await llm.run(['openai', 'anthropic'], task()), null);
  assert.equal(llm.warnings.length, 2);
});

test('run: AI에게 과제의 이름·지시·입력·출력 형식을 그대로 전달한다', async () => {
  const openai = provider('openai', ok({}, 'gpt-x'));
  const llm = createLlm({ openai });
  await llm.run(['openai'], task({ name: 'trends', system: 'SYS', user: 'USER', schema: { type: 'object', properties: {} } }));
  const received = openai.calls[0];
  assert.deepEqual(
    { name: received.name, system: received.system, user: received.user, schema: received.schema },
    { name: 'trends', system: 'SYS', user: 'USER', schema: { type: 'object', properties: {} } },
  );
});

test('run: 자격 증명이 없는 AI는 한 번만 시도하고, 이후 과제에서는 다시 부르지 않는다', async () => {
  const anthropic = provider('anthropic', fail('자격 증명 없음', { unavailable: true }));
  const openai = provider('openai', ok({ n: 1 }, 'gpt-x'));
  const llm = createLlm({ openai, anthropic });
  await llm.run(['anthropic', 'openai'], task({ name: 'trends' }));
  await llm.run(['anthropic', 'openai'], task({ name: 'concept' }));
  assert.equal(anthropic.calls.length, 1);
  assert.equal(openai.calls.length, 2);
  assert.equal(llm.warnings.length, 1);
  assert.match(llm.warnings[0], /Claude/);
});

test('run: 여러 과제가 동시에 자격 증명 없는 AI를 만나도 경고는 한 번만 남긴다', async () => {
  const anthropic = provider('anthropic', fail('자격 증명 없음', { unavailable: true }));
  const openai = provider('openai', ok({ n: 1 }, 'gpt-x'));
  const llm = createLlm({ openai, anthropic });
  await Promise.all([
    llm.run(['anthropic', 'openai'], task({ name: 'news' })),
    llm.run(['anthropic', 'openai'], task({ name: 'trends' })),
    llm.run(['anthropic', 'openai'], task({ name: 'concept' })),
  ]);
  assert.equal(llm.warnings.length, 1);
});

test('run: 경고에 API 키처럼 보이는 글자는 가리고 남긴다(경고는 공개되는 데이터 파일에 실린다)', async () => {
  const llm = createLlm({
    openai: provider('openai', fail('401 Incorrect API key provided: sk-proj-abcd1234EFGH****wxyz. You can find your API key at https://platform.openai.com/account/api-keys.')),
    anthropic: provider('anthropic', fail('키를 쓸 수 없음: sk-ant-api03-SECRETSECRET', { unavailable: true })),
  });
  await llm.run(['openai', 'anthropic'], task());
  const all = llm.warnings.join('\n');
  assert.equal(llm.warnings.length, 2);
  assert.ok(!all.includes('abcd1234'), all);
  assert.ok(!all.includes('wxyz'), all);
  assert.ok(!all.includes('SECRETSECRET'), all);
  assert.match(all, /Incorrect API key provided/);
});

test('models: 지금 쓸 수 있는 AI의 모델 이름을 알려 준다(못 쓰는 쪽은 null)', async () => {
  const llm = createLlm({
    openai: provider('openai', ok({}, 'gpt-x')),
    anthropic: provider('anthropic', fail('자격 증명 없음', { unavailable: true })),
  });
  assert.deepEqual(llm.models(), { openai: 'openai-model', anthropic: 'anthropic-model' });
  await llm.run(['anthropic'], task());
  assert.deepEqual(llm.models(), { openai: 'openai-model', anthropic: null });
});

test('available: 쓸 수 있는 AI가 하나라도 있는가', async () => {
  assert.equal(createLlm({}).available(), false);
  const llm = createLlm({ anthropic: provider('anthropic', fail('자격 증명 없음', { unavailable: true })) });
  assert.equal(llm.available(), true);
  await llm.run(['anthropic'], task());
  assert.equal(llm.available(), false);
});

// ---------- preflight: 실행 전에 쓸 수 있는 AI인지 확인 ----------

function checked(id, checkBehavior) {
  const base = provider(id, ok({ n: 1 }, `${id}-x`));
  let checks = 0;
  return {
    ...base,
    calls: base.calls,
    get checks() {
      return checks;
    },
    async check() {
      checks += 1;
      return checkBehavior();
    },
  };
}

test('preflight: 쓸 수 없는 AI는 미리 빼고, 이유를 경고로 한 번 남기며, 이후 과제를 맡기지 않는다', async () => {
  const openai = checked('openai', async () => {});
  const anthropic = checked('anthropic', async () => {
    throw Object.assign(new Error('자격 증명 없음'), { unavailable: true });
  });
  const llm = createLlm({ openai, anthropic });
  await llm.preflight();
  assert.deepEqual(llm.models(), { openai: 'openai-model', anthropic: null });
  assert.equal(llm.available(), true);
  assert.equal(llm.warnings.length, 1);
  assert.match(llm.warnings[0], /Claude/);
  assert.match(llm.warnings[0], /자격 증명 없음/);

  await llm.run(['anthropic', 'openai'], task());
  assert.equal(anthropic.calls.length, 0);
  assert.equal(openai.calls.length, 1);
});

test('preflight: 모두 탈락하면 쓸 수 있는 AI가 없다고 알려 준다', async () => {
  const dead = () => {
    throw Object.assign(new Error('키 만료'), { unavailable: true });
  };
  const llm = createLlm({ openai: checked('openai', dead), anthropic: checked('anthropic', dead) });
  await llm.preflight();
  assert.equal(llm.available(), false);
  assert.equal(llm.warnings.length, 2);
});

test('preflight: 확인 중의 일시적인 오류(네트워크 등)로는 AI를 빼지 않는다', async () => {
  const openai = checked('openai', async () => {
    throw new Error('fetch failed');
  });
  const llm = createLlm({ openai });
  await llm.preflight();
  assert.equal(llm.available(), true);
  assert.deepEqual(await llm.run(['openai'], task()), { data: { n: 1 }, by: 'openai-x' });
});

test('preflight: 확인 기능이 없는 AI는 그대로 둔다', async () => {
  const llm = createLlm({ openai: provider('openai', ok({ n: 1 }, 'gpt-x')) });
  await llm.preflight();
  assert.equal(llm.available(), true);
  assert.deepEqual(llm.warnings, []);
});

test('run: 경고에서 계정을 가리키는 번호(조직·프로젝트 ID)도 가린다', async () => {
  const llm = createLlm({
    openai: provider('openai', fail('429 Rate limit reached for gpt-test in organization org-AbCdEf123456 (project proj_Zz91xY77aa) on tokens per min')),
  });
  assert.equal(await llm.run(['openai'], task()), null);
  const text = llm.warnings.join(' ');
  assert.ok(!text.includes('org-AbCdEf123456'), text);
  assert.ok(!text.includes('proj_Zz91xY77aa'), text);
  assert.match(text, /Rate limit reached/);
});

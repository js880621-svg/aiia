// GPT·Claude 연결 코드가 "무엇을 보내고, 받은 것을 어떻게 읽는지" 확인한다.
// 실제 API 대신 로컬 HTTP 서버가 각 API의 응답 형태 그대로 답한다.
// (실제 API가 이 요청을 받아 주는지는 키를 넣고 한 번 실행해야만 확인된다.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import Anthropic from '@anthropic-ai/sdk';
import { createOpenAIProvider } from '../updater/providers/openai.mjs';
import { createAnthropicProvider } from '../updater/providers/anthropic.mjs';

async function mockApi(t, responder) {
  const requests = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      const request = { method: req.method, url: req.url, headers: req.headers, body: body ? JSON.parse(body) : null };
      requests.push(request);
      const { status = 200, json } = responder(request, requests.length);
      res.writeHead(status, { 'content-type': 'application/json' });
      res.end(JSON.stringify(json));
    });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  return { origin: `http://127.0.0.1:${server.address().port}`, requests };
}

const TASK = {
  name: 'news',
  system: '지시문',
  user: '입력문',
  schema: {
    type: 'object',
    properties: { answer: { type: 'string' } },
    required: ['answer'],
    additionalProperties: false,
  },
  validate: (data) => data,
};

// ---------------------------------------------------------------- OpenAI

// Responses API의 응답 객체 (추론 항목 + 메시지 항목)
function openaiResponse(text, over = {}) {
  return {
    id: 'resp_0a1b2c3d4e5f',
    object: 'response',
    created_at: 1798070400,
    status: 'completed',
    error: null,
    incomplete_details: null,
    instructions: '지시문',
    max_output_tokens: null,
    model: 'gpt-test-2026-11-01',
    output: [
      { type: 'reasoning', id: 'rs_0a1b2c', summary: [] },
      {
        type: 'message',
        id: 'msg_0a1b2c',
        status: 'completed',
        role: 'assistant',
        content: [{ type: 'output_text', text, annotations: [] }],
      },
    ],
    parallel_tool_calls: true,
    previous_response_id: null,
    reasoning: { effort: 'low', summary: null },
    store: true,
    temperature: 1,
    text: { format: { type: 'json_schema', name: 'news', strict: true, schema: TASK.schema } },
    tool_choice: 'auto',
    tools: [],
    top_p: 1,
    truncation: 'disabled',
    usage: {
      input_tokens: 36,
      input_tokens_details: { cached_tokens: 0 },
      output_tokens: 87,
      output_tokens_details: { reasoning_tokens: 64 },
      total_tokens: 123,
    },
    user: null,
    metadata: {},
    ...over,
  };
}

test('GPT: 키가 없으면 연결을 만들지 않는다(null)', () => {
  assert.equal(createOpenAIProvider({ apiKey: '' }), null);
  assert.equal(createOpenAIProvider({}), null);
});

test('GPT: Responses API에 모델·지시·입력·엄격한 JSON 형식을 보내고, 답의 JSON을 객체로 돌려준다', async (t) => {
  const api = await mockApi(t, () => ({ json: openaiResponse('{"answer":"42"}') }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });

  assert.deepEqual(await provider.generate(TASK), { data: { answer: '42' }, model: 'gpt-test' });

  const [request] = api.requests;
  assert.equal(request.method, 'POST');
  assert.equal(request.url, '/v1/responses');
  assert.equal(request.headers.authorization, 'Bearer sk-test');
  assert.equal(request.body.model, 'gpt-test');
  assert.equal(request.body.instructions, '지시문');
  assert.equal(request.body.input, '입력문');
  assert.deepEqual(request.body.text.format, { type: 'json_schema', name: 'news', strict: true, schema: TASK.schema });
});

test('GPT: 답이 중간에 끊겼으면(incomplete) 이유를 담아 실패한다', async (t) => {
  const api = await mockApi(t, () => ({
    json: openaiResponse('{"answer":"4', { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }),
  }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.generate(TASK), /max_output_tokens/);
});

test('GPT: 답이 JSON이 아니면 실패한다', async (t) => {
  const api = await mockApi(t, () => ({ json: openaiResponse('죄송하지만 도와드릴 수 없습니다.') }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.generate(TASK), /JSON/);
});

test('GPT: 키가 틀리면(401) "이번 실행에서는 못 씀" 표시를 붙여 실패한다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: {
      error: {
        message: 'Incorrect API key provided: sk-test.',
        type: 'invalid_request_error',
        param: null,
        code: 'invalid_api_key',
      },
    },
  }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.generate(TASK), (err) => err.unavailable === true);
  assert.equal(api.requests.length, 1);
});

test('GPT: 키를 못 쓰는 이유(만료 등)를 오류에 담는다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: {
      error: {
        message: 'Your API key has expired. Create a new API key to continue.',
        type: 'invalid_request_error',
        param: null,
        code: 'expired_secret_key',
      },
    },
  }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.generate(TASK), /Your API key has expired/);
});

test('GPT check: 모델 정보를 조회해 키와 모델 이름이 유효한지 확인한다', async (t) => {
  const api = await mockApi(t, () => ({ json: { id: 'gpt-test', object: 'model', created: 1798070400, owned_by: 'openai' } }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await provider.check();
  assert.equal(api.requests[0].method, 'GET');
  assert.equal(api.requests[0].url, '/v1/models/gpt-test');
});

test('GPT check: 키가 만료됐으면 이유를 담아 "못 씀"으로 알린다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: { error: { message: 'Your API key has expired. Create a new API key to continue.', type: 'invalid_request_error', param: null, code: 'expired_secret_key' } },
  }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.check(), (err) => err.unavailable === true && /expired/.test(err.message));
});

test('GPT check: 없는 모델 이름이면 모델 이름을 담아 "못 씀"으로 알린다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 404,
    json: { error: { message: "The model 'gpt-typo' does not exist or you do not have access to it.", type: 'invalid_request_error', param: 'model', code: 'model_not_found' } },
  }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-typo', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.check(), (err) => err.unavailable === true && /gpt-typo/.test(err.message));
});

test('GPT check: 서버 쪽 일시 오류는 "못 씀"으로 단정하지 않는다', async (t) => {
  const api = await mockApi(t, () => ({ status: 400, json: { error: { message: 'Bad request', type: 'invalid_request_error', param: null, code: null } } }));
  const provider = createOpenAIProvider({ apiKey: 'sk-test', model: 'gpt-test', baseURL: `${api.origin}/v1` });
  await assert.rejects(provider.check(), (err) => err.unavailable !== true);
});

// ---------------------------------------------------------------- Claude

// Messages API의 응답 객체
function claudeMessage(content, over = {}) {
  return {
    id: 'msg_01XFDUDYJgAACzvnptvVoYEL',
    type: 'message',
    role: 'assistant',
    model: 'claude-test',
    content,
    stop_reason: 'end_turn',
    stop_sequence: null,
    usage: {
      input_tokens: 412,
      output_tokens: 96,
      cache_creation_input_tokens: 0,
      cache_read_input_tokens: 0,
    },
    ...over,
  };
}
const thinking = { type: 'thinking', thinking: '', signature: 'EqQBCkYIBxgCKkAxyz' };
const jsonText = (value) => ({ type: 'text', text: JSON.stringify(value) });

function claude(api, over = {}) {
  return createAnthropicProvider({ apiKey: 'sk-ant-test', model: 'claude-test', baseURL: api.origin, ...over });
}

test('Claude: Messages API에 모델·지시·입력·JSON 형식·거절 대비 설정을 보내고, 답의 JSON을 객체로 돌려준다', async (t) => {
  const api = await mockApi(t, () => ({ json: claudeMessage([thinking, jsonText({ answer: '42' })]) }));

  assert.deepEqual(await claude(api).generate(TASK), { data: { answer: '42' }, model: 'claude-test' });

  const [request] = api.requests;
  assert.equal(request.method, 'POST');
  assert.ok(request.url.startsWith('/v1/messages'), request.url);
  // 키를 어느 헤더에 싣는지는 SDK가 정한다. 넘겨준 키가 요청에 실렸는지만 본다.
  const authHeaders = [request.headers['x-api-key'], request.headers.authorization].filter(Boolean).join(' ');
  assert.ok(authHeaders.includes('sk-ant-test'), '넘겨준 API 키가 요청에 실려야 한다');
  assert.ok(String(request.headers['anthropic-beta']).includes('server-side-fallback-2026-07-01'));
  assert.equal(request.body.model, 'claude-test');
  assert.equal(request.body.fallbacks, 'default');
  assert.equal(request.body.system, '지시문');
  assert.deepEqual(request.body.messages, [{ role: 'user', content: '입력문' }]);
  assert.deepEqual(request.body.output_config.format, { type: 'json_schema', schema: TASK.schema });
});

test('Claude: 거절로 다른 모델이 이어서 답했으면, 마지막 글 블록을 읽고 실제로 답한 모델 이름을 돌려준다', async (t) => {
  const api = await mockApi(t, () => ({
    json: claudeMessage(
      [
        { type: 'text', text: '{"answer":"잘린' },
        { type: 'fallback', from: { model: 'claude-test' }, to: { model: 'claude-opus-4-8' } },
        thinking,
        jsonText({ answer: '42' }),
      ],
      { model: 'claude-opus-4-8' },
    ),
  }));
  assert.deepEqual(await claude(api).generate(TASK), { data: { answer: '42' }, model: 'claude-opus-4-8' });
});

test('Claude: 형식이 안 맞았다는 응답(schema_enforcement_failed)은 버리고 한 번 다시 요청한다', async (t) => {
  const api = await mockApi(t, (request, count) =>
    count === 1
      ? { json: claudeMessage([], { stop_reason: 'schema_enforcement_failed' }) }
      : { json: claudeMessage([thinking, jsonText({ answer: '42' })]) },
  );
  assert.deepEqual(await claude(api).generate(TASK), { data: { answer: '42' }, model: 'claude-test' });
  assert.equal(api.requests.length, 2);
});

test('Claude: 다시 요청해도 형식이 안 맞으면 실패한다(세 번째 요청은 하지 않는다)', async (t) => {
  const api = await mockApi(t, () => ({ json: claudeMessage([], { stop_reason: 'schema_enforcement_failed' }) }));
  await assert.rejects(claude(api).generate(TASK), /schema_enforcement_failed/);
  assert.equal(api.requests.length, 2);
});

test('Claude: 거절(refusal)이면 다시 요청하지 않고 실패한다', async (t) => {
  const api = await mockApi(t, () => ({
    json: claudeMessage([], {
      stop_reason: 'refusal',
      stop_details: { type: 'refusal', category: 'cyber', explanation: 'declined' },
    }),
  }));
  await assert.rejects(claude(api).generate(TASK), /refusal/);
  assert.equal(api.requests.length, 1);
});

test('Claude: 답이 길이 제한에 걸려 잘렸으면(max_tokens) 실패한다', async (t) => {
  const api = await mockApi(t, () => ({
    json: claudeMessage([{ type: 'text', text: '{"answer":"4' }], { stop_reason: 'max_tokens' }),
  }));
  await assert.rejects(claude(api).generate(TASK), /max_tokens/);
  assert.equal(api.requests.length, 1);
});

test('Claude: 키가 틀리면(401) "이번 실행에서는 못 씀" 표시를 붙여 실패한다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: {
      type: 'error',
      error: { type: 'authentication_error', message: 'invalid x-api-key' },
      request_id: 'req_011CSHoEeqs5C35K2UUqR7Fy',
    },
  }));
  await assert.rejects(claude(api).generate(TASK), (err) => err.unavailable === true);
  assert.equal(api.requests.length, 1);
});

test('Claude: 자격 증명을 찾지 못하면 "이번 실행에서는 못 씀" 표시를 붙여 실패한다', async () => {
  // SDK가 자격 증명을 찾지 못했을 때 던지는 오류를 그대로 재현한다
  const client = {
    beta: {
      messages: {
        create: async () => {
          throw new Anthropic.CredentialsError('Could not resolve authentication method.');
        },
      },
    },
  };
  const provider = createAnthropicProvider({ model: 'claude-test', client });
  await assert.rejects(provider.generate(TASK), (err) => err.unavailable === true);
});

test('Claude: 키를 못 쓰는 이유를 오류에 담는다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: {
      type: 'error',
      error: { type: 'authentication_error', message: 'invalid x-api-key' },
      request_id: 'req_011CSHoEeqs5C35K2UUqR7Fy',
    },
  }));
  await assert.rejects(claude(api).generate(TASK), /invalid x-api-key/);
});

test('Claude check: 모델 정보를 조회해 자격 증명과 모델 이름이 유효한지 확인한다', async (t) => {
  const api = await mockApi(t, () => ({
    json: {
      type: 'model',
      id: 'claude-test',
      display_name: 'Claude Test',
      created_at: '2026-11-01T00:00:00Z',
      max_input_tokens: 1000000,
      max_tokens: 128000,
    },
  }));
  await claude(api).check();
  assert.equal(api.requests[0].method, 'GET');
  assert.ok(api.requests[0].url.startsWith('/v1/models/claude-test'), api.requests[0].url);
});

test('Claude check: 키가 틀렸으면 이유를 담아 "못 씀"으로 알린다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 401,
    json: { type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' }, request_id: 'req_011CSHoEeqs5C35K2UUqR7Fy' },
  }));
  await assert.rejects(claude(api).check(), (err) => err.unavailable === true && /invalid x-api-key/.test(err.message));
});

test('Claude check: 없는 모델 이름이면 모델 이름을 담아 "못 씀"으로 알린다', async (t) => {
  const api = await mockApi(t, () => ({
    status: 404,
    json: { type: 'error', error: { type: 'not_found_error', message: 'model: claude-typo' }, request_id: 'req_011CSHoEeqs5C35K2UUqR7Fy' },
  }));
  await assert.rejects(claude(api, { model: 'claude-typo' }).check(), (err) => err.unavailable === true && /claude-typo/.test(err.message));
});

test('Claude check: 자격 증명을 찾지 못하면 "못 씀"으로 알린다', async () => {
  const client = {
    models: {
      retrieve: async () => {
        throw new Anthropic.CredentialsError('Could not resolve authentication method.');
      },
    },
  };
  const provider = createAnthropicProvider({ model: 'claude-test', client });
  await assert.rejects(provider.check(), (err) => err.unavailable === true);
});

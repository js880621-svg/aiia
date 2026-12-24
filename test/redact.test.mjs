// 공개되는 데이터 파일에 실리는 오류 문구에서 키·계정 번호처럼 보이는 글자를 가린다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefError, maskSecrets } from '../updater/redact.mjs';
import { cleanSecrets } from '../updater/env.mjs';

test('maskSecrets: API 키와 GitHub 토큰을 가린다', () => {
  const text = maskSecrets('Incorrect API key provided: sk-proj-abcDEF123_456. token ghp_abcdefghijklmnopqrstuvwxyz0123456789 / github_pat_11ABCDEFG0abcdefghijkl_mnop');
  assert.ok(!/sk-proj|ghp_|github_pat_/.test(text), text);
  assert.match(text, /Incorrect API key provided/);
});

test('briefError: 줄바꿈이 섞인 키는 뒷부분까지 통째로 가린다(Bearer 뒤의 값 전체)', () => {
  const text = briefError(new Error('Headers.append: "Bearer sk-proj-FAKEAAAA\nFAKEBBBBtail" is an invalid header value.'));
  assert.ok(!text.includes('FAKEAAAA') && !text.includes('FAKEBBBBtail'), text);
  assert.match(text, /is an invalid header value/);
});

test('briefError: 따옴표 없이 적힌 Bearer 값도 가린다', () => {
  const text = briefError(new Error('request failed: Authorization: Bearer abc.def-ghi_123 rejected'));
  assert.ok(!text.includes('abc.def-ghi_123'), text);
  assert.match(text, /rejected/);
});

test('briefError: 계정을 가리키는 번호(조직·프로젝트 ID, UUID)를 가린다', () => {
  const openai = briefError(new Error('Rate limit reached in organization org-AbCdEf123456 (project proj_Zz91xY77aa) on tokens per min'));
  assert.ok(!/org-AbCdEf123456|proj_Zz91xY77aa/.test(openai), openai);
  const claude = briefError(new Error('rate limit for your organization (3c1234ab-1111-4222-8333-abcdefabcdef) of 30,000 input tokens per minute'));
  assert.ok(!claude.includes('3c1234ab-1111-4222-8333-abcdefabcdef'), claude);
  assert.match(claude, /30,000 input tokens per minute/);
});

test('maskSecrets: 보통 낱말·날짜·모델 이름은 건드리지 않는다', () => {
  const text = 'user-friendly agents, HTTP 429, gpt-6.3-astra, claude-opus-5-6, 2026-12-24, 뉴스 12건';
  assert.equal(maskSecrets(text), text);
});

test('briefError: 줄바꿈을 없애고 240자에서 자른다', () => {
  assert.equal(briefError(new Error('첫 줄\n  둘째 줄')), '첫 줄 둘째 줄');
  assert.equal(briefError(new Error('가'.repeat(500))).length, 240);
  assert.equal(briefError('문자열 오류'), '문자열 오류');
});

// ---------- cleanSecrets: 환경 변수로 받은 키 다듬기

test('cleanSecrets: 빈 값은 없는 것으로 치고(등록하지 않은 secret), 키에 섞인 공백·줄바꿈은 떼어 낸다', () => {
  const env = { OPENAI_API_KEY: ' sk-proj-AAAA\nBBBB \n', ANTHROPIC_API_KEY: '', GITHUB_TOKEN: 'ghs_x\r\n', OPENAI_MODEL: 'gpt test' };
  cleanSecrets(env, ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'GITHUB_TOKEN']);
  assert.equal(env.OPENAI_API_KEY, 'sk-proj-AAAABBBB');
  assert.equal('ANTHROPIC_API_KEY' in env, false);
  assert.equal(env.GITHUB_TOKEN, 'ghs_x');
  assert.equal(env.OPENAI_MODEL, 'gpt test', '이름을 주지 않은 값은 건드리지 않는다');
});

test('cleanSecrets: 공백뿐인 값도 없는 것으로 친다', () => {
  const env = { OPENAI_API_KEY: ' \n ' };
  cleanSecrets(env, ['OPENAI_API_KEY']);
  assert.equal('OPENAI_API_KEY' in env, false);
});

test('briefError: 서비스가 가운데를 별표로 가려 보낸 키도 통째로 가린다(끝 몇 글자가 남지 않게)', () => {
  const text = briefError(new Error('Incorrect API key provided: OPENAI_A***********************3xYz. You can find your API key at the dashboard.'));
  assert.ok(!text.includes('3xYz'), text);
  assert.ok(!text.includes('OPENAI_A'), text);
  assert.match(text, /Incorrect API key provided/);
  assert.match(text, /dashboard/);
});

test('briefError: 작업 공간 번호(wrkspc_…)를 가린다', () => {
  const text = briefError(new Error('This request would exceed the rate limit for workspace wrkspc_01JwQvzr7rXLA5AGx3HKfFUJ.'));
  assert.ok(!text.includes('wrkspc_01JwQvzr7rXLA5AGx3HKfFUJ'), text);
  assert.match(text, /rate limit for workspace/);
});

test('maskSecrets: 별표 한두 개가 섞인 보통 글은 건드리지 않는다', () => {
  const text = '별 2개(**)와 곱셈 3 * 4, 각주* 표시';
  assert.equal(maskSecrets(text), text);
});

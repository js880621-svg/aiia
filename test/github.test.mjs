import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrendQueries,
  searchUrl,
  normalizeRepo,
  isJunkRepo,
  classifyRepo,
  selectTrends,
  cleanReadme,
  categoryPicture,
} from '../updater/github.mjs';

const NOW = new Date('2026-12-24T12:00:00.000Z');

// GitHub 검색 API가 돌려주는 저장소 항목 중 이 앱이 읽는 필드
function apiRepo(over = {}) {
  return {
    id: 1,
    full_name: 'octo/tool',
    html_url: 'https://github.com/octo/tool',
    description: 'An AI tool',
    stargazers_count: 1000,
    language: 'Python',
    topics: [],
    created_at: '2026-12-14T12:00:00Z',
    pushed_at: '2026-12-23T00:00:00Z',
    fork: false,
    archived: false,
    ...over,
  };
}

test('buildTrendQueries: 두 검색 모두 한국 시간 직전 금요일부터 목요일까지만 모은다', () => {
  const queries = buildTrendQueries(NOW);
  assert.deepEqual(queries.map((q) => q.id), ['general', 'tools']);
  for (const { q } of queries) assert.ok(q.endsWith(' created:2026-12-11T00:00:00+09:00..2026-12-17T23:59:59+09:00'), q);
});

test('buildTrendQueries: GitHub 검색 한도(논리 연산자 5개)를 넘지 않는다', () => {
  for (const { q } of buildTrendQueries(NOW)) {
    const operators = q.match(/\b(AND|OR|NOT)\b/g) || [];
    assert.ok(operators.length <= 5, `${q} → ${operators.length}개`);
  }
});

test('searchUrl: 검색어를 URL 인코딩하고 별 개수 내림차순으로 요청한다', () => {
  assert.equal(
    searchUrl('mcp created:>2026-11-24'),
    'https://api.github.com/search/repositories?q=mcp%20created%3A%3E2026-11-24&sort=stars&order=desc&per_page=30',
  );
});

test('normalizeRepo: 공개 후 지난 날수와 하루 평균 별 수를 계산한다', () => {
  assert.deepEqual(normalizeRepo(apiRepo(), NOW), {
    id: 'octo/tool',
    name: 'octo/tool',
    url: 'https://github.com/octo/tool',
    description: 'An AI tool',
    stars: 1000,
    language: 'Python',
    topics: [],
    createdAt: '2026-12-14T12:00:00Z',
    ageDays: 10,
    starsPerDay: 100,
  });
});

test('normalizeRepo: 하루가 안 된 저장소는 1일로 계산한다(0으로 나누지 않는다)', () => {
  const repo = normalizeRepo(apiRepo({ created_at: '2026-12-24T06:00:00Z', stargazers_count: 300 }), NOW);
  assert.equal(repo.ageDays, 1);
  assert.equal(repo.starsPerDay, 300);
});

test('normalizeRepo: 설명·언어·토픽이 비어 있어도 형태를 맞춘다', () => {
  const repo = normalizeRepo(apiRepo({ description: null, language: null, topics: undefined }), NOW);
  assert.equal(repo.description, '');
  assert.equal(repo.language, null);
  assert.deepEqual(repo.topics, []);
});

test('isJunkRepo: 포크·보관됨·설명 없음·별 50개 미만은 걸러 낸다', () => {
  const base = normalizeRepo(apiRepo(), NOW);
  assert.equal(isJunkRepo(base, apiRepo()), false);
  assert.equal(isJunkRepo(base, apiRepo({ fork: true })), true);
  assert.equal(isJunkRepo(base, apiRepo({ archived: true })), true);
  assert.equal(isJunkRepo({ ...base, description: '' }, apiRepo()), true);
  assert.equal(isJunkRepo({ ...base, stars: 49 }, apiRepo()), true);
});

test('isJunkRepo: 성인물·치트 등 학습과 무관한 저장소는 걸러 낸다', () => {
  const base = normalizeRepo(apiRepo(), NOW);
  for (const over of [
    { description: 'Uncensored AI image & video generator for adults (18+).' },
    { description: 'Create hot AI photos and videos without all the annoying limits.', topics: ['uncensored-ai-image-video-generator'] },
    { name: 'someone/Anime-AI-Waifu-Generator' },
    { description: 'Free aimbot and cheat menu with AI detection bypass' },
  ]) {
    assert.equal(isJunkRepo({ ...base, ...over }, apiRepo()), true, JSON.stringify(over));
  }
});

test('classifyRepo: MCP·플러그인·스킬·확장은 tools, 나머지는 new', () => {
  const base = normalizeRepo(apiRepo(), NOW);
  assert.equal(classifyRepo({ ...base, topics: ['mcp'] }), 'tools');
  assert.equal(classifyRepo({ ...base, description: 'A Claude Code plugin for reviewing diffs' }), 'tools');
  assert.equal(classifyRepo({ ...base, topics: ['agent-skills', 'codex'] }), 'tools');
  assert.equal(classifyRepo({ ...base, name: 'openai/mcpfs', description: 'MCP Filesystem Tools' }), 'tools');
  assert.equal(classifyRepo({ ...base, description: 'A 3D modeling, lighting and rendering engine for AI agents.' }), 'new');
  assert.equal(classifyRepo({ ...base, description: 'Text to whole songs on your own computer' }), 'new');
});

test('selectTrends: 중복·불량 저장소를 빼고 두 묶음으로 나눠 하루 평균 별 수 순으로 정렬한다', () => {
  const raw = [
    apiRepo({ full_name: 'a/slow', html_url: 'https://github.com/a/slow', stargazers_count: 500 }), // 50/일
    apiRepo({ full_name: 'a/fast', html_url: 'https://github.com/a/fast', stargazers_count: 4000 }), // 400/일
    apiRepo({ full_name: 'a/fast', html_url: 'https://github.com/a/fast', stargazers_count: 4000 }), // 두 검색에 모두 나온 중복
    apiRepo({ full_name: 'b/mcp-kit', html_url: 'https://github.com/b/mcp-kit', description: 'MCP server toolkit', stargazers_count: 2000 }), // 200/일
    apiRepo({ full_name: 'b/plugin', html_url: 'https://github.com/b/plugin', description: 'Claude Code plugin pack', stargazers_count: 3000 }), // 300/일
    apiRepo({ full_name: 'x/fork', html_url: 'https://github.com/x/fork', fork: true, stargazers_count: 9000 }),
    apiRepo({ full_name: 'x/nsfw', html_url: 'https://github.com/x/nsfw', description: 'Uncensored NSFW AI generator', stargazers_count: 9000 }),
  ];
  const sections = selectTrends(raw, NOW);
  assert.deepEqual(
    sections.map((s) => [s.id, s.items.map((r) => r.id)]),
    [
      ['new', ['a/fast', 'a/slow']],
      ['tools', ['b/plugin', 'b/mcp-kit']],
    ],
  );
  assert.equal(typeof sections[0].label, 'string');
  assert.ok(sections[0].label.length > 0);
});

test('selectTrends: 묶음마다 perSection개까지만 남기고, 빈 묶음은 만들지 않는다', () => {
  const raw = [1, 2, 3, 4].map((n) =>
    apiRepo({ full_name: `a/r${n}`, html_url: `https://github.com/a/r${n}`, stargazers_count: n * 1000 }),
  );
  const sections = selectTrends(raw, NOW, { perSection: 2 });
  assert.deepEqual(
    sections.map((s) => [s.id, s.items.map((r) => r.id)]),
    [['new', ['a/r4', 'a/r3']]],
  );
});

test('selectTrends: perSection을 주지 않으면 묶음을 자르지 않는다(몇 개를 실을지는 부르는 쪽이 정한다)', () => {
  const raw = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) =>
    apiRepo({ full_name: `a/r${n}`, html_url: `https://github.com/a/r${n}`, stargazers_count: n * 1000 }),
  );
  assert.equal(selectTrends(raw, NOW)[0].items.length, 9);
});

test('cleanReadme: 배지·이미지·HTML·링크 문법을 걷어 내고 글자만 남긴다', () => {
  const md = `<p align="center"><img src="logo.png" width="200"></p>

# Bob

[![CI](https://img.shields.io/badge/ci-passing-green)](https://example.com/ci) ![shot](docs/shot.png)

A **3D modeling** engine for [AI agents](https://example.com/agents).

## Install
\`\`\`bash
pip install bob
\`\`\`
`;
  assert.equal(cleanReadme(md), 'Bob A 3D modeling engine for AI agents. Install pip install bob');
});

test('cleanReadme: 너무 길면 한도에서 자른다', () => {
  const result = cleanReadme('가'.repeat(50), 10);
  assert.equal(result, `${'가'.repeat(9)}…`);
});

// ---------- 욕설이 든 이름, 종류별 일반 그림

test('isJunkRepo: 이름이나 설명에 욕설이 든 저장소는 걸러 낸다', () => {
  for (const name of ['gary23w/f-ck_data_brokers', 'x/fuck-ads', 'x/f*ck-tracking']) {
    assert.equal(isJunkRepo(normalizeRepo(apiRepo({ full_name: name }), NOW)), true, name);
  }
});

test('categoryPicture: 종류(MCP, 에이전트, 플러그인·스킬)를 알 수 있으면 규칙에 맞는 일반 흐름 그림을 준다', async () => {
  const { ICON_NAMES } = await import('../app/src/icons.js');
  const { checkPicture } = await import('../app/src/picture.js');
  const repo = (over) => normalizeRepo(apiRepo(over), NOW);
  const cases = [
    [repo({ full_name: 'b/kit', description: 'MCP server toolkit', topics: [] }), /MCP/],
    [repo({ full_name: 'a/fast', description: 'An agent runtime', topics: [] }), /계획|실행/],
    [repo({ full_name: 'c/tools', description: 'Claude Code plugin pack', topics: [] }), /기능/],
  ];
  for (const [item, expected] of cases) {
    const picture = categoryPicture(item);
    assert.equal(checkPicture(picture, ICON_NAMES), null, JSON.stringify(picture));
    assert.ok(picture.steps.some((step) => expected.test(step.label)), `${item.id}: ${JSON.stringify(picture.steps)}`);
    assert.ok(picture.caption, '일반적인 그림임을 밝히는 설명이 있어야 한다');
  }
});

test('categoryPicture: 종류를 알 수 없으면 그림을 만들지 않는다(틀린 그림보다 없는 편이 낫다)', () => {
  assert.equal(categoryPicture(normalizeRepo(apiRepo({ full_name: 'd/notes', description: 'Notes on training small models', topics: [] }), NOW)), null);
});

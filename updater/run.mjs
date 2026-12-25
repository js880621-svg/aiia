// 하루 한 번 실행하는 업데이트 작업.
//   npm run update
// 뉴스·트렌드를 수집하고 GPT·Claude로 정리해 app/data/latest.json과 concepts.json을 쓴다.
//
// 환경 변수 (모두 선택):
//   OPENAI_API_KEY     GPT 사용
//   ANTHROPIC_API_KEY  Claude 사용 (없으면 `ant auth login` 프로필을 찾는다)
//   OPENAI_MODEL, ANTHROPIC_MODEL  모델 바꾸기
//   GITHUB_TOKEN       GitHub API 한도 늘리기
// 키가 하나도 없으면 AI 요약 없이 원문 제목·발췌와 기본 사전으로 만든다.
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHAPTERS } from '../app/src/curriculum.js';
import { LINEUP } from '../app/src/lineup.js';
import { FEEDS } from './config.mjs';
import { cleanSecrets } from './env.mjs';
import { GLOSSARY } from './glossary.mjs';
import { createFetchers } from './http.mjs';
import { createLlm } from './llm.mjs';
import { buildEdition } from './pipeline.mjs';
import { createAnthropicProvider, DEFAULT_ANTHROPIC_MODEL } from './providers/anthropic.mjs';
import { createOpenAIProvider, DEFAULT_OPENAI_MODEL } from './providers/openai.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(here, '../app/data');

async function readJson(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback; // 첫 실행
    throw new Error(`${file}을(를) 읽을 수 없음: ${err.message}`);
  }
}

// 앞 판(직전 latest.json). 거기 실린 기사를 다음 날 다시 싣지 않는 데 쓴다(shown.mjs).
// 없거나 깨져 있어도 업데이트를 멈추지 않는다: 그때는 거르지 않고 만든다.
async function readPrevious(file) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

// 쓰는 도중에 멈춰도 앱이 깨진 파일을 읽지 않도록, 임시 파일에 쓴 뒤 이름을 바꾼다.
async function writeJson(file, value) {
  const temp = `${file}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  await rename(temp, file);
}

function createProviders(env) {
  // 빈 값(등록하지 않은 secret)은 "없음"으로 다루고, 붙여 넣다 섞인 공백·줄바꿈은 떼어 낸다.
  cleanSecrets(env, ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'GITHUB_TOKEN']);
  const providers = {
    anthropic: createAnthropicProvider({ model: env.ANTHROPIC_MODEL || DEFAULT_ANTHROPIC_MODEL }),
  };
  const openai = createOpenAIProvider({ apiKey: env.OPENAI_API_KEY, model: env.OPENAI_MODEL || DEFAULT_OPENAI_MODEL });
  if (openai) providers.openai = openai;
  return providers;
}

async function main() {
  const env = process.env;
  const llm = createLlm(createProviders(env));
  const { fetchText, fetchJson } = createFetchers({ githubToken: env.GITHUB_TOKEN });

  const conceptsFile = path.join(dataDir, 'concepts.json');
  const history = await readJson(conceptsFile, []);

  console.log('AIIA 업데이트 시작: 뉴스와 트렌드를 모으는 중…');
  const { latest, concepts } = await buildEdition({
    now: new Date(),
    feeds: FEEDS,
    chapters: CHAPTERS.map(({ id, title }) => ({ id, title })),
    glossary: GLOSSARY,
    history,
    previous: await readPrevious(path.join(dataDir, 'latest.json')),
    lineupRepos: LINEUP.map((entry) => entry.repo),
    fetchText,
    fetchJson,
    llm,
  });

  await mkdir(dataDir, { recursive: true });
  await writeJson(path.join(dataDir, 'latest.json'), latest);
  await writeJson(conceptsFile, concepts);

  const repoCount = latest.trends.sections.reduce((sum, section) => sum + section.items.length, 0);
  const pictured = latest.trends.sections.reduce((sum, section) => sum + section.items.filter((repo) => repo.picture).length, 0);
  const summarized = (items) => items.filter((item) => item.summaryKo).length;
  console.log(`\n${latest.date} 판 완성`);
  console.log(`  국내 뉴스 ${latest.newsKr.items.length}건 (AI 요약 ${summarized(latest.newsKr.items)}건)`);
  console.log(`  해외 뉴스 ${latest.news.length}건 (AI 요약 ${summarized(latest.news)}건)`);
  console.log(`  트렌드 ${repoCount}개 저장소 (그림 ${pictured}개), 라인업 별 수 ${Object.keys(latest.trends.lineupStars).length}/${LINEUP.length}개`);
  const before = latest.shown.filter((entry) => entry.date < latest.date);
  console.log(`  다시 싣지 않는 기사  앞선 ${before.length}일치 ${before.reduce((sum, entry) => sum + entry.urls.length, 0)}건`);
  console.log(`  개념   ${latest.concept.term} (${latest.concept.by})`);
  console.log(`  모델   GPT: ${latest.meta.models.openai ?? '사용 안 함'} / Claude: ${latest.meta.models.anthropic ?? '사용 안 함'}`);
  for (const failure of latest.meta.sources.failed) console.log(`  수집 실패  ${failure.name}: ${failure.error}`);
  for (const warning of latest.meta.warnings) console.log(`  주의  ${warning}`);
}

main().catch((err) => {
  console.error(`\n업데이트 실패: ${err.message}`);
  console.error('기존 데이터 파일은 그대로 두었습니다.');
  process.exitCode = 1;
});

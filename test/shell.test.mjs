// 앱 껍데기(HTML, 화면 코드, 서비스 워커에 적어 넣는 파일 목록, 배포 절차)가 서로 어긋나지 않았는지 본다.
// 브라우저 없이 파일만 읽어서 확인하는, 값싼 안전망이다. (서비스 워커의 동작은 sw.test.mjs가 실제로 돌려 본다.)
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { BASIC_SETS } from '../app/src/basics.js';
import { CHAPTERS } from '../app/src/curriculum.js';
import { ICON_NAMES } from '../app/src/icons.js';
import { parseRoute } from '../app/src/view.js';
import { shellManifest, stampSw, stampedSw } from '../scripts/shell.mjs';

const APP = new URL('../app/', import.meta.url);
const APP_DIR = fileURLToPath(APP);
const read = (file) => readFileSync(new URL(file, APP), 'utf8');

const html = read('index.html');
const sw = read('sw.js');
const main = read('src/main.js');
const workflow = readFileSync(new URL('../.github/workflows/daily.yml', import.meta.url), 'utf8');

// ---------------------------------------------------------------- 파일들이 서로 맞는가

test('index.html이 부르는 파일은 모두 실제로 있다', () => {
  const refs = [...html.matchAll(/\b(?:href|src)="(\.\/[^"#]+)"/g)].map((match) => match[1]);
  assert.ok(refs.includes('./src/main.js') && refs.includes('./src/styles.css') && refs.includes('./manifest.webmanifest'), refs.join(' '));
  for (const ref of refs) assert.ok(existsSync(new URL(ref, APP)), `없는 파일: ${ref}`);
});

test('설치 정보(manifest)가 가리키는 아이콘은 모두 실제로 있다', () => {
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.ok(manifest.icons.length >= 2);
  for (const icon of manifest.icons) assert.ok(existsSync(new URL(icon.src, APP)), `없는 아이콘: ${icon.src}`);
});

test('화면 코드가 불러오는 모듈은 모두 실제로 있다', () => {
  const names = readdirSync(new URL('src/', APP)).filter((name) => name.endsWith('.js'));
  assert.ok(names.includes('main.js'));
  for (const name of names) {
    for (const [, target] of read(`src/${name}`).matchAll(/from '(\.[^']+)'/g)) {
      assert.ok(existsSync(new URL(target, new URL(`src/${name}`, APP))), `${name}가 없는 모듈을 불러온다: ${target}`);
    }
  }
});

// 없는 이름을 불러오면 브라우저에서 화면 코드 전체가 시작조차 하지 못한다(빈 화면). 테스트는 main.js를 직접
// 불러올 수 없으므로(브라우저 전용) 이름이 맞는지를 여기서 따로 본다.
test('화면 코드가 다른 모듈에서 불러오는 이름은 그 모듈이 실제로 내보내는 것이다', async () => {
  const names = readdirSync(new URL('src/', APP)).filter((name) => name.endsWith('.js'));
  let checked = 0;
  for (const name of names) {
    const from = new URL(`src/${name}`, APP);
    for (const [, list, target] of read(`src/${name}`).matchAll(/import\s*\{([^}]*)\}\s*from\s*'(\.[^']+)'/g)) {
      const exported = await import(new URL(target, from));
      for (const item of list.split(',')) {
        const wanted = item.trim().split(/\s+as\s+/)[0];
        if (wanted === '') continue;
        assert.ok(wanted in exported, `${name}가 ${target}에 없는 이름을 불러온다: ${wanted}`);
        checked += 1;
      }
    }
  }
  assert.ok(checked > 20, `확인한 이름이 너무 적다: ${checked}`);
  // 위 검사가 놓치는 꼴(통째로 불러오기, 이름 없이 불러오기)은 쓰지 않는다
  for (const name of names) assert.doesNotMatch(read(`src/${name}`), /import\s+(?:\*|[A-Za-z_$][\w$]*\s*(?:,|from))|import\s*\(/, name);
});

test('아래 탭은 국내 뉴스 · 해외 뉴스 · 트렌드 · 학습 네 개이고, 주소가 탭과 맞는다', () => {
  const tabs = [...html.matchAll(/<a href="([^"]+)" data-tab="([^"]+)" data-icon="([^"]+)"><span>([^<]+)<\/span><\/a>/g)];
  assert.deepEqual(
    tabs.map(([, , , , label]) => label),
    ['국내 뉴스', '해외 뉴스', '트렌드', '학습'],
  );
  for (const [, href, tab, iconName] of tabs) {
    assert.equal(parseRoute(href).tab, tab, `${href} 주소가 ${tab} 탭으로 가지 않는다`);
    assert.ok(ICON_NAMES.includes(iconName), `없는 아이콘: ${iconName}`);
  }
});

test('화면 코드가 쓰는 아이콘은 모두 아이콘 목록에 있다', () => {
  const used = [...main.matchAll(/\bicon\('([^']+)'\)/g)].map((match) => match[1]);
  assert.ok(used.length > 0);
  for (const name of used) assert.ok(ICON_NAMES.includes(name), `없는 아이콘: ${name}`);
});

test('화면 코드가 찾는 요소가 HTML에 있다', () => {
  for (const [, id] of main.matchAll(/getElementById\('([^']+)'\)/g)) {
    assert.ok(html.includes(`id="${id}"`), `index.html에 id="${id}"가 없다`);
  }
  assert.match(html, /<form[^>]*id="search-form"[^>]*role="search"/);
  assert.match(html, /<label[^>]*for="search-input"/);
});

test('보안 정책을 지킨다: HTML 안에 스크립트·스타일을 직접 쓰지 않고, 수집한 글을 HTML로 해석하지 않는다', () => {
  assert.match(html, /Content-Security-Policy/);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/, 'src 없는 <script>');
  assert.doesNotMatch(html, /<style[\s>]/);
  assert.doesNotMatch(html, /\sstyle="/);
  assert.doesNotMatch(html, /\son[a-z]+="/, 'onclick 같은 속성');
  assert.doesNotMatch(main, /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  assert.doesNotMatch(main, /\.style\.|setAttribute\('style'/, 'CSP가 막는 인라인 스타일');
});

test('브랜드: AI Insight Academy와 "매일, AI를 읽다."가 첫 화면과 설치 정보에 있다', () => {
  assert.match(html, /AI Insight Academy/);
  assert.match(html, /매일, AI를 읽다\./);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.short_name, 'AIIA');
  assert.match(manifest.name, /AI Insight Academy/);
  assert.match(manifest.description, /매일, AI를 읽다\./);
  assert.doesNotMatch(html + main + JSON.stringify(manifest), /공부/, '"공부" 대신 "학습"을 쓴다');
  // 앱에 들어 있는 학습 내용(기초 용어, 단계별 과정)에도 쓰지 않는다
  for (const [name, content] of Object.entries({ BASIC_SETS, CHAPTERS })) {
    assert.doesNotMatch(JSON.stringify(content), /공부/, `${name}에 "공부"가 남아 있다`);
  }
});

test('스크립트가 돌지 않을 때 보일 안내가 HTML에 들어 있다(빈 화면으로 두지 않는다)', () => {
  assert.match(html, /class="boot-note"/);
  assert.match(read('src/styles.css'), /\.boot-note\s*\{/);
});

// ---------------------------------------------------------------- 서비스 워커에 찍는 도장

test('shellManifest: 실제 app/ 폴더의 앱 파일을 빠짐없이 담고, 데이터와 sw.js는 담지 않는다', async () => {
  const manifest = await shellManifest(APP_DIR);
  const listed = Object.keys(manifest.files);

  for (const name of readdirSync(new URL('src/', APP))) assert.ok(listed.includes(`./src/${name}`), `./src/${name}`);
  for (const name of readdirSync(new URL('icons/', APP))) assert.ok(listed.includes(`./icons/${name}`), `./icons/${name}`);
  for (const file of ['./index.html', './manifest.webmanifest', './licenses/lucide.txt']) assert.ok(listed.includes(file), file);
  // index.html이 부르는 파일은 모두 목록에 있어야 오프라인에서 열린다
  for (const [, ref] of html.matchAll(/\b(?:href|src)="(\.\/[^"#]+)"/g)) assert.ok(listed.includes(ref), ref);

  assert.ok(!listed.some((file) => file.startsWith('./data/')), '데이터는 날마다 바뀌므로 앱 파일 목록에 넣지 않는다');
  assert.ok(!listed.includes('./sw.js'));
  assert.ok(listed.every((file) => /^[0-9a-f]{64}$/.test(manifest.files[file])));
  assert.match(manifest.version, /^[0-9a-f]{12}$/);
});

test('shellManifest: 같은 파일이면 같은 도장, 파일 내용이 한 글자라도 바뀌면 다른 도장이 나온다(데이터가 바뀌는 것은 상관없다)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'aiia-shell-'));
  mkdirSync(path.join(dir, 'src'));
  mkdirSync(path.join(dir, 'data'));
  writeFileSync(path.join(dir, 'index.html'), '<html></html>');
  writeFileSync(path.join(dir, 'src', 'main.js'), 'console.log(1)');
  writeFileSync(path.join(dir, 'sw.js'), 'const SHELL = null;');
  writeFileSync(path.join(dir, 'data', 'latest.json'), '{"date":"2026-12-24"}');

  const first = await shellManifest(dir);
  assert.deepEqual(Object.keys(first.files), ['./index.html', './src/main.js']);
  assert.deepEqual(await shellManifest(dir), first);

  writeFileSync(path.join(dir, 'data', 'latest.json'), '{"date":"2026-12-25"}');
  assert.equal((await shellManifest(dir)).version, first.version, '날마다 바뀌는 데이터는 앱 파일의 도장을 바꾸지 않는다');

  writeFileSync(path.join(dir, 'src', 'main.js'), 'console.log(2)');
  const changed = await shellManifest(dir);
  assert.notEqual(changed.version, first.version);
  assert.notEqual(changed.files['./src/main.js'], first.files['./src/main.js']);
  assert.equal(changed.files['./index.html'], first.files['./index.html']);
});

test('shellManifest: 점으로 시작하는 파일과 폴더는 담지 않는다(배포 묶음에서 빠지므로, 담으면 설치가 늘 실패한다)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'aiia-shell-'));
  mkdirSync(path.join(dir, 'src'));
  mkdirSync(path.join(dir, '.cache'));
  writeFileSync(path.join(dir, 'index.html'), '<html></html>');
  writeFileSync(path.join(dir, '.nojekyll'), '');
  writeFileSync(path.join(dir, 'src', '.DS_Store'), 'x');
  writeFileSync(path.join(dir, '.cache', 'note.txt'), 'x');
  writeFileSync(path.join(dir, 'src', 'main.js'), 'console.log(1)');
  writeFileSync(path.join(dir, 'src', 'a.b.js'), 'console.log(2)'); // 이름 가운데의 점은 상관없다

  assert.deepEqual(Object.keys((await shellManifest(dir)).files), ['./index.html', './src/a.b.js', './src/main.js']);
});

test('저장소의 sw.js는 도장이 없는 상태로 둔다(도장은 배포할 때와 미리보기 서버가 찍는다)', () => {
  assert.match(sw, /^const SHELL = null;/m);
});

test('stampSw: sw.js에 도장을 찍고, 이미 찍힌 것에 다시 찍어도 된다', () => {
  const one = { version: 'aaaaaaaaaaaa', files: { './index.html': 'a'.repeat(64) } };
  const two = { version: 'bbbbbbbbbbbb', files: { './index.html': 'b'.repeat(64) } };
  const stamped = stampSw(sw, one);
  assert.ok(stamped.includes(`const SHELL = ${JSON.stringify(one)};`));
  assert.doesNotMatch(stamped, /^const SHELL = null;/m);
  assert.equal(stamped.split('\n').length, sw.split('\n').length, '줄 수는 그대로');

  const again = stampSw(stamped, two);
  assert.ok(again.includes(`const SHELL = ${JSON.stringify(two)};`));
  assert.ok(!again.includes('aaaaaaaaaaaa'));

  assert.throws(() => stampSw('// 도장 찍을 자리가 없는 파일', one), /SHELL/);
});

test('stampedSw: app/ 폴더의 sw.js에 그 폴더의 도장을 찍어 돌려준다(파일은 고치지 않는다)', async () => {
  const stamped = await stampedSw(APP_DIR);
  const manifest = await shellManifest(APP_DIR);
  assert.ok(stamped.includes(`"version":"${manifest.version}"`));
  assert.match(read('sw.js'), /^const SHELL = null;/m);
});

// ---------------------------------------------------------------- 배포 절차

test('배포 절차: 도장은 데이터 커밋 뒤, 배포 묶음을 만들기 전에 찍는다', () => {
  const commit = workflow.indexOf('git add app/data');
  const stamp = workflow.indexOf('node scripts/stamp.mjs');
  const upload = workflow.indexOf('actions/upload-pages-artifact');
  assert.ok(commit !== -1 && stamp !== -1 && upload !== -1);
  assert.ok(commit < stamp, '도장 찍힌 sw.js가 저장소에 커밋되면 안 된다');
  assert.ok(stamp < upload, '도장을 찍은 뒤에 배포 묶음을 만들어야 한다');
});

test('배포 절차: main이 아닌 가지에서는 커밋도 배포도 하지 않는다', () => {
  const stepOf = (marker) => {
    const at = workflow.indexOf(marker);
    assert.ok(at !== -1, marker);
    const start = workflow.lastIndexOf('\n      - ', at);
    const end = workflow.indexOf('\n      - ', at);
    return workflow.slice(start, end === -1 ? undefined : end);
  };
  for (const marker of ['git add app/data', 'node scripts/stamp.mjs', 'actions/configure-pages', 'actions/upload-pages-artifact']) {
    assert.match(stepOf(marker), /if: .*github\.ref == 'refs\/heads\/main'/, marker);
  }
  const deploy = workflow.slice(workflow.indexOf('\n  deploy:'));
  assert.match(deploy, /if: github\.ref == 'refs\/heads\/main'/);
});

// 수집하는 사이에 누가 main에 올려 데이터 올리기가 거절되면, main의 새 끝으로 옮겨 가 오늘 데이터를 통째로 다시 얹는다.
test('배포 절차: 올리기가 거절되면 두 판을 줄 단위로 합치지 않고, 새로 들어온 코드는 테스트를 다시 통과해야 배포한다', () => {
  const at = workflow.indexOf('git add app/data');
  const step = workflow.slice(workflow.lastIndexOf('\n      - ', at), workflow.indexOf('\n      - ', at));
  assert.doesNotMatch(step, /git (?:pull|rebase|merge)\b|-X theirs/, '줄 단위로 합치면 서로 다른 두 판이 한 파일에 섞일 수 있다');

  const order = ['git push origin HEAD:main', 'git fetch origin main', 'git reset --hard FETCH_HEAD', 'cp "$saved/latest.json" "$saved/concepts.json" app/data/', 'npm test', 'git add app/data'];
  let from = step.indexOf('for attempt');
  assert.ok(from !== -1, '다시 시도하는 부분이 있어야 한다');
  for (const command of order) {
    const found = step.indexOf(command, from);
    assert.ok(found !== -1, `다시 시도하는 부분에 "${command}"가 차례대로 있어야 한다`);
    from = found + command.length;
  }
  // 오늘 만든 두 파일만 되돌려 놓는다. 폴더를 통째로 갈아 끼우면 그 사이 main에 더해진 다른 데이터 파일이 지워진다.
  assert.doesNotMatch(step, /rm -rf app\/data/);
});

test('배포 절차: 날마다 스스로 실행되고, 차례를 기다리던 실행이 뒤에 온 실행 때문에 취소되지 않는다', () => {
  assert.match(workflow, /schedule:[\s\S]*?- cron: '/, '예약 실행이 빠지면 새 판이 만들어지지 않는다');
  const concurrency = workflow.slice(workflow.indexOf('\nconcurrency:'), workflow.indexOf('\njobs:'));
  assert.match(concurrency, /cancel-in-progress: false/);
  assert.match(concurrency, /queue: max/, '기본값(single)이면 기다리던 예약 실행이 뒤에 온 push 실행으로 바뀌어 그날 판이 빠진다');
});

// ---------------------------------------------------------------- 화면 코드의 이음매
//
// main.js는 브라우저에서만 돌기 때문에 여기서 실행해 볼 수 없다. 실제 동작은 브라우저에서 확인하고, 여기서는
// 빠지면 조용히 망가지는 줄들이 그대로 있는지만 본다(빠져도 다른 테스트는 모두 통과한다).

test('화면 코드: 판을 받다가 오류가 나도 서비스 워커는 등록한다', () => {
  assert.match(main, /\} finally \{[^}]*\bstartWorker\(\);\s*\}\s*$/, '시작 부분의 finally 안에서 startWorker()를 불러야 한다');
  assert.match(main, /register\('\.\/sw\.js'\)/);
});

test('화면 코드: 설치를 마친 새 워커에게 자리를 잡으라고 알리고, 워커가 바뀌면 보던 자리를 적은 뒤 새로 읽는다', () => {
  assert.match(main, /worker\.state === 'installed'\) worker\.postMessage\('skipWaiting'\)/);
  assert.match(sw, /event\.data === 'skipWaiting'/, '워커가 듣는 말과 화면이 건네는 말이 같아야 한다');
  const reloadApp = main.slice(main.indexOf('function reloadApp()'), main.indexOf('workers?.addEventListener'));
  assert.ok(reloadApp.indexOf('rememberPlace()') !== -1 && reloadApp.indexOf('rememberPlace()') < reloadApp.indexOf('window.location.reload()'), reloadApp);
  assert.match(main, /if \(!controlled\) \{\s*controlled = true;[^}]*return;/, '처음 설치된 워커가 화면을 맡은 것은 새 버전이 아니다');
  assert.match(main, /const unnoticed = !touched \|\| document\.visibilityState === 'hidden';/, '읽고 있는 사람의 화면은 바로 새로 읽지 않는다');
});

test('화면 코드: 판을 새로 받은 뒤에는 판을 보여 주는 화면만 다시 그린다(풀던 퀴즈를 지우지 않는다)', () => {
  const after = main.slice(main.indexOf('function renderAfterLoad()'), main.indexOf('async function reload()'));
  assert.match(after, /if \(showsEdition\(parseRoute\(window\.location\.hash\)\)\) render\(\);\s*else renderHeader\(\);/);
  const reload = main.slice(main.indexOf('async function reload()'), main.indexOf('function rememberPlace()'));
  assert.match(reload, /await loadData\(\);\s*renderAfterLoad\(\);/);
});

test('화면 코드: 어느 화면을 그릴지와 검색할 개념은 테스트된 함수(view.js)에 맡긴다', () => {
  assert.match(main, /switch \(screenFor\(route, \{ loading: state\.loading, hasEdition: Boolean\(state\.latest\) \}\)\)/);
  assert.match(main, /concepts: allConcepts\(state\.latest, state\.concepts\)/);
});

// 판을 받는 흐름(다시 받아 보기, 읽는 중에는 목록을 바꾸지 않기)은 test/main.test.mjs가 화면 코드를 실제로 돌려서 본다.
// 여기서는 그 테스트가 볼 수 없는 것, 곧 워커와 화면이 같은 표시 이름을 쓰는지만 본다(그 테스트는 워커를 흉내 낸다).
test('화면 코드: 워커가 "저장해 둔 판"에 붙이는 표시와 화면이 찾는 표시가 같다', () => {
  const mark = /const SAVED_MARK = '([^']+)';/;
  assert.ok(mark.exec(sw)?.[1], 'sw.js에 표시 이름이 있어야 한다');
  assert.equal(mark.exec(main)?.[1], mark.exec(sw)[1]);
  assert.equal(mark.exec(sw)[1], 'X-AIIA-Saved', 'test/main.test.mjs와 test/sw.test.mjs가 쓰는 이름과도 같아야 한다');
  assert.match(main, /saved: response\.headers\.has\(SAVED_MARK\)/);
});

// ---------------------------------------------------------------- 업데이트 작업의 이음매

test('업데이트 작업: 키에 섞인 공백·줄바꿈을 떼어 낸 뒤에 AI 연결을 만든다', () => {
  const run = readFileSync(new URL('../updater/run.mjs', import.meta.url), 'utf8');
  const clean = run.indexOf("cleanSecrets(env, ['OPENAI_API_KEY', 'ANTHROPIC_API_KEY'");
  assert.ok(clean !== -1, 'run.mjs가 cleanSecrets를 두 키 이름과 함께 불러야 한다');
  assert.ok(clean < run.indexOf('createAnthropicProvider({') && clean < run.indexOf('createOpenAIProvider({'));
});

test('업데이트 작업: 앞 판(직전 latest.json)을 읽어 넘긴다. 못 읽어도 판은 만든다', () => {
  const run = readFileSync(new URL('../updater/run.mjs', import.meta.url), 'utf8');
  assert.match(run, /const previous = await readPrevious\(path\.join\(dataDir, 'latest\.json'\)\)/);
  assert.match(run, /openArchive\(dataDir, previous\?\.trends\)/);
  assert.match(run, /buildEdition\(\{[^]*?\n    previous,/);
  const reader = run.slice(run.indexOf('async function readPrevious('), run.indexOf('// 쓰는 도중에 멈춰도'));
  assert.match(reader, /catch \{\s*return null;/, '앞 판이 없거나 깨져 있어도 업데이트를 멈추지 않는다');
});

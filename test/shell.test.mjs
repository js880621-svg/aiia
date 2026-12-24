// 앱 껍데기(HTML, 서비스 워커, 화면 코드)가 서로 어긋나지 않았는지 본다.
// 브라우저 없이 파일 글자만 읽어서 확인하는, 값싼 안전망이다.
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

import { ICON_NAMES } from '../app/js/icons.js';
import { parseRoute } from '../app/js/view.js';

const APP = new URL('../app/', import.meta.url);
const read = (path) => readFileSync(new URL(path, APP), 'utf8');

const html = read('index.html');
const sw = read('sw.js');
const main = read('js/main.js');

function shellFiles() {
  const list = /const SHELL_FILES = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(list, 'sw.js에 SHELL_FILES 목록이 있어야 한다');
  return [...list[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
}

test('서비스 워커가 화면 코드 파일을 빠짐없이 저장한다 (하나라도 빠지면 오프라인에서 앱이 열리지 않는다)', () => {
  const listed = shellFiles();
  for (const name of readdirSync(new URL('js/', APP))) {
    assert.ok(listed.includes(`./js/${name}`), `SHELL_FILES에 ./js/${name}가 없다`);
  }
  assert.ok(listed.includes('./styles.css'));
  assert.ok(listed.includes('./index.html'));
});

test('서비스 워커가 저장하려는 파일은 모두 실제로 있다 (없는 파일이 하나라도 있으면 설치가 통째로 실패한다)', () => {
  for (const path of shellFiles()) {
    if (path === './') continue;
    assert.ok(existsSync(new URL(path, APP)), `없는 파일: ${path}`);
  }
});

test('화면 코드가 불러오는 모듈은 모두 실제로 있다', () => {
  for (const name of readdirSync(new URL('js/', APP))) {
    for (const [, path] of read(`js/${name}`).matchAll(/from '(\.[^']+)'/g)) {
      assert.ok(existsSync(new URL(path, new URL(`js/${name}`, APP))), `${name}가 없는 모듈을 불러온다: ${path}`);
    }
  }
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
});

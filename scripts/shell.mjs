// 앱 파일 "한 벌"의 목록과 내용 지문을 만들어 서비스 워커(app/sw.js)에 적어 넣는다("도장").
//
// 서비스 워커는 이 목록대로 파일을 받아 지문이 맞는지 확인한 뒤에만 저장하고, 화면을 열 때는 그 한 벌에서만
// 꺼내 준다. 그래서 배포 도중이나 느린 연결에서 새 파일과 옛 파일이 섞여 앱이 멈추는 일이 없다.
// 앱 파일이 하나라도 바뀌면 도장이 달라지고, 브라우저는 sw.js가 바뀐 것을 보고 새 한 벌을 받는다.
//
// 저장소의 app/sw.js는 항상 도장이 없는 상태(const SHELL = null;)다. 도장을 찍는 곳은 두 군데뿐이다:
//   배포할 때   scripts/stamp.mjs (.github/workflows/daily.yml)
//   미리 볼 때  scripts/serve.mjs (sw.js를 내줄 때마다 그 자리에서 찍는다. 파일은 고치지 않는다)
import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// 한 벌에 넣지 않는 것: 날마다 바뀌는 데이터, 서비스 워커 자신, 그리고 점으로 시작하는 파일·폴더.
// 점으로 시작하는 것은 배포 묶음(actions/upload-pages-artifact)에서 빠진다. 목록에만 있고 사이트에 없는 파일이
// 하나라도 있으면 워커가 설치를 그만두므로(sw.js의 fetchVerified), 여기서도 빼 둔다.
const isShellFile = (file) => file !== './sw.js' && !file.startsWith('./data/') && !file.includes('/.');

/** appDir(app/ 폴더) 아래의 앱 파일 목록과 지문: { version, files: { './index.html': 'sha256…', … } } */
export async function shellManifest(appDir) {
  const entries = await readdir(appDir, { recursive: true, withFileTypes: true });
  const names = entries
    .filter((entry) => entry.isFile())
    .map((entry) => `./${path.relative(appDir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/')}`)
    .filter(isShellFile)
    .sort();

  const files = {};
  for (const name of names) files[name] = sha256(await readFile(path.join(appDir, name)));
  return { version: sha256(JSON.stringify(files)).slice(0, 12), files };
}

const SHELL_LINE = /^const SHELL = .*$/m;

/** sw.js의 글에 도장을 찍어 돌려준다. 이미 찍힌 글에 다시 찍어도 된다. */
export function stampSw(source, manifest) {
  if (!SHELL_LINE.test(source)) throw new Error('sw.js에서 "const SHELL = …" 줄을 찾지 못했습니다');
  return source.replace(SHELL_LINE, () => `const SHELL = ${JSON.stringify(manifest)};`);
}

/** appDir의 sw.js에 그 폴더의 도장을 찍은 글을 돌려준다(파일은 고치지 않는다). */
export async function stampedSw(appDir) {
  return stampSw(await readFile(path.join(appDir, 'sw.js'), 'utf8'), await shellManifest(appDir));
}

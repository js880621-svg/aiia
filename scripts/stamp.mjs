// 배포 직전에 app/sw.js에 도장(이 배포의 앱 파일 목록과 내용 지문)을 찍는다.
//   node scripts/stamp.mjs
// GitHub Actions가 배포 묶음을 만들기 바로 전에 실행한다(.github/workflows/daily.yml).
// 내 컴퓨터에서 실행할 일은 없다: 미리보기 서버(npm run serve)가 알아서 찍어 준다.
// 실수로 실행했다면 `git checkout app/sw.js`로 되돌린다(도장 찍힌 sw.js는 커밋하지 않는다).
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shellManifest, stampedSw } from './shell.mjs';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app');

const stamped = await stampedSw(appDir);
await writeFile(path.join(appDir, 'sw.js'), stamped, 'utf8');

// sw.js는 목록에 들어가지 않으므로, 찍은 뒤에 다시 계산해도 같은 도장이 나온다.
const manifest = await shellManifest(appDir);
console.log(`app/sw.js에 도장을 찍었습니다: 버전 ${manifest.version}, 앱 파일 ${Object.keys(manifest.files).length}개`);

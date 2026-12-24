// app/ 폴더를 내 컴퓨터에서 열어 보는 작은 서버.
//   npm run serve            → http://localhost:5173 (이 컴퓨터에서만)
//   npm run serve -- --lan   → 같은 와이파이의 휴대폰에서도 열 수 있게 한다
// 포트를 바꾸려면: PORT=8080 npm run serve
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { stampedSw } from './shell.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app');
const port = Number(process.env.PORT) || 5173;
const lan = process.argv.includes('--lan');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8', // 라이선스 문구(app/licenses). 없으면 브라우저가 내려받으려 든다
};

const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    const file = path.resolve(root, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
    // app/ 밖의 파일은 내주지 않는다
    if (file !== root && !file.startsWith(root + path.sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    // 서비스 워커는 지금의 앱 파일 목록과 지문("도장")을 찍어서 내준다. 배포할 때 scripts/stamp.mjs가 하는 일과 같다.
    // 파일을 고치면 도장이 달라지므로, 다음에 화면을 열 때 브라우저가 새 한 벌을 받는다.
    const body = file === path.join(root, 'sw.js') ? await stampedSw(root) : await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream',
      'cache-control': 'no-cache',
    });
    res.end(body);
  } catch (err) {
    const missing = err.code === 'ENOENT' || err.code === 'EISDIR';
    res.writeHead(missing ? 404 : 500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(missing ? '찾을 수 없음' : '서버 오류');
  }
});

server.listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`AIIA 미리보기: http://localhost:${port}`);
  if (lan) {
    const addresses = Object.values(networkInterfaces())
      .flat()
      .filter((item) => item && item.family === 'IPv4' && !item.internal)
      .map((item) => `http://${item.address}:${port}`);
    for (const address of addresses) console.log(`같은 와이파이의 휴대폰: ${address}`);
    console.log('(이 주소로는 홈 화면 설치·오프라인 저장이 되지 않습니다. https 주소로 배포해야 됩니다.)');
  }
  console.log('끝내려면 Ctrl+C');
});

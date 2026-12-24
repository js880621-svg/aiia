// 앱 아이콘을 만든다(외부 프로그램 없이). 색이나 모양을 바꾸고 싶을 때만 다시 실행하면 된다.
//   node scripts/make-icons.mjs
// 모양: 빨간 바탕에 흰색 "ΛIIΛ"(AIIA를 단순하게 그린 것).
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';

const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../app/icons');

const RED = [200, 40, 30];
const WHITE = [255, 255, 255];

// 512×512 기준 좌표. 높이 180(166~346), 전체 너비 320(96~416).
const TOP = 166;
const BOTTOM = 346;
const THICK = 30;

// Λ 한 개: 바깥 삼각형에서 안쪽 삼각형을 뺀 모양. 다리의 가로 두께가 THICK으로 일정하다.
function lambda(left, width) {
  const center = left + width / 2;
  const innerTop = TOP + (THICK * (BOTTOM - TOP)) / (width / 2);
  return [
    [left, BOTTOM],
    [center, TOP],
    [left + width, BOTTOM],
    [left + width - THICK, BOTTOM],
    [center, innerTop],
    [left + THICK, BOTTOM],
  ];
}

const bar = (left) => [
  [left, TOP],
  [left + THICK, TOP],
  [left + THICK, BOTTOM],
  [left, BOTTOM],
];

const SHAPES = [lambda(96, 96), bar(216), bar(266), lambda(320, 96)];

function insidePolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function insideRoundedSquare(x, y, radius) {
  if (x < 0 || y < 0 || x > 512 || y > 512) return false;
  const cx = Math.min(Math.max(x, radius), 512 - radius);
  const cy = Math.min(Math.max(y, radius), 512 - radius);
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2;
}

/** size×size RGBA 그림. radius는 512 기준 모서리 둥글기(0이면 꽉 찬 사각형). */
function render(size, radius) {
  const SAMPLES = 4; // 가장자리를 부드럽게 하려고 픽셀 하나를 4×4로 나눠 본다
  const pixels = Buffer.alloc(size * size * 4);
  const scale = 512 / size;
  for (let py = 0; py < size; py += 1) {
    for (let px = 0; px < size; px += 1) {
      let background = 0;
      let mark = 0;
      for (let sy = 0; sy < SAMPLES; sy += 1) {
        for (let sx = 0; sx < SAMPLES; sx += 1) {
          const x = (px + (sx + 0.5) / SAMPLES) * scale;
          const y = (py + (sy + 0.5) / SAMPLES) * scale;
          if (!insideRoundedSquare(x, y, radius)) continue;
          background += 1;
          if (SHAPES.some((shape) => insidePolygon(x, y, shape))) mark += 1;
        }
      }
      const offset = (py * size + px) * 4;
      if (background === 0) continue; // 투명
      const whiteShare = mark / background;
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[offset + channel] = Math.round(RED[channel] * (1 - whiteShare) + WHITE[channel] * whiteShare);
      }
      pixels[offset + 3] = Math.round((background / (SAMPLES * SAMPLES)) * 255);
    }
  }
  return pixels;
}

function encodePng(size, pixels) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  for (let y = 0; y < size; y += 1) {
    raw[y * stride] = 0; // 필터 없음
    pixels.copy(raw, y * stride + 1, y * size * 4, (y + 1) * size * 4);
  }
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(zlib.crc32(body) >>> 0);
    return Buffer.concat([length, body, crc]);
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // 채널당 8비트
  header[9] = 6; // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const points = (shape) => shape.map(([x, y]) => `${x},${Math.round(y * 100) / 100}`).join(' ');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="112" fill="rgb(${RED.join(',')})"/>
  ${SHAPES.map((shape) => `<polygon points="${points(shape)}" fill="#fff"/>`).join('\n  ')}
</svg>
`;

await mkdir(outDir, { recursive: true });
const files = [
  ['icon-192.png', 192, 112], // 홈 화면 아이콘(둥근 모서리)
  ['icon-512.png', 512, 112],
  ['maskable-512.png', 512, 0], // 기기가 원하는 모양으로 잘라 쓰는 아이콘(꽉 찬 사각형)
  ['apple-touch-icon.png', 180, 0], // iOS는 모서리를 직접 둥글린다
];
for (const [name, size, radius] of files) {
  await writeFile(path.join(outDir, name), encodePng(size, render(size, radius)));
  console.log(`만듦: app/icons/${name} (${size}×${size})`);
}
await writeFile(path.join(outDir, 'favicon.svg'), svg, 'utf8');
console.log('만듦: app/icons/favicon.svg');

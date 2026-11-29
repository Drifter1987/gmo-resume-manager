/*
 * The PNG icons the browser needs before it will offer to install the app.
 *
 * Chromium requires a manifest icon of at least 144px in a format it can decode, and iOS
 * takes a PNG `apple-touch-icon` for the home screen. Both are generated here rather than
 * committed, so the shapes live in one place, in code, with no design tool in the loop.
 *
 * Run by `npm run build` before Vite copies `src/public/` into the build.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'public');

const INK = [7, 17, 13];
const CARD = [12, 26, 19];
const GREEN = [143, 191, 159];
const PAPER = [207, 230, 214];
const GOLD = [232, 195, 122];

function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i += 1) {
    c ^= buffer[i];
    for (let bit = 0; bit < 8; bit += 1) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const head = Buffer.alloc(8);
  head.writeUInt32BE(data.length, 0);
  head.write(type, 4, 'latin1');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'latin1'), data])), 0);
  return Buffer.concat([head, data, crc]);
}

/** Where a pixel lands in the 512-square the icon is drawn in: a colour, or null for ink. */
function colourAt(x, y, scale) {
  // Scale to the 512-square design and test the rectangles of the app's own icon.
  const px = x / scale;
  const py = y / scale;

  const inner = (left, top, right, bottom) => px >= left && px <= right && py >= top && py <= bottom;

  if (inner(118, 96, 394, 416)) {
    const edge = 13;
    const onBorder =
      px <= 118 + edge ||
      px >= 394 - edge ||
      py <= 96 + edge ||
      py >= 416 - edge;
    if (onBorder) return GREEN;
    if (inner(152, 148, 302, 166)) return GOLD;
    if (inner(152, 196, 360, 208)) return PAPER;
    if (inner(152, 232, 360, 244)) return PAPER;
    if (inner(152, 268, 320, 280)) return PAPER;
    if (inner(152, 322, 264, 334)) return GREEN;
    if (inner(152, 348, 336, 360)) return GREEN;
    return CARD;
  }
  return INK;
}

function icon(size, scale = 1) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  let at = 0;
  for (let y = 0; y < size; y += 1) {
    raw[at] = 0; // filter: none
    at += 1;
    for (let x = 0; x < size; x += 1) {
      const [r, g, b] = colourAt(x / scale, y / scale, 1) || INK;
      raw[at] = r;
      raw[at + 1] = g;
      raw[at + 2] = b;
      raw[at + 3] = 255;
      at += 4;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type: RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync(OUT, { recursive: true });
[
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
  ['favicon-32.png', 32]
].forEach(([name, size]) => {
  const factor = size / 512;
  const bytes = icon(size, factor);
  writeFileSync(join(OUT, name), bytes);
  process.stdout.write(`wrote ${name} (${bytes.length} bytes)\n`);
});

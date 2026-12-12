// Gera os PNGs de assets/ (ícone, splash, favicon e ícones adaptativos do
// Android) sem nenhuma dependência: desenha um pino de localização pixel a
// pixel e codifica o PNG com o zlib do Node.
//
// Uso: npm run generate-assets
//
// Os PNGs gerados não precisam ser versionados à mão: rode este script após
// clonar o repositório se a pasta assets/ estiver vazia.

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const assetsDir = join(root, 'assets');

const GREEN = [0x0b, 0x6e, 0x4f, 255];
const WHITE = [255, 255, 255, 255];
const ORANGE = [0xe4, 0x57, 0x2e, 255];
const TRANSPARENT = [0, 0, 0, 0];

// --- Codificador PNG mínimo (RGBA, 8 bits) --------------------------------

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function encodePng(size, pixelAt) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filtro: nenhum
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelAt(x / size, y / size);
      const i = rowStart + 1 + x * 4;
      raw[i] = r;
      raw[i + 1] = g;
      raw[i + 2] = b;
      raw[i + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // profundidade de bits
  ihdr[9] = 6; // tipo de cor: RGBA
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- Desenho do pino -------------------------------------------------------

function inTriangle(x, y, [ax, ay], [bx, by], [cx, cy]) {
  const d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
  const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d;
  const b = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d;
  const c = 1 - a - b;
  return a >= 0 && b >= 0 && c >= 0;
}

/** Pino: círculo + ponta triangular, com furo circular no centro. */
function pinPixel({ background, pin, hole, ring }) {
  return (x, y) => {
    const distCenter = Math.hypot(x - 0.5, y - 0.42);
    const inPin =
      distCenter <= 0.26 ||
      inTriangle(x, y, [0.315, 0.54], [0.685, 0.54], [0.5, 0.87]);
    if (!inPin) return background;
    if (distCenter <= 0.115) return hole;
    if (ring && distCenter > 0.225 && distCenter <= 0.26) return ring;
    return pin;
  };
}

const FILES = [
  // Ícone principal (iOS): fundo verde, pino branco com anel laranja.
  ['icon.png', 1024, pinPixel({ background: GREEN, pin: WHITE, hole: GREEN, ring: ORANGE })],
  // Splash: pino verde sobre transparente (fundo definido no app.json).
  ['splash-icon.png', 1024, pinPixel({ background: TRANSPARENT, pin: GREEN, hole: TRANSPARENT, ring: ORANGE })],
  ['favicon.png', 48, pinPixel({ background: GREEN, pin: WHITE, hole: GREEN })],
  // Android adaptativo: fundo sólido, frente branca, monocromático branco.
  ['android-icon-background.png', 1024, () => GREEN],
  ['android-icon-foreground.png', 1024, pinPixel({ background: TRANSPARENT, pin: WHITE, hole: TRANSPARENT })],
  ['android-icon-monochrome.png', 1024, pinPixel({ background: TRANSPARENT, pin: WHITE, hole: TRANSPARENT })],
];

mkdirSync(assetsDir, { recursive: true });
for (const [name, size, pixelAt] of FILES) {
  writeFileSync(join(assetsDir, name), encodePng(size, pixelAt));
  console.log(`assets/${name} (${size}x${size})`);
}

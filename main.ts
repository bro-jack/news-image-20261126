// news-image-20261126 entry (Node 22, standard library only).
// The entry image is the entry.png sitting beside this file; the program
// validates it first, then copies it to the output directory the grader
// provides. A broken entry never gets copied silently: any failed check
// exits 1 with a clear message and copies nothing.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { copyFileSync, existsSync, statSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const MAX_BYTES = 1024 * 1024; // 1 MiB
const EXPECTED_WIDTH = 1024;
const EXPECTED_HEIGHT = 1024;

// Read width/height from the image header only — no decoding, no network.
// PNG: the IHDR chunk (bytes 16-23). JPEG: scan markers for a SOF0/SOF1/SOF2
// segment and read its height/width fields.
function dimensions(buf) {
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xd8) {
    let off = 2;
    while (off + 9 <= buf.length) {
      if (buf[off] !== 0xff) throw new Error('bad JPEG marker');
      const marker = buf[off + 1];
      if (marker === 0xd9 || marker === 0xda) break; // EOI / SOS: no SOF found
      const len = buf.readUInt16BE(off + 2);
      if (len < 2 || off + 2 + len > buf.length) throw new Error('bad JPEG segment length');
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: buf.readUInt16BE(off + 7), height: buf.readUInt16BE(off + 5) };
      }
      off += 2 + len;
    }
    throw new Error('no SOF marker found in JPEG');
  }
  throw new Error('not a PNG or JPEG file');
}

function fail(msg) {
  console.error(`entry.png invalid: ${msg}`);
  process.exit(1);
}

const src = new URL('./entry.png', import.meta.url);
if (!existsSync(src)) fail('file not found beside main.ts');
const size = statSync(src).size;
if (size > MAX_BYTES) fail(`size ${size} bytes exceeds the 1 MiB limit`);
const buf = readFileSync(src);
let dims;
try {
  dims = dimensions(buf);
} catch (err) {
  fail(err.message);
}
if (dims.width !== EXPECTED_WIDTH || dims.height !== EXPECTED_HEIGHT) {
  fail(`dimensions ${dims.width}x${dims.height}, expected ${EXPECTED_WIDTH}x${EXPECTED_HEIGHT}`);
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
copyFileSync(src, join(outDir, 'entry.png'));

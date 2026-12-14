/* make-icons.mjs — draw Portfolios' home-screen icons and write them out as real PNGs (WO-1.4).

   Run:  node tools/make-icons.mjs
   Out:  app/icons/icon-{152,167,180,192,512}.png, overwritten in place.

   Lifted from Planbook's tools/make-icons.mjs (Apache 2.0, same owner): the PNG encoder, the
   supersampling and both design constraints are its, unchanged. Only the drawing and the output folder
   are new.

   WHY THIS EXISTS (Planbook's reasons). iOS will not take an SVG for `apple-touch-icon`; Safari falls
   back to a screenshot of the page. There is no icon pipeline and no dependency to add, and Node ships
   `zlib`: a PNG is a header plus one deflated block of scan lines. The PNGs are committed. Nothing at
   runtime and nothing in a deploy runs this script; it exists so the icons are re-derivable source
   rather than binaries from nowhere. Change the drawing, re-run it, commit the output, and bump CACHE in
   app/sw.js (tools/tests/sw.test.mjs fails until you do).

   THE TWO CONSTRAINTS, both invisible until a device shows you:

     - Full bleed, no transparency, no pre-rounded corners. iOS rounds `apple-touch-icon` itself, and an
       icon that rounds its own corners shows dark wedges; Android's `maskable` clips to a circle and
       shows whatever is behind a transparent pixel. Truecolor with no alpha channel enforces the second.
     - The drawing stays inside a circle of radius 0.4 around the centre: Android's maskable safe zone.
       The furthest corner of the folder below is 0.32 from the centre. That is what lets one file serve
       `any maskable`.

   Colours are design/tokens.json's, written literally (ARCH-01): the header gradient (COLOR-01) behind,
   and the primary accent's strong, tint and wash for the folder. The favicon stays the 📁 emoji data URI
   (BASE-02); this is the same object, drawn, because nothing in bare Node can rasterize an emoji. */

import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'app', 'icons');

/* 152 and 167 are the older iPad and iPad Pro apple-touch-icon sizes, 180 is the one iOS reaches for
   first, 192 and 512 are what the manifest wants. */
const SIZES = [152, 167, 180, 192, 512];

/* Supersampling: 4×4 samples per pixel is enough for straight edges and small corner radii. */
const SS = 4;

/* ── the drawing, in normalized 0..1 coordinates over the square ── */

/* tokens.json gradients.appHeader: linear-gradient(135deg, #0d2137 0%, #1a3c5e 60%, #2a2a6e 100%).
   A 135deg CSS gradient runs corner to corner, so the position along it is (u+v)/2. */
const G0 = [0x0d, 0x21, 0x37];
const G1 = [0x1a, 0x3c, 0x5e];
const G2 = [0x2a, 0x2a, 0x6e];

const BACK = [0x5b, 0x6f, 0xcc];   /* primary strong: the back of the folder and its tab */
const FRONT = [0xb0, 0xbc, 0xf0];  /* primary tint: the front flap */
const SHEET = [0xff, 0xff, 0xff];  /* panel white: the cover sheet filed inside */
const CODE = [0x0d, 0x21, 0x37];   /* the navy again: the corner code on the sheet */

function mix(a, b, k) {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
}

function background(u, v) {
  const t = (u + v) / 2;
  return t < 0.6 ? mix(G0, G1, t / 0.6) : mix(G1, G2, (t - 0.6) / 0.4);
}

/* Rounded rectangle by signed distance (Planbook's): the offset outside the rect shrunk by r,
   compared to r. Correct for points outside the rect too, so no bounds test is needed. */
function inRoundRect(u, v, x0, y0, x1, y1, r) {
  const qx = Math.max(x0 + r - u, 0, u - (x1 - r));
  const qy = Math.max(y0 + r - v, 0, v - (y1 - r));
  return qx * qx + qy * qy <= r * r;
}

/* A folder with a cover sheet standing in it, and on the sheet a finder square in the top-right
   corner, where qr-spec.md puts the code. Front to back: flap, sheet, folder back, tab. */
function sample(u, v) {
  if (inRoundRect(u, v, 0.26, 0.45, 0.74, 0.70, 0.03)) return FRONT;
  if (inRoundRect(u, v, 0.32, 0.34, 0.68, 0.60, 0.012)) {
    if (inRoundRect(u, v, 0.575, 0.37, 0.65, 0.445, 0.006)) {
      if (inRoundRect(u, v, 0.59, 0.385, 0.635, 0.43, 0.004)) {
        return inRoundRect(u, v, 0.6, 0.395, 0.625, 0.42, 0.003) ? CODE : SHEET;
      }
      return CODE;
    }
    return SHEET;
  }
  if (inRoundRect(u, v, 0.26, 0.32, 0.74, 0.70, 0.03)) return BACK;
  if (inRoundRect(u, v, 0.26, 0.28, 0.46, 0.36, 0.025)) return BACK;
  return background(u, v);
}

/* ── PNG encoding (Planbook's, unchanged) ── */

const CRC_TABLE = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(size) {
  /* One filter byte (0 = None) plus three bytes per pixel, per scan line. Truecolor, 8-bit, no alpha
     channel at all: the "no transparency" rule above, enforced rather than intended. */
  const stride = 1 + size * 3;
  const raw = Buffer.alloc(stride * size);
  const step = 1 / (size * SS);

  for (let y = 0; y < size; y++) {
    let o = y * stride + 1;
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const c = sample((x * SS + sx + 0.5) * step, (y * SS + sy + 0.5) * step);
          r += c[0]; g += c[1]; b += c[2];
        }
      }
      const n = SS * SS;
      raw[o++] = Math.round(r / n);
      raw[o++] = Math.round(g / n);
      raw[o++] = Math.round(b / n);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;    /* bit depth */
  ihdr[9] = 2;    /* color type 2 = truecolor RGB */
  ihdr[10] = 0;   /* compression: deflate */
  ihdr[11] = 0;   /* filter method */
  ihdr[12] = 0;   /* no interlace */

  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ── run ── */

await fs.mkdir(OUT, { recursive: true });
for (const size of SIZES) {
  const file = path.join(OUT, 'icon-' + size + '.png');
  const buf = png(size);
  await fs.writeFile(file, buf);
  console.log('wrote ' + path.relative(ROOT, file).split(path.sep).join('/') + '  (' + size + 'x' + size + ', ' + buf.length + ' bytes)');
}
console.log('\nThe icons are committed. Bump CACHE in app/sw.js if they changed.');

/* The QR writer (WO-3.1): app/core/logic/qr-encode.js, rubricPrint's encoder fixed at docs/qr-spec.md
   § 3's symbol: version 3 (29 × 29), error correction M, byte mode, and a payload that does not fit
   refused by name.

   The load-bearing check is the round trip, kept from rubricPrint's tools/qr-selftest.mjs: encode, then
   decode with jsQR, an independent implementation that finds the finders, reads the format bits,
   unmasks, runs Reed-Solomon correction and reassembles the bytes. A wrong generator polynomial, zigzag,
   mask or format BCH would come back null or garbled. jsQR is the vendored copy in app/vendor/, loaded
   from the file as it ships (no npm copy, no node_modules; ARCH-10), and the matrix is rasterized here,
   in the test, because the encoder returns modules, not an image.

   The ids are fictional, or the examples printed in qr-spec.md and data-model.md.

   Run:  node tools/tests/qr-encode.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname, resolve, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { encodeQr, formatBits, rsEncode, QR_VERSION, QR_SIZE, QR_BYTE_CAPACITY } from '../../app/core/logic/qr-encode.js';
import { buildPayload, readPayload } from '../../app/core/logic/payload.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const LOGIC = join(REPO, 'app', 'core', 'logic');
const require = createRequire(import.meta.url);
const jsQRModule = require(join(REPO, 'app', 'vendor', 'jsqr-1.4.0', 'jsQR.js'));
const jsQR = jsQRModule.default || jsQRModule;

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* RGBA pixels for a module matrix: `scale` px per module and a 4-module white quiet zone (qr-spec.md
   § 3). Black is pure #000 on #fff, as the stamper will draw it. */
function toPixels(modules, scale = 8, quiet = 4) {
  const n = modules.length;
  const dim = (n + quiet * 2) * scale;
  const data = new Uint8ClampedArray(dim * dim * 4).fill(255);
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!modules[r][c]) continue;
      for (let y = 0; y < scale; y++) {
        for (let x = 0; x < scale; x++) {
          const i = (((r + quiet) * scale + y) * dim + ((c + quiet) * scale + x)) * 4;
          data[i] = 0; data[i + 1] = 0; data[i + 2] = 0;
        }
      }
    }
  }
  return { data, width: dim, height: dim };
}

function decode(modules, scale = 8) {
  const img = toPixels(modules, scale);
  return jsQR(img.data, img.width, img.height);
}

const is29x29 = (modules) =>
  Array.isArray(modules) && modules.length === 29 &&
  modules.every((row) => Array.isArray(row) && row.length === 29 && row.every((v) => typeof v === 'boolean'));

const payloadOf = (s, a) => {
  const r = buildPayload(s, a);
  assert.equal(r.ok, true);
  return r.payload;
};
const LONGEST = payloadOf('Ab0-_.Cd1-_.Ef2-_.Gh3-_.', 'Zz9-_.Yy8-_.');   // 41 bytes
const RANDOM_CODE = payloadOf('K7M3QX', 'a_k3j9x0q2mz');                 // a random 6-character code
const PLANBOOK = payloadOf('s_0a9z8y7x6w', 'a_k3j9x0q2mz');              // a Planbook s_… id

/* ── the symbol: version 3, no option ────────────────────────────────────── */

check('qr-spec.md § 3: version 3, 29 × 29 modules, 42 bytes at M', () => {
  assert.equal(QR_VERSION, 3);
  assert.equal(QR_SIZE, 29);
  assert.equal(QR_BYTE_CAPACITY, 42);
});

check('encodeQr has no version parameter: one argument, and a second is ignored', () => {
  assert.equal(encodeQr.length, 1);
  const src = readFileSync(join(LOGIC, 'qr-encode.js'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
  assert.match(src, /export function encodeQr\(text\)\s*\{/);
  assert.doesNotMatch(src, /maxVersion|chooseVersion|VERSIONS/, 'a version choice is back');
  assert.deepEqual(encodeQr('PF1|A|B', 4), encodeQr('PF1|A|B'));
  assert.deepEqual(encodeQr('PF1|A|B', { version: 6 }), encodeQr('PF1|A|B'));
});

check('a matrix is always 29 × 29 booleans, from 0 to 42 bytes', () => {
  for (let n = 0; n <= 42; n++) {
    const r = encodeQr('x'.repeat(n));
    assert.equal(r.ok, true, `${n} bytes`);
    assert.ok(is29x29(r.modules), `${n} bytes`);
    assert.ok(Number.isInteger(r.mask) && r.mask >= 0 && r.mask <= 7);
  }
  for (const p of [LONGEST, RANDOM_CODE, PLANBOOK]) assert.ok(is29x29(encodeQr(p).modules), p);
});

check('every length from 1 to 42 bytes decodes as version 3, byte for byte (rubricPrint: 42 fits v3)', () => {
  for (let n = 1; n <= 42; n++) {
    const text = 'x'.repeat(n);
    const got = decode(encodeQr(text).modules);
    assert.ok(got, `${n} bytes: jsQR found no code`);
    assert.equal(got.data, text, `${n} bytes`);
    assert.equal(got.version, 3, `${n} bytes`);
  }
});

check('43 bytes is id_not_encodable, never a bigger symbol (rubricPrint §4: 43 picked v4 there)', () => {
  assert.deepEqual(encodeQr('x'.repeat(43)), { ok: false, reason: 'id_not_encodable', bytes: 43, max: 42 });
  // rubricPrint's own Drive-length payload, 54 bytes, which it printed at version 4.
  const drive = ['1tmJcPxdvSeqe6EBHSIx4zCRRM9kt0EL3', 'SRE1-2026-09-18', '1001'].join('|');
  assert.equal(drive.length, 54);
  assert.deepEqual(encodeQr(drive), { ok: false, reason: 'id_not_encodable', bytes: 54, max: 42 });
  // Counted in UTF-8 bytes, not characters: 21 two-byte letters fit, 22 do not.
  assert.equal(encodeQr('é'.repeat(21)).ok, true);
  assert.deepEqual(encodeQr('é'.repeat(22)), { ok: false, reason: 'id_not_encodable', bytes: 44, max: 42 });
});

/* ── the three payload shapes, through the vendored jsQR ─────────────────── */

check('the longest payload (41 bytes) decodes, through the vendored jsQR, to exactly itself', () => {
  assert.equal(LONGEST.length, 41);
  const got = decode(encodeQr(LONGEST).modules);
  assert.equal(got?.data, LONGEST);
  assert.equal(got.version, 3);
});

check('a random-code id payload decodes to exactly itself', () => {
  assert.equal(RANDOM_CODE, 'PF1|K7M3QX|a_k3j9x0q2mz');
  const got = decode(encodeQr(RANDOM_CODE).modules);
  assert.equal(got?.data, RANDOM_CODE);
  assert.equal(got.version, 3);
});

check('a Planbook s_… id payload decodes to exactly itself', () => {
  assert.equal(PLANBOOK, 'PF1|s_0a9z8y7x6w|a_k3j9x0q2mz');
  const got = decode(encodeQr(PLANBOOK).modules);
  assert.equal(got?.data, PLANBOOK);
  assert.equal(got.version, 3);
});

check('build → encode → jsQR → read: each comes back as ours, with its ids', () => {
  for (const [s, a] of [['Ab0-_.Cd1-_.Ef2-_.Gh3-_.', 'Zz9-_.Yy8-_.'], ['K7M3QX', 'a_k3j9x0q2mz'],
    ['s_0a9z8y7x6w', 'a_k3j9x0q2mz'], ['A', 'B']]) {
    const got = decode(encodeQr(payloadOf(s, a)).modules);
    assert.deepEqual(readPayload(got.data), { kind: 'ours', studentId: s, assignmentId: a });
  }
});

check('the same text gives the same matrix every time (byte-identical reprints, qr-spec.md § 6)', () => {
  for (const p of [LONGEST, RANDOM_CODE, PLANBOOK]) assert.deepEqual(encodeQr(p), encodeQr(p));
});

/* ── rubricPrint's self-test vectors ─────────────────────────────────────── */

check('decode margin: the longest payload reads at 3, 4, 5, 7 and 8 px per module (300 dpi is about 8.3)', () => {
  const modules = encodeQr(LONGEST).modules;
  for (const scale of [3, 4, 5, 7, 8]) assert.equal(decode(modules, scale)?.data, LONGEST, `${scale} px`);
});

check('format information: all 8 masks match the published values at level M', () => {
  const EXPECTED = [0x5412, 0x5125, 0x5e7c, 0x5b4b, 0x45f9, 0x40ce, 0x4f97, 0x4aa0];
  for (let mask = 0; mask < 8; mask++) {
    assert.equal(formatBits(mask), EXPECTED[mask], `mask ${mask}: 0x${formatBits(mask).toString(16)}`);
  }
  assert.equal(formatBits(0), 0x5412, 'mask 0 is exactly the XOR constant: its BCH remainder is zero');
});

check('UTF-8 round-trips (rubricPrint\'s vector), in case text other than ids is ever encoded', () => {
  const unicode = 'Ana Lucía Silva · café';
  const r = encodeQr(unicode);
  assert.equal(r.ok, true);
  assert.equal(decode(r.modules)?.data, unicode);
});

check('the fixed patterns: three finders, timing lines, the alignment pattern at (22, 22), the dark module', () => {
  const m = encodeQr(RANDOM_CODE).modules;
  const finderAt = (top, left) => {
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const dark = r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4);
      assert.equal(m[top + r][left + c], dark, `finder at ${top},${left}: ${r},${c}`);
    }
  };
  finderAt(0, 0); finderAt(0, 22); finderAt(22, 0);
  for (let i = 8; i < 21; i++) {
    assert.equal(m[6][i], i % 2 === 0, `timing row 6, col ${i}`);
    assert.equal(m[i][6], i % 2 === 0, `timing col 6, row ${i}`);
  }
  for (let r = -2; r <= 2; r++) for (let c = -2; c <= 2; c++) {
    assert.equal(m[22 + r][22 + c], Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0));
  }
  assert.equal(m[21][8], true, 'the always-dark module at (size − 8, 8)');
});

check('Reed-Solomon: the standard\'s worked example (ISO/IEC 18004 Annex I, "01234567" at 1-M) gives its 10 EC codewords', () => {
  // The jsQR round trip forgives a generator whose roots are off by one, so the EC is pinned here.
  const data = [0x10, 0x20, 0x0c, 0x56, 0x61, 0x80, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11, 0xec, 0x11];
  assert.deepEqual(rsEncode(data, 10), [0xa5, 0x24, 0xd4, 0xc1, 0xed, 0x36, 0xc7, 0x87, 0x2c, 0x55]);
});

check('a payload that is not a string is a bug, and throws', () => {
  assert.throws(() => encodeQr(null), TypeError);
  assert.throws(() => encodeQr(42), TypeError);
});

/* ── the seam: qr-encode.js imports nothing ──────────────────────────────── */

check('qr-encode.js imports only inside app/core/logic/ (it imports nothing)', () => {
  const src = readFileSync(join(LOGIC, 'qr-encode.js'), 'utf8');
  const specs = [...src.matchAll(/^\s*import\s[^'"]*['"]([^'"]+)['"]/gm)].map((m) => m[1]);
  for (const s of specs) {
    const rel = relative(LOGIC, resolve(LOGIC, s));
    assert.ok(!rel.startsWith('..') && !rel.includes(sep), `${s} resolves outside app/core/logic/`);
  }
  assert.deepEqual(specs, []);
  assert.doesNotMatch(src, /\bimport\s*\(/, 'a dynamic import');
});

if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }

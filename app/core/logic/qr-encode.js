/*
  The QR writer: one symbol, always the same (WO-3.1). docs/qr-spec.md § 3 is the rule, on paper:

    mode              byte
    error correction  M (~15%)
    version           exactly 3: 29 × 29 modules, 42 bytes at M

  Moved from rubricPrint's app/qr.js, the owner's own from-scratch encoder (a narrow slice of
  ISO/IEC 18004, field-tested on the school copier in September 2026). Its licence note: written for
  rubricPrint by the same owner, and now under this repo's Apache 2.0 licence (LICENSE.md), because the
  core is copied into public Planbook (docs/libraries.md § Not vendored: the QR writer). Changed in the
  move, and only this:

    - an ES module, not a UMD script: the core is plain ES modules (core-contract.md § 5);
    - FIXED AT VERSION 3. rubricPrint picked the smallest version that fitted, capped at 4, so a short
      payload came out as version 1 or 2. Here there is no version table, no choice and no option:
      every code on paper is the same symbol, so preflight checks one geometry (qr-spec.md § 3,
      Decision A). The tables below hold version 3's numbers and nothing else;
    - A PAYLOAD THAT DOES NOT FIT IS REFUSED BY NAME, as a value (`id_not_encodable`), never by stepping
      up a version and never by a thrown error: a payload too long for the symbol means an id outside
      qr-spec.md § 1, which is the teacher's to fix, not a bug (core-contract.md § 4; rubricPrint §4);
    - it returns the module matrix, not an image. Drawing it on a page is core/pdf/'s (WO-3.3);
      rubricPrint's SVG and pixel renderers were not moved. (The tests rasterize the matrix themselves.)

  ── THE ANSWER IS A VALUE ──

    encodeQr(text) → { ok: true, modules, mask }
                     modules: 29 arrays of 29 booleans, row by row from the top, true = dark;
                     mask: the mask pattern chosen (0–7), by the standard's four penalty rules
                   → { ok: false, reason: 'id_not_encodable', bytes, max: 42 }
                     the text is `bytes` long in UTF-8, over the symbol's 42

  The text is encoded as UTF-8 bytes (one byte per character for any payload qr-spec.md § 1 allows).
  A text that is not a string throws a TypeError: a bug in the caller.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested, and every matrix decoded by
  the vendored jsQR, in tools/tests/qr-encode.test.mjs.
*/

export const QR_VERSION = 3;
export const QR_SIZE = QR_VERSION * 4 + 17;            // 29

/* Version 3 at level M: 70 codewords in the symbol, one block, 26 of them error correction. */
const TOTAL_CODEWORDS = 70;
const EC_CODEWORDS = 26;
const DATA_CODEWORDS = TOTAL_CODEWORDS - EC_CODEWORDS;  // 44
/* 4 bits of mode indicator plus 8 bits of character count = 12 bits of overhead, so the usable byte
   count is two codewords short of the data capacity. */
export const QR_BYTE_CAPACITY = DATA_CODEWORDS - 2;     // 42
/* Version 3's one alignment pattern is centred at (22, 22). */
const ALIGNMENT_CENTRE = QR_VERSION * 4 + 10;

/* ── GF(256), primitive polynomial 0x11D ─────────────────────────────────────────── */
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
{
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let j = 255; j < 512; j++) EXP[j] = EXP[j - 255];
}

function gfMul(a, b) {
  if (a === 0 || b === 0) return 0;
  return EXP[LOG[a] + LOG[b]];
}

/* Generator polynomial for `degree` error-correction codewords. */
function rsGenerator(degree) {
  let poly = [1];
  for (let d = 0; d < degree; d++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let i = 0; i < poly.length; i++) {
      next[i] ^= poly[i];
      next[i + 1] ^= gfMul(poly[i], EXP[d]);
    }
    poly = next;
  }
  return poly;
}

/* Remainder of data × x^ecLen divided by the generator: the EC codewords. Exported for one reason: the
   tests hold it to the standard's own worked example (ISO/IEC 18004 Annex I), because a decoder's
   round trip forgives a generator whose roots are off by one (it corrects the EC codewords as errors). */
export function rsEncode(data, ecLen) {
  const gen = rsGenerator(ecLen);
  const rem = new Array(ecLen).fill(0);
  for (let i = 0; i < data.length; i++) {
    const factor = data[i] ^ rem[0];
    rem.shift();
    rem.push(0);
    for (let j = 0; j < ecLen; j++) rem[j] ^= gfMul(gen[j + 1], factor);
  }
  return rem;
}

/* ── Bitstream ───────────────────────────────────────────────────────────────────── */

/* Mode indicator, 8-bit count, payload, terminator, then alternating pad bytes. */
function buildCodewords(bytes) {
  const bits = [];
  const push = (value, len) => { for (let i = len - 1; i >= 0; i--) bits.push((value >> i) & 1); };
  push(0x4, 4);                                         // byte mode
  push(bytes.length, 8);                                // count: 8 bits for versions 1–9
  for (const b of bytes) push(b, 8);

  const capacityBits = DATA_CODEWORDS * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  for (let t = 0; t < terminator; t++) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);

  const codewords = [];
  for (let b = 0; b < bits.length; b += 8) {
    let byte = 0;
    for (let k = 0; k < 8; k++) byte = (byte << 1) | bits[b + k];
    codewords.push(byte);
  }
  const pads = [0xec, 0x11];
  for (let p = 0; codewords.length < DATA_CODEWORDS; p++) codewords.push(pads[p % 2]);
  return codewords;
}

/* Version 3 at M is one block, so there is nothing to interleave: the data, then its EC codewords. */
function withErrorCorrection(codewords) {
  return codewords.concat(rsEncode(codewords, EC_CODEWORDS));
}

/* ── Matrix construction ─────────────────────────────────────────────────────────── */
function placeFinder(m, reserved, top, left) {
  for (let r = -1; r <= 7; r++) {
    for (let c = -1; c <= 7; c++) {
      const rr = top + r, cc = left + c;
      if (rr < 0 || cc < 0 || rr >= QR_SIZE || cc >= QR_SIZE) continue;
      const inRing =
        r >= 0 && r <= 6 && c >= 0 && c <= 6 &&
        (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      m[rr][cc] = inRing ? 1 : 0;                       // separators land as forced light
      reserved[rr][cc] = true;
    }
  }
}

function placeAlignment(m, reserved) {
  for (let r = -2; r <= 2; r++) {
    for (let c = -2; c <= 2; c++) {
      m[ALIGNMENT_CENTRE + r][ALIGNMENT_CENTRE + c] =
        (Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0)) ? 1 : 0;
      reserved[ALIGNMENT_CENTRE + r][ALIGNMENT_CENTRE + c] = true;
    }
  }
}

function reserveFormat(m, reserved) {
  for (let i = 0; i <= 8; i++) {
    if (i !== 6) { reserved[8][i] = true; reserved[i][8] = true; }
  }
  for (let j = 0; j < 8; j++) {
    reserved[8][QR_SIZE - 1 - j] = true;
    reserved[QR_SIZE - 1 - j][8] = true;
  }
  m[QR_SIZE - 8][8] = 1;                                // the always-dark module
  reserved[QR_SIZE - 8][8] = true;
}

function buildFrame() {
  const m = [];
  const reserved = [];
  for (let r = 0; r < QR_SIZE; r++) {
    m.push(new Array(QR_SIZE).fill(null));
    reserved.push(new Array(QR_SIZE).fill(false));
  }

  placeFinder(m, reserved, 0, 0);
  placeFinder(m, reserved, 0, QR_SIZE - 7);
  placeFinder(m, reserved, QR_SIZE - 7, 0);

  for (let i = 8; i < QR_SIZE - 8; i++) {               // timing patterns
    const bit = i % 2 === 0 ? 1 : 0;
    m[6][i] = bit; reserved[6][i] = true;
    m[i][6] = bit; reserved[i][6] = true;
  }

  placeAlignment(m, reserved);
  reserveFormat(m, reserved);
  return { matrix: m, reserved };
}

/* Zigzag upward/downward in column pairs from the right edge, skipping column 6. */
function placeData(m, reserved, codewords) {
  const bits = [];
  for (const cw of codewords) for (let b = 7; b >= 0; b--) bits.push((cw >> b) & 1);
  let idx = 0;
  let upward = true;
  for (let col = QR_SIZE - 1; col > 0; col -= 2) {
    if (col === 6) col = 5;                             // the vertical timing column
    for (let step = 0; step < QR_SIZE; step++) {
      const row = upward ? QR_SIZE - 1 - step : step;
      for (let k = 0; k < 2; k++) {
        const c = col - k;
        if (reserved[row][c]) continue;
        m[row][c] = idx < bits.length ? bits[idx] : 0;
        idx++;
      }
    }
    upward = !upward;
  }

  /* A free self-check, kept from rubricPrint. Version 3 has 841 modules, of which 274 are function
     patterns, leaving 567 placeable bits = 70 codewords + 7 remainder. If the zigzag or the reserved
     map is wrong this trips at once (a bug, so it throws), rather than producing a symbol that fails
     to decode for no visible reason. */
  let placeable = 0;
  for (let r = 0; r < QR_SIZE; r++) for (let c = 0; c < QR_SIZE; c++) if (!reserved[r][c]) placeable++;
  if (idx !== placeable) throw new Error(`QR: placed ${idx} bits into ${placeable} free modules`);
  if (bits.length > placeable) throw new Error(`QR: ${bits.length} data bits exceed ${placeable} free modules`);
}

/* ── Masking ─────────────────────────────────────────────────────────────────────── */
const MASKS = [
  (i, j) => (i + j) % 2 === 0,
  (i) => i % 2 === 0,
  (i, j) => j % 3 === 0,
  (i, j) => (i + j) % 3 === 0,
  (i, j) => (Math.floor(i / 2) + Math.floor(j / 3)) % 2 === 0,
  (i, j) => ((i * j) % 2) + ((i * j) % 3) === 0,
  (i, j) => (((i * j) % 2) + ((i * j) % 3)) % 2 === 0,
  (i, j) => (((i + j) % 2) + ((i * j) % 3)) % 2 === 0,
];

function applyMask(m, reserved, maskId) {
  const out = m.map((row) => row.slice());
  for (let r = 0; r < QR_SIZE; r++) {
    for (let c = 0; c < QR_SIZE; c++) {
      if (!reserved[r][c] && MASKS[maskId](r, c)) out[r][c] ^= 1;
    }
  }
  return out;
}

/* The four penalty rules from the standard, used to pick the least patterned mask. */
function penalty(m) {
  const size = m.length;
  let score = 0;

  for (let r = 0; r < size; r++) {                      // rule 1: runs of five or more
    let run = 1;
    for (let c = 1; c < size; c++) {
      if (m[r][c] === m[r][c - 1]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }
  for (let c = 0; c < size; c++) {
    let run = 1;
    for (let r = 1; r < size; r++) {
      if (m[r][c] === m[r - 1][c]) run++;
      else { if (run >= 5) score += run - 2; run = 1; }
    }
    if (run >= 5) score += run - 2;
  }

  for (let r = 0; r < size - 1; r++) {                  // rule 2: 2×2 blocks
    for (let c = 0; c < size - 1; c++) {
      const v = m[r][c];
      if (v === m[r][c + 1] && v === m[r + 1][c] && v === m[r + 1][c + 1]) score += 3;
    }
  }

  const FINDER = [1, 0, 1, 1, 1, 0, 1];                 // rule 3: finder-like 1:1:3:1:1
  const LIGHT4 = [0, 0, 0, 0];
  const matches = (get, start, pattern) => {
    for (let k = 0; k < pattern.length; k++) if (get(start + k) !== pattern[k]) return false;
    return true;
  };
  const scanLine = (get) => {
    for (let s = 0; s + 7 <= size; s++) {
      if (!matches(get, s, FINDER)) continue;
      const before = s - 4 >= 0 && matches(get, s - 4, LIGHT4);
      const after = s + 7 + 4 <= size && matches(get, s + 7, LIGHT4);
      if (before || after) score += 40;
    }
  };
  for (let r = 0; r < size; r++) scanLine((k) => m[r][k]);
  for (let c = 0; c < size; c++) scanLine((k) => m[k][c]);

  let dark = 0;                                         // rule 4: dark/light balance
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) dark += m[r][c];
  const percent = (dark * 100) / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

/* ── Format information: BCH(15,5); level M is 0b00 ──────────────────────────────── */
export function formatBits(maskId) {
  const data = (0x0 << 3) | maskId;                     // level M
  let value = data << 10;
  for (let i = 14; i >= 10; i--) {
    if ((value >> i) & 1) value ^= 0x537 << (i - 10);
  }
  return ((data << 10) | value) ^ 0x5412;
}

/* Two copies of the 15 bits: a strip down column 8 and a strip along row 8. The vertical strip skips
   row 6 (the timing line) and steps over the dark module at (size-8, 8), which is not format
   information and must stay dark. */
function placeFormat(m, maskId) {
  const bits = formatBits(maskId);
  for (let i = 0; i < 15; i++) {
    const bit = (bits >> i) & 1;
    if (i < 6) m[i][8] = bit;                           // column 8, above the timing row
    else if (i < 8) m[i + 1][8] = bit;                  // rows 7 and 8
    else m[QR_SIZE - 15 + i][8] = bit;                  // rows size-7 … size-1

    if (i < 8) m[8][QR_SIZE - i - 1] = bit;             // row 8, from the right edge
    else if (i === 8) m[8][7] = bit;
    else m[8][14 - i] = bit;                            // cols 5 … 0
  }
}

/* ── The one entry point ─────────────────────────────────────────────────────────── */

/* The symbol for `text`, at version 3, level M, byte mode, or id_not_encodable. One argument, on
   purpose: there is no version to choose. */
export function encodeQr(text) {
  if (typeof text !== 'string') throw new TypeError(`a QR payload is a string, not ${typeof text}`);
  const bytes = Array.from(new TextEncoder().encode(text));
  if (bytes.length > QR_BYTE_CAPACITY) {
    return { ok: false, reason: 'id_not_encodable', bytes: bytes.length, max: QR_BYTE_CAPACITY };
  }

  const codewords = withErrorCorrection(buildCodewords(bytes));
  const frame = buildFrame();
  placeData(frame.matrix, frame.reserved, codewords);

  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = applyMask(frame.matrix, frame.reserved, mask);
    placeFormat(candidate, mask);
    const score = penalty(candidate);
    if (!best || score < best.score) best = { score, mask, matrix: candidate };
  }
  return { ok: true, modules: best.matrix.map((row) => row.map((v) => v === 1)), mask: best.mask };
}

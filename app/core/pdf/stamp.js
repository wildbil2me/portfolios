/*
  Stamp page 1 (WO-3.3): one student's copy of the prompt, with the name block and the code on page 1
  and nothing else changed. This is the code on paper. docs/qr-spec.md § 4–6 is the rule, and every
  number below is taken from it and from nowhere else (rubricPrint §2: the position is a contract with
  the reader).

  ── THE ANSWER IS A VALUE ──

    await stampCopy(libs, promptBytes, { student, label, assignmentId })

      libs          the hand-over, { PDFLib, fontkit, fonts: { regular, bold }, … } (docs/libraries.md
                    § How the core gets them). Never a global: libs.PDFLib.PDFDocument, always.
      promptBytes   the exported prompt, a Uint8Array of PDF bytes
      student       { id, first, last }, the roster snapshot's shape (core-contract.md § 2a)
      label         the class label printed under the name ('Block B'); may be empty
      assignmentId  the assignment's opaque id

      → { ok: true, bytes }                    the copy, a Uint8Array
      → { ok: false, reason: 'id_not_encodable', studentId, field, why }
                                               payload.js's refusal, unchanged: an id outside
                                               qr-spec.md § 1, never truncated
      → { ok: false, reason: 'name_not_drawable', studentId, field, character, codePoint }
                                               `field` is 'name' or 'label'; `character` is the first
                                               one Noto Sans cannot draw (or a control character), and
                                               `codePoint` its number. Checked before anything is
                                               drawn, because pdf-lib draws an empty box for a missing
                                               glyph and raises nothing (libraries.md, the CJK trap)
      → { ok: false, reason: 'not_letter', page, width, height, rotation }
                                               the first page (1-based) more than 1 pt off 612 × 792,
                                               or turned by /Rotate. The prompt's fault, not the
                                               student's, so no studentId

  A refusal returns no bytes at all: nothing is drawn. Bytes that pdf-lib cannot read as a PDF, or a
  PDF with no pages, throw: the export is checked before it gets here (export_not_pdf, core-contract.md
  § 4), so either one is a bug in the caller.

  ── BYTE-IDENTICAL, RUN AFTER RUN (qr-spec.md § 6, rubricPrint §7) ──

  The same prompt, student, label and assignment always give the same bytes, so a lost sheet reprints
  as the original. Three things make that true, and each is required (libraries.md § Proven before
  vendoring; tools/tests/stamp.test.mjs asserts it, because a library upgrade can break it):

    - load with { updateMetadata: false }: no dates, no producer;
    - embed each Noto Sans file with a fixed customName: without one pdf-lib adds a suffix to the
      font's name. The name font is 'PFName'; the label's, 'PFLabel', so the two embedded fonts never
      share a name in one file;
    - the code drawn as vector squares, never an image: pdf-lib names embedded images randomly.

  pdf-lib's other generated names (the page's resource keys) come from a generator seeded with 1, so
  they are the same every run.

  ── THE FONTS ARE EMBEDDED WHOLE: subset: false (WO-3.3, against the work order's subset: true) ──

  fontkit 1.1.1's subsetter writes a broken font from Noto Sans 2.015. Noto Sans uses the short `loca`
  format, which needs every glyph's length to be even; the subsetter copies glyphs without padding
  them, so after the first odd one every offset points into the middle of a glyph. In pdf.js 'Joy
  Adeyemi' rendered with letters missing, and 'Nguyễn Thị Hương' as "Ng h g". That is the one thing
  this file must never do (a name printed with letters missing), so the whole font goes in: about
  480 KB a copy with both faces, deterministic all the same. tools/tests/stamp.test.mjs reads every
  drawn glyph back out of the embedded font, so turning subsetting back on fails the tests. Subsetting
  can return with a fontkit that pads glyphs, or a font in the long `loca` format.

  ── ONE FONT FOR EVERY NAME ──

  Every name, 'Joy Adeyemi' as much as 'Nguyễn Thị Hương', is drawn in Noto Sans Bold, and every label
  in Noto Sans Regular, so the glyph check and byte-identity cover the whole class, not the half whose
  names happen to be Western European (the work order's trap). The student id is the one exception:
  qr-spec.md § 5 asks for monospace, Noto Sans has none vendored, and an id is ASCII from the alphabet
  ids.js enforces (A–Z a–z 0–9 - _ .), checked by buildPayload before this draws it, so pdf-lib's
  built-in Courier, which needs no embedding, covers every id there can be.

  Names are put in Unicode NFC before checking and drawing: pdf-lib does not position combining marks,
  so 'Nguyễn' typed as a base letter plus marks would print its marks beside the letter, where the
  precomposed letter prints right. Same input, same NFC, same bytes.

  ── THE NAME BLOCK (qr-spec.md § 4, § 5) ──

    x 0.50–5.50 in, y 0.30–1.21 in from the top of page 1
    line 1  First Last   14 pt, bold, black; shrunk to no less than 11 pt to fit 5.0 in, then cut
                         with "…" at 11 pt
    line 2  class label  10 pt, gray #6b7a8d (the style book's secondary text); cut with "…" to fit
    line 3  student id   8 pt, gray, Courier

  The frame is fixed: the baselines do not move when a name shrinks, and nothing pushes past 5.50 in
  into the code's footprint.

  ── THE CODE (qr-spec.md § 3, § 4) ──

  The matrix from core/logic/qr-encode.js (version 3, 29 × 29, M, byte mode), drawn as filled
  rectangles in one path, one rectangle per run of dark modules in a row, inside x 7.30–8.10 in,
  y 0.30–1.10 in. Nothing is drawn in the quiet zone: it is left as the prompt has it, which the prompt
  must keep white (qr-spec.md § 4), and the preflight (WO-3.4) checks, rather than painting over
  whatever is there.

  Only page 1 is drawn on. Every later page keeps its own objects, unchanged (qr-spec.md § 6).

  core/pdf/: the libraries handed in, nothing imported but core/logic/ (tools/check-core.mjs).
  Tested in Node in tools/tests/stamp.test.mjs; the rendered page is checked on /spike/pdf-check/.
*/

import { buildPayload } from '../logic/payload.js';
import { encodeQr, QR_SIZE } from '../logic/qr-encode.js';

/* ── qr-spec.md's numbers, in points (72 to the inch), measured from the top-left of the page ─── */

const PT = 72;
export const LETTER = Object.freeze({ width: 612, height: 792, tolerance: 1 });

/* § 4: the code symbol, quiet zone excluded. 0.80 in = 57.6 pt, 29 modules of 1.99 pt. */
export const SYMBOL = Object.freeze({ x: 7.30 * PT, y: 0.30 * PT, size: 0.80 * PT });

/* § 4: the name block. */
export const NAME_BLOCK = Object.freeze({ x: 0.50 * PT, y: 0.30 * PT, width: 5.00 * PT, height: 0.91 * PT });

/* § 5: the three lines. */
const NAME_SIZE = 14;
const NAME_MIN_SIZE = 11;
const LABEL_SIZE = 10;
const ID_SIZE = 8;
/* Baselines below the top of the block. Line 1's is the bold face's ascent at 14 pt, so a capital with
   a stacked Vietnamese accent still sits inside the block; the others follow at a fixed leading. The
   id's descenders end about 0.92 in from the top of the page, well above the block's 1.21 in. */
const NAME_LEADING = 16;      // line 1 baseline to line 2 baseline
const LABEL_LEADING = 13;     // line 2 baseline to line 3 baseline

const ELLIPSIS = '…';
const BLACK = [0, 0, 0];
const GRAY = [0x6b / 255, 0x7a / 255, 0x8d / 255];   // #6b7a8d, design/tokens.json's secondary text

/* Four decimals of a point is a thousandth of a pixel at 300 dpi; rounding keeps the content stream
   short and its numbers the same on every engine. */
const r4 = (n) => Math.round(n * 1e4) / 1e4;

/* ── the checks, before anything is drawn ──────────────────────────────────────────────────── */

/* The first character the font cannot draw, or a control character (pdf-lib would break a line on a
   newline, and a tab is no letter), or null. */
function firstUndrawable(font, text) {
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (/\p{Cc}/u.test(ch) || !font.hasGlyphForCodePoint(cp)) return { character: ch, codePoint: cp };
  }
  return null;
}

/* The first page off US Letter, or null. */
function firstNotLetter(pages) {
  for (let i = 0; i < pages.length; i++) {
    const { width, height } = pages[i].getSize();
    const rotation = ((pages[i].getRotation().angle % 360) + 360) % 360;
    if (Math.abs(width - LETTER.width) > LETTER.tolerance || Math.abs(height - LETTER.height) > LETTER.tolerance || rotation !== 0) {
      return { page: i + 1, width, height, rotation };
    }
  }
  return null;
}

/* ── fitting a line into the block's width ─────────────────────────────────────────────────── */

/* The name at the largest size from 14 pt down to 11 pt that fits, in quarter points; at 11 pt, cut
   at a character with "…" until it fits. */
function fitName(font, text, maxWidth) {
  const at14 = font.widthOfTextAtSize(text, NAME_SIZE);
  if (at14 <= maxWidth) return { text, size: NAME_SIZE };
  const size = Math.floor((maxWidth / at14) * NAME_SIZE * 4) / 4;
  if (size >= NAME_MIN_SIZE) return { text, size };
  return { text: cut(font, text, NAME_MIN_SIZE, maxWidth), size: NAME_MIN_SIZE };
}

/* The longest start of `text`, whole characters, that fits with "…" after it. */
function cut(font, text, size, maxWidth) {
  if (font.widthOfTextAtSize(text, size) <= maxWidth) return text;
  const chars = Array.from(text);
  for (let n = chars.length - 1; n > 0; n--) {
    const t = chars.slice(0, n).join('').trimEnd() + ELLIPSIS;
    if (font.widthOfTextAtSize(t, size) <= maxWidth) return t;
  }
  return ELLIPSIS;
}

/* ── the code, as rectangles ───────────────────────────────────────────────────────────────── */

/* One rectangle per run of dark modules in a row, in PDF coordinates (y up), all in one path. */
function symbolOperators(libs, modules, origin) {
  const m = SYMBOL.size / QR_SIZE;
  const left = origin.x + SYMBOL.x;
  const top = origin.y + LETTER.height - SYMBOL.y;
  const ops = [libs.PDFLib.pushGraphicsState(), libs.PDFLib.setFillingRgbColor(...BLACK)];
  for (let row = 0; row < QR_SIZE; row++) {
    const y0 = r4(top - (row + 1) * m);
    const y1 = r4(top - row * m);
    let col = 0;
    while (col < QR_SIZE) {
      if (!modules[row][col]) { col++; continue; }
      let end = col;
      while (end < QR_SIZE && modules[row][end]) end++;
      const x0 = r4(left + col * m);
      const x1 = r4(left + end * m);
      ops.push(libs.PDFLib.rectangle(x0, y0, r4(x1 - x0), r4(y1 - y0)));
      col = end;
    }
  }
  ops.push(libs.PDFLib.fill(), libs.PDFLib.popGraphicsState());
  return ops;
}

/* ── stamping ──────────────────────────────────────────────────────────────────────────────── */

export async function stampCopy(libs, promptBytes, { student, label = '', assignmentId }) {
  const studentId = student.id;

  /* 1 · The code: an id outside qr-spec.md § 1 is refused by name, never truncated. */
  const payload = buildPayload(studentId, assignmentId);
  if (!payload.ok) return { ok: false, reason: 'id_not_encodable', studentId, field: payload.field, why: payload.why };
  const qr = encodeQr(payload.payload);
  if (!qr.ok) return { ok: false, reason: 'id_not_encodable', studentId, field: 'payload', why: qr };

  /* 2 · Every character, before anything is drawn (the CJK trap). */
  const name = [student.first, student.last].map((s) => String(s ?? '').trim()).filter(Boolean).join(' ').normalize('NFC');
  const labelText = String(label ?? '').trim().normalize('NFC');
  const bold = libs.fontkit.create(libs.fonts.bold);
  const nameMissing = firstUndrawable(bold, name);
  if (nameMissing) return { ok: false, reason: 'name_not_drawable', studentId, field: 'name', ...nameMissing };
  if (labelText) {
    const labelMissing = firstUndrawable(libs.fontkit.create(libs.fonts.regular), labelText);
    if (labelMissing) return { ok: false, reason: 'name_not_drawable', studentId, field: 'label', ...labelMissing };
  }

  /* 3 · The prompt: US Letter, every page. */
  const doc = await libs.PDFLib.PDFDocument.load(promptBytes, { updateMetadata: false });
  const pages = doc.getPages();
  if (!pages.length) throw new Error('stampCopy: the prompt has no pages');
  const offSize = firstNotLetter(pages);
  if (offSize) return { ok: false, reason: 'not_letter', ...offSize };

  /* 4 · Page 1 only. Coordinates are qr-spec.md's, from the top-left, moved onto the page's own
     MediaBox, whose corner need not be 0 0. */
  doc.registerFontkit(libs.fontkit);
  const page = pages[0];
  const box = page.getMediaBox();
  const origin = { x: box.x, y: box.y };
  const fromTop = (y) => r4(origin.y + LETTER.height - y);
  const blockLeft = r4(origin.x + NAME_BLOCK.x);

  const nameBaseline = NAME_BLOCK.y + (bold.ascent / bold.unitsPerEm) * NAME_SIZE;
  if (name) {
    const nameFont = await doc.embedFont(libs.fonts.bold, { subset: false, customName: 'PFName' });
    const fitted = fitName(nameFont, name, NAME_BLOCK.width);
    page.drawText(fitted.text, { x: blockLeft, y: fromTop(nameBaseline), size: fitted.size, font: nameFont, color: libs.PDFLib.rgb(...BLACK) });
  }
  if (labelText) {
    const labelFont = await doc.embedFont(libs.fonts.regular, { subset: false, customName: 'PFLabel' });
    page.drawText(cut(labelFont, labelText, LABEL_SIZE, NAME_BLOCK.width),
      { x: blockLeft, y: fromTop(nameBaseline + NAME_LEADING), size: LABEL_SIZE, font: labelFont, color: libs.PDFLib.rgb(...GRAY) });
  }
  const idFont = await doc.embedFont(libs.PDFLib.StandardFonts.Courier);
  page.drawText(studentId, { x: blockLeft, y: fromTop(nameBaseline + NAME_LEADING + LABEL_LEADING), size: ID_SIZE, font: idFont, color: libs.PDFLib.rgb(...GRAY) });

  page.pushOperators(...symbolOperators(libs, qr.modules, origin));

  return { ok: true, bytes: await doc.save() };
}

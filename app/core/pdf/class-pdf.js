/*
  One PDF per class, padded for duplex (WO-3.5): every student's stamped copy, in the order given,
  joined into one file the teacher prints once. docs/qr-spec.md § 6 is the rule.

  ── THE ANSWER IS A VALUE ──

    await buildClassPdf(libs, promptBytes, copies, label, assignmentId)

      libs          the hand-over, { PDFLib, fontkit, fonts, … } (docs/libraries.md § How the core gets
                    them). Never a global: libs.PDFLib.PDFDocument, always.
      promptBytes   the exported prompt, a Uint8Array of PDF bytes
      copies        the students to print, in print order: [{ id, first, last }], the roster snapshot's
                    shape (core-contract.md § 2a). Each is stamped by stamp.js's stampCopy()
      label         the class label printed under every name ('Block B'); may be empty
      assignmentId  the assignment's opaque id

      → { ok: true, bytes, pages, padded, expected }
          bytes     the class PDF, a Uint8Array
          pages     the prompt's page count: pages in one copy, BEFORE padding (data-model.md § Prints)
          padded    true when `pages` is odd, so a blank Letter page follows every copy; false when it is
                    even. The print record writes `padded` only when true (data-model.md: absent = no
                    blank page)
          expected  preflight.js's `expected` for this file, one entry per copy, in order:
                    { studentId, assignmentId, pages } where `pages` counts the blank too (pages + 1
                    when padded). The blank belongs to the copy before it: preflight reads it as that
                    copy's last page, so a code on it would fail preflight_extra_code, and it is never
                    taken for the next copy's page 1, which starts after it
      → { ok: false, refused: [ … ] }
          every refusal stampCopy() gave, unchanged, in print order: id_not_encodable and
          name_not_drawable name their student, so the teacher sees the whole list at once. not_letter is
          the prompt's fault, the same for every copy, so it is listed once and stamping stops there.
          A refusal returns no bytes: no class PDF is made with a student missing from it.

  An empty `copies` throws: it is the caller's bug, not the teacher's.

  ── THE BLANK (qr-spec.md § 6) ──

  When the prompt has an odd number of pages, a blank US Letter page (612 × 792 pt) follows every copy,
  the last one included, so a two-sided print starts every cover on the front of a fresh sheet. The blank
  carries nothing at all: no content stream, an empty /Resources, no annotations. Without it, a
  three-page prompt printed two-sided puts the next student's cover on the back of this student's page 3,
  and the boundary rule (rubricPrint § 3) would hand that cover to the wrong section.

  ── BYTE-IDENTICAL, RUN AFTER RUN ──

  stampCopy() is byte-identical (stamp.js); joining adds no date, producer or random name either: the
  class document is created and saved with { updateMetadata: false }, and pdf-lib's object numbers
  follow the order the pages are copied in, which is the order given. Same input, same bytes
  (tools/tests/class-pdf.test.mjs runs it twice).

  ── ONE COPY OF EACH FONT FILE, SHARED (WO-3.5, the file's size) ──

  Each stamped copy embeds both Noto Sans faces whole, about 480 KB a copy (stamp.js, "THE FONTS ARE
  EMBEDDED WHOLE"), and pdf-lib's copyPages() copies every object a page reaches, so thirty copies would
  carry thirty copies of the same two font files, about 15 MB. After joining, every font file stream
  (/FontFile, /FontFile2, /FontFile3 of a /FontDescriptor) whose dictionary and bytes match one already
  seen is dropped, and its descriptor pointed at the first. A PDF may reference one stream from many
  places, so nothing a reader sees changes. Only the font file is shared: each copy keeps its own font
  dictionary, widths and /ToUnicode map, which name only the glyphs that copy drew. The prompt's own
  embedded fonts (a Google Docs export embeds its fonts too) are shared the same way. The comparison is
  byte for byte, in object-number order, so the result stays byte-identical.

  core/pdf/: the libraries handed in, nothing imported but core/ (tools/check-core.mjs). Tested in
  Node in tools/tests/class-pdf.test.mjs; preflight over the result is checked on /spike/pdf-check/.
*/

import { stampCopy, LETTER } from './stamp.js';

const FONT_FILE_KEYS = ['FontFile', 'FontFile2', 'FontFile3'];

const sameBytes = (a, b) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

/* Point every font descriptor at the first font file stream with the same dictionary and bytes, and
   drop the duplicates. Returns how many were dropped. */
function shareFontFiles(libs, doc) {
  const { PDFName, PDFDict, PDFRef, PDFRawStream } = libs.PDFLib;
  const context = doc.context;
  const TYPE = PDFName.of('Type');
  const FONT_DESCRIPTOR = PDFName.of('FontDescriptor');
  const kept = new Map();          // a stream's dictionary as text + its length → [{ ref, stream }]
  const replaced = new Map();      // a dropped stream's ref (as text) → the kept ref
  let dropped = 0;

  for (const [, obj] of context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.get(TYPE) !== FONT_DESCRIPTOR) continue;
    for (const key of FONT_FILE_KEYS) {
      const name = PDFName.of(key);
      const fileRef = obj.get(name);
      if (!(fileRef instanceof PDFRef)) continue;
      const already = replaced.get(fileRef.toString());
      if (already) { obj.set(name, already); continue; }
      const stream = context.lookup(fileRef);
      if (!(stream instanceof PDFRawStream)) continue;
      const id = `${stream.dict.toString()}|${stream.contents.length}`;
      const candidates = kept.get(id) || [];
      const match = candidates.find((c) => c.ref !== fileRef && sameBytes(c.stream.contents, stream.contents));
      if (match) {
        obj.set(name, match.ref);
        replaced.set(fileRef.toString(), match.ref);
        context.delete(fileRef);
        dropped++;
      } else if (!candidates.some((c) => c.ref === fileRef)) {
        candidates.push({ ref: fileRef, stream });
        kept.set(id, candidates);
      }
    }
  }
  return dropped;
}

export async function buildClassPdf(libs, promptBytes, copies, label, assignmentId) {
  if (!Array.isArray(copies) || !copies.length) throw new TypeError('buildClassPdf: copies is a non-empty array of students');

  /* 1 · Every copy stamped first, so a refusal makes no PDF at all. */
  const stamped = [];
  const refused = [];
  for (const student of copies) {
    const r = await stampCopy(libs, promptBytes, { student, label, assignmentId });
    if (r.ok) { stamped.push(r.bytes); continue; }
    refused.push(r);
    if (r.reason === 'not_letter') break;   // the prompt's: the same for every student
  }
  if (refused.length) return { ok: false, refused };

  /* 2 · Joined in order, with a blank after each copy when the prompt's page count is odd. */
  const out = await libs.PDFLib.PDFDocument.create({ updateMetadata: false });
  let pages = null;
  for (const bytes of stamped) {
    const src = await libs.PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    const indices = src.getPageIndices();
    if (pages === null) pages = indices.length;
    for (const p of await out.copyPages(src, indices)) out.addPage(p);
    if (pages % 2 === 1) out.addPage([LETTER.width, LETTER.height]);
  }
  const padded = pages % 2 === 1;

  /* 3 · One copy of each font file. */
  shareFontFiles(libs, out);

  const bytes = await out.save();
  const perCopy = padded ? pages + 1 : pages;
  const expected = copies.map((s) => ({ studentId: s.id, assignmentId, pages: perCopy }));
  return { ok: true, bytes, pages, padded, expected };
}

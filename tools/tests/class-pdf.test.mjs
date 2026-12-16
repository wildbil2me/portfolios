/* One PDF per class, padded for duplex (WO-3.5): app/core/pdf/class-pdf.js, in Node, through the
   vendored pdf-lib, fontkit and Noto Sans (tools/tests/lib/vendored.mjs; no npm copy, ARCH-10).

   Everything is read back out of the class PDF itself: the page count, which pages are blank and what a
   blank holds (its dictionary's keys, no content stream, an empty /Resources, no annotations), whose
   copy each page 1 is (the student id drawn on it, read from its content stream), and the embedded font
   files, decompressed and compared with the vendored Noto Sans. Preflight renders, so it is checked in a
   browser, on /spike/pdf-check/ (preflight-class-30-*).

   Byte-identity is checked with Math.random returning a different value for each build, as
   stamp.test.mjs does, so a random name would show.

   A 30-student build stamps thirty copies (about a quarter of a second each), so this file takes
   about half a minute. The prompts are made here with pdf-lib; the names are fictional.

   Run:  node tools/tests/class-pdf.test.mjs */
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { loadVendored } from './lib/vendored.mjs';
import { buildClassPdf } from '../../app/core/pdf/class-pdf.js';

const libs = loadVendored();
const { PDFDocument, StandardFonts, PDFName, PDFArray, PDFRef, PDFDict, PDFRawStream, decodePDFRawStream } = libs.PDFLib;

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const IN = 72;
const ASSIGNMENT = 'a_k3j9x0q2mz';
const LABEL = 'Block B';

/* A fictional class of 30: plainly made-up names, a few with diacritics. Ids are 6-character codes. */
const FIRSTS = ['Joy', 'Nguyễn Thị', 'Łukasz', 'Ana', 'Søren', 'Trần Văn', 'Zoë', 'Mateo', 'Ingrid', 'Kofi'];
const LASTS = ['Adeyemi', 'Hương', 'Żółć', 'Peña', 'Ødegård', 'Bảo', 'Fictional', 'Sample', 'Testdottir', 'Mensah'];
const CLASS_30 = Array.from({ length: 30 }, (_, i) => ({
  id: `T${String(i + 1).padStart(2, '0')}XQZ`,
  first: FIRSTS[i % 10],
  last: `${LASTS[(i * 3) % 10]}`,
}));
const CLASS_3 = CLASS_30.slice(0, 3);

async function makePrompt(n, size = [612, 792]) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < n; i++) {
    const p = doc.addPage(size);
    p.drawText(`Crucible essay, page ${i + 1} of ${n}`, { x: IN, y: size[1] - 1.75 * IN - 16, size: 16, font });
  }
  return doc.save();
}

const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

/* A page's content streams, decoded, as one latin1 string; '' when it has none. */
function contentOf(doc, page) {
  const c = page.node.get(PDFName.of('Contents'));
  if (!c) return '';
  const obj = c instanceof PDFRef ? doc.context.lookup(c) : c;
  const refs = obj instanceof PDFArray ? obj.asArray() : [c];
  return refs.map((r) => {
    const s = r instanceof PDFRef ? doc.context.lookup(r) : r;
    return Buffer.from(decodePDFRawStream(s).decode()).toString('latin1');
  }).join('\n');
}

/* A blank, as qr-spec.md § 6 means it: a Letter page whose dictionary is Type, Parent, Resources and
   MediaBox only (no Contents, no Annots), with an empty /Resources. */
function blankProblem(doc, page) {
  const keys = page.node.keys().map((k) => k.decodeText()).sort();
  if (keys.join(',') !== 'MediaBox,Parent,Resources,Type') return `keys ${keys.join(',')}`;
  const res = page.node.get(PDFName.of('Resources'));
  const resources = res instanceof PDFRef ? doc.context.lookup(res) : res;
  if (!(resources instanceof PDFDict) || resources.keys().length) return `resources ${resources}`;
  const { width, height } = page.getSize();
  if (width !== 612 || height !== 792) return `size ${width} × ${height}`;
  if (contentOf(doc, page) !== '') return 'has content';
  return null;
}
const isBlank = (doc, page) => blankProblem(doc, page) === null;

/* The student id drawn in Courier on a copy's page 1: pdf-lib writes standard-font text as hex. */
const idHex = (id) => `<${Buffer.from(id, 'latin1').toString('hex').toUpperCase()}>`;

async function build(n, students = CLASS_30, size) {
  const r = await buildClassPdf(libs, await makePrompt(n, size), students, LABEL, ASSIGNMENT);
  return r;
}

/* ── the builds, made once ─────────────────────────────────────────────────────────────────── */

const real = Math.random;
let three, threeAgain, two;
try {
  Math.random = () => 0.123456789;
  three = await build(3);
  Math.random = () => 0.987654321;
  threeAgain = await build(3);
  two = await build(2);
} finally { Math.random = real; }
const one = await build(1, CLASS_3);
const four = await build(4, CLASS_3);

/* ── page counts and padding ───────────────────────────────────────────────────────────────── */

await check('a 3-page prompt for 30 students gives 120 pages, every fourth one blank and no other', async () => {
  assert.ok(three.ok, JSON.stringify(three.refused));
  const doc = await PDFDocument.load(three.bytes);
  assert.equal(doc.getPageCount(), 120);
  const blanks = doc.getPages().map((p, i) => (isBlank(doc, p) ? i + 1 : null)).filter(Boolean);
  assert.deepEqual(blanks, Array.from({ length: 30 }, (_, k) => (k + 1) * 4));
});

await check('a 2-page prompt for 30 students gives 60 pages, none blank', async () => {
  assert.ok(two.ok, JSON.stringify(two.refused));
  const doc = await PDFDocument.load(two.bytes);
  assert.equal(doc.getPageCount(), 60);
  assert.equal(doc.getPages().filter((p) => isBlank(doc, p)).length, 0);
});

await check('a 1-page prompt gives a blank after each copy (3 students → 6 pages); a 4-page one, none (12)', async () => {
  const d1 = await PDFDocument.load(one.bytes);
  assert.equal(d1.getPageCount(), 6);
  assert.deepEqual(d1.getPages().map((p) => isBlank(d1, p)), [false, true, false, true, false, true]);
  const d4 = await PDFDocument.load(four.bytes);
  assert.equal(d4.getPageCount(), 12);
  assert.equal(d4.getPages().filter((p) => isBlank(d4, p)).length, 0);
});

await check('`padded` is true only for an odd page count, and `pages` is one copy before padding', async () => {
  assert.deepEqual([one, two, three, four].map((r) => [r.pages, r.padded]), [[1, true], [2, false], [3, true], [4, false]]);
});

await check('the blank carries nothing at all: only Type, Parent, Resources and MediaBox; no content stream, empty resources, no annotations', async () => {
  const doc = await PDFDocument.load(three.bytes);
  for (const n of [4, 60, 120]) assert.equal(blankProblem(doc, doc.getPage(n - 1)), null, `page ${n}`);
});

/* ── order and what preflight is handed ────────────────────────────────────────────────────── */

await check('copies are in the order given: each copy\'s page 1 carries that student\'s id, and no other page carries an id', async () => {
  const doc = await PDFDocument.load(three.bytes);
  const pages = doc.getPages();
  pages.forEach((p, i) => {
    const text = contentOf(doc, p);
    const drawn = CLASS_30.filter((s) => text.includes(idHex(s.id))).map((s) => s.id);
    const want = i % 4 === 0 ? [CLASS_30[i / 4].id] : [];
    assert.deepEqual(drawn, want, `page ${i + 1}`);
  });
});

await check('`expected` gives preflight one entry per copy, the blank counted in its copy, adding up to the page count', async () => {
  assert.equal(three.expected.length, 30);
  assert.deepEqual(three.expected[0], { studentId: CLASS_30[0].id, assignmentId: ASSIGNMENT, pages: 4 });
  assert.deepEqual(three.expected.map((e) => e.studentId), CLASS_30.map((s) => s.id));
  assert.equal(three.expected.reduce((n, e) => n + e.pages, 0), 120);
  assert.ok(two.expected.every((e) => e.pages === 2));
  assert.equal(two.expected.reduce((n, e) => n + e.pages, 0), 60);
});

/* ── byte-identity ─────────────────────────────────────────────────────────────────────────── */

await check('two builds of the same class are the same bytes, whatever Math.random says', async () => {
  assert.ok(same(three.bytes, threeAgain.bytes), `${three.bytes.length} vs ${threeAgain.bytes.length} bytes, or the same length and different`);
});

await check('a different class gives different bytes (the identity is not an accident of an empty build)', async () => {
  const other = await build(1, [CLASS_3[1], CLASS_3[0], CLASS_3[2]]);
  assert.ok(!same(one.bytes, other.bytes));
});

/* ── the fonts, shared ─────────────────────────────────────────────────────────────────────── */

/* Every font file stream the PDF holds, as { ref, bytes } with the bytes decompressed. */
function fontFiles(doc) {
  const seen = new Map();
  let descriptors = 0;
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFDict) || obj.get(PDFName.of('Type')) !== PDFName.of('FontDescriptor')) continue;
    const ref = obj.get(PDFName.of('FontFile2'));
    if (!(ref instanceof PDFRef)) continue;
    descriptors++;
    if (!seen.has(ref.toString())) {
      const s = doc.context.lookup(ref);
      assert.ok(s instanceof PDFRawStream);
      seen.set(ref.toString(), new Uint8Array(inflateSync(Buffer.from(s.contents))));
    }
  }
  return { descriptors, files: [...seen.values()] };
}

await check('one copy of each Noto Sans face for the whole class, each byte for byte the vendored file', async () => {
  const doc = await PDFDocument.load(three.bytes);
  const { descriptors, files } = fontFiles(doc);
  assert.equal(descriptors, 60, 'a name font and a label font for each of 30 copies');
  assert.equal(files.length, 2, `${files.length} font files`);
  const faces = files.map((f) => (same(f, libs.fonts.bold) ? 'bold' : same(f, libs.fonts.regular) ? 'regular' : 'other')).sort();
  assert.deepEqual(faces, ['bold', 'regular']);
});

await check('the 30-student builds are under 2 MB each (unshared, they would be about 14 MB)', async () => {
  for (const [n, r] of [[2, two], [3, three]]) {
    const mb = r.bytes.length / 1048576;
    console.log(`        ${n}-page prompt, 30 students: ${r.bytes.length} bytes (${mb.toFixed(2)} MB)`);
    assert.ok(mb < 2, `${mb.toFixed(2)} MB`);
  }
});

/* ── refusals ──────────────────────────────────────────────────────────────────────────────── */

await check('a student whose name cannot be drawn refuses the class, by name, with no bytes; the others are not listed', async () => {
  const students = [CLASS_3[0], { id: 'C1JK00', first: '中', last: 'Fictional' }, CLASS_3[2]];
  const r = await buildClassPdf(libs, await makePrompt(1), students, LABEL, ASSIGNMENT);
  assert.equal(r.ok, false);
  assert.equal(r.bytes, undefined);
  assert.deepEqual(r.refused.map((f) => [f.reason, f.studentId]), [['name_not_drawable', 'C1JK00']]);
});

await check('every refused student is listed, in print order', async () => {
  const students = [{ id: 'bad id', first: 'Ana', last: 'Sample' }, CLASS_3[0], { id: 'C1JK00', first: '中', last: 'Fictional' }];
  const r = await buildClassPdf(libs, await makePrompt(1), students, LABEL, ASSIGNMENT);
  assert.deepEqual(r.refused.map((f) => [f.reason, f.studentId]), [['id_not_encodable', 'bad id'], ['name_not_drawable', 'C1JK00']]);
});

await check('an A4 prompt is refused once, as not_letter, not once per student', async () => {
  const r = await build(1, CLASS_3, [595.28, 841.89]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.refused.map((f) => f.reason), ['not_letter']);
});

await check('an empty class is the caller\'s bug, and throws', async () => {
  await assert.rejects(() => buildClassPdf(libs, new Uint8Array(), [], LABEL, ASSIGNMENT), TypeError);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

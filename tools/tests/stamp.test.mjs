/* Stamp page 1 (WO-3.3): app/core/pdf/stamp.js, in Node, through the vendored pdf-lib, fontkit and
   Noto Sans (tools/tests/lib/vendored.mjs; no npm copy, no node_modules, ARCH-10).

   Everything here is read back out of the stamped file itself, never taken from the stamper's word:
   the page-1 content stream is decoded and walked operator by operator, the text through each font's
   /W widths and /ToUnicode map, the code through its `re` rectangles, which are put back on a 29 × 29
   grid and compared with the encoder's matrix. Every glyph drawn is also read out of the font file
   embedded in the PDF and compared, outline for outline, with Noto Sans's own: fontkit 1.1.1's
   subsetter wrote a corrupt font that printed names with letters missing, and only this catches it
   in Node (stamp.js, "THE FONTS ARE EMBEDDED WHOLE"). Rendering the page is not Node-testable (a canvas
   needs a native package); /spike/pdf-check/ renders it in a browser.

   Byte-identity is checked with Math.random returning a different value for each run, so a random
   name would show. The settings that keep the bytes still (no metadata, the fonts' fixed names, no
   image) are each asserted by name as well, because a date only changes the bytes when two runs fall
   in different seconds.

   The prompts are made here, with pdf-lib, and are fictional: a three-page US Letter prompt, an A4 one,
   and a Letter one with an A4 third page. The names are the three libraries.md proved byte-identical
   before vendoring, and made-up long ones. No real Doc, no real student.

   Run:  node tools/tests/stamp.test.mjs */
import assert from 'node:assert/strict';
import { loadVendored } from './lib/vendored.mjs';
import { stampCopy, SYMBOL, NAME_BLOCK, LETTER } from '../../app/core/pdf/stamp.js';
import { encodeQr, QR_SIZE } from '../../app/core/logic/qr-encode.js';
import { buildPayload } from '../../app/core/logic/payload.js';

const libs = loadVendored();
const { PDFDocument, StandardFonts, PDFName, PDFArray, PDFRef, decodePDFRawStream } = libs.PDFLib;

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const IN = 72;
const ASSIGNMENT = 'a_k3j9x0q2mz';
const JOY = { id: 'K7M3QX', first: 'Joy', last: 'Adeyemi' };
const HUONG = { id: 's_0a1b2c3d4e', first: 'Nguyễn Thị', last: 'Hương' };
const LUKASZ = { id: 'Lukasz-Z.2027', first: 'Łukasz', last: 'Żółć' };
const job = (student, label = 'Block B') => ({ student, label, assignmentId: ASSIGNMENT });

/* ── fictional prompts ─────────────────────────────────────────────────────────────────────── */

async function makePrompt(sizes) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  sizes.forEach(([w, h], i) => {
    const p = doc.addPage([w, h]);
    p.drawText(`Crucible essay, page ${i + 1}`, { x: IN, y: h - 1.5 * IN, size: 16, font });
    p.drawText('Answer in full sentences. Use evidence from Act II.', { x: IN, y: h - 2 * IN, size: 11, font });
    if (i > 0) p.drawLine({ start: { x: IN, y: 3 * IN }, end: { x: w - IN, y: 3 * IN }, thickness: 0.5 });
  });
  return doc.save();
}
const LETTER_SIZE = [612, 792];
const A4 = [595.28, 841.89];
const prompt = await makePrompt([LETTER_SIZE, LETTER_SIZE, LETTER_SIZE]);

const same = (a, b) => a.length === b.length && Buffer.compare(Buffer.from(a), Buffer.from(b)) === 0;

/* ── reading a page back ───────────────────────────────────────────────────────────────────── */

function streamsOf(doc, page) {
  const contents = page.node.Contents();
  const refs = contents instanceof PDFArray ? contents.asArray() : [page.node.get(PDFName.of('Contents'))];
  return refs.map((ref) => {
    const s = ref instanceof PDFRef ? doc.context.lookup(ref) : ref;
    return Buffer.from(decodePDFRawStream(s).decode());
  });
}

/* Tokens of a content stream: numbers, names, hex strings, brackets and operators. */
function tokenize(text) {
  const out = [];
  const re = /\s*(<[0-9A-Fa-f\s]*>|\/[^\s/<>\[\]()]+|\[|\]|\([^)]*\)|[^\s/<>\[\]()]+)/g;
  let m;
  while ((m = re.exec(text)) && m[1]) out.push(m[1]);
  return out;
}

/* A font's widths (per 1000 em), its character map, and how many bytes a code is. */
function fontInfo(doc, page, key) {
  const fonts = page.node.Resources().lookup(PDFName.of('Font'));
  const dict = fonts.lookup(PDFName.of(key));
  const base = dict.get(PDFName.of('BaseFont')).decodeText();
  const subtype = dict.get(PDFName.of('Subtype')).decodeText();
  if (subtype !== 'Type0') {
    /* A standard font: only Courier is expected (the student id), 600 units for every character. */
    return { base, bytes: 1, width: () => (base.startsWith('Courier') ? 600 : NaN), char: (c) => String.fromCharCode(c) };
  }
  const cid = dict.lookup(PDFName.of('DescendantFonts')).lookup(0);
  const W = cid.lookup(PDFName.of('W')).asArray().map((o) => (o instanceof PDFArray ? o.asArray().map((n) => n.asNumber()) : o.asNumber()));
  const widths = new Map();
  for (let i = 0; i < W.length;) {
    if (Array.isArray(W[i + 1])) { W[i + 1].forEach((w, k) => widths.set(W[i] + k, w)); i += 2; }
    else { for (let c = W[i]; c <= W[i + 1]; c++) widths.set(c, W[i + 2]); i += 3; }
  }
  const cmap = Buffer.from(decodePDFRawStream(dict.lookup(PDFName.of('ToUnicode'))).decode()).toString('latin1');
  const uni = new Map();
  for (const [, code, hex] of cmap.matchAll(/<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]*)>/g)) {
    const units = (hex.match(/.{4}/g) || []).map((h) => parseInt(h, 16));
    uni.set(parseInt(code, 16), String.fromCharCode(...units));
  }
  return { base, bytes: 2, width: (c) => (widths.has(c) ? widths.get(c) : 1000), char: (c) => uni.get(c) ?? '' };
}

const mul = (a, b) => [
  a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3],
  a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3],
  a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5],
];

/* Every run of text and every rectangle drawn on a page, in page coordinates converted to inches
   from the TOP-LEFT (qr-spec.md's frame). */
function readPage(doc, page) {
  const text = streamsOf(doc, page).map((b) => b.toString('latin1')).join('\n');
  const tokens = tokenize(text);
  const H = page.getSize().height;
  const runs = [], rects = [];
  let stack = [], ctm = [1, 0, 0, 1, 0, 0], fill = [0, 0, 0], fontKey = null, size = 0, tm = [1, 0, 0, 1, 0, 0];
  let args = [];
  const fonts = new Map();
  for (const t of tokens) {
    if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t) || t.startsWith('/') || t.startsWith('<') || t.startsWith('(') || t === '[' || t === ']') { args.push(t); continue; }
    const n = args.map(Number);
    switch (t) {
      case 'q': stack.push({ ctm, fill }); break;
      case 'Q': ({ ctm, fill } = stack.pop()); break;
      case 'cm': ctm = mul(n, ctm); break;
      case 'rg': fill = n; break;
      case 'g': fill = [n[0], n[0], n[0]]; break;
      case 'BT': tm = [1, 0, 0, 1, 0, 0]; break;
      case 'Tf': fontKey = args[0].slice(1); size = n[1]; break;
      case 'Tm': tm = n; break;
      case 'Td': tm = mul([1, 0, 0, 1, n[0], n[1]], tm); break;
      case 'Tj': {
        if (!fonts.has(fontKey)) fonts.set(fontKey, fontInfo(doc, page, fontKey));
        const f = fonts.get(fontKey);
        const hex = args[0].startsWith('<') ? args[0].slice(1, -1).replace(/\s/g, '') : Buffer.from(args[0].slice(1, -1), 'latin1').toString('hex');
        let units = 0, str = '', glyphs = 0;
        const codes = [];
        for (let i = 0; i < hex.length; i += f.bytes * 2) {
          const code = parseInt(hex.slice(i, i + f.bytes * 2), 16);
          units += f.width(code); str += f.char(code); glyphs++; codes.push(code);
        }
        const m = mul(tm, ctm);
        const x = m[4], y = m[5];
        runs.push({ font: f.base, key: fontKey, size, text: str, glyphs, codes, fill,
          left: x / IN, right: (x + (units / 1000) * size * m[0]) / IN, baseline: (H - y) / IN });
        break;
      }
      case 're': {
        const [x, y, w, h] = n;
        const a = mul([1, 0, 0, 1, x, y], ctm), b = mul([1, 0, 0, 1, x + w, y + h], ctm);
        rects.push({ fill, x0: Math.min(a[4], b[4]), x1: Math.max(a[4], b[4]), y0: Math.min(a[5], b[5]), y1: Math.max(a[5], b[5]) });
        break;
      }
      default: break;
    }
    args = [];
  }
  return { runs, rects, H };
}

async function stampedPage1(student, label) {
  const r = await stampCopy(libs, prompt, job(student, label));
  assert.equal(r.ok, true, JSON.stringify(r));
  const doc = await PDFDocument.load(r.bytes, { updateMetadata: false });   // reading must not add metadata either
  return { r, doc, ...readPage(doc, doc.getPages()[0]) };
}

/* The name block's frame, in inches from the top-left (qr-spec.md § 4). */
const BLOCK = { left: NAME_BLOCK.x / IN, right: (NAME_BLOCK.x + NAME_BLOCK.width) / IN, top: NAME_BLOCK.y / IN, bottom: (NAME_BLOCK.y + NAME_BLOCK.height) / IN };
const EPS = 1e-3;   // a thousandth of an inch: the stamper rounds to 0.0001 pt
const ours = (run) => run.font === 'PFName' || run.font === 'PFLabel' || run.font === 'Courier';

/* ── 1 · byte-identical ────────────────────────────────────────────────────────────────────── */

await check('qr-spec.md\'s numbers: symbol 7.30, 0.30, 0.80 in; name block 0.50–5.50 × 0.30–1.21 in; Letter 612 × 792 ± 1', () => {
  assert.deepEqual([SYMBOL.x / IN, SYMBOL.y / IN, SYMBOL.size / IN].map((v) => +v.toFixed(4)), [7.3, 0.3, 0.8]);
  assert.deepEqual([BLOCK.left, BLOCK.right, BLOCK.top, BLOCK.bottom].map((v) => +v.toFixed(4)), [0.5, 5.5, 0.3, 1.21]);
  assert.deepEqual(LETTER, { width: 612, height: 792, tolerance: 1 });
});

for (const s of [JOY, HUONG, LUKASZ]) {
  await check(`byte-identical: two runs for "${s.first} ${s.last}" give the same bytes, whatever Math.random says`, async () => {
    const real = Math.random;
    try {
      Math.random = () => 0.123456789;
      const a = await stampCopy(libs, prompt, job(s));
      Math.random = () => 0.987654321;
      const between = await stampCopy(libs, prompt, job(JOY, 'Block C'));   // another copy in between
      const b = await stampCopy(libs, prompt, job(s));
      assert.ok(a.ok && b.ok && between.ok);
      assert.ok(same(a.bytes, b.bytes), `${a.bytes.length} vs ${b.bytes.length} bytes, or the same length and different`);
      if (s !== JOY) assert.ok(!same(a.bytes, between.bytes), 'a different student gave the same bytes');
    } finally { Math.random = real; }
  });
}

await check('byte-identical needs its settings: the fonts are /PFName and /PFLabel, no image anywhere, no date or producer', async () => {
  const { doc, runs } = await stampedPage1(HUONG);
  const fonts = new Set(runs.filter(ours).map((r) => r.font));
  assert.deepEqual([...fonts].sort(), ['Courier', 'PFLabel', 'PFName']);
  const xo = doc.getPages()[0].node.Resources().lookup(PDFName.of('XObject'));
  assert.ok(!xo || xo.keys().length === 0, 'page 1 has an XObject (an image?)');
  assert.equal(doc.getProducer(), undefined);
  assert.equal(doc.getCreationDate(), undefined);
  assert.equal(doc.getModificationDate(), undefined);
});

/* ── 2 · the name block ────────────────────────────────────────────────────────────────────── */

await check('the three lines: name 14 pt bold black, label 10 pt gray, id 8 pt gray Courier, read back as drawn', async () => {
  const { runs } = await stampedPage1(HUONG, 'Block B');
  const mine = runs.filter(ours);
  assert.equal(mine.length, 3);
  const [name, label, id] = mine;
  assert.equal(name.text, 'Nguyễn Thị Hương'.normalize('NFC'));
  assert.deepEqual([name.font, name.size, name.fill], ['PFName', 14, [0, 0, 0]]);
  const gray = [0x6b / 255, 0x7a / 255, 0x8d / 255];
  assert.deepEqual([label.text, label.font, label.size], ['Block B', 'PFLabel', 10]);
  label.fill.forEach((v, i) => assert.ok(Math.abs(v - gray[i]) < 1e-6, `label colour ${label.fill}`));
  assert.deepEqual([id.text, id.font, id.size], [HUONG.id, 'Courier', 8]);
  id.fill.forEach((v, i) => assert.ok(Math.abs(v - gray[i]) < 1e-6, `id colour ${id.fill}`));
  assert.ok(name.baseline < label.baseline && label.baseline < id.baseline, 'lines out of order');
});

/* Every run inside the block: left edge, drawn width, and its ascent and descent around the baseline
   (Noto Sans's 1.069 / 0.293 em; Courier's well inside that). */
function assertInBlock(run) {
  assert.ok(run.left >= BLOCK.left - EPS, `${run.text}: starts at ${run.left} in`);
  assert.ok(run.right <= BLOCK.right + EPS, `${run.text}: ends at ${run.right.toFixed(4)} in, past ${BLOCK.right}`);
  assert.ok(run.baseline - (1.069 * run.size) / IN >= BLOCK.top - EPS, `${run.text}: rises above the block`);
  assert.ok(run.baseline + (0.293 * run.size) / IN <= BLOCK.bottom + EPS, `${run.text}: drops below the block`);
}

for (const s of [JOY, HUONG, LUKASZ]) {
  await check(`"${s.first} ${s.last}": every line inside the name block`, async () => {
    const { runs } = await stampedPage1(s);
    runs.filter(ours).forEach(assertInBlock);
  });
}

await check('a 40-character name of wide letters is shrunk to 11 pt, cut with "…", and its drawn width stays inside the block', async () => {
  const wide = { id: 'K7M3QX', first: 'WWWWWWWWWWWWWWWWWWW', last: 'MMMMMMMMMMMMMMMMMMMM' };
  assert.equal(`${wide.first} ${wide.last}`.length, 40);
  const { runs } = await stampedPage1(wide);
  const name = runs.find((r) => r.font === 'PFName');
  assertInBlock(name);
  assert.equal(name.size, 11);
  assert.ok(name.text.endsWith('…') && name.text.length < 40, `drawn as "${name.text}"`);
  assert.ok(name.right > BLOCK.right - 0.25, `cut too short: ends at ${name.right.toFixed(3)} in`);
  console.log(`        drawn "${name.text}" at 11 pt, ${name.left.toFixed(3)}–${name.right.toFixed(3)} in`);
});

await check('a 40-character name of ordinary letters is drawn whole (shrunk if it must be) inside the block', async () => {
  const long = { id: 'K7M3QX', first: 'Maximiliana-Wilhelmina', last: 'Throckmorton-Ayer' };
  const full = `${long.first} ${long.last}`;
  assert.equal(full.length, 40);
  const { runs } = await stampedPage1(long);
  const name = runs.find((r) => r.font === 'PFName');
  assertInBlock(name);
  assert.equal(name.text, full);
  assert.ok(name.size >= 11 && name.size <= 14, `size ${name.size}`);
  console.log(`        drawn whole at ${name.size} pt, ${name.left.toFixed(3)}–${name.right.toFixed(3)} in`);
});

await check('a long class label is cut with "…" inside the block, at 10 pt', async () => {
  const { runs } = await stampedPage1(JOY, 'Period 7 — Advanced Placement English Literature and Composition, room 214');
  const label = runs.find((r) => r.font === 'PFLabel');
  assertInBlock(label);
  assert.equal(label.size, 10);
  assert.ok(label.text.endsWith('…'));
});

await check('an empty label draws no second line and embeds no label font; the id still prints', async () => {
  const { runs } = await stampedPage1(JOY, '');
  assert.deepEqual(runs.filter(ours).map((r) => r.font), ['PFName', 'Courier']);
});

/* The font file embedded under a page's font key, parsed by fontkit. */
function embeddedFont(doc, page, key) {
  const dict = page.node.Resources().lookup(PDFName.of('Font')).lookup(PDFName.of(key));
  const cid = dict.lookup(PDFName.of('DescendantFonts')).lookup(0);
  const file = cid.lookup(PDFName.of('FontDescriptor')).lookup(PDFName.of('FontFile2'));
  return libs.fontkit.create(Buffer.from(decodePDFRawStream(file).decode()));
}

for (const s of [JOY, HUONG, LUKASZ]) {
  await check(`"${s.first} ${s.last}": every glyph drawn is whole in the embedded font, outline for outline (no letter missing)`, async () => {
    const { doc, runs } = await stampedPage1(s, 'Block B');
    const page = doc.getPages()[0];
    for (const run of runs.filter((r) => r.font === 'PFName' || r.font === 'PFLabel')) {
      const original = libs.fontkit.create(run.font === 'PFName' ? libs.fonts.bold : libs.fonts.regular);
      const embedded = embeddedFont(doc, page, run.key);
      /* The text as the original font lays it out is what pdf-lib encoded, glyph for glyph. */
      const text = run.font === 'PFName' ? `${s.first} ${s.last}`.normalize('NFC') : 'Block B';
      const want = original.layout(text).glyphs;
      assert.equal(run.codes.length, want.length, `${run.font}: ${run.codes.length} glyphs drawn for ${want.length}`);
      run.codes.forEach((code, i) => {
        let got;
        try { got = embedded.getGlyph(code).path.toSVG(); }
        catch (e) { throw new Error(`${run.font}: glyph ${i + 1} of "${text}" is unreadable in the embedded font (${e.message})`); }
        assert.equal(got, want[i].path.toSVG(), `${run.font}: glyph ${i + 1} of "${text}" is not the font's outline`);
      });
    }
  });
}

/* ── 3 · refusals: nothing drawn ───────────────────────────────────────────────────────────── */

await check('"中", which Noto Sans lacks, is refused as name_not_drawable, naming it, with no bytes', async () => {
  const r = await stampCopy(libs, prompt, job({ id: 'K7M3QX', first: 'Wei', last: '中' }));
  assert.deepEqual(r, { ok: false, reason: 'name_not_drawable', studentId: 'K7M3QX', field: 'name', character: '中', codePoint: 0x4e2d });
});

await check('a label Noto Sans cannot draw is refused the same way, as the label', async () => {
  const r = await stampCopy(libs, prompt, job(JOY, 'Block 中'));
  assert.equal(r.reason, 'name_not_drawable');
  assert.equal(r.field, 'label');
  assert.equal(r.character, '中');
  assert.ok(!('bytes' in r));
});

await check('a control character in a name (a newline would split the line) is refused', async () => {
  const r = await stampCopy(libs, prompt, job({ id: 'K7M3QX', first: 'Jo\ny', last: 'Adeyemi' }));
  assert.equal(r.reason, 'name_not_drawable');
  assert.equal(r.codePoint, 10);
});

await check('an id outside qr-spec.md § 1 is refused as id_not_encodable, by field, never truncated', async () => {
  const s = await stampCopy(libs, prompt, job({ id: 'K7M 3QX', first: 'Joy', last: 'Adeyemi' }));
  assert.equal(s.reason, 'id_not_encodable');
  assert.equal(s.field, 'studentId');
  assert.equal(s.why.reason, 'bad_character');
  const a = await stampCopy(libs, prompt, { student: JOY, label: 'Block B', assignmentId: 'a_k3j9x0q2mz_x' });
  assert.equal(a.reason, 'id_not_encodable');
  assert.equal(a.field, 'assignmentId');
  assert.equal(a.why.reason, 'too_long');
  assert.ok(!('bytes' in s) && !('bytes' in a));
});

await check('an A4 prompt is not_letter, naming page 1 and its size', async () => {
  const r = await stampCopy(libs, await makePrompt([A4]), job(JOY));
  assert.equal(r.reason, 'not_letter');
  assert.equal(r.page, 1);
  assert.ok(Math.abs(r.width - 595.28) < 0.01 && Math.abs(r.height - 841.89) < 0.01);
  assert.ok(!('bytes' in r));
});

await check('a Letter prompt with an A4 third page is not_letter, naming page 3', async () => {
  const r = await stampCopy(libs, await makePrompt([LETTER_SIZE, LETTER_SIZE, A4]), job(JOY));
  assert.equal(r.reason, 'not_letter');
  assert.equal(r.page, 3);
});

await check('within 1 pt of Letter is Letter (612.9 × 791.2), and landscape Letter is not', async () => {
  assert.equal((await stampCopy(libs, await makePrompt([[612.9, 791.2]]), job(JOY))).ok, true);
  const land = await stampCopy(libs, await makePrompt([[792, 612]]), job(JOY));
  assert.equal(land.reason, 'not_letter');
});

await check('a Letter page turned by /Rotate is not_letter: the code would land in the wrong corner', async () => {
  const doc = await PDFDocument.load(prompt, { updateMetadata: false });
  doc.getPages()[1].setRotation(libs.PDFLib.degrees(90));
  const r = await stampCopy(libs, await doc.save(), job(JOY));
  assert.deepEqual([r.reason, r.page, r.rotation], ['not_letter', 2, 90]);
});

/* ── 4 · pages after page 1 ────────────────────────────────────────────────────────────────── */

await check('pages 2 onwards are the prompt\'s, byte for byte: content streams, and each page copied out on its own', async () => {
  const r = await stampCopy(libs, prompt, job(HUONG));
  const before = await PDFDocument.load(prompt, { updateMetadata: false });
  const after = await PDFDocument.load(r.bytes, { updateMetadata: false });
  assert.equal(after.getPageCount(), before.getPageCount());
  for (let i = 1; i < before.getPageCount(); i++) {
    const a = streamsOf(before, before.getPages()[i]), b = streamsOf(after, after.getPages()[i]);
    assert.equal(b.length, a.length, `page ${i + 1}: ${a.length} content streams became ${b.length}`);
    a.forEach((s, k) => assert.ok(same(s, b[k]), `page ${i + 1}, stream ${k + 1} changed`));
    /* The whole page, its resources and fonts with it: copied alone into an empty file, both give the
       same bytes. */
    const alone = async (src) => {
      const d = await PDFDocument.create({ updateMetadata: false });
      const [p] = await d.copyPages(src, [i]);
      d.addPage(p);
      return d.save();
    };
    assert.ok(same(await alone(before), await alone(after)), `page ${i + 1} differs once copied out`);
    assert.deepEqual(after.getPages()[i].getMediaBox(), before.getPages()[i].getMediaBox());
  }
});

await check('page 1 keeps the prompt\'s own text, untouched, under the stamp', async () => {
  const before = await PDFDocument.load(prompt);
  const { doc, runs } = await stampedPage1(JOY);
  const theirs = runs.filter((r) => !ours(r)).map((r) => r.text);
  const original = readPage(before, before.getPages()[0]).runs.map((r) => r.text);
  assert.deepEqual(theirs, original);
  const a = streamsOf(before, before.getPages()[0]);
  const b = streamsOf(doc, doc.getPages()[0]);
  assert.ok(a.every((s) => b.some((t) => same(s, t))), 'a prompt stream on page 1 was rewritten');
});

/* ── 5 · the code ──────────────────────────────────────────────────────────────────────────── */

await check('the code\'s squares: black, inside x 7.30–8.10 in, y 0.30–1.10 in, and exactly the encoder\'s matrix', async () => {
  const { rects, H } = await stampedPage1(HUONG);
  assert.ok(rects.length > 0);
  const toIn = (r) => ({ left: r.x0 / IN, right: r.x1 / IN, top: (H - r.y1) / IN, bottom: (H - r.y0) / IN });
  for (const r of rects) {
    assert.deepEqual(r.fill, [0, 0, 0]);
    const b = toIn(r);
    assert.ok(b.left >= 7.30 - EPS && b.right <= 8.10 + EPS && b.top >= 0.30 - EPS && b.bottom <= 1.10 + EPS,
      `a square at x ${b.left.toFixed(4)}–${b.right.toFixed(4)}, y ${b.top.toFixed(4)}–${b.bottom.toFixed(4)} in`);
  }
  /* The symbol's own corners: the finder patterns reach all four edges of the rectangle. */
  const all = rects.map(toIn);
  const ext = [Math.min(...all.map((b) => b.left)), Math.max(...all.map((b) => b.right)), Math.min(...all.map((b) => b.top)), Math.max(...all.map((b) => b.bottom))];
  ext.forEach((v, i) => assert.ok(Math.abs(v - [7.30, 8.10, 0.30, 1.10][i]) < EPS, `symbol extent ${ext.map((x) => x.toFixed(4))}`));
  /* Back onto the 29 × 29 grid: every module centre covered or not, against the matrix. */
  const m = 0.80 / QR_SIZE;
  const grid = Array.from({ length: QR_SIZE }, (_, row) => Array.from({ length: QR_SIZE }, (_, col) => {
    const cx = 7.30 + (col + 0.5) * m, cy = 0.30 + (row + 0.5) * m;
    return all.some((b) => cx > b.left && cx < b.right && cy > b.top && cy < b.bottom);
  }));
  const expected = encodeQr(buildPayload(HUONG.id, ASSIGNMENT).payload).modules;
  assert.deepEqual(grid, expected);
});

await check('nothing is drawn in the quiet zone: no stamped mark between the footprint (7.19–8.21 × 0.19–1.21 in) and the symbol', async () => {
  const { runs } = await stampedPage1(HUONG);
  for (const r of runs.filter(ours)) assert.ok(r.right < 7.19, `${r.text} reaches ${r.right} in`);
});

await check('the code on a MediaBox whose corner is not 0 0 still lands at qr-spec.md\'s rectangle on the page', async () => {
  const doc = await PDFDocument.load(prompt, { updateMetadata: false });
  for (const p of doc.getPages()) p.setMediaBox(10, 20, 612, 792);
  const r = await stampCopy(libs, await doc.save(), job(JOY));
  const out = await PDFDocument.load(r.bytes);
  const { rects, runs } = readPage(out, out.getPages()[0]);
  const xs = rects.map((q) => q.x0 - 10), ys = rects.map((q) => q.y1 - 20);
  assert.ok(Math.abs(Math.min(...xs) / IN - 7.30) < EPS);
  assert.ok(Math.abs((792 - Math.max(...ys)) / IN - 0.30) < EPS);
  const name = runs.find((q) => q.font === 'PFName');
  assert.ok(Math.abs((name.left * IN - 10) / IN - 0.50) < EPS);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

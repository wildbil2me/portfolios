/* The File screen and its review (WO-4.7), held without a browser: app/shell/file.js (reading a chosen
   scan, the screen, Confirm and Confirm all ready) and app/shell/file-review.js (the core called in its
   order, the rows, their words and order, and how many covers are expected), on a stand-in page.

     - THE 30-STUDENT SCAN with one leading page and one unreadable code: the fixture's own plan
       (tools/make-review-scan.mjs reviewScanPlan(), from data/samples/portfolios-2024-2025-review-30-backup.json)
       read as readScan() would answer it: 28 ready sections, 2 unresolved ones first, each with its page
       range and its reason.
     - EACH SECTION'S thumbnails (one per page, a blank one labelled), file name and flags; a short
       section's flag firm (✕, red, "Held:"), a long one's soft (⚠, gold, "Not held:").
     - NOTHING WRITTEN, NOTHING SENT: the year document is frozen and unchanged (`rev` and all), the store
       has no update(), and no fetch is made; file.js and file-review.js import nothing that could send.
     - CONFIRM and CONFIRM ALL READY: held in the page; only a ready section has one; a section held again
       (its folder removed) loses its confirmation.
     - `expected`: the covers printed and not yet filed, for the class on the tabs or the year.
     - ALREADY FILED (WO-4.11): from data/samples/portfolios-2024-2025-review-30-filed-backup.json, a
       student filed once shows "(2)" and "Already filed once: this will be (2)", twice "(3)", the rest no
       suffix; two sections of one student in one scan are both held, the second numbered after the
       first; the suffix follows an assigned section; nothing written and nothing sent.
     - KEEP BOTH (WO-4.14): on the --duplicate scan, Both are theirs makes Cleo Rowan's two copies ready,
       numbered none and (2), or (3) and (4) in the filed year; another hold (no folder, Short) stays; a
       third section made by a split and an assign holds all three again; Hold again puts both back
       exactly; the sum balances after every step.
     - THE ARITHMETIC (WO-4.6): "57 pages ready + 3 unresolved = 60 scanned" on every review, the tiles
       in pages, matching the scan's page count, recomputed on every paint (a hold added, a scan read
       again), and the review withheld, the callout in its place, if the pages ever do not add up.
     - A MIXED SCAN (WO-4.9): data/samples/portfolios-2024-2025-review-mixed-backup.json and its stack
       (make-review-scan.mjs mixedScanPlan()), two assignments across three classes: the held section
       first under Held, then each assignment and class its own group, with its counts, the groups' pages
       adding up to the sum; a student in two classes under the class that printed them each assignment;
       the Long flag against the section's own assignment; a section excluded and assigned to a student
       of another class drawn in its new group; and a one-class scan drawn with no heading, as before.
     - WHICH ASSIGNMENT (WO-4.15): the mixed stack split in the test, a lab-report cover missed at the
       boundary after an essay. The pages split off there offer no assignment and no student until one is
       chosen (one pill each, none pressed), then the chosen one's missing students and its title; the
       assigned row's line and file name carry it; a cover seen but not read there asks too; a choice is
       forgotten when its section changes; a section with its own code, and a one-assignment scan's panel,
       are as before; tally() balances after every step.

   The pages are not rendered here (Node has no canvas, ARCH-10): readScan() is stood in with what it
   answers for the fixture's pages, and the real one is checked on the fixture PDF in a browser
   (TESTING.md § WO-4.7). Every name and id is made up.

   Run:  node tools/tests/file-review.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { reviewBackup, reviewScanPlan, MISSING_COVER, UNREADABLE, LONG, SHORT, DUPLICATE, mixedBackup, mixedScanPlan, MIXED_STACK } from '../make-review-scan.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');
const read = (r) => readFileSync(join(APP, r), 'utf8');
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page ──────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag, id) {
    this.tagName = tag; this.id = id || ''; this.ownText = ''; this.title = ''; this.type = '';
    this.disabled = false; this.children = []; this.attrs = {}; this.value = '';
    this.classes = new Set();
    const self = this;
    this.classList = {
      add: (c) => self.classes.add(c), remove: (c) => self.classes.delete(c),
      contains: (c) => self.classes.has(c),
      toggle: (c, on) => { const want = on === undefined ? !self.classes.has(c) : !!on; if (want) self.classes.add(c); else self.classes.delete(c); return want; },
    };
  }
  get textContent() { return this.ownText + this.children.map((k) => k.textContent).join(''); }
  set textContent(v) { this.ownText = String(v); this.children = []; }
  get className() { return [...this.classes].join(' '); }
  set className(v) { this.classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  append(...kids) { for (const k of kids) this.children.push(k); }
  focus() { document.activeElement = this; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  removeAttribute(k) { delete this.attrs[k]; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  hasAttribute(k) { return k in this.attrs; }
  all() { return this.children.flatMap((k) => [k, ...k.all()]); }
  querySelectorAll(sel) {
    const m = /^\[([\w-]+)\]$/.exec(sel);
    if (!m) throw new Error('the stand-in reads [attr] only: ' + sel);
    return this.all().filter((k) => k.hasAttribute(m[1]));
  }
  byClass(c) { return this.all().filter((k) => k.classes.has(c)); }
}

const IDS = ['fileBody', 'scanDrop', 'scanFile', 'scanStatus', 'scanProblem', 'scanReview', 'scanSum', 'scanStats',
  'reviewStatus', 'reviewConfirmAll', 'reviewList', 'srLive',
  /* WO-5.2: the filing block under the review. */
  'fileSendTest', 'fileSendBtn', 'fileSendStatus', 'fileSendResult', 'fileInterrupted'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
els.scanReview.classList.add('hidden');
els.scanProblem.classList.add('hidden');

globalThis.window = {};
globalThis.document = {
  activeElement: null,
  /* The ids in the page's markup, then any the review drew (WO-4.8: its search field and what it found). */
  getElementById: (id) => els[id] || els.reviewList.all().find((k) => k.id === id) || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
/* Any request at all is counted, and fails: the review must make none. */
let requests = 0;
globalThis.fetch = async () => { requests++; throw new Error('the review made a request'); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const file = await import('../../app/shell/file.js');
const review = await import('../../app/shell/file-review.js');
const { buildPayload } = await import('../../app/core/logic/payload.js');

/* ── the fixture year, frozen, and a store that cannot write ─────────────────────────────────── */

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); }
  return o;
}

/* A store with getDoc() and NO update(): a write on any path here would throw. */
function storeOf(doc) {
  return { getDoc: () => doc };
}

/* What readScan() answers for a page of the plan: its text (a cover's code, else null) and a histogram,
   blank for the prompt's page 2 (0.1 % ink), written on for a cover and lined paper (2 %). */
function histogram(ink) {
  const h = new Array(256).fill(0);
  h[250] = 10000 - ink; h[20] = ink;
  return h;
}
function resultsOf(plan) {
  return plan.map((p, i) => ({
    page: i + 1,
    text: p.kind === 'cover' ? p.text : null,
    path: p.kind === 'cover' ? 'crop' : 'none',
    histogram: histogram(p.kind === 'work' ? 10 : 200),
  }));
}

/* readScan() stood in: says each page as it goes, hands a "canvas" for each thumbnail, answers `results`. */
function standInRead(results, seen) {
  return async (libs, bytes, canvas, { expected, onProgress, onThumbnail }) => {
    seen.expected = expected;
    seen.bytes = bytes;
    for (const r of results) { onProgress({ pass: 'crop', page: r.page, n: r.page, of: results.length }); onThumbnail({ page: r.page, canvas: { width: 425, height: 550 } }); }
    return results;
  };
}
const PDF_BYTES = new TextEncoder().encode('%PDF-1.7\n% a stand-in; readScan() is stood in too\n');
const pdfFile = (name = 'Fixture scan.pdf', bytes = PDF_BYTES) => ({ name, arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) });
const deps = (results, seen = {}) => ({
  loadLibs: async () => ({ pdfjs: {}, jsQR: () => null }),
  readScan: standInRead(results, seen),
  makeThumb: (source) => { const c = new FakeElement('canvas'); c.className = 'scan-thumb-img'; c.source = source; return c; },
});

const backup = reviewBackup();
const nameOf = (id) => { const s = backup.students.find((x) => x.id === id); return s.last + ', ' + s.first; };
const order = backup.portfolios.prints[0].copies.map((c) => c.studentId);

/* ── the 30-student scan ────────────────────────────────────────────────────────────────────── */

await check('the fixture is a 30-student class: 30 printed, the plan has one leading page and one unreadable code', () => {
  assert.equal(order.length, 30);
  const plan = reviewScanPlan(backup);
  assert.equal(plan.length, 60);
  assert.equal(plan[0].kind, 'work', 'page 1 comes before any cover');
  assert.equal(plan[0].studentId, order[MISSING_COVER]);
  const covers = plan.filter((p) => p.kind === 'cover');
  assert.equal(covers.length, 29);
  const bad = covers.filter((p) => p.text !== buildPayload(p.studentId, 'a_review30').payload);
  assert.deepEqual(bad.map((p) => p.studentId), [order[UNREADABLE]]);
  assert.equal(bad[0].text, 'PF1|' + order[UNREADABLE], 'a code that decodes and breaks qr-spec.md § 1');
});

const doc = deepFreeze(reviewBackup());
const before = JSON.stringify(doc);
const store = storeOf(doc);
const plan = reviewScanPlan(backup);
const results = resultsOf(plan);
const seen = {};
let scan;
let rows;

await check('a 30-student scan with one leading page and one unreadable code shows 28 ready sections, 2 unresolved ones first, each with its page range and reason', async () => {
  scan = await file.readScanFile(store, 'c_review30', pdfFile(), deps(results, seen));
  assert.equal(scan.status, 'done');
  rows = file.paintFile(store);
  assert.equal(rows.length, 30);
  assert.equal(rows.filter((r) => r.ready).length, 28);
  assert.equal(rows.filter((r) => !r.ready).length, 2);
  assert.deepEqual(rows.slice(0, 2).map((r) => r.ready), [false, false], 'the 2 unresolved come first');
  const unreadableAt = plan.findIndex((p) => p.studentId === order[UNREADABLE] && p.kind === 'cover') + 1;
  /* The leading page: page 1 alone, no cover. */
  assert.equal(rows[0].from, 1); assert.equal(rows[0].to, 1);
  assert.equal(rows[0].title, 'Pages before the first cover');
  assert.match(rows[0].line, /^Page 1 · 1 page/);
  assert.equal(rows[0].flags[0].badge, 'No cover');
  assert.match(rows[0].flags[0].text, /^Held: these pages come before the first cover sheet/);
  /* The unreadable code: its cover and page 2. */
  assert.deepEqual([rows[1].from, rows[1].to], [unreadableAt, unreadableAt + 1]);
  assert.equal(rows[1].title, 'Cover sheet not read');
  assert.match(rows[1].line, new RegExp('^Pages ' + unreadableAt + '–' + (unreadableAt + 1) + ' · 2 pages'));
  assert.equal(rows[1].flags[0].badge, 'Unreadable code');
  assert.match(rows[1].flags[0].text, new RegExp('^Held: the code on page ' + unreadableAt + ' was found but is not a whole Portfolios code'));
  /* On the page: the same 30 rows, the 2 held first with their range and reason in their text. */
  const list = els.reviewList.children;
  assert.equal(list.length, 30);
  assert.ok(list[0].textContent.includes('Page 1 · 1 page') && list[0].textContent.includes('No cover') && list[0].textContent.includes('Held'));
  assert.ok(list[1].textContent.includes('Pages ' + unreadableAt + '–' + (unreadableAt + 1)) && list[1].textContent.includes('Unreadable code'));
  assert.ok(!els.scanReview.classList.contains('hidden'), 'the review is shown');
  assert.equal(els.scanStats.textContent, '57Pages ready3Pages unresolved60Pages scanned30Blank, kept', 'every tile a count of pages (WO-4.6)');
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');
  assert.match(els.reviewStatus.textContent, /^2 sections are held, first below: each says why\. 28 sections are ready; 0 of 28 confirmed\. 1 ⚠ Long section is left for you: look at its pages, then confirm it\.$/);
  assert.match(els.scanStatus.textContent, /^Read Fixture scan\.pdf: 60 pages in \d+ seconds?\. Expecting up to 30 cover sheets for Unit 3\/4: Sample essay, printed and not yet filed\.$/);
});

await check('the ready sections are in class and name order (the stack is in print order, not by name)', () => {
  const ready = rows.filter((r) => r.ready);
  const names = ready.map((r) => r.title);
  const sorted = [...names].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
  assert.deepEqual(names, sorted);
  assert.notDeepEqual(ready.map((r) => r.from), [...ready.map((r) => r.from)].sort((a, b) => a - b), 'the order is not page order');
  for (const r of ready) assert.ok(r.line.startsWith('Sample Review Block · Unit 3/4: Sample essay · Page'), r.line);
});

await check('each section shows its thumbnails (one per page, a blank one labelled Blank), its file name and its flags', () => {
  const list = els.reviewList.children;
  rows.forEach((r, i) => {
    const node = list[i];
    const cells = node.byClass('scan-thumb');
    assert.equal(cells.length, r.to - r.from + 1, r.title + ': one thumbnail a page');
    cells.forEach((cell, k) => {
      const page = r.from + k;
      const img = cell.byClass('scan-thumb-img')[0];
      assert.ok(img && img.tagName === 'canvas', 'page ' + page + ': the thumbnail made while reading');
      assert.equal(img.getAttribute('aria-label'), 'Page ' + page + (plan[page - 1].kind === 'work' ? ', blank' : ''));
      const blank = cell.byClass('badge-neutral').map((b) => b.textContent);
      assert.deepEqual(blank, plan[page - 1].kind === 'work' ? ['Blank'] : [], 'page ' + page);
    });
    const fileLine = node.byClass('review-file')[0];
    if (r.ready) {
      assert.equal(fileLine.textContent, 'File name: ' + r.file);
      assert.equal(fileLine.title, fileLine.textContent, 'the whole name in the title (LIST-04)');
    } else {
      assert.equal(fileLine.textContent, 'No file name: nobody’s sheet yet.');
    }
    assert.equal(node.byClass('review-flag').length, r.flags.length);
  });
  const bram = rows.find((r) => r.title === nameOf(order[1]));
  assert.equal(bram.file, 'Unit 3-4 - Sample essay - ' + nameOf(order[1]) + '.pdf', 'the / and : replaced (naming.js)');
  assert.ok(rows.filter((r) => r.ready).every((r) => /^Unit 3-4 - Sample essay - [^/:]+\.pdf$/.test(r.file)));
});

await check('a long section\'s flag reads as soft (⚠, gold, "Not held:") on a ready section; a short one\'s as firm (✕, red, "Held:"), held', async () => {
  const long = rows.find((r) => r.title === nameOf(order[LONG]));
  assert.ok(long.ready, 'the long section is ready');
  assert.deepEqual(long.flags.map((f) => [f.firm, f.badge]), [[false, 'Long']]);
  assert.match(long.flags[0].text, /^Not held: 3 pages, more than the 2 most sections have in this scan\./);
  const node = els.reviewList.children[rows.indexOf(long)];
  const flag = node.byClass('review-flag')[0];
  assert.ok(flag.byClass('badge-warn').length === 1 && flag.textContent.startsWith('⚠Long'), flag.textContent);
  assert.equal(node.byClass('badge-ok')[0].textContent, '✓Ready');

  /* The short variant: the 21st student's page 2 left out. */
  file.forgetScans();
  const shortPlan = reviewScanPlan(backup, { short: true });
  await file.readScanFile(store, 'c_review30', pdfFile('Short.pdf'), deps(resultsOf(shortPlan)));
  const shortRows = file.paintFile(store);
  assert.equal(shortRows.filter((r) => r.ready).length, 27);
  assert.equal(shortRows.filter((r) => !r.ready).length, 3);
  const short = shortRows.find((r) => r.title === nameOf(order[SHORT]));
  assert.ok(!short.ready, 'the short section is held');
  assert.ok(shortRows.indexOf(short) < 3, 'among the unresolved, first');
  assert.deepEqual(short.flags.map((f) => [f.firm, f.badge]), [[true, 'Short']]);
  assert.match(short.flags[0].text, /^Held: 1 page, fewer than the 2 printed\./);
  const sNode = els.reviewList.children[shortRows.indexOf(short)];
  const sFlag = sNode.byClass('review-flag')[0];
  assert.ok(sFlag.byClass('badge-bad').length === 1 && sFlag.textContent.startsWith('✕Short'), sFlag.textContent);
  assert.equal(sNode.byClass('badge-bad').map((b) => b.textContent).pop(), '✕Held');
  assert.equal(sNode.querySelectorAll('[data-review-confirm]').length, 0, 'a held section has no Confirm');

  file.forgetScans();
  scan = await file.readScanFile(store, 'c_review30', pdfFile(), deps(results, seen));
  rows = file.paintFile(store);
});

await check('reading and reviewing write nothing (the year document unchanged, rev and all) and make no request', async () => {
  assert.equal(JSON.stringify(doc), before, 'the year document is as it was');
  assert.equal(doc.rev, 3);
  assert.ok(!('update' in store), 'the store has no update(), so any write would have thrown');
  assert.equal(requests, 0, 'no fetch');
  assert.equal(seen.expected, 30, 'readScan() was asked for the 30 covers printed and not yet filed');
});

await check('Confirm ticks one ready section and Confirm all ready ticks them together, all but the ⚠ Long one (WO-4.16); held in the page, nothing written', async () => {
  const ready = rows.filter((r) => r.ready);
  const toggles = els.reviewList.querySelectorAll('[data-review-confirm]');
  assert.equal(toggles.length, 28, 'one Confirm per ready section, none on a held one');
  const t0 = toggles[0];
  assert.equal(t0.textContent, 'Confirm');
  assert.equal(t0.getAttribute('aria-pressed'), 'false');
  assert.equal(t0.getAttribute('data-review-confirm'), String(ready[0].from), 'keyed by the first page: no id or name');
  assert.equal(file.toggleConfirm(store, t0.getAttribute('data-review-confirm')), true);
  const again = els.reviewList.querySelectorAll('[data-review-confirm]')[0];
  assert.equal(again.textContent, '✓ Confirm');
  assert.equal(again.getAttribute('aria-pressed'), 'true');
  assert.ok(again.classes.has('active'));
  assert.equal(document.activeElement, again, 'focus back on the same toggle (A11Y-07)');
  assert.match(els.reviewStatus.textContent, /1 of 28 confirmed\. 1 ⚠ Long section is left/);
  assert.equal(file.toggleConfirm(store, rows[0].from), null, 'a held section cannot be confirmed');
  assert.equal(els.reviewConfirmAll.disabled, false);
  assert.equal(file.confirmAllReady(store), 27);
  assert.match(els.reviewStatus.textContent, /27 of 28 confirmed\. 1 ⚠ Long section is left/);
  const long = rows.find((r) => r.title === nameOf(order[LONG])).from;
  assert.deepEqual(els.reviewList.querySelectorAll('[data-review-confirm]').filter((b) => b.getAttribute('aria-pressed') !== 'true')
    .map((b) => b.getAttribute('data-review-confirm')), [String(long)], 'every ready one but the long one');
  assert.equal(els.reviewConfirmAll.disabled, true, 'nothing left to confirm: disabled, in place (BTN-03)');
  assert.equal(document.activeElement, els.reviewStatus, 'focus to the review\'s line');
  assert.equal(file.toggleConfirm(store, ready[3].from), false, 'and one can be unticked again');
  assert.equal(JSON.stringify(doc), before);
  assert.equal(requests, 0);
});

await check('the review is judged afresh on every paint: a section whose folder is removed is held (no_folder) and loses its confirmation', () => {
  const live = JSON.parse(before);
  const who = order[2];
  delete live.students.find((s) => s.id === who).folderId;
  const liveStore = storeOf(live);
  /* The same year (docId), so the same scan. */
  const fresh = file.paintFile(liveStore);
  const row = fresh.find((r) => r.title === nameOf(who));
  assert.ok(!row.ready);
  assert.deepEqual(row.flags.map((f) => f.badge), ['No folder']);
  assert.match(row.flags[0].text, new RegExp('^Held: ' + nameOf(who) + ' has no portfolio folder yet'));
  assert.ok(!file.scanFor(liveStore).confirmed.has(row.from), 'its confirmation is forgotten');
  assert.equal(fresh.filter((r) => !r.ready).length, 3);
  file.paintFile(store);
});

await check('a file that is not a PDF is refused by name, and nothing is read', async () => {
  file.forgetScans();
  const s = {};
  const out = await file.readScanFile(store, 'c_review30', pdfFile('notes.txt', new TextEncoder().encode('hello')), deps(results, s));
  assert.equal(out.status, 'failed');
  assert.equal(s.expected, undefined, 'readScan() was never called');
  assert.ok(!els.scanProblem.classList.contains('hidden'));
  assert.match(els.scanProblem.textContent, /That file is not a PDF, so nothing was read/);
  assert.ok(els.scanReview.classList.contains('hidden'));
  await wait(40);
});

await check('while reading, the line says the page and the pass; a second file meanwhile is ignored; the scan\'s bytes are not kept', async () => {
  file.forgetScans();
  let release;
  const gate = new Promise((r) => { release = r; });
  const lines = [];
  const slow = {
    ...deps(results),
    readScan: async (libs, bytes, canvas, { onProgress }) => {
      onProgress({ pass: 'crop', page: 4, n: 4, of: 60 }); lines.push(els.scanStatus.textContent);
      onProgress({ pass: 'deep', page: 9, n: 2, of: 31 }); lines.push(els.scanStatus.textContent);
      await gate;
      return results;
    },
  };
  const first = file.readScanFile(store, 'c_review30', pdfFile(), slow);
  await wait(5);
  assert.equal(els.scanFile.disabled, true, 'the input is disabled while reading');
  assert.equal(els.fileBody.getAttribute('aria-busy'), 'true');
  assert.equal(await file.readScanFile(store, 'c_review30', pdfFile('Second.pdf'), slow), null, 'one read at a time');
  release();
  const done = await first;
  assert.deepEqual(lines, ['Reading page 4 of 60…',
    'Fewer cover sheets were found than were printed, so each page with no code is read whole: page 9, 2 of 31…']);
  assert.equal(els.scanFile.disabled, false);
  assert.equal(els.fileBody.getAttribute('aria-busy'), 'false');
  assert.ok(!('bytes' in done), 'the scan keeps no bytes');
  assert.ok(done.pages.every((p) => Object.keys(p).join() === 'entry,blank'), 'of each page, only what the split takes and its blank label');
});

/* ── the arithmetic (WO-4.6) ──────────────────────────────────────────────────────────────────── */

await check('the sum shows on every review and matches the scan\'s page count: the 30-student scan, its short variant, and a scan of one page', async () => {
  file.forgetScans();
  const cases = [
    [results, '57 pages ready + 3 unresolved = 60 scanned', 60],
    [resultsOf(reviewScanPlan(backup, { short: true })), '55 pages ready + 4 unresolved = 59 scanned', 59],
    [resultsOf(reviewScanPlan(backup)).slice(0, 1), '0 pages ready + 1 unresolved = 1 scanned', 1],
  ];
  for (const [res, words, count] of cases) {
    const s = await file.readScanFile(store, 'c_review30', pdfFile(), deps(res));
    assert.equal(s.pages.length, count);
    file.paintFile(store);
    assert.ok(!els.scanReview.classList.contains('hidden'));
    assert.equal(els.scanSum.textContent, words);
    const sum = review.reviewOf(s.pages, doc).sum;
    assert.equal(sum.scanned, res.length, 'scanned is the scan\'s own page count');
    assert.equal(sum.ready + sum.unresolved, sum.scanned);
    await wait(40);
    assert.ok(els.srLive.textContent.includes(words), 'the read says the sum too: ' + els.srLive.textContent);
  }
  assert.equal(els.scanStats.textContent, '0Pages ready1Page unresolved1Page scanned1Blank, kept');
  assert.equal(review.sumWords({ pagesReady: 1, pagesUnresolved: 0, scanned: 1 }), '1 page ready + 0 unresolved = 1 scanned');
});

await check('it is recomputed on every paint, and still balances: a hold added (a folder removed) moves its pages from ready to unresolved', async () => {
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile(), deps(results));
  file.paintFile(store);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');
  const live = JSON.parse(before);
  delete live.students.find((x) => x.id === order[2]).folderId;
  const rowsNow = file.paintFile(storeOf(live));
  const moved = rowsNow.find((r) => r.title === nameOf(order[2])).pages;
  assert.equal(els.scanSum.textContent, (57 - moved) + ' pages ready + ' + (3 + moved) + ' unresolved = 60 scanned');
  file.paintFile(store);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned', 'and back when the folder is');
  // A confirmation repaints too, through the same path.
  file.toggleConfirm(store, rowsNow.find((r) => r.ready).from);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');
});

await check('if the pages ever do not add up (tally() throws: a bug), the review is not drawn and the danger callout says so, naming the page', async () => {
  file.forgetScans();
  const s = await file.readScanFile(store, 'c_review30', pdfFile(), deps(results));
  const real = s.pages;
  /* A scan whose PDF says one page more than its pages: page 61 is in no section. Only map and length are read. */
  s.pages = { map: (f) => real.map(f), length: real.length + 1 };
  const out = review.reviewOf(s.pages, doc);
  assert.equal(out.sum, null);
  assert.match(out.problem, /^pages do not add up: page 61 is in no section \(57 ready \+ 3 unresolved = 60, not the 61 pages scanned\)/);
  assert.equal(file.paintFile(store), null);
  assert.ok(els.scanReview.classList.contains('hidden'), 'the review is withheld');
  assert.ok(!els.scanProblem.classList.contains('hidden'));
  assert.match(els.scanProblem.textContent, /^✕This scan cannot be reviewed, because Portfolios lost count of its pages: pages do not add up: page 61 is in no section/);
  assert.match(els.scanProblem.textContent, /Nothing from it can be confirmed or filed\./);
  s.pages = real;
  file.paintFile(store);
  assert.ok(!els.scanReview.classList.contains('hidden') && els.scanProblem.classList.contains('hidden'), 'drawn again once it adds up');
});

/* ── expected ───────────────────────────────────────────────────────────────────────────────── */

await check('expectedCovers: the newest print\'s copies not yet filed, for the class on the tabs or the whole year; 0 with no print', () => {
  const y = JSON.parse(before);
  assert.deepEqual(review.expectedCovers(y, 'c_review30'), { expected: 30, assignmentId: 'a_review30', title: 'Unit 3/4: Sample essay' });
  assert.deepEqual(review.expectedCovers(y, ''), { expected: 30, assignmentId: 'a_review30', title: 'Unit 3/4: Sample essay' }, 'All classes');
  assert.equal(review.expectedCovers(y, 'c_other').expected, 0, 'a class with no print');
  y.portfolios.filings.push({ id: 'fl_x', run: 'rn_x', studentId: order[0], assignmentId: 'a_review30', folderId: 'f', fileId: 'g', name: 'n', pages: [1, 2] });
  assert.equal(review.expectedCovers(y, 'c_review30').expected, 29, 'a student filed already is not expected again');
  /* A newer print of another assignment, for another class, is the one All classes reads. */
  y.assignments.push({ id: 'a_other', title: 'Other' });
  y.classes.push({ id: 'c_two', name: 'Second Block', roster: ['ZZ01'] });
  y.portfolios.prints.push({ id: 'pj_2', at: '2024-10-05T08:00:00-04:00', assignmentId: 'a_other', classId: 'c_two', pages: 1, copies: [{ studentId: 'ZZ01' }] });
  assert.deepEqual(review.expectedCovers(y, ''), { expected: 1, assignmentId: 'a_other', title: 'Other' });
  assert.equal(review.expectedCovers(y, 'c_review30').expected, 29, 'the class on the tabs reads its own newest');
  delete y.portfolios;
  assert.deepEqual(review.expectedCovers(y, 'c_review30'), { expected: 0, assignmentId: null, title: '' });
  assert.match(file.expectedWords({ expected: 0 }), /only the corner of each page/);
});

await check('the roster snapshot is built field by field: names, ids and folders only, dropped students included', () => {
  const y = JSON.parse(before);
  y.students[0].note = 'an extra field';
  y.students.push({ id: 'DROP01', first: 'Dropped', last: 'Example' });
  const snap = review.rosterSnapshot(y);
  assert.deepEqual(Object.keys(snap.students[0]), ['id', 'first', 'last', 'folderId']);
  assert.equal(snap.students.at(-1).folderId, null);
  assert.equal(snap.students.length, 31);
  assert.deepEqual(Object.keys(snap.classes[0]), ['id', 'label', 'roster']);
});

/* ── WO-4.8: split, assign, exclude, a cover seen but not read ────────────────────────────── */

/* The rows on the page, by title. */
const rowNode = (title) => els.reviewList.children.find((n) => n.byClass('row-name')[0] && n.byClass('row-name')[0].textContent === title);
const rowOf = (rs, title) => rs.find((r) => r.title === title);
const pageOfCover = (p, id) => p.findIndex((x) => x.studentId === id && x.kind === 'cover') + 1;
/* Every data- attribute of every element drawn in the list, which is what a hook reads: no student id or name
   is in one (file-review.js keys a section by its first page, and a student's button by its place in the
   list). The words a screen reader hears (aria-label) name the student, as Confirm's always have. */
function attributesHoldNoStudent() {
  const values = els.reviewList.all().flatMap((k) => Object.entries(k.attrs).filter(([n]) => n.startsWith('data-')).map(([, v]) => v));
  for (const s of backup.students) {
    for (const v of values) {
      assert.ok(!v.includes(s.id), 'a student id in an attribute: ' + v);
      assert.ok(!v.includes(s.last), 'a student name in an attribute: ' + v);
    }
  }
}

/* The fixture with the 10th student's cover missed outright: nothing read on it, so their pages join the
   9th student's section, ⚠ Long, and nobody's code starts a section for them. */
const MISSED = 9;
const missedPlan = plan.map((p) => (p.studentId === order[MISSED] && p.kind === 'cover' ? { kind: 'lined', studentId: p.studentId } : p));
const missedAt = pageOfCover(plan, order[MISSED]);

await check('WO-4.8: a ⚠ Long section split at the page where a missed cover sits, then the new section assigned: two sections with the right counts, names and flags, and the sum unchanged', async () => {
  file.forgetScans();
  requests = 0;
  await file.readScanFile(store, 'c_review30', pdfFile('Missed.pdf'), deps(resultsOf(missedPlan)));
  let rs = file.paintFile(store);
  const longTitle = nameOf(order[MISSED - 1]);
  const long = rowOf(rs, longTitle);
  assert.deepEqual([long.from, long.to, long.ready, long.flags.map((f) => f.badge)], [missedAt - 2, missedAt + 1, true, ['Long']]);
  assert.equal(rs.length, 29, 'the missed student has no section: their pages are inside the long one');
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');

  /* Split… turns the row's pages after the first into New section from here buttons. */
  assert.equal(file.toggleSplit(store, long.key), true);
  const cuts = rowNode(longTitle).all().filter((k) => k.hasAttribute('data-review-split'));
  assert.deepEqual(cuts.map((k) => k.getAttribute('data-review-split')), [String(missedAt - 1), String(missedAt), String(missedAt + 1)]);
  assert.ok(cuts.every((k) => k.tagName === 'button' && k.classes.has('scan-thumb-split') && k.textContent.includes('New section from here')));
  assert.equal(cuts[1].getAttribute('aria-label'), 'New section from here, page ' + missedAt);
  assert.equal(rowNode(longTitle).all().find((k) => k.hasAttribute('data-review-split-open')).getAttribute('aria-expanded'), 'true');

  /* New section from here, on the missed cover's page. */
  file.splitHere(store, missedAt);
  rs = file.paintFile(store);
  const back = rowOf(rs, longTitle);
  assert.deepEqual([back.from, back.to, back.pages, back.ready, back.flags], [missedAt - 2, missedAt - 1, 2, true, []], 'the long section back to its 2 pages, no flag');
  const off = rs.find((r) => r.from === missedAt);
  assert.deepEqual([off.title, off.to, off.ready, off.flags.map((f) => f.badge)], ['Pages split off, not assigned yet', missedAt + 1, false, ['Not assigned']]);
  assert.equal(els.scanSum.textContent, '55 pages ready + 5 unresolved = 60 scanned', 'recomputed: the split-off pages held');
  assert.match(els.srLive.textContent || '', /./);

  /* Assign…: the students missing from the scan first, one button each. */
  assert.equal(file.toggleAssign(store, off.key), true);
  const node = els.reviewList.children.find((n) => n.all().some((k) => k.getAttribute('data-review-assign-open') === String(missedAt)));
  const picks = node.all().filter((k) => k.hasAttribute('data-review-pick'));
  const words = picks.map((k) => k.byClass('review-choice-name')[0].textContent);
  assert.deepEqual(words, [nameOf(order[MISSED]), nameOf(order[MISSING_COVER]), nameOf(order[UNREADABLE])].sort((a, b) => a.localeCompare(b)),
    'the three printed with no section of their own (the missed cover, the leading page\'s, the unreadable code\'s), by name');
  assert.ok(picks.every((k) => k.byClass('review-choice-line')[0].textContent.startsWith('Sample Review Block · RV')), 'class and id under each name');
  assert.ok(node.all().some((k) => k.id === 'reviewSearch' && k.getAttribute('data-review-search') === String(missedAt)), 'the search under them');
  attributesHoldNoStudent();
  const n = words.indexOf(nameOf(order[MISSED]));
  file.pickStudent(store, picks[n].getAttribute('data-review-pick'), picks[n].getAttribute('data-review-choice'));
  rs = file.paintFile(store);
  const mine = rowOf(rs, nameOf(order[MISSED]));
  assert.deepEqual([mine.from, mine.to, mine.pages, mine.ready, mine.flags], [missedAt, missedAt + 1, 2, true, []]);
  assert.match(mine.line, /^Sample Review Block · Unit 3\/4: Sample essay · Pages \d+–\d+ · 2 pages.* · assigned by you$/);
  assert.equal(mine.file, 'Unit 3-4 - Sample essay - ' + nameOf(order[MISSED]) + '.pdf');
  assert.deepEqual([rowOf(rs, longTitle).pages, rowOf(rs, longTitle).flags], [2, []]);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned', 'the sum unchanged');
  assert.equal(rs.length, 30, 'one section more than with the cover missed (29): the missed student has their own, as in the clean fixture');
  assert.equal(JSON.stringify(doc), before, 'nothing written');
  assert.equal(requests, 0, 'nothing sent');
});

await check('WO-4.8: an assigned section is ready only if WO-4.5\'s checks pass: assigned to a student with no folder, it stays held', async () => {
  const y = deepFreeze((() => { const d = JSON.parse(before); d.students.find((s) => s.id === order[MISSED]).folderId = null; return d; })());
  const s2 = storeOf(y);
  file.forgetScans();
  await file.readScanFile(s2, 'c_review30', pdfFile('Missed.pdf'), deps(resultsOf(missedPlan)));
  file.toggleSplit(s2, missedAt - 2);
  file.splitHere(s2, missedAt);
  file.toggleAssign(s2, missedAt);
  const picks = els.reviewList.all().filter((k) => k.getAttribute('data-review-pick') === String(missedAt));
  const k = picks.findIndex((b) => b.byClass('review-choice-name')[0].textContent === nameOf(order[MISSED]));
  file.pickStudent(s2, missedAt, picks[k].getAttribute('data-review-choice'));
  const rs = file.paintFile(s2);
  const mine = rowOf(rs, nameOf(order[MISSED]));
  assert.deepEqual([mine.ready, mine.flags.map((f) => f.badge)], [false, ['No folder']]);
  assert.equal(els.scanSum.textContent, '55 pages ready + 5 unresolved = 60 scanned');
  assert.ok(!mine.file || mine.flags.length, 'held, so not filed');
});

/* The fixture with the 21st student's cover seen but not read (WO-4.12). */
const SEEN = 20;
const seenAt = pageOfCover(plan, order[SEEN]);
const seenResults = resultsOf(plan).map((r) => (r.page === seenAt ? { ...r, text: null, path: 'seen' } : r));
function cropDeps(asked) {
  return {
    ...deps(seenResults),
    cropNameBlocks: async (libs, bytes, pages, canvas, onCrop) => { asked.push(...pages); for (const page of pages) onCrop({ page, canvas: { width: 1120, height: 302 } }); return pages.length; },
    makeCrop: (source) => { const c = new FakeElement('canvas'); c.className = 'review-crop-img'; c.source = source; return c; },
  };
}

await check('WO-4.8: a cover seen but not read shows its name block, cut out of the scan, and lists the students missing from the scan before any other choice', async () => {
  file.forgetScans();
  const asked = [];
  await file.readScanFile(store, 'c_review30', pdfFile('Seen.pdf'), cropDeps(asked));
  assert.deepEqual(asked, [seenAt], 'only the seen page is cropped');
  const rs = file.paintFile(store);
  const row = rs.find((r) => r.from === seenAt);
  assert.deepEqual([row.title, row.ready, row.coverUnread, row.flags[0].badge], ['Cover found, code unreadable', false, true, 'Code not read']);
  const node = rowNode('Cover found, code unreadable');
  const panel = node.byClass('review-panel')[0];
  assert.ok(panel, 'the panel is open without a tap');
  const crop = panel.byClass('review-crop-img')[0];
  assert.ok(crop && crop.source.width === 1120, 'the crop canvas');
  assert.equal(crop.getAttribute('aria-label'), 'The name block on page ' + seenAt + ', as scanned: the name, class and student id');
  /* In the panel's order: the crop, the missing students' buttons, then Someone else… and Not a cover. */
  const order2 = panel.all().filter((k) => k.classes.has('review-crop-img') || k.hasAttribute('data-review-pick') || k.hasAttribute('data-review-assign-open') || k.hasAttribute('data-review-not-cover'));
  const kinds = order2.map((k) => (k.classes.has('review-crop-img') ? 'crop' : k.hasAttribute('data-review-pick') ? 'pick' : k.hasAttribute('data-review-not-cover') ? 'not' : 'search'));
  assert.deepEqual(kinds, ['crop', 'pick', 'pick', 'pick', 'search', 'not']);
  const names = order2.filter((k) => k.hasAttribute('data-review-pick')).map((k) => k.byClass('review-choice-name')[0].textContent);
  assert.deepEqual(names, [nameOf(order[SEEN]), nameOf(order[MISSING_COVER]), nameOf(order[UNREADABLE])].sort((a, b) => a.localeCompare(b)));
  assert.ok(panel.textContent.includes('Not a cover: these pages join the section before, pages ' + (seenAt - 2) + '–' + (seenAt - 1) + '.'));
  attributesHoldNoStudent();
  /* Someone else… opens the search; typing finds by name, accents and case aside, and draws only the list. */
  file.toggleAssign(store, seenAt);
  const input = els.reviewList.all().find((k) => k.id === 'reviewSearch');
  input.value = 'ALDER';
  file.typeReviewSearch(store, input);
  const found = els.reviewList.all().find((k) => k.id === 'reviewFound');
  const hits = found.all().filter((k) => k.hasAttribute('data-review-pick')).map((k) => k.byClass('review-choice-name')[0].textContent);
  assert.deepEqual(hits, [nameOf(order[1])]);
  input.value = 'zzz';
  file.typeReviewSearch(store, input);
  assert.match(found.textContent, /^Nobody in this year’s class lists matches “zzz”\.$/);
  /* Picking the student missing from the scan files it under them: ready. */
  const k = names.indexOf(nameOf(order[SEEN]));
  file.pickStudent(store, seenAt, String(k));
  const after = file.paintFile(store);
  const theirs = rowOf(after, nameOf(order[SEEN]));
  assert.deepEqual([theirs.from, theirs.ready, theirs.pages], [seenAt, true, 2]);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned', 'as the clean fixture: only the leading page and the unreadable code held');
});

await check('WO-4.8: "Not a cover" merges a cover_unread section into the one before it, and the sum balances', async () => {
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile('Seen.pdf'), cropDeps([]));
  let rs = file.paintFile(store);
  assert.equal(els.scanSum.textContent, '55 pages ready + 5 unresolved = 60 scanned');
  const prev = rowOf(rs, nameOf(order[SEEN - 1]));
  file.toggleConfirm(store, prev.key);
  assert.ok(scanConfirmed().has(prev.key));
  file.notACover(store, seenAt);
  rs = file.paintFile(store);
  assert.ok(!rs.some((r) => r.from === seenAt), 'the section is gone');
  const joined = rowOf(rs, nameOf(order[SEEN - 1]));
  assert.deepEqual([joined.from, joined.to, joined.pages, joined.ready, joined.flags.map((f) => f.badge)], [seenAt - 2, seenAt + 1, 4, true, ['Long']]);
  assert.ok(!scanConfirmed().has(prev.key), 'its confirmation forgotten: it changed');
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');
  assert.equal(rs.length, 29);
});

await check('WO-4.8: Exclude holds a section, counted as unresolved and never filed; assigning brings it back', async () => {
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile(), deps(results));
  let rs = file.paintFile(store);
  const bram = rowOf(rs, nameOf(order[1]));
  file.excludeSection(store, bram.key);
  rs = file.paintFile(store);
  const ex = rowOf(rs, nameOf(order[1]));
  assert.deepEqual([ex.ready, ex.excluded, ex.file, ex.flags.map((f) => f.badge)], [false, true, null, ['Excluded']]);
  const node = rowNode(nameOf(order[1]));
  assert.equal(node.byClass('review-file')[0].textContent, 'No file name: excluded, never filed.');
  assert.ok(node.byClass('badge-neutral').some((b) => b.textContent.includes('Excluded')));
  assert.ok(!node.all().some((k) => k.hasAttribute('data-review-exclude')), 'no Exclude on an excluded section');
  assert.equal(els.scanSum.textContent, '55 pages ready + 5 unresolved = 60 scanned');
  file.toggleAssign(store, ex.key);
  input0().value = 'bram';
  file.typeReviewSearch(store, input0());
  const hit = els.reviewList.all().find((k) => k.getAttribute('data-review-pick') === String(ex.key) && k.textContent.includes(nameOf(order[1])));
  file.pickStudent(store, ex.key, hit.getAttribute('data-review-choice'));
  rs = file.paintFile(store);
  assert.equal(rowOf(rs, nameOf(order[1])).ready, true);
  assert.equal(els.scanSum.textContent, '57 pages ready + 3 unresolved = 60 scanned');
});

await check('WO-4.8: a stale or impossible tap does nothing, and a split cannot cut at a section\'s first page', async () => {
  const rs = file.paintFile(store);
  const sum = els.scanSum.textContent;
  assert.equal(file.splitHere(store, 5), null, 'no row is being split');
  file.toggleSplit(store, rs.find((r) => r.ready && r.pages === 2).key);
  const open = rs.find((r) => r.ready && r.pages === 2);
  assert.equal(file.splitHere(store, open.from), null, 'its first page');
  assert.equal(file.pickStudent(store, 9999, '0'), null);
  assert.equal(file.notACover(store, open.key), null, 'not a cover seen but not read');
  assert.equal(file.excludeSection(store, 9999), null);
  assert.equal(els.scanSum.textContent, sum);
});

function scanConfirmed() { return file.scanFor(store).confirmed; }
function input0() { return els.reviewList.all().find((k) => k.id === 'reviewSearch'); }

/* ── the seams ──────────────────────────────────────────────────────────────────────────────── */

/* ── WO-4.11: already filed, shown as (2) ──────────────────────────────────────────────────── */

/* The same year with three filings in its record: Bram Alder (the 2nd printed) filed once, Cleo Rowan (the
   3rd) twice. Everything else is the review-30 fixture's, so the same scan PDF fits it. */
const FILED = join(REPO, 'data', 'samples', 'portfolios-2024-2025-review-30-filed-backup.json');
const filedDoc = deepFreeze(JSON.parse(readFileSync(FILED, 'utf8')));
const filedBefore = JSON.stringify(filedDoc);
const filedStore = storeOf(filedDoc);
const whyOf = (title) => { const n = rowNode(title); return n ? n.byClass('row-sub').map((k) => k.textContent).filter((t) => /this will be/.test(t)) : null; };

await check('WO-4.11: the filed fixture is the review-30 year with filings added, nothing else changed', () => {
  const a = JSON.parse(filedBefore);
  const b = reviewBackup();
  assert.deepEqual(a.portfolios.filings.map((f) => [f.studentId, f.assignmentId]),
    [[order[1], 'a_review30'], [order[2], 'a_review30'], [order[2], 'a_review30']]);
  for (const d of [a, b]) { delete d.rev; delete d.updatedAt; d.portfolios.filings = []; d.portfolios.runs = []; }
  assert.deepEqual(a, b);
});

await check('WO-4.11: with one earlier filing in the record, the section\'s file name ends (2) and says why; two, (3); none, no suffix', async () => {
  file.forgetScans();
  requests = 0;
  const seenF = {};
  await file.readScanFile(filedStore, 'c_review30', pdfFile(), deps(results, seenF));
  const rs = file.paintFile(filedStore);
  const base = 'Unit 3-4 - Sample essay - ';
  const bram = rowOf(rs, nameOf(order[1]));
  assert.ok(bram.ready);
  assert.equal(bram.file, base + nameOf(order[1]) + ' (2).pdf');
  assert.equal(bram.fileWhy, 'Already filed once: this will be (2)');
  assert.equal(rowNode(nameOf(order[1])).byClass('review-file')[0].textContent, 'File name: ' + base + nameOf(order[1]) + ' (2).pdf');
  assert.deepEqual(whyOf(nameOf(order[1])), ['Already filed once: this will be (2)'], 'the reason on the page, under the name');
  const cleo = rowOf(rs, nameOf(order[2]));
  assert.equal(cleo.file, base + nameOf(order[2]) + ' (3).pdf');
  assert.deepEqual(whyOf(nameOf(order[2])), ['Already filed twice: this will be (3)']);
  /* Everyone else: no suffix and no reason line. */
  const others = rs.filter((r) => r.ready && r !== bram && r !== cleo);
  assert.equal(others.length, 26);
  for (const r of others) {
    assert.ok(/^Unit 3-4 - Sample essay - [^()]+\.pdf$/.test(r.file), r.file);
    assert.equal(r.fileWhy, '');
    assert.deepEqual(whyOf(r.title), []);
  }
  /* From the record only: nothing written, nothing sent. */
  assert.equal(JSON.stringify(filedDoc), filedBefore);
  assert.equal(requests, 0, 'no fetch');
  assert.equal(seenF.expected, 28, 'the two filed students are not expected again');
});

await check('WO-4.11: with no filing in the record, no section has a suffix', async () => {
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile(), deps(results));
  const rs = file.paintFile(store);
  for (const r of rs.filter((x) => x.file)) { assert.ok(!/\(\d+\)\.pdf$/.test(r.file), r.file); assert.equal(r.fileWhy, ''); }
  assert.equal(els.reviewList.all().filter((k) => /this will be/.test(k.ownText)).length, 0);
});

await check('WO-4.11: two sections for one student and assignment in one scan are both held duplicate_code, and the second is numbered after the first', async () => {
  /* The 4th student's cover and page 2 again, at the end of the stack. */
  const dina = order[3];
  const twice = plan.concat(plan.filter((p) => p.studentId === dina));
  {
    file.forgetScans();
    await file.readScanFile(store, 'c_review30', pdfFile('Twice.pdf'), deps(resultsOf(twice)));
    const rs = file.paintFile(store);
    const both = rs.filter((r) => r.title === nameOf(dina));
    assert.equal(both.length, 2);
    assert.ok(both.every((r) => !r.ready && r.flags.some((f) => f.badge === 'Twice')), 'both held as duplicate_code (WO-4.5)');
    const [a, b] = [...both].sort((x, y) => x.from - y.from);
    assert.equal(a.file, 'Unit 3-4 - Sample essay - ' + nameOf(dina) + '.pdf');
    assert.equal(b.file, 'Unit 3-4 - Sample essay - ' + nameOf(dina) + ' (2).pdf');
    assert.equal(a.fileWhy, '');
    assert.equal(b.fileWhy, 'Another section of theirs for this assignment comes earlier in this scan: this will be (2) if that one is filed too');
    /* On the page: each of the two rows, its file name and the reason lines under it. */
    const drawn = els.reviewList.children.filter((n) => n.byClass('row-name')[0] && n.byClass('row-name')[0].textContent === nameOf(dina))
      .map((n) => [n.byClass('review-file')[0].textContent, n.byClass('row-sub').map((k) => k.textContent).filter((t) => /this will be/.test(t))])
      .sort((x, y) => x[0].length - y[0].length);
    assert.deepEqual(drawn, [['File name: ' + a.file, []], ['File name: ' + b.file, [b.fileWhy]]], 'the reason on the second row only');
    assert.equal(els.scanSum.textContent, '55 pages ready + 7 unresolved = 62 scanned');
  }
  /* Bram, filed once already, twice in the scan: (2) then (3). */
  const twiceBram = plan.concat(plan.filter((p) => p.studentId === order[1]));
  file.forgetScans();
  await file.readScanFile(filedStore, 'c_review30', pdfFile('Twice.pdf'), deps(resultsOf(twiceBram)));
  const rs = file.paintFile(filedStore);
  const [a, b] = rs.filter((r) => r.title === nameOf(order[1])).sort((x, y) => x.from - y.from);
  assert.deepEqual([a.ready, b.ready], [false, false]);
  assert.ok(a.file.endsWith(' (2).pdf') && b.file.endsWith(' (3).pdf'), a.file + ' / ' + b.file);
  assert.equal(a.fileWhy, 'Already filed once: this will be (2)');
  assert.equal(b.fileWhy, 'Already filed once, and another section of theirs for this assignment comes earlier in this scan: this will be (3) if that one is filed too');
  /* Excluding the first: the second is now the only one, ready, and numbered from the record alone. */
  file.excludeSection(filedStore, a.key);
  const rs2 = file.paintFile(filedStore);
  const kept = rs2.find((r) => r.from === b.from);
  assert.deepEqual([kept.ready, kept.file.endsWith(' (2).pdf'), kept.fileWhy], [true, true, 'Already filed once: this will be (2)']);
  assert.equal(JSON.stringify(filedDoc), filedBefore);
});

await check('WO-4.11: the suffix follows a section after an assign: excluded, then assigned back to a student filed once, it is (2)', async () => {
  file.forgetScans();
  await file.readScanFile(filedStore, 'c_review30', pdfFile(), deps(results));
  let rs = file.paintFile(filedStore);
  const bram = rowOf(rs, nameOf(order[1]));
  file.excludeSection(filedStore, bram.key);
  rs = file.paintFile(filedStore);
  assert.deepEqual([rowOf(rs, nameOf(order[1])).file, rowOf(rs, nameOf(order[1])).fileWhy], [null, '']);
  file.toggleAssign(filedStore, bram.key);
  input0().value = 'bram';
  file.typeReviewSearch(filedStore, input0());
  const hit = els.reviewList.all().find((k) => k.getAttribute('data-review-pick') === String(bram.key) && k.textContent.includes(nameOf(order[1])));
  file.pickStudent(filedStore, bram.key, hit.getAttribute('data-review-choice'));
  rs = file.paintFile(filedStore);
  const back = rowOf(rs, nameOf(order[1]));
  assert.deepEqual([back.ready, back.assigned, back.file, back.fileWhy],
    [true, true, 'Unit 3-4 - Sample essay - ' + nameOf(order[1]) + ' (2).pdf', 'Already filed once: this will be (2)']);
  assert.equal(JSON.stringify(filedDoc), filedBefore);
  assert.equal(requests, 0);
});

/* ── WO-4.14: keep both copies ─────────────────────────────────────────────────────────────── */

/* The --duplicate scan: Cleo Rowan (the 3rd printed) twice, her second copy whole at the end of the stack. */
const dupPlan = reviewScanPlan(backup, { duplicate: true });
const cleo = order[DUPLICATE];
const BASE = 'Unit 3-4 - Sample essay - ';
const copiesOf = (rs) => rs.filter((r) => r.title === nameOf(cleo)).sort((a, b) => a.from - b.from);
const hooksOn = (key) => els.reviewList.all().filter((k) => ['data-review-keep-both', 'data-review-hold-both']
  .some((h) => k.getAttribute(h) === String(key))).map((k) => k.textContent);
/* The rows of the screen as drawn, for "exactly as before". */
const drawnRows = () => els.reviewList.children.map((n) => n.textContent);

await check('WO-4.14: the --duplicate plan is the review-30 stack with Cleo Rowan\'s cover and page 2 again, whole, at the end', () => {
  assert.equal(nameOf(cleo), 'Rowan, Cleo');
  assert.equal(dupPlan.length, 62);
  assert.deepEqual(dupPlan.slice(0, 60), plan);
  assert.deepEqual(dupPlan.slice(60), plan.filter((p) => p.studentId === cleo));
  assert.deepEqual(dupPlan.slice(60).map((p) => p.kind), ['cover', 'work']);
});

await check('WO-4.14: "Both are theirs" on either of two duplicate_code sections makes both ready, numbered in page order: none, then (2); Hold again puts them back exactly; the sum balances after every step', async () => {
  for (const which of [0, 1]) {
    file.forgetScans();
    requests = 0;
    await file.readScanFile(store, 'c_review30', pdfFile('Duplicate.pdf'), deps(resultsOf(dupPlan)));
    let rs = file.paintFile(store);
    const held = copiesOf(rs);
    assert.equal(held.length, 2);
    assert.deepEqual(held.map((r) => [r.from, r.to]), [[4, 5], [61, 62]]);
    assert.ok(held.every((r) => !r.ready && r.duplicate && !r.keptBoth && r.flags.map((f) => f.badge).join() === 'Twice'));
    /* The held line names all three choices. */
    assert.equal(held[0].flags[0].text, 'Held: Rowan, Cleo has more than one cover for this assignment in this scan. Say which is theirs: '
      + 'Exclude a copy that is not, Assign… it to the student it belongs to, or, if every copy is theirs, Both are theirs.');
    for (const r of held) {
      assert.deepEqual(hooksOn(r.key), ['Both are theirs']);
      const node = rowNode(nameOf(cleo)) && els.reviewList.children.find((n) => n.all().some((k) => k.getAttribute('data-review-keep-both') === String(r.key)));
      const acts = node.byClass('row-actions')[0].children.map((k) => k.textContent);
      assert.deepEqual(acts, ['Split…', 'Assign…', 'Both are theirs', 'Exclude'], 'next to Assign… and Exclude');
      const b = node.all().find((k) => k.getAttribute('data-review-keep-both') === String(r.key));
      assert.equal(b.tagName, 'button');
      assert.ok(b.classes.has('class-action-btn'), 'the same outline button as Assign…');
      assert.equal(b.getAttribute('aria-label'), 'Both are theirs, Rowan, Cleo, pages ' + r.from + '–' + r.to);
    }
    assert.equal(els.scanSum.textContent, '55 pages ready + 7 unresolved = 62 scanned');
    const rowsBefore = JSON.stringify(rs);
    const drawnBefore = drawnRows();

    /* Both are theirs, on the first copy or on the second. */
    assert.ok(file.keepBothSections(store, held[which].key));
    rs = file.paintFile(store);
    const [a, b] = copiesOf(rs);
    assert.deepEqual([a.ready, b.ready, a.keptBoth, b.keptBoth, a.duplicate, b.duplicate], [true, true, true, true, false, false]);
    assert.deepEqual([a.flags, b.flags], [[], []]);
    assert.equal(a.file, BASE + 'Rowan, Cleo.pdf');
    assert.equal(b.file, BASE + 'Rowan, Cleo (2).pdf');
    assert.deepEqual([a.fileWhy, b.fileWhy], ['', 'Another section of theirs for this assignment comes earlier in this scan: this will be (2) if that one is filed too']);
    assert.match(a.line, / · every copy kept by you$/);
    /* On the page: the file names and the reason line under the second; Hold again on each, Both are theirs gone. */
    const drawn = els.reviewList.children.filter((n) => n.byClass('row-name')[0] && n.byClass('row-name')[0].textContent === nameOf(cleo))
      .map((n) => [n.byClass('review-file')[0].textContent, n.byClass('row-sub').map((k) => k.textContent).filter((t) => /this will be/.test(t))]);
    assert.deepEqual(drawn, [['File name: ' + a.file, []], ['File name: ' + b.file, [b.fileWhy]]]);
    assert.deepEqual([hooksOn(a.key), hooksOn(b.key)], [['Hold again'], ['Hold again']]);
    assert.equal(els.scanSum.textContent, '59 pages ready + 3 unresolved = 62 scanned');
    assert.match(els.srLive.textContent || '', /./);

    /* Confirm the first, then Hold again on either: both held as before, the confirmation forgotten. */
    file.toggleConfirm(store, a.key);
    assert.ok(file.scanFor(store).confirmed.has(a.key));
    assert.ok(file.holdBothSections(store, [a, b][1 - which].key));
    rs = file.paintFile(store);
    assert.equal(JSON.stringify(rs), rowsBefore, 'every row exactly as before Both are theirs');
    assert.deepEqual(drawnRows(), drawnBefore, 'and drawn exactly as before');
    assert.ok(!file.scanFor(store).confirmed.has(a.key), 'the confirmation forgotten: it is held again');
    assert.equal(els.scanSum.textContent, '55 pages ready + 7 unresolved = 62 scanned');
    /* A stale or impossible tap does nothing. */
    assert.equal(file.holdBothSections(store, a.key), null, 'not kept now');
    assert.equal(file.keepBothSections(store, rs.find((r) => r.ready).key), null, 'not a duplicate');
    assert.equal(file.keepBothSections(store, 9999), null);
    assert.equal(els.scanSum.textContent, '55 pages ready + 7 unresolved = 62 scanned');
  }
  assert.equal(JSON.stringify(doc), before, 'nothing written');
  assert.equal(requests, 0, 'nothing sent');
});

await check('WO-4.14: in the filed year, where Rowan, Cleo is filed twice, the kept pair is (3) and (4), each saying why', async () => {
  file.forgetScans();
  requests = 0;
  await file.readScanFile(filedStore, 'c_review30', pdfFile('Duplicate.pdf'), deps(resultsOf(dupPlan)));
  let rs = file.paintFile(filedStore);
  assert.ok(copiesOf(rs).every((r) => !r.ready && r.duplicate));
  file.keepBothSections(filedStore, copiesOf(rs)[1].key);
  rs = file.paintFile(filedStore);
  const [a, b] = copiesOf(rs);
  assert.deepEqual([a.ready, b.ready], [true, true]);
  assert.deepEqual([a.file, b.file], [BASE + 'Rowan, Cleo (3).pdf', BASE + 'Rowan, Cleo (4).pdf']);
  assert.deepEqual([a.fileWhy, b.fileWhy], ['Already filed twice: this will be (3)',
    'Already filed twice, and another section of theirs for this assignment comes earlier in this scan: this will be (4) if that one is filed too']);
  const drawn = els.reviewList.children.filter((n) => n.byClass('row-name')[0] && n.byClass('row-name')[0].textContent === nameOf(cleo))
    .map((n) => [n.byClass('review-file')[0].textContent, n.byClass('row-sub').map((k) => k.textContent).filter((t) => /this will be/.test(t))]);
  assert.deepEqual(drawn, [['File name: ' + a.file, [a.fileWhy]], ['File name: ' + b.file, [b.fileWhy]]]);
  /* Bram (filed once) is still (2); 28 ready rows + Cleo's 2 = 30 files, the sum balanced. */
  assert.ok(rowOf(rs, nameOf(order[1])).file.endsWith(' (2).pdf'));
  assert.equal(els.scanSum.textContent, '59 pages ready + 3 unresolved = 62 scanned');
  assert.equal(JSON.stringify(filedDoc), filedBefore);
  assert.equal(requests, 0);
});

await check('WO-4.14: a section that also fails another check is still held for it after Both are theirs: no folder on both, Short on the second', async () => {
  /* No folder: the same year with Cleo's folder taken away. */
  const y = deepFreeze((() => { const d = JSON.parse(before); d.students.find((s) => s.id === cleo).folderId = null; return d; })());
  const s2 = storeOf(y);
  file.forgetScans();
  await file.readScanFile(s2, 'c_review30', pdfFile('Duplicate.pdf'), deps(resultsOf(dupPlan)));
  let rs = file.paintFile(s2);
  assert.deepEqual(copiesOf(rs).map((r) => r.flags.map((f) => f.badge)), [['Twice', 'No folder'], ['Twice', 'No folder']]);
  file.keepBothSections(s2, copiesOf(rs)[0].key);
  rs = file.paintFile(s2);
  assert.deepEqual(copiesOf(rs).map((r) => [r.ready, r.keptBoth, r.flags.map((f) => f.badge)]), [[false, true, ['No folder']], [false, true, ['No folder']]]);
  assert.deepEqual(copiesOf(rs).map((r) => hooksOn(r.key)), [['Hold again'], ['Hold again']], 'still a kept pair, held only for its folder');
  assert.equal(els.scanSum.textContent, '55 pages ready + 7 unresolved = 62 scanned');
  /* Short: the second copy without its page 2. */
  const shortDup = dupPlan.slice(0, 61);
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile('Duplicate.pdf'), deps(resultsOf(shortDup)));
  rs = file.paintFile(store);
  assert.deepEqual(copiesOf(rs).map((r) => r.flags.map((f) => f.badge)), [['Twice'], ['Twice', 'Short']]);
  file.keepBothSections(store, copiesOf(rs)[1].key);
  rs = file.paintFile(store);
  assert.deepEqual(copiesOf(rs).map((r) => [r.ready, r.flags.map((f) => f.badge)]), [[true, []], [false, ['Short']]]);
  assert.equal(els.scanSum.textContent, '57 pages ready + 4 unresolved = 61 scanned');
});

await check('WO-4.14: a third section for the same pair, made later by a split and an assign, holds all three again', async () => {
  /* The second copy has a sheet of lined paper behind it. */
  const plus = dupPlan.concat([{ kind: 'lined', studentId: cleo }]);
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile('Duplicate.pdf'), deps(resultsOf(plus)));
  let rs = file.paintFile(store);
  file.keepBothSections(store, copiesOf(rs)[0].key);
  rs = file.paintFile(store);
  assert.deepEqual(copiesOf(rs).map((r) => [r.from, r.to, r.ready]), [[4, 5, true], [61, 63, true]]);
  assert.equal(els.scanSum.textContent, '60 pages ready + 3 unresolved = 63 scanned');
  /* Split the lined page off: the pair stays kept, the page is nobody's. */
  file.toggleSplit(store, 61);
  file.splitHere(store, 63);
  rs = file.paintFile(store);
  assert.deepEqual(copiesOf(rs).map((r) => r.ready), [true, true]);
  assert.equal(rs.find((r) => r.from === 63).title, 'Pages split off, not assigned yet');
  assert.equal(els.scanSum.textContent, '59 pages ready + 4 unresolved = 63 scanned');
  /* Assign it to Cleo: a third section for the pair, and all three are held as duplicates again. */
  file.toggleAssign(store, 63);
  input0().value = 'cleo';
  file.typeReviewSearch(store, input0());
  const hit = els.reviewList.all().find((k) => k.getAttribute('data-review-pick') === '63' && k.textContent.includes(nameOf(cleo)));
  file.pickStudent(store, 63, hit.getAttribute('data-review-choice'));
  rs = file.paintFile(store);
  const three = copiesOf(rs);
  assert.equal(three.length, 3);
  assert.ok(three.every((r) => !r.ready && r.duplicate && !r.keptBoth && r.flags.some((f) => f.badge === 'Twice')), 'all three held again');
  assert.deepEqual(three.map((r) => hooksOn(r.key)), [['Both are theirs'], ['Both are theirs'], ['Both are theirs']], 'the teacher decides again');
  assert.equal(els.scanSum.textContent, '55 pages ready + 8 unresolved = 63 scanned');
  assert.equal(JSON.stringify(doc), before);
});

/* WO-5.2 changed this check, honestly: filing sends, so file.js now imports ./file-send.js, the one file on
   the File screen that asks for a token and uploads (through google/upload-pdf.js). file.js and
   file-review.js themselves still import nothing from app/google/, auth.js or picker.js and make no
   request; reading and reviewing send nothing (the stand-in fetch above counts every request, and none
   is made by any test here but the filing tests, which hand their own stand-in). */
await check('file.js and file-review.js write nothing and send nothing themselves: no store write, no Google, no fetch, no address; file.js reaches Google only through file-send.js and file-check.js', () => {
  for (const f of ['shell/file.js', 'shell/file-review.js']) {
    const src = code(read(f));
    const imports = [...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]);
    for (const i of imports) assert.ok(!/google|auth\.js|picker\.js|store\.js|year-document|persist/.test(i), f + ' imports ' + i);
    assert.ok(!/\.update\s*\(|\bfetch\s*\(|indexedDB|localStorage|sessionStorage|\.(?:src|href)\s*=|innerHTML/.test(src), f + ' writes or sends');
  }
  assert.deepEqual([...code(read('shell/file.js')).matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]).sort(),
    ['../core/logic/after-filing.js', '../core/logic/review.js', '../core/logic/run-record.js', '../core/logic/scan-record.js', '../core/pdf/name-crop.js', '../core/pdf/read-scan.js', './file-check.js', './file-report.js', './file-review.js', './file-send.js', './libs.js', './live-region.js']);
  /* The one file that sends: the token (auth.js), the upload (google/upload-pdf.js), the file job and the
     section PDF (the core), the run's id (ids.js, WO-5.3), and since WO-5.4 what the record needs: the runs cut
     short (the core), the scan's SHA-256 (snapshots.js sha256Hex() and nothing else of it), the clock and a
     date's words. WO-5.6: the question Try again asks (reach.js), and Google's Picker for one folder, after a refusal.
     Nothing else from Google: no export, no snapshot kept. */
  assert.deepEqual([...code(read('shell/file-send.js')).matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]).sort(),
    ['../core/logic/file-job.js', '../core/logic/run-record.js', '../core/logic/scan-record.js', '../core/pdf/section-pdf.js', '../google/reach.js', '../google/snapshots.js', '../google/upload-pdf.js',
      './auth.js', './backup-file.js', './file-review.js', './google-config.js', './ids.js', './libs.js', './picker.js', './year-document.js']);
  /* WO-5.7: the other one asks for a list, compares and, confirmed, has the core write. It uploads nothing. */
  const checks = code(read('shell/file-check.js'));
  assert.deepEqual([...checks.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]).sort(),
    ['../core/logic/reconcile-drive.js', '../core/logic/run-record.js', '../google/find-filed.js', './auth.js', './backup-file.js', './file-review.js',
      './file-send.js', './google-config.js', './ids.js', './live-region.js', './year-document.js']);
  assert.ok(!/\bfetch\s*\(|indexedDB|localStorage|sessionStorage|\.(?:src|href)\s*=|innerHTML|console\./.test(checks), 'file-check.js builds no address and logs nothing');
  assert.deepEqual(checks.match(/[\w.]*\.update\s*\(/g), ['record.store.update('], 'its one write is the core\'s, through recordStore()');
  const send = code(read('shell/file-send.js'));
  assert.ok(/import \{ sha256Hex \} from '\.\.\/google\/snapshots\.js'/.test(send));
  assert.ok(!/\bfetch\s*\(|indexedDB|localStorage|sessionStorage|\.(?:src|href)\s*=|innerHTML/.test(send), 'file-send.js builds no address itself');
  /* Its one write is the core's, passed on in recordStore() (WO-5.4). */
  assert.deepEqual(send.match(/[\w.]*\.update\s*\(/g), ['store.core.update(']);
  assert.deepEqual([...code(read('shell/file-review.js')).matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]).sort(),
    ['../core/logic/after-filing.js', '../core/logic/blank.js', '../core/logic/naming.js', '../core/logic/review.js', '../core/logic/run-record.js', '../core/logic/scan-record.js', '../core/logic/split.js', '../core/logic/tally.js']);
});

await check('the screen\'s markup, hooks and service worker: every id file.js draws into is there once, the hooks are wired, Confirm is not a writing control', () => {
  const html = code(read('index.html'));
  for (const id of IDS.filter((i) => i !== 'srLive')) {
    assert.equal((html.match(new RegExp('id="' + id + '"', 'g')) || []).length, 1, id);
  }
  assert.ok(/<input class="scan-file" type="file" id="scanFile" accept="\.pdf,application\/pdf" data-scan-file>/.test(html));
  assert.ok(/data-scan-drop/.test(html) && /data-review-confirm-all/.test(html));
  assert.ok(!/Not built yet\. A scanned stack/.test(html), 'the placeholder is gone');
  const shell = code(read('shell/shell.js'));
  for (const hook of ['data-review-confirm', 'data-review-confirm-all', 'data-scan-file', 'data-scan-drop',
    'data-review-split-open', 'data-review-split', 'data-review-assign-open', 'data-review-pick', 'data-review-choice',
    'data-review-exclude', 'data-review-not-cover', 'data-review-search', 'data-review-keep-both', 'data-review-hold-both', 'data-file-send',
    'data-file-again', 'data-file-pick-folder', 'data-file-resume', 'data-file-stop', 'data-drive-check', 'data-drive-record', 'data-drive-close']) assert.ok(shell.includes("'[" + hook + "]'") || shell.includes("'" + hook + "'"), hook);
  assert.ok(/paintFile\(store\)/.test(shell));
  const edit = code(read('shell/edit-strip.js'));
  assert.ok(!/review-|scan-file|scan-drop/.test(edit), 'not on WRITE_CONTROLS: reading and reviewing write nothing (WO-4.8\'s changes included)');
  for (const h of ['send', 'again', 'pick-folder', 'resume', 'stop']) assert.ok(edit.includes("'[data-file-" + h + "]'"), h + ': filing writes the record, so it is (WO-5.4, WO-5.6)');
  assert.ok(edit.includes("'[data-drive-record]'") && !/drive-check|drive-close/.test(edit), 'only the confirmation of a check writes (WO-5.7)');
  const sw = read('sw.js');
  for (const f of ['./shell/file-check.js', './core/logic/reconcile-drive.js', './shell/file.js', './shell/file-review.js', './core/logic/naming.js', './core/logic/tally.js', './core/logic/review.js', './core/logic/after-filing.js', './google/reach.js', './core/pdf/name-crop.js']) assert.ok(sw.includes("'" + f + "'"), f);
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.ok(/\.scan-file \{ min-height: 44px/.test(coarse) && /\.scan-file::file-selector-button \{ min-height: 44px/.test(coarse), 'the input at 44px on touch');
  assert.ok(/\.toggle-btn \{ min-height: 44px/.test(coarse) && /\.class-action-btn \{ min-height: 44px/.test(coarse), 'Confirm and Confirm all ready at 44px on touch');
  const grouped = css.slice(css.indexOf('/* BTN-06 / TOUCH-03'), css.indexOf('/* ── HEADER'));
  assert.ok(grouped.includes('.scan-file'), 'the input in the grouped touch-action selector (BTN-06)');
  /* WO-4.8: New section from here is a new tappable class: in both places (BTN-06); the students' buttons keep 44px. */
  assert.ok(grouped.includes('.scan-thumb-split'), 'New section from here in the grouped selector');
  assert.ok(/\.scan-thumb-split \{ min-height: 44px/.test(coarse) && /\.review-choice \{ min-height: 44px/.test(coarse), 'New section from here and each student at 44px on touch');
});

/* ── a mixed scan: two assignments across three classes (WO-4.9) ───────────────────────────── */

const mixedYear = deepFreeze(mixedBackup());
const mixedBefore = JSON.stringify(mixedYear);
const mixedPlan = mixedScanPlan(mixedYear);
const mixedPages = resultsOf(mixedPlan).map((r) => review.pageOf(r));
const idAt = (k) => mixedYear.students[k].id;
const nameAt = (k) => mixedYear.students[k].last + ', ' + mixedYear.students[k].first;
/* Names in the review's order within a class: last, then first. */
const byName = (...ks) => ks.map((k) => mixedYear.students[k]).sort((a, b) => a.last.localeCompare(b.last) || a.first.localeCompare(b.first))
  .map((x) => x.last + ', ' + x.first);
const { exclude, assign } = await import('../../app/core/logic/review.js');
const ESSAY = 'Unit 3/4: Sample essay';
const LAB = 'Unit 5: Sample lab report';
/* The groups as words: [heading, count, [[class, count, [row titles]]]], held first. */
const groupsInWords = (g) => g.assignments.map((a) => [a.title, review.groupCountWords(a, 'ready'),
  a.classes.map((c) => [c.className, review.groupCountWords(c), c.rows.map((r) => r.title)])]);
const MIXED_IDS = { sum: 'scanSum', stats: 'scanStats', status: 'reviewStatus', all: 'reviewConfirmAll', list: 'reviewList' };
const paintMixed = (out) => review.paintReview(MIXED_IDS, out.rows, review.reviewCounts(out.rows, out.sum), new Set(), new Map(), null);
const heads = (tag) => els.reviewList.all().filter((k) => k.tagName === tag).map((k) => k.textContent);

await check('WO-4.9: the mixed fixture is two assignments across three classes, 14 make-ups in 39 pages', () => {
  assert.deepEqual(mixedYear.classes.map((c) => c.name), ['Sample Block 2', 'Sample Block 4', 'Sample Block 10']);
  assert.deepEqual(mixedYear.assignments.map((a) => a.title), [ESSAY, LAB]);
  assert.equal(mixedPlan.length, 39);
  const covers = mixedPlan.filter((p) => p.kind === 'cover');
  assert.equal(covers.length, MIXED_STACK.length);
  assert.ok(covers.every((p) => p.text === buildPayload(p.studentId, p.assignmentId).payload), 'every code whole');
  assert.equal(new Set(covers.map((p) => p.assignmentId)).size, 2);
  const classesOf = new Set(covers.map((p) => review.classNameFor(mixedYear, p.studentId, p.assignmentId)));
  assert.deepEqual([...classesOf].sort(), ['Sample Block 10', 'Sample Block 2', 'Sample Block 4']);
  // The 5th student is on two rosters, and printed the lab report last in Block 4.
  assert.deepEqual(mixedYear.classes.filter((c) => c.roster.includes(idAt(4))).map((c) => c.name), ['Sample Block 2', 'Sample Block 4']);
});

await check('WO-4.9: a mixed scan shows the held section first, then each assignment and class as its own group, with the right counts', () => {
  const out = review.reviewOf(mixedPages, mixedYear);
  assert.equal(out.problem, '');
  assert.deepEqual(out.sum, { scanned: 39, ready: 38, unresolved: 1 });
  const g = review.reviewGroups(out.rows);
  assert.ok(g, 'a mixed scan is grouped');
  assert.deepEqual([g.held.rows.map((r) => r.title), g.held.sections, g.held.pages], [[nameAt(22)], 1, 1]);
  assert.deepEqual(g.held.rows[0].flags.map((f) => f.badge), ['Short']);
  assert.deepEqual(groupsInWords(g), [
    [ESSAY, '8 sections · 17 pages ready', [
      ['Sample Block 2', '4 sections · 8 pages', byName(0, 1, 2, 4)],
      ['Sample Block 4', '2 sections · 5 pages', byName(10, 11)],
      ['Sample Block 10', '2 sections · 4 pages', byName(20, 21)],
    ]],
    [LAB, '5 sections · 21 pages ready', [
      ['Sample Block 2', '2 sections · 8 pages', byName(5, 6)],
      ['Sample Block 4', '3 sections · 13 pages', byName(4, 12, 13)],
    ]],
  ]);
  // The headings add up to the sum line: the held pages are the unresolved, the assignments' the ready.
  assert.equal(g.held.pages, out.sum.unresolved);
  assert.equal(g.assignments.reduce((n, a) => n + a.pages, 0), out.sum.ready);
  for (const a of g.assignments) {
    assert.equal(a.classes.reduce((n, c) => n + c.pages, 0), a.pages);
    assert.equal(a.classes.reduce((n, c) => n + c.sections, 0), a.sections);
  }
  // Every row is in exactly one place, in the order the rows are drawn.
  assert.deepEqual(g.held.rows.concat(g.assignments.flatMap((a) => a.classes.flatMap((c) => c.rows))), out.rows);
  // A student in two classes: their essay under Block 2 (the only class that printed it them), their lab
  // report under Block 4 (the newest print of it), which the first-roster rule alone would put in Block 2.
  const fifth = out.rows.filter((r) => r.title === nameAt(4));
  assert.deepEqual(fifth.map((r) => [r.group.assignment, r.group.className]), [[ESSAY, 'Sample Block 2'], [LAB, 'Sample Block 4']]);
  assert.deepEqual(fifth.map((r) => r.line.split(' · ')[0]), ['Sample Block 2', 'Sample Block 4'], 'the row says the same class');
  assert.equal(JSON.stringify(mixedYear), mixedBefore, 'nothing written');
});

await check('WO-4.9: the soft length flag compares a section only with others of the same assignment, and says so', () => {
  const out = review.reviewOf(mixedPages, mixedYear);
  const long = out.rows.filter((r) => r.flags.some((f) => f.badge === 'Long'));
  assert.deepEqual(long.map((r) => [r.title, r.group.assignment, r.pages]).sort(), [[nameAt(11), ESSAY, 3], [nameAt(13), LAB, 5]].sort());
  assert.match(long.find((r) => r.group.assignment === ESSAY).flags.find((f) => f.badge === 'Long').text,
    /^Not held: 3 pages, more than the 2 most sections of this assignment have in this scan\./);
  assert.match(long.find((r) => r.group.assignment === LAB).flags.find((f) => f.badge === 'Long').text,
    /^Not held: 5 pages, more than the 4 most sections of this assignment have in this scan\./);
  // Every other lab report is 4 pages, twice an essay, and carries no flag.
  const labs = out.rows.filter((r) => r.group && r.group.assignment === LAB && r.title !== nameAt(13));
  assert.equal(labs.length, 4);
  assert.ok(labs.every((r) => r.pages === 4 && r.flags.length === 0));
});

await check('WO-4.9: the screen draws the groups: Held, each assignment (h3) and each class (h4), each a list item with its own list', () => {
  const out = review.reviewOf(mixedPages, mixedYear);
  paintMixed(out);
  assert.deepEqual(heads('h3'), ['Held· 1 section · 1 page unresolved', ESSAY + '· 8 sections · 17 pages ready', LAB + '· 5 sections · 21 pages ready']);
  assert.deepEqual(heads('h4'), ['Sample Block 2· 4 sections · 8 pages', 'Sample Block 4· 2 sections · 5 pages',
    'Sample Block 10· 2 sections · 4 pages', 'Sample Block 2· 2 sections · 8 pages', 'Sample Block 4· 3 sections · 13 pages']);
  assert.ok(els.reviewList.children.every((k) => k.getAttribute('role') === 'listitem'), 'the top list holds list items only');
  const rowsDrawn = els.reviewList.byClass('review-row');
  assert.equal(rowsDrawn.length, 14, 'every section drawn once');
  assert.deepEqual(rowsDrawn.map((n) => n.byClass('row-name')[0].textContent), out.rows.map((r) => r.title));
  for (const name of els.reviewList.byClass('review-group-name')) assert.equal(name.title, name.textContent, 'the whole name in its title (LIST-04)');
  assert.equal(els.scanSum.textContent, '38 pages ready + 1 unresolved = 39 scanned');
});

await check('WO-4.9: a section excluded, then assigned to a student of another class, leaves its group and lands in the new one', () => {
  const first = review.reviewOf(mixedPages, mixedYear);
  const at = first.split.findIndex((s) => s.code && s.code.studentId === idAt(0));
  const excluded = first.split.map((s, k) => (k === at ? exclude(s) : s));
  const mid = review.reviewOf(mixedPages, mixedYear, excluded);
  const g1 = review.reviewGroups(mid.rows);
  assert.deepEqual([g1.held.sections, g1.held.pages], [2, 3]);
  assert.deepEqual(groupsInWords(g1)[0][2][0].slice(0, 2), ['Sample Block 2', '3 sections · 6 pages']);
  assert.deepEqual(mid.sum, { scanned: 39, ready: 36, unresolved: 3 });
  // Assigned to the 25th student, printed the essay in Block 10 and with no section of their own here.
  const moved = excluded.map((s, k) => (k === at ? assign(s, idAt(24)) : s));
  const after = review.reviewOf(mixedPages, mixedYear, moved);
  const g2 = review.reviewGroups(after.rows);
  assert.deepEqual([g2.held.sections, g2.held.pages], [1, 1]);
  const essay = groupsInWords(g2)[0];
  assert.deepEqual(essay[1], '8 sections · 17 pages ready');
  assert.deepEqual(essay[2].map((c) => [c[0], c[1]]), [['Sample Block 2', '3 sections · 6 pages'],
    ['Sample Block 4', '2 sections · 5 pages'], ['Sample Block 10', '3 sections · 6 pages']]);
  assert.ok(essay[2][2][2].includes(nameAt(24)), 'drawn under Block 10');
  assert.deepEqual(after.sum, { scanned: 39, ready: 38, unresolved: 1 });
  paintMixed(after);
  assert.ok(heads('h4').includes('Sample Block 10· 3 sections · 6 pages'));
});

await check('WO-4.9: a scan of one assignment and one class is drawn as before: no group, no heading, the Long words unchanged', () => {
  const out = review.reviewOf(resultsOf(plan).map((r) => review.pageOf(r)), doc);
  assert.equal(review.reviewGroups(out.rows), null);
  paintMixed(out);
  assert.deepEqual([heads('h3'), heads('h4')], [[], []]);
  assert.ok(els.reviewList.children.every((k) => k.classes.has('review-row')), 'the rows straight in the list');
  const long = out.rows.find((r) => r.flags.some((f) => f.badge === 'Long'));
  assert.ok(!/of this assignment/.test(long.flags.find((f) => f.badge === 'Long').text));
});

await check('WO-4.9: one assignment across two classes is grouped; its Long words stay as before', () => {
  // The essays alone: the stack with every lab report's pages taken out.
  const essays = mixedPlan.filter((p) => p.assignmentId !== mixedYear.assignments[1].id);
  const out = review.reviewOf(resultsOf(essays).map((r) => review.pageOf(r)), mixedYear);
  const g = review.reviewGroups(out.rows);
  assert.deepEqual(groupsInWords(g).map((a) => [a[0], a[2].map((c) => c[0])]), [[ESSAY, ['Sample Block 2', 'Sample Block 4', 'Sample Block 10']]]);
  const long = out.rows.find((r) => r.flags.some((f) => f.badge === 'Long'));
  assert.ok(!/of this assignment/.test(long.flags.find((f) => f.badge === 'Long').text), 'one assignment: the norm needs no naming');
});

await check('WO-4.9: the groups are text, styled from the style book, and file-review.js still sends nothing', () => {
  const css = read('shell/shell.css');
  const base = css.slice(0, css.indexOf('@media (pointer: coarse)'));
  assert.ok(/\.review-class-head \{[^}]*font-size: 10px; font-weight: 700; color: #6b7a8d; letter-spacing: 0\.8px; text-transform: uppercase;/.test(base), 'the class is the section label (TYPE-06)');
  assert.ok(/\.review-group-name \{[^}]*text-overflow: ellipsis/.test(base), 'a heading cut like a name (LIST-04)');
  const phone = css.slice(css.indexOf('@media (max-width: 640px)'));
  assert.ok(/\.review-group-head \{ padding: 8px 14px; \}/.test(phone) && /\.review-class-head \{ padding: 10px 14px 4px; \}/.test(phone));
  const src = code(read('shell/file-review.js'));
  assert.ok(!/fetch\(|google\/|XMLHttpRequest|localStorage/.test(src));
  assert.equal(JSON.stringify(mixedYear), mixedBefore, 'the mixed year unchanged');
});

/* ── which assignment, in a mixed scan (WO-4.15) ───────────────────────────────────────────── */

/* The mixed stack split in the test (the smaller of the two ways the work order allows): the 6th student's
   lab-report cover (page 3) missed outright, so its four pages join the 1st student's essay before it,
   ⚠ Long, as a missed cover does. Split off at page 3, those pages sit at the boundary between the essay
   (before) and the lab report (after, on their own sheets): the neighbour's assignment, which
   assignmentFor() gives, is the essay, and the pages are the lab report's. */
const { assignmentFor, assignmentsIn } = await import('../../app/core/logic/review.js');
const { fileName } = await import('../../app/core/logic/naming.js');
const mixedStore = storeOf(mixedYear);
const ESSAY_ID = mixedYear.assignments[0].id;
const LAB_ID = mixedYear.assignments[1].id;
const labMissedPlan = mixedPlan.map((p, k) => (k === 2 ? { kind: 'lined', studentId: p.studentId, assignmentId: p.assignmentId } : p));
/* The sum line, and that it balances: ready + unresolved = the 39 pages scanned (tally(), WO-4.6). */
function mixedSum() {
  const m = /^(\d+) pages? ready \+ (\d+) unresolved = (\d+) scanned$/.exec(els.scanSum.textContent);
  assert.ok(m, 'a sum line: ' + els.scanSum.textContent);
  assert.equal(Number(m[1]) + Number(m[2]), Number(m[3]), 'the pages add up');
  assert.equal(Number(m[3]), 39);
  return [Number(m[1]), Number(m[2])];
}
/* The students printed an assignment, not filed, with no section of theirs for it in `split`, by name. */
const missingNames = (split, assignmentId) => {
  const here = new Set(split.filter((s) => s.code && s.code.assignmentId === assignmentId).map((s) => s.code.studentId));
  const ids = new Set(mixedYear.portfolios.prints.filter((j) => j.assignmentId === assignmentId).flatMap((j) => j.copies.map((c) => c.studentId)));
  return [...ids].filter((id) => !here.has(id)).map((id) => mixedYear.students.find((s) => s.id === id))
    .map((s) => s.last + ', ' + s.first).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
};
const panelOf = (key) => els.reviewList.byClass('review-row').find((n) => n.all().some((k) => k.getAttribute('data-review-assign-open') === String(key)
  || k.getAttribute('data-review-not-cover') === String(key))).byClass('review-panel')[0];
const pillsOf = (key) => els.reviewList.all().filter((k) => k.getAttribute('data-review-assignment') === String(key));
const picksIn = (panel) => panel.all().filter((k) => k.hasAttribute('data-review-pick'));
function mixedAttributesHoldNoStudent() {
  const values = els.reviewList.all().flatMap((k) => Object.entries(k.attrs).filter(([n]) => n.startsWith('data-')).map(([, v]) => v));
  for (const s of mixedYear.students) for (const v of values) {
    assert.ok(!v.includes(s.id) && !v.includes(s.last), 'a student in an attribute: ' + v);
  }
  assert.ok(!values.some((v) => v.includes(ESSAY_ID) || v.includes(LAB_ID)), 'an assignment id in an attribute');
}

await check('WO-4.15: the mixed fixture split in the test: a lab-report cover missed at the boundary joins the essay before it', async () => {
  assert.deepEqual([mixedPlan[2].kind, mixedPlan[2].assignmentId, mixedPlan[2].studentId], ['cover', LAB_ID, idAt(5)]);
  file.forgetScans();
  requests = 0;
  await file.readScanFile(mixedStore, 'c_mix02', pdfFile('Mixed, cover missed.pdf'), deps(resultsOf(labMissedPlan)));
  const rs = file.paintFile(mixedStore);
  const ada = rowOf(rs, nameAt(0));
  assert.deepEqual([ada.from, ada.to, ada.ready, ada.flags.map((f) => f.badge)], [1, 6, true, ['Long', 'May hold another']]);
  assert.deepEqual(mixedSum(), [38, 1]);
});

await check('WO-4.15: split off at the boundary between the two assignments, a section offers no assignment until one is chosen, then the chosen one\'s missing students; the row then carries it; tally() balances after each step', async () => {
  /* Split… at page 3, where the missed lab-report cover sits. */
  file.toggleSplit(mixedStore, 1);
  file.splitHere(mixedStore, 3);
  let rs = file.paintFile(mixedStore);
  const off = rs.find((r) => r.from === 3);
  assert.deepEqual([off.title, off.to, off.ready, off.line], ['Pages split off, not assigned yet', 6, false, 'Pages 3–6 · 4 pages · 3 blank pages, kept']);
  assert.deepEqual(mixedSum(), [34, 5]);
  const split = file.scanFor(mixedStore).split;
  assert.deepEqual(assignmentsIn(split), [ESSAY_ID, LAB_ID], 'codes read for two assignments: a mixed scan');
  assert.equal(assignmentFor(split, 1), ESSAY_ID, 'the neighbour\'s guess is the essay, which these pages are not');

  /* Assign…: which assignment first, none chosen; no student, no search. */
  file.toggleAssign(mixedStore, 3);
  let panel = panelOf(3);
  assert.ok(panel, 'the panel is open');
  assert.ok(panel.textContent.startsWith('This scan holds more than one assignment. Which one are pages 3–6 for?'));
  const group = panel.byClass('review-assignments')[0];
  assert.deepEqual([group.getAttribute('role'), group.getAttribute('aria-label')], ['group', 'Which assignment, pages 3–6']);
  let pills = pillsOf(3);
  assert.deepEqual(pills.map((p) => p.textContent), [ESSAY, LAB], 'the scan\'s assignments, in page order');
  assert.ok(pills.every((p) => p.tagName === 'button' && p.type === 'button' && p.classes.has('pill') && !p.classes.has('active')
    && p.getAttribute('aria-pressed') === 'false'), 'none chosen');
  assert.ok(pills.every((p) => p.title === p.textContent), 'the whole title in its title (LIST-04)');
  assert.equal(document.activeElement, pills[0], 'focus on the first choice');
  assert.equal(picksIn(panel).length, 0, 'no student offered before an assignment is chosen');
  assert.ok(!els.reviewList.all().some((k) => k.id === 'reviewSearch'), 'no search either');
  assert.ok(!/filed under/.test(panel.textContent));
  assert.ok(panel.textContent.includes('Choose the assignment first.'));
  const none = review.assignChoices(split, 1, mixedYear, '', file.scanFor(mixedStore).expected.assignmentId, null);
  assert.deepEqual([none.ask, none.assignmentId, none.missing, none.found.list], [true, null, [], []], 'not even the expected assignment is assumed');
  assert.deepEqual(none.options.map((o) => [o.title, o.inScan]), [[ESSAY, true], [LAB, true]]);
  /* A stale tap on a student's button does nothing: there is none to pick. */
  assert.equal(file.pickStudent(mixedStore, 3, '0'), null);
  assert.deepEqual(mixedSum(), [34, 5]);
  mixedAttributesHoldNoStudent();

  /* The lab report chosen: said by title, and its missing students listed. */
  const c = file.chooseAssignment(mixedStore, 3, pills[1].getAttribute('data-review-assignment-choice'));
  assert.equal(c.assignmentId, LAB_ID);
  pills = pillsOf(3);
  assert.deepEqual(pills.map((p) => [p.getAttribute('aria-pressed'), p.classes.has('active')]), [['false', false], ['true', true]]);
  assert.equal(document.activeElement, pills[1], 'focus stays on the pill pressed');
  panel = panelOf(3);
  assert.ok(panel.byClass('review-filed-under')[0].textContent === 'These pages will be filed under ' + LAB + '.', 'said by title before a student is picked');
  assert.ok(panel.textContent.includes('Whose is it? Printed ' + LAB + ', with no section in this scan:'));
  const names = picksIn(panel).map((k) => k.byClass('review-choice-name')[0].textContent);
  assert.deepEqual(names, missingNames(split, LAB_ID), 'the lab report\'s missing students');
  assert.notDeepEqual(names, missingNames(split, ESSAY_ID), 'not the essay\'s');
  assert.ok(names.includes(nameAt(5)) && !names.includes(nameAt(24)), 'Finn (printed it, no section) in; Yara (Block 10, never printed it) out');
  await wait(50);   // live-region.js's 30 ms timers
  assert.match(els.srLive.textContent || '', /Pages 3–6 will be filed under Unit 5: Sample lab report\. \d+ students printed it/);
  assert.deepEqual(mixedSum(), [34, 5], 'choosing changes no section');
  mixedAttributesHoldNoStudent();

  /* The search, opened after the choice, is under the lab report too: a student's line is the class that
     printed them the lab report. Esme printed it last in Block 4. */
  const input = els.reviewList.all().find((k) => k.id === 'reviewSearch');
  assert.ok(input, 'the search is drawn once an assignment is chosen');
  input.value = 'esme';
  file.typeReviewSearch(mixedStore, input);
  const found = els.reviewList.all().find((k) => k.id === 'reviewFound');
  assert.deepEqual(found.all().filter((k) => k.hasAttribute('data-review-pick')).map((k) => k.byClass('review-choice-line')[0].textContent),
    ['Sample Block 4 · ' + idAt(4)]);

  /* Finn picked: assign() is handed the lab report. */
  const k = names.indexOf(nameAt(5));
  file.pickStudent(mixedStore, 3, String(k));
  rs = file.paintFile(mixedStore);
  const finn = rs.find((r) => r.from === 3);
  assert.equal(finn.title, nameAt(5));
  assert.equal(finn.line, 'Sample Block 2 · ' + LAB + ' · Pages 3–6 · 4 pages · 3 blank pages, kept · assigned by you');
  assert.equal(finn.file, fileName(mixedYear.students[5], { title: LAB }, ''));
  assert.match(finn.file, /^Unit 5 - Sample lab report - /);
  assert.deepEqual([finn.ready, finn.flags], [true, []]);
  assert.deepEqual(finn.group, { assignmentId: LAB_ID, assignment: LAB, className: 'Sample Block 2' });
  assert.deepEqual(file.scanFor(mixedStore).split.find((s) => s.from === 3).code, { studentId: idAt(5), assignmentId: LAB_ID });
  assert.deepEqual(mixedSum(), [38, 1], 'as the clean mixed scan: only the short essay held');
  assert.equal(JSON.stringify(mixedYear), mixedBefore, 'nothing written');
  assert.equal(requests, 0, 'nothing sent');
});

await check('WO-4.15: a choice belongs to its section: excluded and Assign… again, it asks again; another year assignment can be chosen', async () => {
  file.forgetScans();
  await file.readScanFile(mixedStore, 'c_mix02', pdfFile('Mixed, cover missed.pdf'), deps(resultsOf(labMissedPlan)));
  file.toggleSplit(mixedStore, 1);
  file.splitHere(mixedStore, 3);
  file.toggleAssign(mixedStore, 3);
  file.chooseAssignment(mixedStore, 3, '0');
  assert.equal(file.scanFor(mixedStore).chosen.get(3), ESSAY_ID);
  file.excludeSection(mixedStore, 3);
  assert.equal(file.scanFor(mixedStore).chosen.has(3), false, 'forgotten with the change');
  file.toggleAssign(mixedStore, 3);
  assert.ok(pillsOf(3).every((p) => p.getAttribute('aria-pressed') === 'false'), 'asked again, none chosen');
  assert.equal(picksIn(panelOf(3)).length, 0);
  assert.equal(file.chooseAssignment(mixedStore, 3, '7'), null, 'no such choice');
  assert.equal(file.chooseAssignment(mixedStore, 9999, '0'), null, 'no such section');
  mixedSum();
  /* With a third assignment in the year, it is offered after the scan's own, under "Others this year:". */
  const three = JSON.parse(mixedBefore);
  three.assignments.push({ id: 'a_mixother', title: 'Unit 6: Sample poem' });
  const c = review.assignChoices(file.scanFor(mixedStore).split, 1, three, '', null, 'a_mixother');
  assert.deepEqual(c.options.map((o) => [o.title, o.inScan]), [[ESSAY, true], [LAB, true], ['Unit 6: Sample poem', false]]);
  assert.deepEqual([c.assignmentId, c.title, c.missing], ['a_mixother', 'Unit 6: Sample poem', []], 'chosen, though nobody printed it');
  review.paintReview(MIXED_IDS, review.reviewOf(mixedPages, three, file.scanFor(mixedStore).split).rows.filter((r) => r.from === 3),
    { scanned: 39, pagesReady: 0, pagesUnresolved: 0, ready: 0, held: 1, blanks: 0 }, new Set(), new Map(),
    { open: { key: 3, mode: 'assign' }, query: '', crops: new Map(), panels: new Map([[3, c]]) });
  const group = els.reviewList.byClass('review-assignments')[0];
  assert.deepEqual(group.children.map((k) => k.textContent), [ESSAY, LAB, 'Others this year:', 'Unit 6: Sample poem']);
  assert.ok(els.reviewList.textContent.includes('These pages will be filed under Unit 6: Sample poem.'));
});

await check('WO-4.15: a cover seen but not read at the boundary asks too: no student and no Someone else… until an assignment is chosen; Not a cover stays', async () => {
  file.forgetScans();
  const seenMixed = resultsOf(mixedPlan).map((r) => (r.page === 3 ? { ...r, text: null, path: 'seen' } : r));
  await file.readScanFile(mixedStore, 'c_mix02', pdfFile('Mixed, cover seen.pdf'), {
    ...deps(seenMixed),
    cropNameBlocks: async (libs, bytes, pages, canvas, onCrop) => { for (const page of pages) onCrop({ page, canvas: { width: 1120, height: 302 } }); return pages.length; },
    makeCrop: (source) => { const cv = new FakeElement('canvas'); cv.className = 'review-crop-img'; cv.source = source; return cv; },
  });
  file.paintFile(mixedStore);
  let panel = panelOf(3);
  assert.ok(panel.byClass('review-crop-img')[0], 'the name block, as before');
  assert.equal(pillsOf(3).length, 2);
  assert.equal(picksIn(panel).length, 0);
  const has = (attr) => panelOf(3).all().some((k) => k.hasAttribute(attr));
  assert.deepEqual([has('data-review-assign-open'), has('data-review-not-cover')], [false, true]);
  mixedSum();
  file.chooseAssignment(mixedStore, 3, '1');
  panel = panelOf(3);
  assert.deepEqual(picksIn(panel).map((k) => k.byClass('review-choice-name')[0].textContent), missingNames(file.scanFor(mixedStore).split || review.splitScan(file.scanFor(mixedStore).pages), LAB_ID));
  assert.deepEqual([has('data-review-assign-open'), has('data-review-not-cover')], [true, true], 'Someone else… once chosen');
  const k = picksIn(panel).findIndex((b) => b.byClass('review-choice-name')[0].textContent === nameAt(5));
  file.pickStudent(mixedStore, 3, String(k));
  const finn = file.paintFile(mixedStore).find((r) => r.from === 3);
  assert.deepEqual([finn.title, finn.ready, finn.group.assignment], [nameAt(5), true, LAB]);
  assert.deepEqual(mixedSum(), [38, 1]);
});

await check('WO-4.15: a section with its own code keeps its code\'s assignment in a mixed scan: no question asked', async () => {
  file.forgetScans();
  await file.readScanFile(mixedStore, 'c_mix02', pdfFile('Mixed.pdf'), deps(resultsOf(mixedPlan)));
  const rs = file.paintFile(mixedStore);
  /* The short essay, held with its own code. */
  const wren = rowOf(rs, nameAt(22));
  file.toggleAssign(mixedStore, wren.key);
  assert.equal(pillsOf(wren.key).length, 0);
  assert.ok(panelOf(wren.key).textContent.startsWith('Whose is it? Printed ' + ESSAY + ', with no section in this scan:'));
  /* An excluded lab report, Assign… again: the lab report's students. */
  const nell = rowOf(rs, nameAt(13));
  file.excludeSection(mixedStore, nell.key);
  file.toggleAssign(mixedStore, nell.key);
  assert.equal(pillsOf(nell.key).length, 0);
  const split = file.scanFor(mixedStore).split;
  const i = split.findIndex((s) => s.from === nell.key);
  const c = review.assignChoices(split, i, mixedYear, '', null, ESSAY_ID);
  assert.deepEqual([c.ask, c.options, c.assignmentId], [false, [], LAB_ID], 'a choice handed in is not read for a coded section');
  assert.ok(panelOf(nell.key).textContent.startsWith('Whose is it? Printed ' + LAB));
  mixedSum();
});

await check('WO-4.15: a one-assignment scan\'s panel is as before: no question, the neighbour\'s assignment, the same words and buttons', async () => {
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', pdfFile('Missed.pdf'), deps(resultsOf(missedPlan)));
  file.toggleSplit(store, missedAt - 2);
  file.splitHere(store, missedAt);
  file.toggleAssign(store, missedAt);
  const split = file.scanFor(store).split;
  const i = split.findIndex((s) => s.from === missedAt);
  assert.deepEqual(assignmentsIn(split), ['a_review30']);
  const c = review.assignChoices(split, i, doc, '', 'a_review30', 'a_review30');
  assert.deepEqual([c.ask, c.options, c.assignmentId, c.title], [false, [], 'a_review30', 'Unit 3/4: Sample essay']);
  const panel = panelOf(missedAt);
  assert.equal(panel.byClass('review-assignments').length + panel.byClass('review-filed-under').length, 0, 'no pill, no filed-under line');
  assert.equal(panel.children[0].textContent, 'Whose is it? Printed Unit 3/4: Sample essay, with no section in this scan:');
  assert.equal(picksIn(panel).length, 3);
  assert.equal(document.activeElement && document.activeElement.id, 'reviewSearch', 'focus in the search, as before');
});

/* ── WO-4.16: Confirm all ready leaves the ⚠ Long sections ─────────────────────────────────── */

const toggleOf = (key) => els.reviewList.querySelectorAll('[data-review-confirm]').find((b) => b.getAttribute('data-review-confirm') === String(key));
const spoken = async () => { await wait(60); return els.srLive.textContent; };
const LEFT1 = '1 ⚠ Long section is left for you: look at its pages, then confirm it.';
const LEFT2 = '2 ⚠ Long sections are left for you: look at their pages, then confirm each one.';
const openPlan = async (p, name = 'Long.pdf') => { file.forgetScans(); await file.readScanFile(store, 'c_review30', pdfFile(name), deps(resultsOf(p))); return file.paintFile(store); };
/* The pages of the students at these places in the print, whole; `lost` one's cover not read at all. */
const stackOf = (who, lost = -1) => who.flatMap((i) => plan.filter((p) => p.studentId === order[i])).map((p) => (p.kind === 'cover' && p.studentId === order[lost] ? { kind: 'lined', studentId: p.studentId } : p));

await check('WO-4.16: a missed cover\'s pages, joined to the section before, are not ticked by Confirm all ready; the line and the announcement say how many are left, and never that all are; its own Confirm ticks it, the sum the same', async () => {
  const rs = await openPlan(missedPlan);
  const swallowed = rowOf(rs, nameOf(order[MISSED - 1]));
  const lined = rowOf(rs, nameOf(order[LONG]));
  assert.deepEqual([swallowed.long, swallowed.ready, swallowed.pages, lined.long], [true, true, 4, true]);
  assert.equal(rs.filter((r) => r.ready && !r.long).length, 25);
  assert.ok(els.reviewStatus.textContent.endsWith('27 sections are ready; 0 of 27 confirmed. ' + LEFT2), els.reviewStatus.textContent);
  assert.ok(swallowed.flags[0].text.endsWith('look at the pages before you confirm. Confirm all ready leaves this one out.'));
  const sum = els.scanSum.textContent;
  assert.equal(sum, '57 pages ready + 3 unresolved = 60 scanned');

  assert.equal(file.confirmAllReady(store), 25);
  assert.deepEqual([toggleOf(swallowed.key).getAttribute('aria-pressed'), toggleOf(lined.key).getAttribute('aria-pressed')], ['false', 'false']);
  assert.ok(!scanConfirmed().has(swallowed.key) && !scanConfirmed().has(lined.key));
  assert.ok(els.reviewStatus.textContent.endsWith('25 of 27 confirmed. ' + LEFT2), els.reviewStatus.textContent);
  assert.equal(await spoken(), '25 of 27 ready sections confirmed. ' + LEFT2);
  assert.equal(els.reviewConfirmAll.disabled, true, 'nothing more it would tick');
  assert.equal(document.activeElement, els.reviewStatus);

  assert.equal(file.toggleConfirm(store, swallowed.key), true, 'one tap');
  assert.equal(els.scanSum.textContent, sum);
  assert.ok(rowOf(file.paintFile(store), swallowed.title).ready);
  assert.ok(els.reviewStatus.textContent.endsWith('26 of 27 confirmed. ' + LEFT1), els.reviewStatus.textContent);
  file.toggleConfirm(store, lined.key);
  assert.ok(els.reviewStatus.textContent.endsWith('27 sections are ready; 27 of 27 confirmed.'), els.reviewStatus.textContent);
  assert.equal(els.reviewConfirmAll.disabled, true);
  assert.equal(els.scanSum.textContent, sum);
});

await check('WO-4.16: a long one confirmed by hand first is left as it is, and is not counted as left', async () => {
  const rs = await openPlan(missedPlan);
  const swallowed = rowOf(rs, nameOf(order[MISSED - 1]));
  file.toggleConfirm(store, swallowed.key);
  assert.equal(els.reviewConfirmAll.disabled, false);
  file.confirmAllReady(store);
  assert.ok(scanConfirmed().has(swallowed.key));
  assert.equal(await spoken(), '26 of 27 ready sections confirmed. ' + LEFT1);
  /* Both by hand, then the sweep: all of them are, and it says so. */
  await openPlan(missedPlan);
  for (const r of rs.filter((x) => x.ready && x.long)) file.toggleConfirm(store, r.key);
  file.confirmAllReady(store);
  assert.equal(await spoken(), 'All 27 ready sections confirmed.');
});

await check('WO-4.16: split and assigned, the sections no longer long are swept as usual', async () => {
  const rs = await openPlan(missedPlan);
  const swallowed = rowOf(rs, nameOf(order[MISSED - 1]));
  file.confirmAllReady(store);
  file.toggleSplit(store, swallowed.key);
  file.splitHere(store, missedAt);
  assert.equal(els.reviewConfirmAll.disabled, false, 'the first part is no longer long, so there is one to tick again');
  file.toggleAssign(store, missedAt);
  const picks = els.reviewList.all().filter((k) => k.getAttribute('data-review-pick') === String(missedAt));
  file.pickStudent(store, missedAt, picks.find((b) => b.byClass('review-choice-name')[0].textContent === nameOf(order[MISSED])).getAttribute('data-review-choice'));
  assert.equal(file.confirmAllReady(store), 27);
  assert.ok(scanConfirmed().has(swallowed.key) && scanConfirmed().has(missedAt));
  assert.ok(els.reviewStatus.textContent.endsWith('27 of 28 confirmed. ' + LEFT1), els.reviewStatus.textContent);
});

await check('WO-4.16: with no ⚠ Long section, every word is as it was', async () => {
  await openPlan(plan.filter((p) => p.kind !== 'lined'));
  const held = '2 sections are held, first below: each says why. 28 sections are ready; ';
  assert.equal(els.reviewStatus.textContent, held + '0 of 28 confirmed.');
  assert.equal(file.confirmAllReady(store), 28);
  assert.equal(els.reviewStatus.textContent, held + '28 of 28 confirmed.');
  assert.equal(await spoken(), 'All 28 ready sections confirmed.');
  assert.equal(els.reviewConfirmAll.disabled, true);
  assert.ok(!/Long|leaves this one out/.test(els.reviewList.textContent));
});

await check('WO-4.16: a section swept before the others gave it a norm, then turned long, is no longer confirmed, and that is said; one ticked by hand stays', async () => {
  /* Three papers, the 3rd one's cover missed, and a 4th whose code is broken: two coded sections, so no norm yet. */
  const four = [...stackOf([1, 2, 3], 3), ...stackOf([UNREADABLE])];
  for (const byHand of [false, true]) {
    let rs = await openPlan(four);
    const joined = rowOf(rs, nameOf(order[2]));
    assert.deepEqual([joined.pages, joined.long, joined.ready], [4, false, true]);
    if (byHand) file.toggleConfirm(store, joined.key);
    assert.equal(file.confirmAllReady(store), 2);
    assert.ok(scanConfirmed().has(joined.key));
    /* The broken one assigned: a third section, so a norm of 2, and the joined one is long. */
    const broken = rs.find((r) => !r.ready).key;
    file.toggleAssign(store, broken);
    const picks = els.reviewList.all().filter((k) => k.getAttribute('data-review-pick') === String(broken));
    file.pickStudent(store, broken, picks.find((b) => b.byClass('review-choice-name')[0].textContent === nameOf(order[UNREADABLE])).getAttribute('data-review-choice'));
    const said = await spoken();
    rs = file.paintFile(store);
    assert.equal(rowOf(rs, joined.title).long, true);
    assert.equal(scanConfirmed().has(joined.key), byHand);
    assert.equal(said.includes('1 section confirmed by Confirm all ready is ⚠ Long now, so it is no longer confirmed. ' + LEFT1), !byHand, said);
    file.confirmAllReady(store);
    assert.equal(scanConfirmed().has(joined.key), byHand, 'and the sweep does not take it back');
  }
  /* An exclusion can do it too: 2, 2, 3, 3 pages have a norm of 3; without one of the 3s it is 2. */
  const lined = { kind: 'lined', studentId: order[2] };
  let rs = await openPlan([...stackOf([1]), ...stackOf([2]), lined, ...stackOf([3]), ...stackOf([4]), { ...lined, studentId: order[4] }]);
  assert.equal(file.confirmAllReady(store), 4);
  file.excludeSection(store, rowOf(rs, nameOf(order[2])).key);
  rs = file.paintFile(store);
  assert.ok(rowOf(rs, nameOf(order[4])).long && !scanConfirmed().has(rowOf(rs, nameOf(order[4])).key));
  assert.equal(scanConfirmed().size, 2);
});

await check('WO-4.16: only ⚠ Long ones ready: the button is off from the start and the line says why; one held is not "left for you"', async () => {
  const noFolders = JSON.parse(before);
  const rs = await openPlan(missedPlan);
  const swallowed = rowOf(rs, nameOf(order[MISSED - 1]));
  for (const s of noFolders.students) if (s.id !== order[MISSED - 1]) delete s.folderId;
  file.paintFile(storeOf(noFolders));
  assert.equal(els.reviewConfirmAll.disabled, true);
  assert.ok(els.reviewStatus.textContent.endsWith('1 section is ready; 0 of 1 confirmed. ' + LEFT1), 'the other long one is held: ' + els.reviewStatus.textContent);
  file.toggleConfirm(storeOf(noFolders), swallowed.key);
  assert.ok(els.reviewStatus.textContent.endsWith('1 of 1 confirmed.'));
});

await check('WO-4.15: the pills are the style book\'s, value for value, 44px on touch, in the grouped selector; the hook is wired', () => {
  const css = read('shell/shell.css');
  const base = css.slice(0, css.indexOf('@media (pointer: coarse)'));
  assert.ok(/\.pill \{\s*padding: 5px 12px; border-radius: 20px; font-size: 11px; font-weight: 600;\s*border: 1\.5px solid #e0e4ea; background: #fff; color: #6b7a8d;/.test(base));
  assert.ok(/\.pill\.active \{ background: #1a6b3a; border-color: #1a6b3a; color: #fff; \}/.test(base), 'the solid on-state (TOGGLE-01)');
  const grouped = css.slice(css.indexOf('/* BTN-06 / TOUCH-03'), css.indexOf('/* ── HEADER'));
  assert.ok(grouped.includes('.pill'), 'in the grouped selector (BTN-06)');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.ok(/\.pill \{ padding: 10px 16px; font-size: 12px; min-height: 44px; \}/.test(coarse), '44px on touch');
  const shell = code(read('shell/shell.js'));
  assert.ok(shell.includes("'[data-review-assignment]'") && shell.includes("'data-review-assignment-choice'") && /chooseAssignment\(/.test(shell));
  const edit = code(read('shell/edit-strip.js'));
  assert.ok(!/review-assignment/.test(edit), 'not a write');
});

await wait(50);   // live-region.js's 30 ms timers
if (failures) { console.log(`\n${failures} failed`); process.exitCode = 1; }

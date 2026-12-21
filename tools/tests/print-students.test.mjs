/* The students (WO-3.11), the Print screen's fourth step, held without a browser:
   app/shell/print-students.js (the list, the copies, the counts and the no-folder question) and
   app/shell/print.js (where the screen calls it), on a stand-in page and a store with no update().

     - THE LIST: every student on the class's CURRENT roster, in roster order, ticked by default; a dropped
       student (on no roster, or off this class's) is not listed; a roster id with no record is not; an id
       listed twice is listed once.
     - THE COPIES, in buildClassPdf()'s own form ([{ id, first, last }]): unticking removes the student's
       copy; +1 puts a second, identical copy straight after the first; handed to buildClassPdf() as it is,
       the class PDF has one copy per entry, in that order, and the +1's two copies are the same bytes.
     - THE COUNT: cover sheets, and pages with and without the blank after an odd-page prompt's copy,
       equal to what buildClassPdf() makes.
     - THE QUESTION: with a ticked student missing a folder, the callout appears with its three answers,
       and each does what it says: Print anyway keeps them (and studentsForPrint() is ok), Leave them out
       unticks them, Set up their folder(s)… is the Roster's folder dialog button (data-folder-one for one,
       data-folders-setup for more), and a folder saved closes the question with the student still ticked.
     - NOTHING IS WRITTEN: the store here has no update(); the year is unchanged.

   Every name and id here is made up (CLAUDE.md: no student data in the repo).

   Run:  node tools/tests/print-students.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVendored } from './lib/vendored.mjs';
import { buildClassPdf } from '../../app/core/pdf/class-pdf.js';
import { stampCopy } from '../../app/core/pdf/stamp.js';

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
    this.disabled = false; this.children = []; this.attrs = {};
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
  /* Only '[attr]', the one form print-students.js asks. */
  querySelectorAll(sel) {
    const m = /^\[([\w-]+)\]$/.exec(sel);
    if (!m) throw new Error('the stand-in reads [attr] only: ' + sel);
    return this.all().filter((k) => k.hasAttribute(m[1]));
  }
}

const IDS = ['printDocName', 'printDocSub', 'printDocBtn', 'printDocNote', 'printTabStep', 'printTabStatus',
  'printTabList', 'printTabNote', 'printStudentsStep', 'printStudentsStatus', 'printStudentsCounts',
  'printStudentsPages', 'printStudentsList', 'printStudentsAsk', 'srLive'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
els.printStudentsAsk.classList.add('hidden');

globalThis.location = { hostname: 'localhost' };
globalThis.window = {};
globalThis.document = {
  activeElement: null,
  body: new FakeElement('body'),
  getElementById: (id) => els[id] || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true, writable: true });
/* setTimeout is left as Node's own: pdf-lib yields on it while building the class PDF, and live-region.js's
   30 ms timer is short and harmless. */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const students = await import('../../app/shell/print-students.js');
const print = await import('../../app/shell/print.js');
const exportMod = await import('../../app/shell/print-export.js');

/* ── a fictional year ─────────────────────────────────────────────────────────────────────── */

/*
  Block B's roster, in its own order (not by name): Zed, Ana, Kofi, a roster id with no record, Ana
  again, Mia. Kofi and Mia have no folder. Dropped is on no roster; Leto is in Block C only.
*/
function makeYear() {
  return {
    docId: 'yd_test01', year: '2026-27', rev: 7,
    classes: [
      { id: 'c_b', name: 'Block B', roster: ['ZED111', 'ANA222', 'KOF333', 'GHOST9', 'ANA222', 'MIA444'] },
      { id: 'c_c', name: 'Block C', roster: ['LET555'] },
      { id: 'c_x', name: 'Old class', archived: true, roster: ['ZED111'] },
    ],
    students: [
      { id: 'ANA222', first: 'Ana', last: 'Fictional', folderId: 'f-ana' },
      { id: 'ZED111', first: 'Zed', last: 'Sample', folderId: 'f-zed' },
      { id: 'KOF333', first: 'Kofi', last: 'Madeup' },
      { id: 'MIA444', first: 'Mia', last: 'Notreal', folderId: '' },
      { id: 'DRP666', first: 'Dropped', last: 'Student' },
      { id: 'LET555', first: 'Leto', last: 'Otherclass' },
    ],
  };
}

/* A store with getDoc() and NO update(), so a write on this path would throw. */
function makeStore(doc) { return { getDoc: () => doc }; }

const KEY = (doc, classId) => doc.docId + '\n' + classId;
let keyN = 0;
const freshKey = () => 'test-key-' + (++keyN);

/* ── 1. the list ──────────────────────────────────────────────────────────────────────────── */

await check('every current student is listed, ticked, in roster order; dropped, off-roster, record-less and repeated ids are not', () => {
  const doc = makeYear();
  const step = students.studentsFor(freshKey(), doc, 'c_b');
  assert.deepEqual(step.rows.map((r) => r.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444'], 'roster order, Ana once, no GHOST9');
  assert.ok(step.rows.every((r) => r.ticked), 'all ticked by default');
  assert.ok(!step.rows.some((r) => r.id === 'DRP666' || r.id === 'LET555'), 'the dropped student and Block C\'s are not listed');
  assert.deepEqual(step.copies, [
    { id: 'ZED111', first: 'Zed', last: 'Sample' },
    { id: 'ANA222', first: 'Ana', last: 'Fictional' },
    { id: 'KOF333', first: 'Kofi', last: 'Madeup' },
    { id: 'MIA444', first: 'Mia', last: 'Notreal' },
  ]);
  assert.equal(step.total, 4); assert.equal(step.students, 4); assert.equal(step.sheets, 4);
  assert.deepEqual(step.rows.map((r) => r.name), ['Sample, Zed', 'Fictional, Ana', 'Madeup, Kofi', 'Notreal, Mia']);
});

await check('"no folder" is folderGaps()\'s answer, not a second rule (absent and empty folderId both count)', async () => {
  const { folderGaps } = await import('../../app/shell/folder-gaps.js');
  const doc = makeYear();
  const step = students.studentsFor(freshKey(), doc, 'c_b');
  assert.deepEqual(step.rows.filter((r) => r.noFolder).map((r) => r.id), folderGaps(doc, 'c_b').map((s) => s.id));
  assert.deepEqual(step.rows.filter((r) => r.noFolder).map((r) => r.id), ['KOF333', 'MIA444']);
});

await check('unticking a student removes their copy; ticking them again puts it back in roster order', () => {
  const doc = makeYear();
  const key = freshKey();
  const row = students.toggleStudent(key, doc, 'c_b', 'ANA222');
  assert.equal(row.ticked, false);
  let step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.copies.map((c) => c.id), ['ZED111', 'KOF333', 'MIA444']);
  assert.equal(step.students, 3); assert.equal(step.total, 4);
  students.toggleStudent(key, doc, 'c_b', 'ANA222');
  step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.copies.map((c) => c.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444']);
  assert.equal(students.toggleStudent(key, doc, 'c_b', 'DRP666'), null, 'a dropped student cannot be ticked by id');
});

await check('+1 adds a second, identical copy straight after the first; again takes it away; unticking drops it', () => {
  const doc = makeYear();
  const key = freshKey();
  students.toggleExtra(key, doc, 'c_b', 'ANA222');
  let step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.copies.map((c) => c.id), ['ZED111', 'ANA222', 'ANA222', 'KOF333', 'MIA444']);
  assert.deepEqual(step.copies[1], step.copies[2], 'the two copies are the same student, field for field');
  assert.notEqual(step.copies[1], step.copies[2], 'two objects, so a caller changing one cannot change the other');
  assert.equal(step.sheets, 5); assert.equal(step.students, 4);
  students.toggleExtra(key, doc, 'c_b', 'ANA222');
  assert.deepEqual(students.studentsFor(key, doc, 'c_b').copies.map((c) => c.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444']);
  students.toggleExtra(key, doc, 'c_b', 'ZED111');
  students.toggleStudent(key, doc, 'c_b', 'ZED111');
  students.toggleStudent(key, doc, 'c_b', 'ZED111');
  step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.copies.map((c) => c.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444'], 'unticked lost the +1');
  students.toggleStudent(key, doc, 'c_b', 'ZED111');
  assert.equal(students.toggleExtra(key, doc, 'c_b', 'ZED111'), null, 'no +1 for a student not ticked');
});

/* ── 2. the copies, through the class PDF ─────────────────────────────────────────────────── */

const libs = loadVendored();
const { PDFDocument, StandardFonts } = libs.PDFLib;
async function makePrompt(n) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < n; i++) doc.addPage([612, 792]).drawText(`Prompt page ${i + 1}`, { x: 72, y: 600, size: 16, font });
  return doc.save();
}

await check('the copies go to buildClassPdf() as they are: one copy per entry, in order, the +1 next to the first and the same bytes', async () => {
  const doc = makeYear();
  const key = freshKey();
  students.toggleStudent(key, doc, 'c_b', 'ZED111');
  students.toggleExtra(key, doc, 'c_b', 'KOF333');
  students.answerQuestion(key, doc, 'c_b', 'anyway');
  const out = students.studentsForPrint(key, doc, 'c_b', 3);
  assert.equal(out.ok, true);
  const prompt = await makePrompt(3);
  const r = await buildClassPdf(libs, prompt, out.copies, 'Block B', 'a_test0001');
  assert.equal(r.ok, true);
  assert.deepEqual(r.expected.map((e) => e.studentId), ['ANA222', 'KOF333', 'KOF333', 'MIA444']);
  const pdf = await PDFDocument.load(r.bytes, { updateMetadata: false });
  assert.equal(pdf.getPageCount(), out.pages, 'the step\'s page count is the class PDF\'s');
  assert.equal(out.pages, 16, '4 copies of 3 pages and a blank');
  assert.equal(r.padded, out.padded);
  const a = await stampCopy(libs, prompt, { student: out.copies[1], label: 'Block B', assignmentId: 'a_test0001' });
  const b = await stampCopy(libs, prompt, { student: out.copies[2], label: 'Block B', assignmentId: 'a_test0001' });
  assert.ok(a.ok && b.ok && Buffer.compare(Buffer.from(a.bytes), Buffer.from(b.bytes)) === 0, 'the +1 is byte-identical');
});

await check('the count: cover sheets, and pages with the blank after an odd-page copy and without one after an even', async () => {
  assert.deepEqual(students.pageCount(5, 3), { perCopy: 4, total: 20, padded: true });
  assert.deepEqual(students.pageCount(5, 2), { perCopy: 2, total: 10, padded: false });
  assert.deepEqual(students.pageCount(5, 1), { perCopy: 2, total: 10, padded: true });
  assert.equal(students.pageCount(5, null), null, 'before the export there is no page count');
  const doc = makeYear();
  const key = freshKey();
  students.answerQuestion(key, doc, 'c_b', 'anyway');
  const even = students.studentsForPrint(key, doc, 'c_b', 2);
  const r = await buildClassPdf(libs, await makePrompt(2), even.copies, 'Block B', 'a_test0001');
  const pdf = await PDFDocument.load(r.bytes, { updateMetadata: false });
  assert.equal(even.pages, 8); assert.equal(pdf.getPageCount(), 8); assert.equal(even.padded, false);
  const step = students.studentsFor(key, doc, 'c_b');
  assert.match(students.pagesWords(step, 3), /^Each cover sheet is 3 pages, and a blank page follows it/);
  assert.equal(students.pagesWords(step, 2), 'Each cover sheet is 2 pages.');
  assert.match(students.pagesWords(step, null), /once the tab is made into a PDF/);
});

/* ── 3. the question ──────────────────────────────────────────────────────────────────────── */

await check('a ticked student with no folder opens the question, and printing waits on it (never a block: one tap answers)', () => {
  const doc = makeYear();
  const key = freshKey();
  const step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.ask.map((r) => r.id), ['KOF333', 'MIA444']);
  assert.deepEqual(students.studentsForPrint(key, doc, 'c_b', 2), { ok: false, reason: 'folder_question', ask: ['KOF333', 'MIA444'] });
  students.toggleStudent(key, doc, 'c_b', 'KOF333');
  students.toggleStudent(key, doc, 'c_b', 'MIA444');
  assert.deepEqual(students.studentsFor(key, doc, 'c_b').ask, [], 'unticked, they are not asked about');
  assert.equal(students.studentsForPrint(key, doc, 'c_b', 2).ok, true);
});

await check('Print anyway: they stay ticked, are printed, and are not asked about again', () => {
  const doc = makeYear();
  const key = freshKey();
  const answered = students.answerQuestion(key, doc, 'c_b', 'anyway');
  assert.deepEqual(answered.map((r) => r.id), ['KOF333', 'MIA444']);
  const out = students.studentsForPrint(key, doc, 'c_b', 2);
  assert.equal(out.ok, true);
  assert.deepEqual(out.copies.map((c) => c.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444']);
  assert.deepEqual(out.printedAnyway, ['KOF333', 'MIA444']);
  assert.match(students.studentLineWords(students.studentsFor(key, doc, 'c_b').rows[2]), /printing anyway/);
});

await check('Leave them out: they are unticked, their copies gone, and the rest print', () => {
  const doc = makeYear();
  const key = freshKey();
  students.toggleExtra(key, doc, 'c_b', 'MIA444');
  students.answerQuestion(key, doc, 'c_b', 'leave');
  const step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.rows.filter((r) => !r.ticked).map((r) => r.id), ['KOF333', 'MIA444']);
  const out = students.studentsForPrint(key, doc, 'c_b', 2);
  assert.equal(out.ok, true);
  assert.deepEqual(out.copies.map((c) => c.id), ['ZED111', 'ANA222']);
  students.toggleStudent(key, doc, 'c_b', 'MIA444');
  assert.deepEqual(students.studentsFor(key, doc, 'c_b').ask.map((r) => r.id), ['MIA444'], 'ticked again, asked again');
});

await check('Set up their folders first: a folder saved closes the question for that student, who stays ticked', () => {
  const doc = makeYear();
  const key = freshKey();
  doc.students.find((s) => s.id === 'KOF333').folderId = 'f-kofi';
  doc.students.find((s) => s.id === 'MIA444').folderId = 'f-mia';
  const step = students.studentsFor(key, doc, 'c_b');
  assert.deepEqual(step.ask, []);
  assert.ok(step.rows.every((r) => r.ticked));
  assert.equal(students.studentsForPrint(key, doc, 'c_b', 2).ok, true);
});

await check('the other refusals: nobody ticked, and no one on the roster', () => {
  const doc = makeYear();
  const key = freshKey();
  for (const id of ['ZED111', 'ANA222', 'KOF333', 'MIA444']) students.toggleStudent(key, doc, 'c_b', id);
  assert.deepEqual(students.studentsForPrint(key, doc, 'c_b', 2), { ok: false, reason: 'nobody_ticked' });
  doc.classes.push({ id: 'c_e', name: 'Empty', roster: ['GHOST9'] });
  assert.deepEqual(students.studentsForPrint(freshKey(), doc, 'c_e', 2), { ok: false, reason: 'no_students' });
});

/* ── 4. on the screen, through print.js ───────────────────────────────────────────────────── */

const rowsOf = () => els.printStudentsList.children.filter((k) => k.attrs.role === 'listitem');
const buttonsIn = (node, attr) => node.all().filter((k) => k.hasAttribute(attr));

await check('the screen: every student a row in roster order, ticked (✓ Print, aria-pressed), +1 beside it, ⚠ No folder where none', () => {
  const doc = makeYear();
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  assert.ok(!els.printStudentsStep.classList.contains('hidden'), 'shown with no Doc chosen');
  const rows = rowsOf();
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map((r) => r.children[0].children[0].textContent), ['Sample, Zed', 'Fictional, Ana', 'Madeup, Kofi', 'Notreal, Mia']);
  assert.deepEqual(rows.map((r) => r.children[0].children[0].title), ['Sample, Zed', 'Fictional, Ana', 'Madeup, Kofi', 'Notreal, Mia'], 'the whole name in its title (LIST-04)');
  for (const r of rows) {
    assert.ok(r.classList.contains('selected'), 'a ticked row is marked (LIST-03)');
    const [tick] = buttonsIn(r, 'data-print-student');
    assert.equal(tick.textContent, '✓ Print'); assert.equal(tick.getAttribute('aria-pressed'), 'true');
    assert.ok(tick.classList.contains('toggle-btn') && tick.classList.contains('active'));
    assert.match(tick.getAttribute('aria-label'), /^Print /, 'the visible word first (WCAG 2.5.3)');
    const [extra] = buttonsIn(r, 'data-print-extra');
    assert.equal(extra.textContent, '+1'); assert.equal(extra.getAttribute('aria-pressed'), 'false');
    assert.match(extra.getAttribute('aria-label'), /^\+1/);
  }
  assert.deepEqual(rows.map((r) => r.textContent.includes('No folder') && r.all().some((k) => k.classList.contains('badge-warn'))),
    [false, false, true, true]);
  assert.match(els.printStudentsStatus.textContent, /^Everyone on the Block B roster gets a cover sheet, the absent included/);
  assert.equal(els.printStudentsCounts.textContent, '4Cover sheets', 'sheets counted; pages wait for the export');
  assert.match(els.printStudentsPages.textContent, /once the tab is made into a PDF/);
});

await check('the screen: the question with its three answers; Set up their folders… is the Roster\'s data-folders-setup for two, data-folder-one for one', () => {
  const doc = makeYear();
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  const ask = els.printStudentsAsk;
  assert.ok(!ask.classList.contains('hidden'));
  assert.ok(ask.textContent.includes('2 students you are printing for have no folder yet'));
  assert.ok(ask.textContent.includes('Madeup, Kofi and Notreal, Mia'));
  const buttons = ask.all().filter((k) => k.tagName === 'button');
  assert.deepEqual(buttons.map((b) => b.textContent), ['Print anyway', 'Leave them out', 'Set up their folders…']);
  assert.ok(buttons[0].hasAttribute('data-print-gaps-anyway'));
  assert.ok(buttons[1].hasAttribute('data-print-gaps-leave'));
  assert.ok(buttons[2].hasAttribute('data-folders-setup'));
  assert.equal(buttons[2].getAttribute('aria-haspopup'), 'dialog');
  assert.deepEqual(print.chosenStudents(store, 'c_b'), { ok: false, reason: 'folder_question', ask: ['KOF333', 'MIA444'] });

  /* Mia gets a folder (any route: the store's doc is the one paint reads): the question names Kofi only. */
  doc.students.find((s) => s.id === 'MIA444').folderId = 'f-mia';
  print.paintPrint(store, 'c_b');
  const one = ask.all().filter((k) => k.tagName === 'button');
  assert.ok(ask.textContent.startsWith('⚠Madeup, Kofi has no folder yet'));
  assert.equal(one[2].textContent, 'Set up their folder…');
  assert.equal(one[2].getAttribute('data-folder-one'), 'KOF333', 'one student: their own folder dialog');
  assert.ok(!one[2].hasAttribute('data-folders-setup'));
});

await check('the screen: Print anyway closes the question, focus to the step\'s line, said aloud; the student prints', async () => {
  const doc = makeYear();
  doc.docId = 'yd_anyway';
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  print.answerPrintQuestion(store, 'c_b', 'anyway');
  assert.ok(els.printStudentsAsk.classList.contains('hidden'));
  assert.equal(document.activeElement, els.printStudentsStatus);
  await wait(50);
  assert.equal(els.srLive.textContent, 'Printing anyway for 2 students with no folder. 4 cover sheets in all.');
  assert.match(els.printStudentsStatus.textContent, /Printing anyway for 2 students with no folder yet\.$/);
  const out = print.chosenStudents(store, 'c_b');
  assert.equal(out.ok, true);
  assert.deepEqual(out.copies.map((c) => c.id), ['ZED111', 'ANA222', 'KOF333', 'MIA444']);
});

await check('the screen: Leave them out unticks them (Print, aria-pressed false, +1 disabled), and the count drops', () => {
  const doc = makeYear();
  doc.docId = 'yd_leave';
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  print.answerPrintQuestion(store, 'c_b', 'leave');
  assert.ok(els.printStudentsAsk.classList.contains('hidden'));
  const rows = rowsOf();
  for (const r of rows.slice(2)) {
    const [tick] = buttonsIn(r, 'data-print-student');
    assert.equal(tick.textContent, 'Print'); assert.equal(tick.getAttribute('aria-pressed'), 'false');
    assert.ok(!r.classList.contains('selected'));
    assert.equal(buttonsIn(r, 'data-print-extra')[0].disabled, true);
    assert.ok(r.textContent.includes('Left out of this print.'));
  }
  assert.equal(els.printStudentsCounts.textContent, '2Cover sheets');
  assert.match(els.printStudentsStatus.textContent, /^2 of the 4 students on the Block B roster get a cover sheet; 2 are left out\./);
});

await check('the screen: a tick and a +1 repaint, keep focus on the same toggle, and say the count', async () => {
  const doc = makeYear();
  doc.docId = 'yd_ticks';
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  print.togglePrintStudent(store, 'c_b', 'ZED111');
  assert.equal(document.activeElement.getAttribute('data-print-student'), 'ZED111');
  await wait(50);
  assert.equal(els.srLive.textContent, 'Sample, Zed left out. 3 cover sheets in all.');
  print.togglePrintExtra(store, 'c_b', 'ANA222');
  assert.equal(document.activeElement.getAttribute('data-print-extra'), 'ANA222');
  assert.equal(document.activeElement.textContent, '✓ +1');
  assert.equal(document.activeElement.getAttribute('aria-pressed'), 'true');
  await wait(50);
  assert.equal(els.srLive.textContent, 'Fictional, Ana: 2 copies. 4 cover sheets in all.');
  assert.ok(rowsOf()[1].textContent.includes('2 cover sheets, one after the other.'));
  assert.equal(els.printStudentsCounts.textContent, '4Cover sheets');
});

await check('the screen: once the tab is a PDF, its pages are counted, the blank included', async () => {
  const doc = makeYear();
  doc.docId = 'yd_pages';
  const store = makeStore(doc);
  const key = KEY(doc, 'c_b');
  const bytes = new Uint8Array([1, 2, 3]);
  const done = await exportMod.runExport(key, { id: 'd-1', name: 'Prompt' }, { id: 't.0', title: 'Tab' }, [], {
    token: 'not-a-real-token', loadLibs: async () => ({}), checkStampAreas: async () => null,
    exportTabPdf: async () => ({ ok: true, bytes, pages: 3 }),
    snapshots: { put: async () => ({ ok: true, ref: 'snap-1', sha256: 'x' }) },
  });
  assert.equal(done.status, 'ready');
  print.paintPrint(store, 'c_b');
  assert.equal(els.printStudentsCounts.textContent, '4Cover sheets16Pages');
  assert.match(els.printStudentsPages.textContent, /^Each cover sheet is 3 pages, and a blank page follows it/);
  print.answerPrintQuestion(store, 'c_b', 'anyway');
  const out = print.chosenStudents(store, 'c_b');
  assert.equal(out.pages, 16); assert.equal(out.padded, true);
});

await check('the screen: another class keeps its own ticks; an archived class or none hides the step', () => {
  const doc = makeYear();
  doc.docId = 'yd_classes';
  const store = makeStore(doc);
  print.togglePrintStudent(store, 'c_b', 'ZED111');
  print.paintPrint(store, 'c_c');
  assert.deepEqual(rowsOf().map((r) => r.children[0].children[0].textContent), ['Otherclass, Leto']);
  assert.ok(buttonsIn(rowsOf()[0], 'data-print-student')[0].getAttribute('aria-pressed') === 'true');
  print.paintPrint(store, 'c_x');
  assert.ok(els.printStudentsStep.classList.contains('hidden'));
  print.paintPrint(store, 'c_b');
  assert.equal(buttonsIn(rowsOf()[0], 'data-print-student')[0].getAttribute('aria-pressed'), 'false', 'Block B\'s untick kept');
});

await check('nothing is written: the year is as it was (the store has no update())', () => {
  const doc = makeYear();
  doc.docId = 'yd_nowrite';
  const before = JSON.stringify(doc);
  const store = makeStore(doc);
  print.paintPrint(store, 'c_b');
  print.togglePrintStudent(store, 'c_b', 'ANA222');
  print.togglePrintExtra(store, 'c_b', 'ZED111');
  print.answerPrintQuestion(store, 'c_b', 'leave');
  print.chosenStudents(store, 'c_b');
  assert.equal(JSON.stringify(doc), before);
});

/* ── 5. the files ─────────────────────────────────────────────────────────────────────────── */

const imports = (src) => [...src.matchAll(/^import[\s\S]*?from\s+'([^']+)';/gm)].map((m) => m[1]);

await check('print-students.js imports folder-gaps.js and roster-csv.js only, and touches no store, storage or network', () => {
  assert.deepEqual(imports(read('shell/print-students.js')), ['./folder-gaps.js', './roster-csv.js']);
  const src = code(read('shell/print-students.js'));
  for (const api of ['update', 'localStorage', 'sessionStorage', 'indexedDB', 'caches', 'fetch', 'location', 'history', 'innerHTML'])
    assert.ok(!new RegExp(`\\b${api}\\b`).test(src), api);
});

await check('shell.js routes the toggles and the two answers with the class on the tabs; none is on WRITE_CONTROLS', async () => {
  const src = code(read('shell/shell.js'));
  assert.match(src, /if \(studentBtn\) \{ togglePrintStudent\(store, current\(\)\.classId, studentBtn\.getAttribute\('data-print-student'\)\);/);
  assert.match(src, /if \(extraBtn\) \{ togglePrintExtra\(store, current\(\)\.classId, extraBtn\.getAttribute\('data-print-extra'\)\);/);
  assert.match(src, /\[data-print-gaps-anyway\]'\)\) \{ answerPrintQuestion\(store, current\(\)\.classId, 'anyway'\);/);
  assert.match(src, /\[data-print-gaps-leave\]'\)\) \{ answerPrintQuestion\(store, current\(\)\.classId, 'leave'\);/);
  const { WRITE_CONTROLS } = await import('../../app/shell/edit-strip.js');
  for (const a of ['data-print-student', 'data-print-extra', 'data-print-gaps-anyway', 'data-print-gaps-leave'])
    assert.ok(!String(WRITE_CONTROLS).includes(a), a);
  assert.ok(WRITE_CONTROLS.includes('[data-folders-setup]') && WRITE_CONTROLS.includes('[data-folder-one]'),
    'the third answer is a folder dialog\'s button, a write, refused in a read-only window');
});

await check('the markup: the students step after the assignment, a labelled list, its line focusable, the question after the list', () => {
  const html = read('index.html').replace(/<!--[\s\S]*?-->/g, '');
  const at = html.indexOf('<section data-screen-panel="print"');
  const panel = html.slice(at, html.indexOf('</section>', at));
  assert.ok(panel.indexOf('id="printAssignStep"') < panel.indexOf('id="printStudentsStep"'));
  assert.match(panel, /<p class="pf-tab-status" id="printStudentsStatus" tabindex="-1"><\/p>/);
  assert.match(panel, /id="printStudentsList" role="list" aria-labelledby="printStudentsLabel"/);
  assert.ok(panel.indexOf('id="printStudentsList"') < panel.indexOf('id="printStudentsAsk"'));
  assert.match(panel, /<div class="pf-callout pf-callout-caution hidden" id="printStudentsAsk"><\/div>/);
  assert.match(panel, /Next, not built yet: reprinting/, 'WO-3.12 built printing');
});

await check('the service worker caches print-students.js; the coarse block sizes the rows\' lines (the toggles and buttons are 44px there already)', () => {
  assert.match(read('sw.js'), /'\.\/shell\/print-students\.js',/);
  const css = read('shell/shell.css');
  const coarse = css.slice(css.indexOf('@media (pointer: coarse)'), css.indexOf('@media (max-width: 1024px)'));
  assert.match(coarse, /\.print-students-list \.row-sub \{ font-size: 13px; \}/);
  assert.match(coarse, /\.toggle-btn \{ min-height: 44px;/);
  assert.match(coarse, /\.class-action-btn \{ min-height: 44px;/);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exit(failures ? 1 : 0);

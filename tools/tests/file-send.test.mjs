/* File N confirmed sections (WO-5.2), end to end without a browser: app/shell/file.js reads a scan and holds
   its review, fileConfirmed() hands app/shell/file-send.js runFiling() the review's sections, and the core's
   file job (core/logic/file-job.js) copies each confirmed section out of the scan with the vendored pdf-lib
   (core/pdf/section-pdf.js) and uploads it through the adapter (google/upload-pdf.js) to the stand-in Drive
   (tools/tests/lib/fake-google.mjs), on a stand-in page.

   The scan is a REAL PDF, made here with pdf-lib, one page per page of the 30-student fixture's plan
   (tools/make-review-scan.mjs), each page told apart by its width (600 + its page number, in points), so
   a filed PDF's pages can be read back and named. readScan() is stood in, as in file-review.test.mjs
   (Node has no canvas).

     - EACH CONFIRMED SECTION LANDS AS ONE PDF IN ITS STUDENT'S FOLDER, named as its row, holding exactly
       its pages (read back by width); held and unconfirmed sections send nothing.
     - READ BACK FROM DRIVE (WO-5.3) with google/find-filed.js: each filed PDF shows its five tags.
     - A FOLDER CHANGED AFTER THE REVIEW, before the tap: the file goes to the new folder.
     - THE BUTTON: 'File 28 confirmed sections', the panel's .primary only once every ready section is
       confirmed (BTN-04); on the live site disabled, saying why, and a tap sends nothing.
     - BEFORE ANYTHING IS SENT: a refused sign-in, a scan file that changed, sends nothing.
     - A 401 MID-RUN: auth.js refused() is called (the stand-in), the run stops, the rest not tried, said
       in a danger callout.
     - ONCE FILED, NOT AGAIN from the same scan (nothing records it yet); the year document never written.

   Every name and id is made up. Run:  node tools/tests/file-send.test.mjs */
import assert from 'node:assert/strict';
import { loadVendored } from './lib/vendored.mjs';
import { fakeGoogle, reply, TOKEN } from './lib/fake-google.mjs';
import { createFindFiledFiles } from '../../app/google/find-filed.js';
import { reviewBackup, reviewScanPlan } from '../make-review-scan.mjs';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page (file-review.test.mjs's) ─────────────────────────────────────────────── */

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
}

const IDS = ['fileBody', 'scanDrop', 'scanFile', 'scanStatus', 'scanProblem', 'scanReview', 'scanSum', 'scanStats',
  'reviewStatus', 'reviewConfirmAll', 'reviewList', 'srLive', 'fileSendTest', 'fileSendBtn', 'fileSendStatus', 'fileSendResult'];
const els = {};
for (const id of IDS) els[id] = new FakeElement('div', id);
els.reviewConfirmAll.classList.add('primary');

globalThis.window = {};
globalThis.document = {
  activeElement: null,
  getElementById: (id) => els[id] || els.reviewList.all().find((k) => k.id === id) || null,
  createElement: (tag) => new FakeElement(tag),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  head: { appendChild: () => {} },
};
/* The page's own fetch must never be reached: every request here goes to the stand-in handed in. */
globalThis.fetch = async () => { throw new Error('a request went to the page\'s fetch'); };

const file = await import('../../app/shell/file.js');

/* ── the scan, the year, the stand-in Drive ────────────────────────────────────────────────── */

const libs = loadVendored();
const { PDFDocument } = libs.PDFLib;
const backup = reviewBackup();
const plan = reviewScanPlan(backup);

/* A real PDF of the plan: page p is 600 + p points wide. */
async function scanPdf(n) {
  const doc = await PDFDocument.create({ updateMetadata: false });
  for (let p = 1; p <= n; p++) doc.addPage([600 + p, 792]);
  return doc.save();
}
const SCAN = await scanPdf(plan.length);
const widthsOf = async (bytes) => (await PDFDocument.load(bytes)).getPages().map((p) => Math.round(p.getWidth()) - 600);

function histogram(ink) { const h = new Array(256).fill(0); h[250] = 10000 - ink; h[20] = ink; return h; }
const results = plan.map((p, i) => ({ page: i + 1, text: p.kind === 'cover' ? p.text : null, path: p.kind === 'cover' ? 'crop' : 'none',
  histogram: histogram(p.kind === 'work' ? 10 : 200) }));
const readDeps = {
  loadLibs: async () => ({ pdfjs: {}, jsQR: () => null }),
  readScan: async (l, bytes, canvas, { onProgress }) => { for (const r of results) onProgress({ pass: 'crop', page: r.page, n: r.page, of: results.length }); return results; },
  makeThumb: () => new FakeElement('canvas'),
};
const fileOf = (bytes, name = 'Block B scan.pdf') => ({
  name, size: bytes.length, lastModified: 1700000000000,
  arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
});

/* A store over a year that the test may change between the review and the tap (`holder.doc`). */
function storeOver(doc) {
  const holder = { doc };
  return { holder, store: { getDoc: () => holder.doc } };
}

/* The stand-in Drive with every student's folder in it, and any extra folders. */
function driveFor(doc, extra = [], opts) {
  const g = fakeGoogle(opts);
  for (const s of doc.students) if (s.folderId) g.add({ id: s.folderId, name: s.last + ', ' + s.first + ' – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  for (const id of extra) g.add({ id, name: 'A new test folder', mimeType: 'application/vnd.google-apps.folder' });
  return g;
}
const filedIn = (g) => [...g.files.values()].filter((f) => f.mimeType === 'application/pdf');
const ok = () => ({ ok: true, token: TOKEN });

async function readAndConfirm(store, bytes = SCAN, skip = []) {
  file.forgetScans();
  const scan = await file.readScanFile(store, 'c_review30', fileOf(bytes), readDeps);
  assert.equal(scan.status, 'done');
  file.confirmAllReady(store);
  for (const k of skip) file.toggleConfirm(store, k);
  return scan;
}

/* ── the checks ────────────────────────────────────────────────────────────────────────────── */

await check('EACH CONFIRMED SECTION LANDS AS ONE PDF IN ITS STUDENT\'S FOLDER, named as its row, holding exactly its pages; held and unconfirmed ones send nothing', async () => {
  file.setFilingAllowedForTests(true);
  const year = reviewBackup();
  const before = JSON.stringify(year);
  const { store } = storeOver(year);
  await readAndConfirm(store);
  const rows = file.paintFile(store);
  const ready = rows.filter((r) => r.ready);
  const skip = ready[4].key;
  file.toggleConfirm(store, skip);
  file.paintFile(store);
  assert.equal(els.fileSendBtn.textContent, 'File 27 confirmed sections');
  assert.equal(els.fileSendBtn.disabled, false);

  const g = driveFor(year);
  let dropped = 0;
  const state = await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN, refused: () => { dropped++; } });
  assert.equal(state.status, 'done');
  assert.equal(dropped, 0);

  const files = filedIn(g);
  assert.equal(files.length, 27, 'one PDF per confirmed section');
  const students = new Map(year.students.map((s) => [s.id, s]));
  for (const r of ready.filter((x) => x.key !== skip)) {
    const out = state.out.sections.find((a) => a.from === r.from);
    const f = g.files.get(out.fileId);
    assert.ok(f, 'pages ' + r.from + ' filed');
    assert.equal(f.name, r.file, 'named as the review showed');
    assert.deepEqual(f.parents, [students.get(out.studentId).folderId], 'in the student\'s own folder');
    const want = Array.from({ length: r.to - r.from + 1 }, (_, k) => r.from + k);
    assert.deepEqual(await widthsOf(f.bytes), want, 'exactly its pages, pages ' + r.from + '–' + r.to);
  }
  /* Nothing for the held sections or the one left unconfirmed. */
  const sent = new Set(files.map((f) => f.name));
  assert.ok(!sent.has(ready.find((x) => x.key === skip).file));
  assert.equal(g.log.filter((q) => q.step === 'upload').length, 27);
  assert.ok(g.log.every((q) => q.url === 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id'), 'one constant address');
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-positive');
  assert.ok(els.fileSendResult.textContent.includes('Filed 27 of 27 confirmed sections.'));
  assert.ok(els.fileSendResult.textContent.includes('Not filed, as the review left them: '), 'the held and unconfirmed, by range');
  assert.equal(JSON.stringify(year), before, 'the year document is never written');
});

await check('READ BACK FROM DRIVE: findFiledFiles() lists every PDF the tap filed, each with its five tags, and one student\'s or one run\'s alone', async () => {
  const year = reviewBackup();
  const g = driveFor(year, [], { listPage: 10 });
  const runs = [];
  for (let k = 0; k < 2; k++) {
    const { store } = storeOver(year);
    await readAndConfirm(store);
    runs.push((await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN })).out);
  }
  const findFiledFiles = createFindFiledFiles({ token: TOKEN, fetch: g.fetch });
  const all = await findFiledFiles();
  const filed = runs.flatMap((out) => out.sections.filter((a) => a.status === 'filed').map((a) => ({
    id: a.fileId, name: a.name, parents: [a.folderId], trashed: false,
    appProperties: { pf: '1', studentId: a.studentId, assignmentId: a.assignmentId, runId: out.runId, pages: a.from + '-' + a.to },
  })));
  assert.equal(filed.length, 56);
  assert.deepEqual(all.files, filed);
  assert.notEqual(runs[0].runId, runs[1].runId);
  assert.deepEqual((await findFiledFiles({ runId: runs[1].runId })).files, filed.slice(28));
  const one = filed[3].appProperties.studentId;
  assert.deepEqual((await findFiledFiles({ studentId: one })).files, [filed[3], filed[31]]);
});

await check('ONCE FILED, NOT AGAIN from the same scan: the button is disabled and says why, and a tap sends nothing', async () => {
  assert.equal(els.fileSendBtn.disabled, true);
  assert.ok(/To file it again, choose it again/.test(els.fileSendStatus.textContent));
  const { store } = storeOver(reviewBackup());
  /* (a fresh store over the same year key: the scan is the year's) */
  assert.equal(await file.fileConfirmed(store, { ensure: () => { throw new Error('asked'); } }), null);
});

await check('A FOLDER CHANGED AFTER THE REVIEW, before the tap: the section goes into the new folder, never the old', async () => {
  const year = reviewBackup();
  const { store, holder } = storeOver(year);
  await readAndConfirm(store);
  const rows = file.paintFile(store);
  const row = rows.filter((r) => r.ready)[7];
  const studentId = year.students.find((s) => row.title === s.last + ', ' + s.first).id;
  const old = year.students.find((s) => s.id === studentId).folderId;
  /* The Roster screen sets a new folder after the review: a new year object, as a store write makes. */
  const next = JSON.parse(JSON.stringify(year));
  next.students.find((s) => s.id === studentId).folderId = 'fakeFolderIdNEWER';
  holder.doc = next;
  const g = driveFor(year, ['fakeFolderIdNEWER']);
  const state = await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  const out = state.out.sections.find((a) => a.from === row.from);
  assert.equal(out.folderId, 'fakeFolderIdNEWER');
  assert.deepEqual(g.files.get(out.fileId).parents, ['fakeFolderIdNEWER']);
  assert.ok(!filedIn(g).some((f) => f.parents.includes(old)), 'nothing in the old folder');
});

await check('THE BUTTON: its count, and the panel\'s .primary only once every ready section is confirmed (BTN-04)', async () => {
  const { store } = storeOver(reviewBackup());
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', fileOf(SCAN), readDeps);
  assert.equal(els.fileSendBtn.textContent, 'File confirmed sections');
  assert.equal(els.fileSendBtn.disabled, true);
  assert.equal(els.fileSendStatus.textContent, 'Confirm a section to file it.');
  const first = file.paintFile(store).find((r) => r.ready).key;
  file.toggleConfirm(store, first);
  assert.equal(els.fileSendBtn.textContent, 'File 1 confirmed section');
  assert.ok(els.reviewConfirmAll.classes.has('primary') && !els.fileSendBtn.classes.has('primary'), 'Confirm all ready leads');
  file.confirmAllReady(store);
  assert.equal(els.fileSendBtn.textContent, 'File 28 confirmed sections');
  assert.ok(!els.reviewConfirmAll.classes.has('primary') && els.fileSendBtn.classes.has('primary'), 'then File leads');
  assert.equal(els.fileSendTest.className, 'pf-callout pf-callout-caution');
  assert.ok(els.fileSendTest.textContent.includes('Test only.'), 'the screen says it is a test');
});

await check('ON THE LIVE SITE: the button is there, disabled, the line says why, and a tap sends nothing', async () => {
  file.setFilingAllowedForTests(false);
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  assert.equal(els.fileSendBtn.disabled, true);
  assert.ok(!els.fileSendBtn.classes.has('primary'));
  assert.ok(els.reviewConfirmAll.disabled && !els.reviewConfirmAll.classes.has('primary'), 'no primary when neither can be tapped');
  assert.equal(els.fileSendTest.className, 'pf-tab-status');
  assert.ok(/not switched on here yet/.test(els.fileSendTest.textContent));
  const g = driveFor(reviewBackup());
  assert.equal(await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN }), null);
  assert.equal(g.log.length, 0);
  file.setFilingAllowedForTests(true);
});

await check('BEFORE ANYTHING IS SENT: a refused sign-in, and a scan file that changed since it was read, send nothing and say so', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  const g = driveFor(reviewBackup());
  const blocked = await file.fileConfirmed(store, { ensure: () => ({ ok: false, reason: 'popup_blocked' }), loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  assert.equal(blocked.status, 'failed');
  assert.ok(/pop-ups/.test(blocked.problem));
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-danger');
  assert.equal(g.log.length, 0);
  assert.equal(els.fileSendBtn.disabled, false, 'nothing was filed, so File can be tapped again');

  const scan = file.scanFor(store);
  scan.file = fileOf(await scanPdf(plan.length + 1));
  const changed = await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  assert.ok(/has changed since it was read/.test(changed.problem));
  scan.file = { name: 'gone.pdf', arrayBuffer: async () => { throw new Error('NotReadableError'); } };
  const gone = await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  assert.ok(/could not be read again/.test(gone.problem));
  assert.equal(g.log.length, 0, 'nothing sent');
});

await check('A 401 MID-RUN: the session is dropped once, filing stops, the rest are not tried, and the callout says so', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => (++n === 4 ? reply(401, { error: { code: 401 } }) : undefined) } });
  let dropped = 0;
  const state = await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN, refused: () => { dropped++; } });
  assert.equal(dropped, 1);
  assert.equal(state.out.stopped, 'not_signed_in');
  assert.equal(filedIn(g).length, 3);
  assert.equal(state.out.sections.filter((a) => a.why === 'not_attempted').length, 24);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-danger');
  assert.ok(els.fileSendResult.textContent.includes('Filed 3 of 28 confirmed sections, then filing stopped.'));
  assert.ok(/Google turned down the sign-in, so filing stopped here/.test(els.fileSendResult.textContent));
});

file.setFilingAllowedForTests(null);
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

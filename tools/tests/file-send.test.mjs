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
       confirmed (BTN-04).
     - WHERE FILING WORKS (WO-5.11), by the page's exact host name: the live site files, with no test callout;
       localhost files, asking for test folders; any other host has the button disabled, says where filing
       works, and a tap sends nothing.
     - BEFORE ANYTHING IS SENT: a refused sign-in, a scan file that changed, sends nothing.
     - A 401 MID-RUN: auth.js refused() is called (the stand-in), the run stops, the rest not tried, said
       in a danger callout.
     - ONCE FILED, NOT AGAIN from the same scan.
     - A REFUSAL AND A PAUSE (WO-5.6): a refused section is held on its row with its reason and filed again alone, into
       a folder picked or as it is; a 401 waits for Sign in and go on, no answer for Try again, which asks Google
       before it sends anything; Stop filing ends the run; the review is locked meanwhile and the sum balances.
     - A REFUSED SECTION THAT TURNED ⚠ LONG (WO-5.12) is not in File all N refused sections again, whose number is what it
       sends: the callout says how many are left, and each one's own File again sends it.
     - A FILE NUMBERED OTHERWISE THAN ITS ROW (WO-5.5), its earlier copy not confirmed, says so, and its row follows.
     - CHECKED AGAINST DRIVE (WO-5.7), on the real store: a run cut short with one upload landed and one not, settled and
       its section filed again; a record rebuilt from the list; a file in the trash and one deleted, shown and not
       written; another account's empty list; each refusal; a check gone stale. Nothing is written before the tap that
       records it, and nothing twice.
     - THE SAME SCAN CHOSEN AGAIN (WO-5.8), on the real store: what is filed is locked, after a run cut short and one that
       ended, whatever the file is called and however its sections were cut; the run cut short goes on; a different
       scan does not go on with it, and files as its own; File again makes one second file; each row and the line say
       how far a run has got.
     - RECORDED (WO-5.4), on the real store (app/shell/store.js, over lib/fake-store.mjs): the run with the
       scan's own size and SHA-256, a filing a section, the page totals on the screen, and nothing outside the
       core's block changed. A reload mid-run shows the run cut short, with its filings and its open upload; a
       read-only window files nothing and shows no run as cut short; a save that fails and a year switched say
       so.

     - THE RUN REPORT (WO-5.9), on the real store: it opens as a run ends, with every filed, refused and unresolved
       section of the record on disk and the scan's SHA-256; a run that filed nothing has one; a run cut short has one
       after a reload, in a read-only window too; and a check that settles its upload changes it.

   Every name and id is made up. Run:  node tools/tests/file-send.test.mjs */
import assert from 'node:assert/strict';
import { loadVendored } from './lib/vendored.mjs';
import { fakeGoogle, reply, TOKEN } from './lib/fake-google.mjs';
import { createHash } from 'node:crypto';
import { createFindFiledFiles } from '../../app/google/find-filed.js';
import { settleAll, openWindow, windows } from './lib/fake-store.mjs';
import { reviewBackup, reviewScanPlan, DUPLICATE } from '../make-review-scan.mjs';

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
  'reviewStatus', 'reviewConfirmAll', 'reviewList', 'srLive', 'fileSendTest', 'fileSendBtn', 'fileSendStatus', 'fileSendResult',
  'fileInterrupted', 'driveCheckBtn', 'driveCheckStatus', 'driveCheckResult',
  'reportList', 'reportStatus', 'reportAll'];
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
const { filingAllowed, filingIsTest } = await import('../../app/shell/file-send.js');
const { hostAllowsSignIn } = await import('../../app/shell/auth.js');
const { goneFilings, forgetChecks } = await import('../../app/shell/file-check.js');
const { forgetReports } = await import('../../app/shell/file-report.js');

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
  /* The core's store as store.js gives it, with every save landing at once; the year is replaced, not changed. */
  const core = {
    read: () => (holder.doc.portfolios ? structuredClone(holder.doc.portfolios) : null),
    update(fn) { const next = structuredClone(holder.doc); fn(next.portfolios || (next.portfolios = {})); holder.doc = next; return Promise.resolve(true); },
  };
  return { holder, store: { getDoc: () => holder.doc, core, flush: () => Promise.resolve(true), editState: () => ({ editing: true }) } };
}
/* The year without the core's block: what filing may never change. */
const outside = (doc) => JSON.stringify({ ...doc, portfolios: undefined });

/* The stand-in Drive with every student's folder in it, and any extra folders. */
function driveFor(doc, extra = [], opts) {
  const g = fakeGoogle(opts);
  for (const s of doc.students) if (s.folderId) g.add({ id: s.folderId, name: s.last + ', ' + s.first + ' – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  for (const id of extra) g.add({ id, name: 'A new test folder', mimeType: 'application/vnd.google-apps.folder' });
  return g;
}
const filedIn = (g) => [...g.files.values()].filter((f) => f.mimeType === 'application/pdf');
const ok = () => ({ ok: true, token: TOKEN });

/* Every ready section confirmed: Confirm all ready, then the ⚠ Long one (Hazel, Gwen, 3 pages) by its own Confirm, since
   the sweep leaves it (WO-4.16). */
function sweepAndLong(store) {
  file.confirmAllReady(store);
  for (const r of file.paintFile(store)) if (r.ready && !r.filed && r.long && !file.scanFor(store).confirmed.has(r.key)) file.toggleConfirm(store, r.key);
}
async function readAndConfirm(store, bytes = SCAN, skip = []) {
  file.forgetScans();
  const scan = await file.readScanFile(store, 'c_review30', fileOf(bytes), readDeps);
  assert.equal(scan.status, 'done');
  sweepAndLong(store);
  for (const k of skip) file.toggleConfirm(store, k);
  return scan;
}

/* ── the checks ────────────────────────────────────────────────────────────────────────────── */

await check('EACH CONFIRMED SECTION LANDS AS ONE PDF IN ITS STUDENT\'S FOLDER, named as its row, holding exactly its pages; held and unconfirmed ones send nothing', async () => {
  file.setFilingAllowedForTests(true);
  const year = reviewBackup();
  const before = outside(year);
  const { store, holder } = storeOver(year);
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
  assert.equal(outside(holder.doc), before, 'nothing outside the core\'s block is written');
  /* Drawn again with this run's filings in the record, every row still says the name it was filed under. */
  assert.deepEqual(file.paintFile(store).map((r) => r.file), rows.map((r) => r.file));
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
    id: a.fileId, name: a.name, parents: [a.folderId], trashed: false, createdTime: g.createdOf(a.fileId),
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
  assert.equal(els.fileSendStatus.textContent, 'Everything ready in this scan is filed, and is not sent again. To file a section a second time, use File again… on its row.');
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

await check('THE BUTTON: its count, and the panel\'s .primary only once Confirm all ready has nothing left to tick, a ⚠ Long section still open or not (BTN-04, WO-4.16)', async () => {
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
  assert.equal(els.fileSendBtn.textContent, 'File 27 confirmed sections', 'all but the long one (WO-4.16)');
  assert.ok(els.reviewStatus.textContent.endsWith('27 of 28 confirmed. 1 ⚠ Long section is left for you: look at its pages, then confirm it.'));
  assert.ok(!els.reviewConfirmAll.classes.has('primary') && els.fileSendBtn.classes.has('primary'), 'then File leads');
  assert.equal(els.fileSendTest.className, 'pf-callout pf-callout-caution');
  assert.ok(els.fileSendTest.textContent.includes('Test only.'), 'the screen says it is a test');
});

await check('WO-4.16: A MISSED COVER\'S PAGES ARE NOT SENT by Confirm all ready and File: the section they joined stays ready and unconfirmed, and nothing says all is filed; its own Confirm then sends it', async () => {
  /* The 10th student's cover read as nothing, so their pages are in the 9th student's section. */
  const who = backup.portfolios.prints[0].copies[9].studentId;
  const cover = plan.findIndex((p) => p.studentId === who && p.kind === 'cover') + 1;
  const missed = results.map((r) => (r.page === cover ? { ...r, text: null, path: 'none' } : r));
  const { store } = storeOver(reviewBackup());
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', fileOf(SCAN), { ...readDeps, readScan: async () => missed });
  const joined = file.paintFile(store).find((r) => r.from < cover && r.to >= cover);
  assert.deepEqual([joined.from, joined.to, joined.ready, joined.long], [cover - 2, cover + 1, true, true]);
  file.confirmAllReady(store);
  assert.equal(els.fileSendBtn.textContent, 'File 25 confirmed sections');
  assert.ok(els.fileSendBtn.classes.has('primary') && !els.reviewConfirmAll.classes.has('primary') && els.reviewConfirmAll.disabled);

  const g = driveFor(reviewBackup());
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
  await file.fileConfirmed(store, deps);
  const sent = (await Promise.all(filedIn(g).map((f) => widthsOf(f.bytes)))).flat();
  assert.equal(filedIn(g).length, 25);
  for (let p = joined.from; p <= joined.to; p++) assert.ok(!sent.includes(p), 'page ' + p + ' was sent');
  const said = els.fileSendResult.textContent;
  assert.ok(said.includes('Filed 25 of 25 confirmed sections.') && said.includes('pages ' + joined.from + '–' + joined.to), said);
  assert.ok(els.fileSendStatus.textContent.startsWith('Confirm a section to file it.'), 'not "Everything ready in this scan is filed"');
  assert.ok(els.reviewStatus.textContent.endsWith('25 sections are filed. 2 sections are ready; 0 of 2 confirmed. 2 ⚠ Long sections are left for you: look at their pages, then confirm each one.'), els.reviewStatus.textContent);

  file.toggleConfirm(store, joined.key);
  assert.equal(els.fileSendBtn.textContent, 'File 1 confirmed section');
  await file.fileConfirmed(store, deps);
  assert.deepEqual(await widthsOf(filedIn(g).at(-1).bytes), [joined.from, joined.from + 1, joined.from + 2, joined.from + 3]);
  assert.equal(filedIn(g).length, 26);
});

/* The page's own host name, with nothing standing in for filingAllowed(). */
async function onHost(hostname, fn) {
  const had = Object.getOwnPropertyDescriptor(globalThis, 'location');
  file.setFilingAllowedForTests(null);
  globalThis.location = { hostname };
  try { await fn(); } finally {
    if (had) Object.defineProperty(globalThis, 'location', had); else delete globalThis.location;
    file.setFilingAllowedForTests(true);
  }
}

const LIVE = 'portfolios.hwgteach.com';
const REFUSED_HOSTS = ['abc123.portfolios.pages.dev', 'portfolios.pages.dev', 'portfolios.hwgteach.com.example.com',
  'www.portfolios.hwgteach.com', 'hwgteach.com', 'planbook.hwgteach.com', 'xportfolios.hwgteach.com', 'portfolios.hwgteach.com.',
  'PORTFOLIOS.HWGTEACH.COM', 'portfolios.hwgteach.com:443', ' portfolios.hwgteach.com', 'localhost.example.com', 'app.localhost',
  'localhost:5178', '192.168.1.20', '127.0.0.1', '[::1]', '', undefined, null, true, [LIVE]];

await check('WHERE FILING WORKS: the live host and localhost exactly; a preview, a subdomain, a lookalike, a LAN address, an empty name and none are refused', () => {
  assert.equal(filingAllowed(LIVE), true);
  assert.equal(filingAllowed('localhost'), true);
  for (const h of REFUSED_HOSTS) assert.equal(filingAllowed(h), false, 'refused: ' + String(h));
  assert.equal(filingAllowed(), false);
  /* The callout is localhost's alone, and filing never works where sign-in does not. */
  assert.equal(filingIsTest('localhost'), true);
  for (const h of [LIVE, ...REFUSED_HOSTS]) assert.equal(filingIsTest(h), false);
  for (const h of [LIVE, 'localhost', ...REFUSED_HOSTS]) if (filingAllowed(h)) assert.equal(hostAllowsSignIn(h), true);
});

await check('ON THE LIVE SITE: a confirmed section files, with no test callout and nothing left in its place; a read-only window files nothing', () => onHost(LIVE, async () => {
  const { store, holder } = storeOver(reviewBackup());
  await readAndConfirm(store);
  assert.equal(els.fileSendBtn.disabled, false);
  assert.deepEqual([els.fileSendTest.className, els.fileSendTest.textContent, els.fileSendTest.children.length], ['hidden', '', 0]);
  assert.ok(els.fileSendStatus.textContent.startsWith('Each confirmed section becomes its own PDF'));
  assert.equal(els.driveCheckBtn.disabled, false, 'Check against Drive works here too');

  const g = driveFor(reviewBackup());
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
  const reader = { ...store, editState: () => ({ editing: false }) };
  assert.equal(await file.fileConfirmed(reader, deps), null);
  assert.equal(await file.checkDrive(reader, deps), null);
  assert.equal(g.log.length, 0, 'read-only: nothing asked of Google');

  const done = await file.fileConfirmed(store, deps);
  assert.equal(done.status, 'done');
  assert.equal(filedIn(g).length, 28);
  assert.equal(holder.doc.portfolios.filings.length, 28);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-positive');
  assert.equal(els.fileSendTest.className, 'hidden');
}));

await check('ON LOCALHOST: filing works, under the callout asking for test folders', () => onHost('localhost', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  assert.equal(els.fileSendBtn.disabled, false);
  assert.equal(els.fileSendTest.className, 'pf-callout pf-callout-caution');
  assert.ok(els.fileSendTest.textContent.includes('Use test folders set for made-up students'));
}));

await check('ON ANY OTHER HOST: the button is there, disabled, the line says where filing works, and a tap sends nothing', () => onHost('abc123.portfolios.pages.dev', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  assert.equal(els.fileSendBtn.disabled, true);
  assert.ok(!els.fileSendBtn.classes.has('primary'));
  assert.ok(els.reviewConfirmAll.disabled && !els.reviewConfirmAll.classes.has('primary'), 'no primary when neither can be tapped');
  assert.equal(els.fileSendTest.className, 'pf-tab-status');
  assert.ok(els.fileSendTest.textContent.includes('works only at portfolios.hwgteach.com, and at localhost'));
  assert.ok(els.driveCheckBtn.disabled && /where filing does: at portfolios\.hwgteach\.com/.test(els.driveCheckStatus.textContent));
  const g = driveFor(reviewBackup());
  assert.equal(await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN }), null);
  assert.equal(await file.checkDrive(store, { ensure: ok, fetch: g.fetch, token: TOKEN }), null);
  assert.equal(g.log.length, 0);
}));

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

await check('REFUSED BY GOOGLE: a 403 and a 503 are each named on the screen with their pages and counted, the 503 as one that may be there; the totals add up', async () => {
  const { store, holder } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => { n++; return n === 2 ? reply(403, { error: { code: 403 } }) : n === 3 ? reply(503, { error: { code: 503 } }) : undefined; } } });
  await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-caution');
  const words = els.fileSendResult.textContent;
  assert.ok(els.scanSum.textContent.endsWith(' unresolved = 60 scanned') && !els.scanSum.textContent.includes(' 3 unresolved'), 'both are unresolved in the review');
  assert.ok(words.includes('Filed 26 of 28 confirmed sections.'), words);
  assert.ok(/’s folder refused the file \(Google’s answer: 403\)\. This Google account may not be able to add files to it\./.test(words), words);
  assert.ok(/Google failed while taking the file \(503\)\. It may or may not be in the folder/.test(words));
  assert.ok(words.includes('53 pages filed + 7 not known to be filed = 60 scanned'));
  const run = holder.doc.portfolios.runs[0];
  assert.deepEqual([run.status, run.refused.length, run.open.length], ['filing', 1, 1], 'the 503 is left open, for WO-5.7 to check');
});

await check('WO-5.5: A PAIR WITH THE FIRST NOT CONFIRMED: the second is filed with no (2), its line says what its row said, and its row then shows the name filed', async () => {
  const dup = reviewScanPlan(backup, { duplicate: true });
  const twice = backup.students.find((s) => s.id === backup.portfolios.prints[0].copies[DUPLICATE].studentId);
  const pages = dup.map((p, i) => ({ page: i + 1, text: p.kind === 'cover' ? p.text : null, path: p.kind === 'cover' ? 'crop' : 'none', histogram: histogram(p.kind === 'work' ? 10 : 200) }));
  const { store } = storeOver(reviewBackup());
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', fileOf(await scanPdf(dup.length)), { ...readDeps, readScan: async () => pages });
  const theirs = () => file.paintFile(store).filter((r) => r.title === twice.last + ', ' + twice.first).sort((a, b) => a.from - b.from);
  file.keepBothSections(store, theirs()[0].key);
  const [, second] = theirs();
  assert.ok(second.file.endsWith(' (2).pdf'));
  file.toggleConfirm(store, second.key);
  const g = driveFor(reviewBackup());
  await file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
  const plain = second.file.replace(' (2).pdf', '.pdf');
  assert.deepEqual(filedIn(g).map((f) => f.name), [plain]);
  assert.ok(els.fileSendResult.textContent.includes(plain + ' (its row said ' + second.file + '; the name is made from what is on record when the file is sent)'), els.fileSendResult.textContent);
  assert.deepEqual(theirs().map((r) => [r.file, r.fileWhy]), [[second.file, 'Already filed once: this will be (2)'], [plain, 'Filed under this name']]);
});

/* Waits until the filing of this store's scan is paused, or fails. */
async function paused(store) {
  for (let k = 0; k < 400; k++) {
    const f = file.scanFor(store).filing;
    if (f && f.paused && !f.paused.asking) return f.paused;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error('never paused');
}
const inResult = (attr) => els.fileSendResult.querySelectorAll('[' + attr + ']')[0];
const rowOf = (store, key) => file.paintFile(store).find((r) => r.key === key);
const onRow = (attr, key) => els.reviewList.querySelectorAll('[' + attr + ']').find((b) => b.getAttribute(attr) === String(key));

await check('WO-5.6: A FOLDER THAT REFUSES: its student named, the rest filed, the row held with both buttons; the same folder picked, then a new one, files it alone', async () => {
  for (const same of [true, false]) {
    const year = reviewBackup();
    const { store, holder } = storeOver(year);
    await readAndConfirm(store);
    const row = file.paintFile(store).filter((r) => r.ready)[4];
    const s = year.students.find((x) => row.title === x.last + ', ' + x.first);
    let shut = true;
    const g = driveFor(year, ['fakeFolderIdPICKED'], { on: { upload: async (q) => {
      const sent = await new Response(q.body).text();
      return shut && sent.includes(s.folderId) ? reply(403, { error: { code: 403, errors: [{ reason: 'insufficientFilePermissions' }] } }) : undefined;
    } } });
    const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
    await file.fileConfirmed(store, deps);
    assert.equal(filedIn(g).length, 27);
    assert.ok(els.fileSendResult.textContent.includes(s.first + ' ' + s.last + '’s folder refused the file (Google’s answer: 403 insufficientFilePermissions).'));
    const held = rowOf(store, row.key);
    assert.deepEqual([held.ready, held.flags[0].badge, held.fileAgain, held.pickFolder], [false, 'Refused', true, true]);
    assert.ok(onRow('data-file-pick-folder', row.key) && onRow('data-file-again', row.key));
    assert.equal(els.scanSum.textContent, (57 - row.pages) + ' pages ready or filed + ' + (3 + row.pages) + ' unresolved = 60 scanned');
    assert.equal(els.fileSendBtn.disabled, true, 'nothing else to send');

    /* The Picker is asked for in the tap itself. */
    let asked = 0;
    const pick = (answer) => file.pickRefusedFolder(store, row.key, { pickFolders: (o) => { asked++; assert.deepEqual(o, { single: true }); return Promise.resolve(answer); } });
    const none = pick({ ok: false, reason: 'network' });
    assert.equal(asked, 1);
    assert.equal(await none, null);
    assert.ok(els.reviewList.textContent.includes('its file picker did not open'), 'said on the row');
    assert.equal(await pick({ ok: false, reason: 'cancelled' }), null);
    const got = await pick({ ok: true, folders: [{ id: same ? s.folderId : 'fakeFolderIdPICKED', name: 'Picked' }] });
    assert.deepEqual([got.key, got.studentId, got.same], [row.key, s.id, same]);
    /* shell.js then saves another folder (after old → new), and files the section again. */
    if (same) shut = false;
    else { const next = structuredClone(holder.doc); next.students.find((x) => x.id === s.id).folderId = got.folder.id; holder.doc = next; }
    const before = g.log.length;
    const state = await file.fileAgain(store, String(got.key), deps);
    assert.equal(g.log.length - before, 1, 'that section alone');
    assert.deepEqual([state.out.filed, filedIn(g).length, filedIn(g).at(-1).parents[0], filedIn(g).at(-1).name], [1, 28, got.folder.id, row.file]);
    assert.ok(els.fileSendResult.textContent.includes(row.pages + ' pages filed + ' + (57 - row.pages) + ' filed before + 3 not filed = 60 scanned'), els.fileSendResult.textContent);
    assert.ok(rowOf(store, row.key).filed);
    assert.equal(els.scanSum.textContent, '57 pages ready or filed + 3 unresolved = 60 scanned');
    assert.deepEqual(holder.doc.portfolios.runs.map((r) => r.status), ['done', 'done']);
    assert.equal(await file.fileAgain(store, String(row.key), deps), null, 'and not again');
  }
});

await check('WO-5.6: EVERY FOLDER REFUSES: each is named, and one button files them all again but the ⚠ Long one (WO-5.12); a full Drive offers no folder to pick', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let full = true;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => (full ? reply(403, { error: { errors: [{ reason: 'storageQuotaExceeded' }] } }) : undefined) } });
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
  await file.fileConfirmed(store, deps);
  assert.equal(els.reviewList.querySelectorAll('[data-file-pick-folder]').length, 0);
  assert.equal(els.reviewList.querySelectorAll('[data-file-again]').length, 28);
  assert.ok(/it says this account’s storage is full/.test(els.fileSendResult.textContent));
  assert.equal(inResult('data-file-again').textContent, 'File 27 refused sections again', '28 less Hazel, Gwen\'s, confirmed by hand the first time');
  full = false;
  assert.equal((await file.fileAgain(store, inResult('data-file-again').getAttribute('data-file-again'), deps)).out.filed, 27);
  assert.equal(inResult('data-file-again'), undefined);
  assert.equal((await file.fileAgain(store, file.paintFile(store).find((r) => r.fileAgain).key, deps)).out.filed, 1);
});

/* WO-5.12: six papers, 2, 2, 2, 3, 3 and 3 pages, so the norm is 3 and none is long; with the last one excluded it is 2, and
   the two others of 3 are. `refuse` is asked for each upload: true turns it away with a full Drive's 403. Read, swept and filed. */
async function sweptThenRefused(refuse) {
  const pages = [];
  backup.portfolios.prints[0].copies.slice(1, 7).forEach(({ studentId }, i) => {
    const own = plan.filter((p) => p.studentId === studentId && p.kind !== 'lined');
    pages.push(...own, ...(i > 2 ? [{ kind: 'lined', studentId }] : []));
  });
  const read = pages.map((p, i) => ({ page: i + 1, text: p.kind === 'cover' ? p.text : null, path: p.kind === 'cover' ? 'crop' : 'none', histogram: histogram(p.kind === 'work' ? 10 : 200) }));
  const { store, holder } = storeOver(reviewBackup());
  file.forgetScans();
  await file.readScanFile(store, 'c_review30', fileOf(await scanPdf(pages.length)), { ...readDeps, readScan: async () => read });
  const g = driveFor(reviewBackup(), [], { on: { upload: (q) => (refuse(q) ? reply(403, { error: { errors: [{ reason: 'storageQuotaExceeded' }] } }) : undefined) } });
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
  assert.equal(file.confirmAllReady(store), 6, 'none is long, so the sweep takes all six');
  await file.fileConfirmed(store, deps);
  return { store, holder, g, deps };
}
/* The page numbers in every PDF the stand-in Drive took, in the order they came. */
const pagesIn = async (g) => { const out = []; for (const f of filedIn(g)) out.push(await widthsOf(f.bytes)); return out; };
/* The button that sends them all, or null; and the note about the ⚠ Long ones, or ''. */
const againBtn = () => inResult('data-file-again') || null;
const againNote = () => (/\d+ refused ⚠ Long .*?on (?:its|each) row\./.exec(els.fileSendResult.textContent) || [''])[0];
const NOTE1 = '1 refused ⚠ Long section is left for you, since another student’s pages may be inside it: look at its pages, then tap File again on its row.';
const NOTE2 = '2 refused ⚠ Long sections are left for you, since another student’s pages may be inside them: look at their pages, then tap File again on each row.';
const spokenNow = async () => { await new Promise((r) => setTimeout(r, 60)); return els.srLive.textContent; };

await check('WO-5.12: SWEPT, REFUSED, THEN TURNED ⚠ LONG by a change elsewhere: File all … again sends none of its pages, and its own File again sends it in one tap', async () => {
  let full = true;
  const { store, g, deps } = await sweptThenRefused(() => full);
  assert.equal(filedIn(g).length, 0);
  file.excludeSection(store, 13);
  assert.deepEqual(file.paintFile(store).filter((r) => r.long).map((r) => [r.key, r.fileAgain]), [[7, true], [10, true]]);
  full = false;
  await file.fileAgain(store, againBtn().getAttribute('data-file-again'), deps);
  assert.deepEqual(await pagesIn(g), [[1, 2], [3, 4], [5, 6]], 'the three that are not long, and no page of 7 to 12');
  assert.ok(onRow('data-file-again', 7) && !onRow('data-file-again', 7).disabled);
  await file.fileAgain(store, onRow('data-file-again', 7).getAttribute('data-file-again'), deps);
  assert.deepEqual((await pagesIn(g)).slice(3), [[7, 8, 9]], 'that section alone, in one tap');
});

await check('WO-5.12: THE NUMBER ON THE BUTTON IS THE NUMBER IT SENDS, after every change, and it is there only for two or more; the ⚠ Long ones left are counted beside it, or without it, and said', async () => {
  let full = true;
  const { store, g, deps } = await sweptThenRefused(() => full);
  const shown = () => [againBtn() ? againBtn().textContent : null, againNote()];
  const all = (n) => 'File all ' + n + ' refused sections again';
  const some = (n) => 'File ' + n + ' refused sections again';   // it leaves the ⚠ Long ones, so not “all”
  assert.deepEqual(shown(), [all(6), ''], 'none long: as it was');
  assert.ok(!/⚠ Long/.test(els.fileSendResult.textContent) && !/⚠ Long/.test(await spokenNow()));

  file.excludeSection(store, 13);
  assert.deepEqual(shown(), [some(3), NOTE2]);
  assert.ok((await spokenNow()).endsWith(' scanned. ' + NOTE2), els.srLive.textContent);
  assert.ok(els.reviewStatus.textContent.endsWith('No section is ready to confirm.'), 'not counted among the ones to confirm');
  const flag = () => file.paintFile(store).find((r) => r.key === 7).flags.find((f) => f.badge === 'Long');
  assert.ok(flag().text.endsWith('Usually lined paper; look at the pages before you file it again. Filing the refused sections all at once leaves this one out.'), flag().text);

  /* Brought back, the norm is 3 again: they are no longer long, and go back into the button. */
  const order = backup.portfolios.prints[0].copies.map((c) => c.studentId);
  const give = (key, id) => { file.toggleAssign(store, key); file.typeReviewSearch(store, { value: id }); file.pickStudent(store, key, file.scanFor(store).choices.get(key).ids.lastIndexOf(id)); };
  give(13, order[6]);
  assert.deepEqual(shown(), [all(5), '']);
  file.excludeSection(store, 13);
  assert.deepEqual(shown(), [some(3), NOTE2]);

  /* Refused again: the same three are sent, and the same is left. */
  const before = g.log.length;
  await file.fileAgain(store, 'all', deps);
  assert.equal(g.log.length - before, 3);
  assert.deepEqual(shown(), [some(3), NOTE2]);
  assert.ok((await spokenNow()).endsWith(NOTE2 + ' This filing’s report is below.'), els.srLive.textContent);

  /* One held for something else too (a second copy) waits for that, not for File again. */
  give(5, order[4]);
  assert.deepEqual(file.paintFile(store).filter((r) => r.long).map((r) => [r.key, r.fileAgain]), [[7, false], [10, true]]);
  assert.deepEqual(shown(), [some(2), NOTE1]);
  give(5, order[3]);
  assert.deepEqual(shown(), [some(2), NOTE2], 'pages 5–6, assigned again, are ready to confirm, not refused');

  /* One not long left: no button, and the note is still there. */
  full = false;
  await file.fileAgain(store, 1, deps);
  assert.deepEqual(shown(), [null, NOTE2]);
  await file.fileAgain(store, 3, deps);
  assert.deepEqual(shown(), [null, NOTE2], 'none but long ones');
  await file.fileAgain(store, 7, deps);
  assert.deepEqual(shown(), [null, NOTE1]);
  await file.fileAgain(store, 10, deps);
  assert.deepEqual(shown(), [null, '']);
  assert.deepEqual(await pagesIn(g), [[1, 2], [3, 4], [7, 8, 9], [10, 11, 12]]);
});

await check('WO-5.12: WITH NO RESULT CALLOUT, once a check against Drive has settled an upload in doubt, the note is in one of its own; none while a filing runs or is paused', async () => {
  const { store, holder } = await sweptThenRefused(() => true);
  file.excludeSection(store, 13);
  /* recordDriveCheck() lets the result go, and leaves what was refused. */
  file.scanFor(store).filing = null;
  file.paintFile(store);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-caution');
  assert.equal(els.fileSendResult.textContent, '⚠' + NOTE2);
  assert.equal(againBtn(), null);
  assert.ok(holder.doc.portfolios.runs.length === 1);
  const drop = driveFor(reviewBackup(), [], { on: { upload: () => reply(401, {}) } });
  const going = file.fileAgain(store, 'all', { ensure: ok, loadLibs: async () => libs, fetch: drop.fetch, token: TOKEN, refused: () => {} });
  assert.ok(!/⚠ Long/.test(els.fileSendResult.textContent) && !againBtn());
  await paused(store);
  assert.ok(!/⚠ Long/.test(els.fileSendResult.textContent) && !againBtn());
  file.stopFiling(store);
  await going;
  assert.deepEqual([againBtn().textContent, againNote()], ['File 3 refused sections again', NOTE2]);
});

await check('WO-5.6: A 401, THEN SIGN IN AND GO ON: the review is locked meanwhile; a sign-in closed leaves it paused; then the rest file, nothing twice', async () => {
  const { store, holder } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => (++n === 4 ? reply(401, {}) : undefined) } });
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN, refused: () => {} };
  const going = file.fileConfirmed(store, deps);
  await paused(store);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-caution');
  assert.ok(/^⚠Filing is paused: the Google sign-in has ended\. 3 of 28 filed so far\./.test(els.fileSendResult.textContent), els.fileSendResult.textContent);
  assert.ok(/: not sent\. Sign in, and filing goes on from there: 25 sections to go\./.test(els.fileSendResult.textContent));
  assert.equal(inResult('data-file-resume').textContent, 'Sign in and go on');
  assert.ok(els.reviewList.all().filter((k) => k.tagName === 'button').every((b) => b.disabled) && els.reviewConfirmAll.disabled && els.fileSendBtn.disabled && els.scanFile.disabled);
  const some = file.paintFile(store).find((r) => r.ready && !r.filed);
  assert.deepEqual([file.toggleConfirm(store, some.key), file.excludeSection(store, some.key), await file.fileAgain(store, 'all', deps)], [null, null, null]);

  let asked = 0;
  const closed = file.resumeFiling(store, { ...deps, ensure: () => { asked++; return Promise.resolve({ ok: false, reason: 'popup_closed' }); } });
  assert.equal(asked, 1, 'asked in the tap, before any await');
  await closed;
  assert.ok((await paused(store)) && /The sign-in window closed before it finished/.test(els.fileSendResult.textContent));
  assert.equal(g.log.length, 4, 'nothing sent');
  assert.equal(inResult('data-file-resume').disabled, false);

  await file.resumeFiling(store, deps);
  const state = await going;
  assert.deepEqual([state.out.filed, filedIn(g).length, new Set(filedIn(g).map((f) => f.name)).size, g.log.length], [28, 28, 28, 29]);
  assert.deepEqual(holder.doc.portfolios.runs.map((r) => r.status), ['done']);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-positive');
});

await check('WO-5.6: NO ANSWER, THEN TRY AGAIN: while Google cannot be reached nothing is sent; then the rest file, and the unknown one is held, not sent again, now or later', async () => {
  const { store, holder } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let down = false;
  let n = 0;
  const g = driveFor(reviewBackup());
  const fetch = (url, init) => { if (init.method === 'POST' && ++n === 4) down = true; return down ? Promise.reject(new TypeError('Failed to fetch')) : g.fetch(url, init); };
  const deps = { ensure: ok, loadLibs: async () => libs, fetch, token: TOKEN };
  const going = file.fileConfirmed(store, deps);
  const p = await paused(store);
  assert.equal(inResult('data-file-resume').textContent, 'Try again');
  assert.ok(/may or may not be in the folder, since Google gave no answer\. It is not sent again here\./.test(els.fileSendResult.textContent));
  assert.ok(/goes on with the 24 sections after it/.test(els.fileSendResult.textContent));
  for (let k = 0; k < 3; k++) await file.resumeFiling(store, deps);
  assert.ok(/Google still cannot be reached, so nothing more was sent/.test(els.fileSendResult.textContent));
  assert.deepEqual([n, holder.doc.portfolios.runs[0].open.length], [4, 1], 'three taps, no second unknown');
  down = false;
  await file.resumeFiling(store, deps);
  const state = await going;
  assert.deepEqual([state.out.filed, n], [27, 28]);
  const row = rowOf(store, p.from);
  assert.deepEqual([row.ready, row.locked, row.fileAgain, row.flags[0].badge], [false, true, false, 'May be filed']);
  assert.equal(onRow('data-review-exclude', p.from), undefined, 'and nothing on its row changes it');
  assert.equal(await file.fileAgain(store, 'all', deps), null);
});

await check('WO-5.6: AFTER A RELOAD, a run cut short says what was filed separately from the same scan, so "file the rest" never means those', async () => {
  const { store, holder } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => { n++; return n === 2 ? reply(403, {}) : n === 3 ? reply(503, {}) : undefined; } } });
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN };
  await file.fileConfirmed(store, deps);
  await file.fileAgain(store, 'all', deps);
  file.paintFile(store);
  assert.ok(els.fileInterrupted.classes.has('hidden'), 'its rows say it while the scan is here');
  const again = holder.doc.portfolios.filings.at(-1);
  file.forgetScans();
  file.paintFile(store);
  const words = els.fileInterrupted.textContent;
  assert.ok(words.includes(again.name + ', filed separately from the same scan'), words);
  const pages = again.pages[1] - again.pages[0] + 1;
  assert.ok(new RegExp('53 pages filed \\+ ' + pages + ' filed separately \\+ ' + (7 - pages) + ' not known to be filed = 60 scanned').test(words), words);
});

await check('WO-5.6: STOPPED, then the rest filed by File N confirmed sections: only what is confirmed and not filed is sent', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => (++n === 4 ? reply(401, {}) : undefined) } });
  const deps = { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN, refused: () => {} };
  const going = file.fileConfirmed(store, deps);
  await paused(store);
  file.stopFiling(store);
  await going;
  assert.deepEqual([els.fileSendBtn.textContent, els.fileSendBtn.disabled], ['File 25 confirmed sections', false]);
  await file.fileConfirmed(store, deps);
  assert.deepEqual([filedIn(g).length, new Set(filedIn(g).map((f) => f.name)).size], [28, 28]);
});

await check('A 401 MID-RUN: the session is dropped once, filing stops, the rest are not tried, and the callout says so', async () => {
  const { store } = storeOver(reviewBackup());
  await readAndConfirm(store);
  let n = 0;
  const g = driveFor(reviewBackup(), [], { on: { upload: () => (++n === 4 ? reply(401, { error: { code: 401 } }) : undefined) } });
  let dropped = 0;
  const going = file.fileConfirmed(store, { ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN, refused: () => { dropped++; } });
  await paused(store);
  assert.equal(file.stopFiling(store), true);   // WO-5.6: it waits, until she signs in or stops it
  const state = await going;
  assert.equal(dropped, 1);
  assert.equal(state.out.stopped, 'not_signed_in');
  assert.equal(filedIn(g).length, 3);
  assert.equal(state.out.sections.filter((a) => a.why === 'not_attempted').length, 24);
  assert.equal(els.fileSendResult.className, 'pf-callout pf-callout-danger');
  assert.ok(els.fileSendResult.textContent.includes('Filed 3 of 28 confirmed sections, then filing stopped.'));
  assert.ok(/not sent, because the Google sign-in had ended, and filing stopped here/.test(els.fileSendResult.textContent));
});

/* ── the record (WO-5.4), on the real store ── */

/* The fixture year in storage, and windows over it. */
async function envOver(year) {
  const env = windows();
  env.prefs.year = year.year;
  env.backend.records.set(year.year, structuredClone(year));
  const w = openWindow('A', env);
  await w.store.boot();
  return { env, w, stored: () => env.backend.records.get(year.year) };
}
const depsFor = (g) => ({ ensure: ok, loadLibs: async () => libs, fetch: g.fetch, token: TOKEN });
const said = (id) => els[id].textContent;

await check('RECORDED: the run with the scan\'s size and SHA-256, a filing for each file in Drive, and the totals on the screen', async () => {
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  const g = driveFor(year);
  const state = await file.fileConfirmed(w.store, depsFor(g));
  assert.deepEqual([state.out.filed, state.out.recorded], [28, true]);
  const block = stored().portfolios;
  const run = block.runs[0];
  assert.deepEqual(run.scan, { name: 'Block B scan.pdf', bytes: SCAN.length, sha256: createHash('sha256').update(SCAN).digest('hex') });
  assert.ok(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d[+-]\d\d:\d\d$/.test(run.at), run.at);
  assert.deepEqual([run.status, run.pagesScanned, run.pagesFiled, run.pagesUnresolved], ['done', 60, 57, 3]);
  assert.deepEqual(block.filings.map((f) => [f.fileId, f.name, f.folderId, f.run]), filedIn(g).map((f) => [f.id, f.name, f.parents[0], run.id]));
  assert.equal(outside({ ...stored(), rev: 0, updatedAt: '' }), outside({ ...year, rev: 0, updatedAt: '' }));
  assert.ok(said('fileSendResult').includes('57 pages filed + 3 not filed = 60 scanned'));
  await new Promise((r) => setTimeout(r, 60));   // announce() writes a tick later
  assert.equal(said('srLive'), 'Filed 28 of 28 confirmed sections. 57 pages filed + 3 not filed = 60 scanned. This filing’s report is below.');
  assert.ok(els.fileInterrupted.classes.has('hidden'), 'a run that ended is not shown as cut short');
});

await check('A RELOAD MID-RUN: the next load shows the run cut short, its filings and the open upload, before any scan is read; the run going on is not shown so', async () => {
  const year = reviewBackup();
  const { env, w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  /* Google never answers the third upload: the page is closed there. */
  let n = 0;
  let third;
  const reached = new Promise((r) => { third = r; });
  const g = driveFor(year);
  const deps = { ...depsFor(g), fetch: (...a) => (++n === 3 ? (third(), new Promise(() => {})) : g.fetch(...a)) };
  file.fileConfirmed(w.store, deps);
  await reached;
  file.paintFile(w.store);
  assert.ok(els.fileInterrupted.classes.has('hidden'), 'this page is filing it now');
  assert.equal(await file.fileConfirmed(w.store, deps), null, 'and a second tap starts nothing');
  await file.dropScanFiles(w.store, 'c_review30', [fileOf(SCAN), fileOf(SCAN)]);
  assert.equal(file.scanFor(w.store).status, 'done', 'two files dropped do not take the scan away from under it');

  w.close();
  file.forgetScans();
  const again = openWindow('A2', env);
  await again.store.boot();
  file.paintFile(again.store);
  assert.ok(!els.fileInterrupted.classes.has('hidden'));
  assert.equal(els.fileInterrupted.children.length, 1);
  assert.equal(els.fileInterrupted.children[0].className, 'pf-callout pf-callout-caution');
  const words = said('fileInterrupted');
  const { filings, runs } = stored().portfolios;
  assert.equal(filings.length, 2);
  assert.ok(/Filing Block B scan\.pdf was cut short \(started \w{3} \d+, \d{4}, \d+:\d\d [ap]m\)\. 2 files were filed and recorded\./.test(words), words);
  assert.ok(words.includes('4 pages filed + 56 not known to be filed = 60 scanned'));
  for (const f of filings) assert.ok(words.includes(f.name));
  const [open] = runs[0].open;
  const s = year.students.find((x) => x.id === open.studentId);
  assert.ok(words.includes('Pages ' + open.pages.join('–') + ' (' + s.last + ', ' + s.first + '): the upload had started, so the file may or may not be in the folder.'));

  /* A read-only window: the run may be going on in the other one. */
  const reader = openWindow('B', env);
  await reader.store.boot();
  file.paintFile(reader.store);
  assert.ok(els.fileInterrupted.classes.has('hidden'));
});

await check('A READ-ONLY WINDOW files nothing: the button disabled, the line saying why, and a tap asks for no sign-in', async () => {
  const year = reviewBackup();
  const { env } = await envOver(year);
  const b = openWindow('B', env);
  await b.store.boot();
  await readAndConfirm(b.store);
  assert.deepEqual([els.fileSendBtn.disabled, els.fileSendBtn.classes.has('primary')], [true, false]);
  assert.equal(said('fileSendStatus'), 'Portfolios is open in another window, so this one cannot file.');
  assert.equal(await file.fileConfirmed(b.store, { ensure: () => { throw new Error('asked'); } }), null);
});

await check('STORAGE FULL MID-RUN: filing stops before the next upload and says why, and that the file is in the folder unrecorded', async () => {
  const year = reviewBackup();
  const { env, w } = await envOver(year);
  await readAndConfirm(w.store);
  const g = driveFor(year);
  let n = 0;
  const state = file.fileConfirmed(w.store, { ...depsFor(g), fetch: (...a) => { if (++n === 2) env.backend.failing = 99; return g.fetch(...a); } });
  /* Two saves fail, each tried again 400 ms later on the store's clock. */
  for (let k = 0; k < 200 && els.fileBody && file.scanFor(w.store).filing.status === 'filing'; k++) { await new Promise((r) => setTimeout(r, 5)); await env.clock.tick(400); }
  const out = (await state).out;
  assert.deepEqual([out.stopped, out.recorded, filedIn(g).length], ['save_failed', false, 2]);
  const words = said('fileSendResult');
  assert.ok(words.includes('Filed 2 of 28 confirmed sections, then filing stopped.'));
  assert.ok(words.includes('A save to this computer failed, so filing stopped'));
  assert.ok(words.includes('Free up space before filing again.'));
  assert.equal(words.split('It is in the folder, but Portfolios could not record it').length, 2, 'said of the one, not of the first');
});

await check('ANOTHER YEAR OPENED before filing begins: nothing is recorded or sent', async () => {
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  const g = driveFor(year);
  const state = await file.fileConfirmed(w.store, { ...depsFor(g), loadLibs: async () => { await w.store.createYear('2027-2028'); return libs; } });
  assert.ok(/Another school year was opened before filing began/.test(state.problem));
  assert.equal(g.log.length, 0);
  assert.deepEqual(stored().portfolios, year.portfolios, 'the year it was read in is as it was');
  assert.equal('portfolios' in w.store.getDoc(), false);
  await settleAll();
});

/* ── checked against Drive (WO-5.7), on the real store ── */

const LATER = () => '2027-01-08T09:00:00-05:00';   // long after any upload here, so the list is believed
const checkDeps = (g, more = {}) => ({ ensure: ok, fetch: g.fetch, token: TOKEN, now: LATER, ...more });
const pressed = (id, hook) => els[id].querySelectorAll('[' + hook + ']').filter((b) => !b.disabled);

/* A run cut short in window A: upload 2 made its file and the page closed before Google's answer came (`lands`), or
   the page closed before it made one. Then a new window on the same year. */
async function cutShort(year, g, lands) {
  const { env, w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  let n = 0;
  let reach;
  const reached = new Promise((r) => { reach = r; });
  file.fileConfirmed(w.store, { ...depsFor(g), fetch: async (...a) => {
    if (++n !== 2) return g.fetch(...a);
    if (lands) await g.fetch(...a);
    reach();
    return new Promise(() => {});
  } });
  await reached;
  await settleAll();
  w.close();
  file.forgetScans();
  forgetChecks();
  const again = openWindow('A2', env);
  await again.store.boot();
  file.paintFile(again.store);
  return { store: again.store, stored, env };
}

await check('WO-5.7: CUT SHORT, AND IT LANDED: offered in the callout, nothing asked or written without a tap; recorded, it is a filing, once', async () => {
  const year = reviewBackup();
  const g = driveFor(year);
  const { store, stored } = await cutShort(year, g, true);
  assert.equal(pressed('fileInterrupted', 'data-drive-check').length, 1, 'offered');
  assert.ok(said('fileInterrupted').includes('Check against Drive finds out what landed'));
  const sent = g.log.length;
  const before = JSON.stringify(stored());
  await settleAll();
  assert.equal(g.log.length, sent, 'and not run by itself');

  await file.checkDrive(store, checkDeps(g));
  assert.equal(g.log.length, sent + 1);
  const open = stored().portfolios.runs[0].open[0];
  assert.ok(said('driveCheckResult').includes('1 upload cut short did land. To record as filed:'));
  assert.ok(said('driveCheckResult').includes(open.name));
  assert.equal(JSON.stringify(stored()), before, 'looking writes nothing');

  /* Left as it is, then checked again and recorded. */
  assert.equal(file.closeDriveCheck(store), true);
  assert.ok(els.driveCheckResult.classes.has('hidden'));
  assert.equal(await file.recordDriveCheck(store), null, 'nothing shown, nothing to record');
  assert.equal(JSON.stringify(stored()), before);
  await file.checkDrive(store, checkDeps(g));
  const rev = stored().rev;
  assert.equal((await file.recordDriveCheck(store)).ok, true);
  assert.equal(stored().rev, rev + 1, 'one save');
  const { filings, runs } = stored().portfolios;
  assert.equal(filings.length, 2);
  const landed = [...g.files.values()].find((f) => f.name === open.name);
  assert.deepEqual({ ...filings[1], id: '' }, { id: '', run: runs[0].id, studentId: open.studentId, assignmentId: open.assignmentId,
    folderId: open.folderId, fileId: landed.id, name: open.name, pages: open.pages });
  assert.deepEqual([runs[0].open, runs[0].status], [undefined, 'filing'], 'its other pages are in no list, so it is still cut short');
  assert.ok(said('fileInterrupted').includes('4 pages filed + 56 not filed = 60 scanned'));
  assert.equal(pressed('fileInterrupted', 'data-drive-check').length, 0, 'nothing in doubt any more');
  assert.ok(said('driveCheckResult').includes('Recorded: 1 upload as filed.') && said('driveCheckResult').includes('The record and Drive agree.'));
  assert.equal(await file.recordDriveCheck(store), null, 'a second tap has nothing to add');
  assert.equal(stored().portfolios.filings.length, 2);
  assert.equal(outside(stored()).replace(/"rev":\d+,"updatedAt":"[^"]*"/, ''), outside(JSON.parse(before)).replace(/"rev":\d+,"updatedAt":"[^"]*"/, ''), 'nothing outside the block');
});

await check('WO-5.7: CUT SHORT, AND IT DID NOT LAND: closed as not uploaded, then its section filed again from the scan, under the same name', async () => {
  const year = reviewBackup();
  const g = driveFor(year);
  const { store, stored } = await cutShort(year, g, false);
  const open = stored().portfolios.runs[0].open[0];
  await file.checkDrive(store, checkDeps(g, { now: () => open.at }));
  assert.ok(said('driveCheckResult').includes('started only a few minutes ago'), 'too soon to say');
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0);
  /* The clock was set back an hour since: still nothing to record, and not "a few minutes ago". */
  const hourBefore = new Date(Date.parse(open.at) - 60 * 60 * 1000).toISOString();
  await file.checkDrive(store, checkDeps(g, { now: () => hourBefore }));
  assert.ok(said('driveCheckResult').includes('is ahead of this computer’s clock'));
  assert.ok(!/a few minutes ago|in five minutes/.test(said('driveCheckResult')));
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0);
  await file.checkDrive(store, checkDeps(g));
  assert.ok(said('driveCheckResult').includes('1 upload cut short is not in Drive. To record as not uploaded'));
  assert.equal((await file.recordDriveCheck(store)).ok, true);
  const run = stored().portfolios.runs[0];
  assert.deepEqual([run.open, run.unresolved], [undefined, [{ pages: open.pages, reason: 'not_uploaded', studentId: open.studentId, assignmentId: open.assignmentId }]]);

  await readAndConfirm(store);
  for (const k of [...file.scanFor(store).confirmed]) if (k !== open.pages[0]) file.toggleConfirm(store, k);
  const state = await file.fileConfirmed(store, depsFor(g));
  assert.equal(state.out.filed, 1);
  assert.equal(state.out.sections.find((a) => a.status === 'filed').name, open.name);
  assert.equal([...g.files.values()].filter((f) => f.name === open.name).length, 1);
});

await check('WO-5.7: WITH THE SCAN STILL ON SCREEN: a "May be filed" row follows the record, filed when it landed, ready to confirm when it did not', async () => {
  for (const lands of [true, false]) {
    const year = reviewBackup();
    const { w, stored } = await envOver(year);
    const g = driveFor(year);
    await readAndConfirm(w.store);
    forgetChecks();
    let n = 0;
    await file.fileConfirmed(w.store, { ...depsFor(g), fetch: async (...a) => {
      if (++n !== 4) return g.fetch(...a);
      if (lands) await g.fetch(...a);
      return reply(503, {});
    } });
    const open = stored().portfolios.runs[0].open[0];
    const row = () => file.paintFile(w.store).find((r) => r.key === open.pages[0]);
    assert.ok(row().flags.some((f) => f.badge === 'May be filed'));
    await file.checkDrive(w.store, checkDeps(g));
    await file.recordDriveCheck(w.store);
    const run = stored().portfolios.runs[0];
    assert.deepEqual([run.status, run.open], ['done', undefined], 'it had reached its end');
    assert.equal(run.pagesFiled + run.pagesUnresolved, run.pagesScanned);
    assert.equal(run.pagesFiled, stored().portfolios.filings.reduce((k, f) => k + f.pages[1] - f.pages[0] + 1, 0));
    assert.ok(els.fileSendResult.classes.has('hidden'), 'the result that said it may or may not be there is gone');
    if (lands) { assert.deepEqual([row().filed, row().file], [true, open.name]); continue; }
    assert.deepEqual([row().ready, row().filed, row().file], [true, false, open.name]);
    file.toggleConfirm(w.store, open.pages[0]);
    const state = await file.fileConfirmed(w.store, depsFor(g));
    assert.equal(state.out.filed, 1);
    assert.equal(row().filed, true);
  }
});

await check('WO-5.7: A RECORD LOST: every tagged file is offered, and confirming restores them; another year\'s are shown and left', async () => {
  const year = reviewBackup();
  const { w } = await envOver(year);
  const g = driveFor(year);
  await readAndConfirm(w.store);
  await file.fileConfirmed(w.store, depsFor(g));
  g.add({ name: 'Last year - Someone, Else.pdf', mimeType: 'application/pdf', appProperties: { pf: '1', studentId: 'RV99ZZ', assignmentId: 'a_lastyear01', runId: 'rn_lastyear01', pages: '1-2' } });
  file.forgetScans();
  forgetChecks();

  const { w: b, stored } = await envOver(reviewBackup());   // the backup from before any filing
  await file.checkDrive(b.store, checkDeps(g));
  const words = said('driveCheckResult');
  assert.ok(words.includes('28 filed PDFs are in Drive and not on this year’s record.'));
  assert.ok(words.includes('Last year - Someone, Else.pdf: filed for an assignment this year does not have'));
  assert.equal(stored().portfolios.filings.length, 0, 'looking restores nothing');
  await file.recordDriveCheck(b.store);
  const { filings, runs } = stored().portfolios;
  assert.equal(filings.length, 28);
  assert.deepEqual(new Set(filings.map((f) => f.fileId)), new Set(filedIn(g).filter((f) => !/Last year/.test(f.name)).map((f) => f.id)));
  assert.ok(filings.every((f) => f.run === runs[0].id && f.restored === LATER() && f.folderId));
  assert.deepEqual([runs.length, runs[0].status, Object.keys(runs[0]).sort()], [1, 'restored', ['at', 'id', 'status']]);
  assert.ok(els.fileInterrupted.classes.has('hidden'), 'and it is no run cut short');
  await file.checkDrive(b.store, checkDeps(g));
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0);
});

await check('WO-5.7: GONE: a file in the trash and one deleted are named and nothing is written; goneFilings() has them, and forgets a file put back', async () => {
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  const g = driveFor(year);
  await readAndConfirm(w.store);
  await file.fileConfirmed(w.store, depsFor(g));
  forgetChecks();
  assert.equal(goneFilings(w.store), null, 'no check has run');
  const [a, b] = stored().portfolios.filings;
  g.files.get(a.fileId).trashed = true;
  const kept = g.files.get(b.fileId);
  g.files.delete(b.fileId);
  const before = JSON.stringify(stored());
  await file.checkDrive(w.store, checkDeps(g));
  const words = said('driveCheckResult');
  assert.ok(words.includes(a.name + ', in Drive’s trash') && words.includes(b.name + ', no longer listed'));
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0, 'nothing to record');
  assert.deepEqual(goneFilings(w.store), new Set([a.id, b.id]));
  g.files.get(a.fileId).trashed = false;
  g.files.set(b.fileId, kept);
  await file.checkDrive(w.store, checkDeps(g));
  assert.deepEqual(goneFilings(w.store), new Set());
  assert.equal(JSON.stringify(stored()), before);
});

await check('WO-5.7: ANOTHER ACCOUNT, an empty list: nothing is called gone, no upload is closed, and the screen says why', async () => {
  const year = reviewBackup();
  const { store, stored } = await cutShort(year, driveFor(year), false);
  const before = JSON.stringify(stored());
  await file.checkDrive(store, checkDeps(driveFor(year)));
  const words = said('driveCheckResult');
  assert.ok(words.includes('The one file on this year’s record is not in Google’s list.') && words.includes('another Google account'), words);
  assert.ok(words.includes('1 upload cannot be settled yet'));
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0);
  assert.equal(goneFilings(store).size, 0);
  assert.equal(JSON.stringify(stored()), before);
});

await check('WO-5.7: EACH REFUSAL says so and changes nothing; ensureToken() is asked before anything is awaited', async () => {
  const year = reviewBackup();
  const { store, stored } = await cutShort(year, driveFor(year), true);
  const before = JSON.stringify(stored());
  const said1 = async (deps) => { await file.checkDrive(store, deps); assert.equal(els.driveCheckResult.className, 'pf-callout pf-callout-danger'); return said('driveCheckResult'); };
  let asked = 0;
  const g = driveFor(year);
  const pending = file.checkDrive(store, checkDeps(g, { ensure: () => { asked++; return { ok: false, reason: 'popup_closed' }; } }));
  assert.equal(asked, 1, 'inside the tap');
  await pending;
  assert.deepEqual([g.log.length, /closed before it finished, so nothing was checked and nothing has changed/.test(said('driveCheckResult'))], [0, true]);
  let dropped = 0;
  const down = () => { throw new TypeError('Failed to fetch'); };
  assert.ok((await said1(checkDeps(driveFor(year, [], { on: { filed: () => reply(401, {}) } }), { refused: () => { dropped++; } }))).includes('not signed in to Google'));
  assert.equal(dropped, 1);
  assert.ok((await said1(checkDeps(driveFor(year, [], { on: { filed: down } })))).includes('Google could not be reached'));
  assert.ok((await said1(checkDeps(driveFor(year, [], { on: { filed: () => reply(500, {}) } })))).includes('(its answer: 500)'));
  assert.equal(goneFilings(store), null, 'a check refused is no check');
  assert.equal(JSON.stringify(stored()), before);
});

await check('WO-5.7: STALE: anything recorded since the list was asked for, or a read-only window, and nothing of the check is written', async () => {
  const year = reviewBackup();
  const g = driveFor(year);
  const { store, stored } = await cutShort(year, g, true);
  await file.checkDrive(store, checkDeps(g));
  const put = (fn) => { const saved = store.core.update(fn); store.flush(); return saved; };
  await put((b) => { b.filings.push({ id: 'fl_other', run: b.runs[0].id, studentId: 'x', assignmentId: 'y', fileId: 'another', name: 'z.pdf', pages: [59, 60] }); });
  file.paintFile(store);
  assert.ok(said('driveCheckResult').includes('The record has changed since this check'));
  assert.equal(pressed('driveCheckResult', 'data-drive-record').length, 0);
  const before = JSON.stringify(stored().portfolios);
  assert.deepEqual(await file.recordDriveCheck(store), { ok: false, reason: 'changed' });
  assert.equal(JSON.stringify(stored().portfolios), before);

  /* Recorded while Google was answering. */
  await file.checkDrive(store, checkDeps(g, { fetch: async (...a) => { await put((b) => { b.filings.pop(); }); return g.fetch(...a); } }));
  assert.ok(said('driveCheckResult').includes('Check against Drive again'));

  /* A read-only window asks nothing. */
  const reader = { ...store, editState: () => ({ editing: false }) };
  const n = g.log.length;
  assert.equal(await file.checkDrive(reader, checkDeps(g)), null);
  assert.equal(g.log.length, n);
  file.paintFile(reader);
  assert.equal(els.driveCheckBtn.disabled, true);
});

await check('WO-5.7: WHILE A RUN GOES ON OR IS PAUSED nothing is checked: its open upload is live', async () => {
  const year = reviewBackup();
  const { w } = await envOver(year);
  await readAndConfirm(w.store);
  forgetChecks();
  let n = 0;
  const g = driveFor(year);
  const run = file.fileConfirmed(w.store, { ...depsFor(g), fetch: (...a) => { if (++n === 2) throw new TypeError('Failed to fetch'); return g.fetch(...a); } });
  while (!(file.scanFor(w.store).filing || {}).paused) await settleAll();
  const sent = g.log.length;
  assert.equal(await file.checkDrive(w.store, checkDeps(g)), null);
  assert.deepEqual([g.log.length, els.driveCheckBtn.disabled], [sent, true]);
  assert.ok(said('driveCheckStatus').includes('Wait until filing ends'));
  file.stopFiling(w.store);
  await run;
  assert.equal(els.driveCheckBtn.disabled, false);
});

/* ── the same scan chosen again (WO-5.8), on the real store ── */

/* The scan read again, as after a reload: nothing confirmed. `name` is what the file is called now. */
async function readAgain(store, bytes = SCAN, name = 'Block B scan.pdf', deps = readDeps) {
  file.forgetScans();
  const scan = await file.readScanFile(store, 'c_review30', fileOf(bytes, name), deps);
  assert.equal(scan.status, 'done');
  return file.paintFile(store);
}
const uploads = (g) => g.log.filter((q) => q.step === 'upload').length;

await check('WO-5.8: AFTER A RUN THAT ENDED, the scan chosen again under another name: every filed section is locked, Confirm all ready leaves it out, and nothing can be sent', async () => {
  const { w, stored } = await envOver(reviewBackup());
  const g = driveFor(reviewBackup());
  await readAndConfirm(w.store);
  const left = file.paintFile(w.store).filter((r) => r.ready)[6];
  file.toggleConfirm(w.store, left.key);
  await file.fileConfirmed(w.store, depsFor(g));
  const names = new Map(stored().portfolios.filings.map((f) => [f.pages[0], f.name]));

  const rows = await readAgain(w.store, SCAN, 'renamed by the copier.pdf');
  assert.equal(rows.filter((r) => r.filed && r.locked).length, 27);
  for (const r of rows.filter((x) => x.filed)) assert.deepEqual([r.file, r.fileWhy], [names.get(r.key), 'Filed under this name']);
  assert.ok(els.fileInterrupted.classes.has('hidden'));
  assert.equal(els.scanSum.textContent, '57 pages ready or filed + 3 unresolved = 60 scanned');
  assert.equal(said('fileSendStatus'), 'Confirm a section to file it. What is filed from this scan is locked, and is not sent again. To file a section a second time, use File again… on its row.');
  assert.equal(file.toggleConfirm(w.store, rows.find((r) => r.filed).key), null);
  assert.equal(file.confirmAllReady(w.store), 1);
  assert.equal(els.fileSendBtn.textContent, 'File 1 confirmed section');
  await file.fileConfirmed(w.store, depsFor(g));
  assert.deepEqual([uploads(g), new Set(filedIn(g).map((f) => f.name)).size, stored().portfolios.runs.length], [28, 28, 2]);
  assert.ok(said('fileSendResult').includes(' filed before + 3 not filed = 60 scanned'));
  await readAgain(w.store);
  assert.equal(file.confirmAllReady(w.store), 0);
  assert.equal(els.fileSendBtn.disabled, true);
});

await check('WO-5.8: AFTER A RUN CUT SHORT: its files locked, its upload in doubt held, the callout and the line say File goes on with it; then it does, one run, nothing twice', async () => {
  for (const lands of [true, false]) {
    const year = reviewBackup();
    const g = driveFor(year);
    const { store, stored } = await cutShort(year, g, lands);
    assert.ok(said('fileInterrupted').includes('To go on with it, choose Block B scan.pdf again: what is filed, or may be, is locked'));
    const rows = await readAgain(store);
    const [one] = rows.filter((r) => r.filed);
    const [doubt] = rows.filter((r) => r.flags.some((f) => f.badge === 'May be filed'));
    assert.deepEqual([rows.filter((r) => r.filed).length, doubt.locked, doubt.ready, doubt.twice, !!one.twice], [1, true, false, null, true]);
    assert.ok(doubt.flags[0].text.includes('the record does not say how it ended'), doubt.flags[0].text);
    assert.ok(said('fileInterrupted').includes('This is that scan. What is filed, or may be, is locked below. Confirm the rest, and File goes on from there.'));
    assert.equal(pressed('fileInterrupted', 'data-drive-check').length, 1);
    await new Promise((r) => setTimeout(r, 60));
    assert.ok(said('srLive').includes('1 filed already and locked. This scan’s filing was cut short'), said('srLive'));
    const before = uploads(g);
    assert.equal(file.confirmAllReady(store), 25, '26 less the long one (WO-4.16)');
    sweepAndLong(store);
    assert.ok(said('fileSendStatus').startsWith('This goes on with the filing that was cut short, with 1 file filed so far.'));
    const lines = [];
    const going = file.fileConfirmed(store, { ...depsFor(g), fetch: (...a) => { lines.push(said('fileSendStatus')); return g.fetch(...a); } });
    await going;
    assert.ok(/^Filing 2 of 27: .*… 1 of 27 filed\.$/.test(lines[0]) && /^Filing 27 of 27: .*… 26 of 27 filed\.$/.test(lines.at(-1)), lines[0]);
    const { runs, filings } = stored().portfolios;
    assert.deepEqual([uploads(g) - before, runs.length, filings.length, new Set(filings.map((f) => f.pages[0])).size], [26, 1, 27, 27]);
    assert.ok(!filings.some((f) => f.pages[0] === doubt.key), 'the one in doubt was not sent');
    assert.ok(said('fileSendResult').includes(': not sent, since an upload cut short earlier may have put it in the folder.'));

    /* The check settles it: filed, or its section unlocked and filed in a run of its own. */
    await file.checkDrive(store, checkDeps(g));
    await file.recordDriveCheck(store);
    assert.deepEqual([stored().portfolios.runs[0].status, rowOf(store, doubt.key).filed], ['done', lands]);
    await readAgain(store);
    assert.ok(els.fileInterrupted.classes.has('hidden'), 'and it is no longer cut short');
    assert.equal(file.confirmAllReady(store), lands ? 0 : 1);
    if (!lands) await file.fileConfirmed(store, depsFor(g));
    assert.equal(new Set(filedIn(g).map((f) => f.name)).size, 28);
    assert.equal(filedIn(g).length, 28, 'every section once');
  }
});

await check('WO-5.8: A DIFFERENT SCAN does not go on with it, says so by both names, and is reviewed and filed as its own; the run cut short stays as it was', async () => {
  const year = reviewBackup();
  const g = driveFor(year);
  const { store, stored } = await cutShort(year, g, true);
  const cut = JSON.stringify(stored().portfolios.runs[0]);
  const other = await scanPdf(plan.length);
  other[other.length - 1] = 32;   // the same pages in other bytes
  assert.notDeepEqual(other, SCAN);
  const rows = await readAgain(store, other, 'Block C scan.pdf');
  assert.equal(rows.filter((r) => r.locked).length, 0);
  assert.ok(said('fileInterrupted').includes('Block C scan.pdf is a different scan, so it does not go on with this filing. You can review it and file it as its own. To go on with it, choose Block B scan.pdf again'));
  sweepAndLong(store);
  assert.ok(said('fileSendStatus').startsWith('Each confirmed section becomes its own PDF'));
  const state = await file.fileConfirmed(store, depsFor(g));
  assert.deepEqual([state.out.filed, state.out.resumed], [28, false]);
  assert.equal(JSON.stringify(stored().portfolios.runs[0]), cut);
  assert.deepEqual([stored().portfolios.runs.length, stored().portfolios.runs[1].scan.name], [2, 'Block C scan.pdf']);
  assert.ok(!els.fileInterrupted.classes.has('hidden'));
});

await check('WO-5.8: SPLIT AND ASSIGNED BY HAND, filed, and the scan chosen again: the pages are locked as they were filed, not as they are read, and none goes to another student', async () => {
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  const g = driveFor(year);
  let rows = await readAgain(w.store);
  const long = rows.filter((r) => r.ready).sort((a, b) => b.pages - a.pages)[0];
  file.toggleSplit(w.store, long.key);
  file.splitHere(w.store, long.from + 1);
  file.toggleAssign(w.store, long.from + 1);
  const other = year.students.find((s) => s.folderId && long.title !== s.last + ', ' + s.first);
  file.typeReviewSearch(w.store, { value: other.id });
  file.pickStudent(w.store, long.from + 1, file.scanFor(w.store).choices.get(long.from + 1).ids.indexOf(other.id));
  /* Hers now has fewer pages than were printed, and his is one more of his: only what is ready can go. */
  rows = file.paintFile(w.store);
  const mine = rows.filter((r) => r.key === long.from || r.key === long.from + 1);
  if (mine.some((r) => r.duplicate)) file.keepBothSections(w.store, long.from + 1);
  const sent = file.paintFile(w.store).filter((r) => r.ready && (r.key === long.from || r.key === long.from + 1));
  assert.ok(sent.length >= 1);
  for (const r of sent) file.toggleConfirm(w.store, r.key);
  await file.fileConfirmed(w.store, depsFor(g));
  const filings = stored().portfolios.filings;
  assert.equal(filings.length, sent.length);

  rows = await readAgain(w.store);
  for (const f of filings) {
    const r = rows.find((x) => x.key === f.pages[0]);
    assert.deepEqual([r.filed, r.from, r.to, r.file], [true, ...f.pages, f.name]);
  }
  file.confirmAllReady(w.store);
  const g2 = driveFor(year);
  await file.fileConfirmed(w.store, depsFor(g2));
  const pages = new Set(filings.flatMap((f) => Array.from({ length: f.pages[1] - f.pages[0] + 1 }, (_, k) => f.pages[0] + k)));
  for (const f of filedIn(g2)) for (const p of await widthsOf(f.bytes)) assert.ok(!pages.has(p), 'page ' + p + ' went out twice');
  assert.equal(els.scanSum.textContent.endsWith('= 60 scanned'), true);
});

await check('WO-5.8: FILE AGAIN on one filed row: the panel says the (2), and only it is filed, though others are confirmed; then (3); refused, the first still counts as filed', async () => {
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  const g = driveFor(year);
  await readAndConfirm(w.store);
  const skip = file.paintFile(w.store).filter((r) => r.ready).slice(0, 3).map((r) => r.key);
  for (const k of skip) file.toggleConfirm(w.store, k);
  await file.fileConfirmed(w.store, depsFor(g));
  await readAgain(w.store);
  file.confirmAllReady(w.store);
  const row = file.paintFile(w.store).filter((r) => r.filed)[2];
  const plain = row.file;
  assert.deepEqual([row.twice.suffix, row.twice.file], ['(2)', plain.replace('.pdf', ' (2).pdf')]);
  assert.equal(els.reviewList.querySelectorAll('[data-file-twice-open]').length, 25, 'one on each filed row');
  assert.equal(await file.fileTwice(w.store, row.key, depsFor(g)), null, 'not before its panel says the name');
  assert.equal(file.toggleTwice(w.store, String(row.key)), true);
  assert.equal(els.reviewList.querySelectorAll('[data-file-twice]').length, 1);
  assert.ok(els.reviewList.textContent.includes(row.twice.file));
  assert.equal(onRow('data-file-twice', row.key).textContent, 'File again as (2)');
  assert.equal(document.activeElement, onRow('data-file-twice', row.key));
  const other = file.paintFile(w.store).filter((r) => r.filed)[5];
  file.toggleTwice(w.store, other.key);
  assert.equal(els.reviewList.querySelectorAll('[data-file-twice]').length, 1, 'one panel at a time');
  file.toggleTwice(w.store, row.key);

  const n = uploads(g);
  const state = await file.fileTwice(w.store, row.key, depsFor(g));
  assert.deepEqual([state.out.filed, uploads(g) - n, filedIn(g).at(-1).name, state.out.resumed], [1, 1, row.twice.file, false]);
  assert.ok(said('fileSendResult').includes('Filed again, as a file of its own.') && !said('fileSendResult').includes('its row said'));
  assert.equal(file.scanFor(w.store).confirmed.size, 3, 'what was confirmed still is, and was not sent');
  let now = rowOf(w.store, row.key);
  assert.deepEqual([now.file, now.fileWhy, now.twice.suffix], [row.twice.file, 'Filed under this name. Also filed from these pages: ' + plain, '(3)']);

  file.toggleTwice(w.store, row.key);
  const no = driveFor(year, [], { on: { upload: () => reply(403, {}) } });
  await file.fileTwice(w.store, row.key, depsFor(no));
  now = rowOf(w.store, row.key);
  assert.deepEqual([now.filed, now.file, now.flags.at(-1).badge, now.twice.suffix], [true, row.twice.file, 'Not filed again', '(3)']);
  assert.ok(said('fileSendResult').includes('Not filed again.') && said('fileSendResult').includes('The file already there is as it was.'));
  const sum = /(\d+) pages filed \+ (\d+) filed before \+ (\d+) not filed = 60 scanned/.exec(said('fileSendResult')).slice(1).map(Number);
  assert.equal(sum[0], 0);
  assert.equal(sum[1], new Set(stored().portfolios.filings.flatMap((f) => Array.from({ length: f.pages[1] - f.pages[0] + 1 }, (_, k) => f.pages[0] + k))).size);

  /* No answer: filed all the same, a second file in doubt, and not again until a check. */
  file.toggleTwice(w.store, row.key);
  await file.fileTwice(w.store, row.key, { ...depsFor(g), fetch: () => Promise.reject(new TypeError('Failed to fetch')) });
  now = rowOf(w.store, row.key);
  assert.deepEqual([now.filed, now.twice, now.flags.at(-1).badge], [true, null, 'Second file?']);
  await readAgain(w.store);
  now = rowOf(w.store, row.key);
  assert.deepEqual([now.filed, now.twice, now.flags.at(-1).badge], [true, null, 'Second file?'], 'from the record too');
  assert.ok(said('fileInterrupted').includes('ended with an upload in doubt') && said('fileInterrupted').includes(' not filed = 60 scanned'), said('fileInterrupted'));
  await file.checkDrive(w.store, checkDeps(g));
  await file.recordDriveCheck(w.store);
  assert.equal(rowOf(w.store, row.key).twice.suffix, '(3)');
});

await check('WO-5.8: EACH SECTION\'S STATE while a run goes on: waiting, uploading, filed, refused, and the running count', async () => {
  const { w } = await envOver(reviewBackup());
  const g = driveFor(reviewBackup());
  await readAndConfirm(w.store);
  const badges = () => { const n = {}; for (const r of els.reviewList.children) { const b = r.all().filter((k) => k.classes.has('badge'))
    .map((k) => k.textContent).find((t) => /Waiting|Uploading|Filed|Ready|Held/.test(t)); n[b] = (n[b] || 0) + 1; } return n; };
  const seen = [];
  let n = 0;
  await file.fileConfirmed(w.store, { ...depsFor(g), fetch: (...a) => { seen.push([badges(), said('fileSendStatus')]); return ++n === 2 ? Promise.resolve(reply(403, {})) : g.fetch(...a); } });
  assert.deepEqual(seen[0][0], { '✕Held': 2, '↻Uploading': 1, '⏳Waiting': 27 });
  assert.deepEqual(seen[3][0], { '✕Held': 3, '✓Filed': 2, '↻Uploading': 1, '⏳Waiting': 24 });
  assert.ok(/^Filing 4 of 28: .*… 2 of 28 filed\.$/.test(seen[3][1]), seen[3][1]);
  assert.deepEqual(badges(), { '✕Held': 3, '✓Filed': 27 });
});

await check('WO-5.8: RESTORED WITH NO SCAN ON RECORD: nothing is locked, and each row says it may have been this scan', async () => {
  const year = reviewBackup();
  const { w } = await envOver(year);
  const g = driveFor(year);
  await readAndConfirm(w.store);
  await file.fileConfirmed(w.store, depsFor(g));
  forgetChecks();
  const { w: b } = await envOver(reviewBackup());
  await file.checkDrive(b.store, checkDeps(g));
  await file.recordDriveCheck(b.store);
  const rows = (await readAgain(b.store)).filter((r) => r.ready);
  assert.equal(rows.length, 28);
  assert.ok(rows.every((r) => !r.locked && r.file.endsWith(' (2).pdf') && r.flags.some((f) => !f.firm && f.badge === 'Filed before?')));
});

/* The report open now, as the screen draws it. */
const reportNow = () => { const p = els.reportList.all().find((k) => k.classes.has('report')); return p ? p.textContent : ''; };
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

await check('WO-5.9: AS A RUN ENDS its report opens: every filed, refused and unresolved section on disk, the arithmetic and the SHA-256; after a reload the same report is a tap away', async () => {
  forgetReports();
  const year = reviewBackup();
  const { env, w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  file.toggleConfirm(w.store, file.paintFile(w.store).filter((r) => r.ready)[4].key);
  let n = 0;
  const g = driveFor(year, [], { on: { upload: () => (++n === 2 ? reply(403, {}) : undefined) } });
  await file.fileConfirmed(w.store, depsFor(g));
  const block = stored().portfolios;
  const run = block.runs[0];
  assert.deepEqual([block.filings.length, run.refused.length, run.unresolved.length], [26, 1, 3]);
  const words = reportNow();
  for (const f of block.filings) assert.ok(words.includes(f.name) && words.includes(f.folderId), f.name);
  for (const e of [...run.refused, ...run.unresolved]) assert.ok(words.includes(e.pages[0] === e.pages[1] ? 'Page ' + e.pages[0] : 'Pages ' + e.pages[0] + '–' + e.pages[1]));
  assert.ok(/its answer: 403/.test(words) && /was ready, and was not confirmed/.test(words) && words.includes(sha(SCAN)) && words.includes('Block B scan.pdf'));
  assert.ok(words.includes(run.pagesFiled + ' pages filed + ' + run.pagesUnresolved + ' not filed = 60 scanned'));
  assert.ok(words.includes('Keep the paper and the scan until the filed copies are checked.'));

  /* The page loaded again, no scan chosen. */
  forgetReports();
  file.forgetScans();
  const again = openWindow('B', env);
  await again.store.boot();
  assert.equal(again.store.editState().editing, false, 'window A is still open and editing');
  file.paintFile(again.store);
  assert.equal(reportNow(), '');
  file.toggleRunReport(again.store, run.id);
  const timeless = (s) => s.replace(/read [A-Z][a-z]{2} \d.*?[ap]m\./, '');   // the minute it was read
  assert.equal(timeless(reportNow()), timeless(words), 'the same words, from the record; a window that cannot edit reads them too');
});

await check('WO-5.9: A RUN THAT FILED NOTHING, every folder refusing, has its report, and is on the list', async () => {
  forgetReports();
  const year = reviewBackup();
  const { w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  await file.fileConfirmed(w.store, depsFor(driveFor(year, [], { on: { upload: () => reply(403, {}) } })));
  assert.equal((stored().portfolios.filings || []).length, 0);
  const words = reportNow();
  assert.ok(words.includes('None. No file was filed.') && words.includes('0 pages filed + 60 not filed = 60 scanned') && words.includes('Refused by Google: 28 sections, 57 pages'), words);
  assert.equal(els.reportList.children.length, 1);
});

await check('WO-5.9: CUT SHORT: its report after a reload claims only what is on record; settled by a check, it changes', async () => {
  forgetReports();
  forgetChecks();
  const year = reviewBackup();
  const { env, w, stored } = await envOver(year);
  await readAndConfirm(w.store);
  let n = 0;
  let third;
  const reached = new Promise((r) => { third = r; });
  const g = driveFor(year);
  file.fileConfirmed(w.store, { ...depsFor(g), fetch: (...a) => (++n === 3 ? (g.fetch(...a).then(() => third()), new Promise(() => {})) : g.fetch(...a)) });
  await reached;
  const id = stored().portfolios.runs[0].id;
  file.toggleRunReport(w.store, id);
  assert.ok(/This filing is going on now, or paused/.test(reportNow()) && /Not reached yet/.test(reportNow()));
  file.forgetScans();
  forgetReports();
  const b = await envOver(stored());
  file.paintFile(b.w.store);
  file.toggleRunReport(b.w.store, id);
  assert.ok(/was cut short before its end, with 1 upload in doubt/.test(reportNow()) && /Filed: 2 sections/.test(reportNow()) && /With nothing on record/.test(reportNow()));
  await file.checkDrive(b.w.store, checkDeps(g));
  await file.recordDriveCheck(b.w.store);
  assert.ok(/was cut short before its end\. It can be gone on with/.test(reportNow()) && /Filed: 3 sections/.test(reportNow()) && !/In doubt/.test(reportNow()), reportNow().slice(0, 300));
});

file.setFilingAllowedForTests(null);
console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

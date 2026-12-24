/* The run report on the screen and as a file (WO-5.9): app/shell/file-report.js, over a year made here. The
   report at the end of a real run, through the File screen, is in file-send.test.mjs ("WO-5.9:").

     - THE FILE lists every filed, refused and unresolved section of the record, the upload in doubt, the
       arithmetic and the scan's SHA-256; its name is a date and nothing else.
     - THE SCREEN AND THE FILE SAY THE SAME, from one reportOf().
     - THE FOLDER: its name only when it is the folder the student has now; otherwise NOT, and which is.
     - FREE TEXT IS ONE LINE: a scan's name with line breaks in it forges nothing.
     - EVERY REASON the core can record has words.
     - A READ-ONLY WINDOW reads and downloads. A restore changes what is shown. Every run can be reached.

   Every name and id is made up. Run:  node tools/tests/file-report.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => readFileSync(join(REPO, p), 'utf8');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── the stand-in page ─────────────────────────────────────────────────────────────────────── */

class FakeElement {
  constructor(tag) {
    this.tagName = tag; this.own = ''; this.children = []; this.attrs = {}; this.classes = new Set();
    const c = this.classes;
    this.classList = { contains: (x) => c.has(x), toggle: (x, on) => { if (on) c.add(x); else c.delete(x); } };
  }
  get textContent() { return this.own + this.children.map((k) => k.textContent).join('\n'); }
  set textContent(v) { this.own = String(v); this.children = []; }
  set className(v) { for (const x of String(v).split(/\s+/).filter(Boolean)) this.classes.add(x); }
  append(...kids) { this.children.push(...kids); }
  appendChild(k) { this.children.push(k); }
  remove() {}
  click() { clicked.push(this); }
  focus() { document.activeElement = this; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  all() { return this.children.flatMap((k) => [k, ...k.all()]); }
  querySelectorAll(sel) { const a = sel.slice(1, -1); return this.all().filter((k) => a in k.attrs); }
}
const clicked = [];
const blobs = [];
const IDS = { list: 'reportList', line: 'reportStatus', all: 'reportAll' };
const els = Object.fromEntries(['reportList', 'reportStatus', 'reportAll', 'srLive'].map((id) => [id, new FakeElement('div')]));
globalThis.document = { activeElement: null, body: new FakeElement('body'), getElementById: (id) => els[id] || null, createElement: (t) => new FakeElement(t) };
URL.createObjectURL = (b) => { blobs.push(b); return 'blob:x'; };
URL.revokeObjectURL = () => {};
const realSetTimeout = globalThis.setTimeout;
globalThis.setTimeout = (fn, ms) => { const t = realSetTimeout(fn, ms); t.unref(); return t; };

const R = await import('../../app/shell/file-report.js');
const { FILE_REFUSALS } = await import('../../app/core/logic/file-job.js');

/* ── a year ────────────────────────────────────────────────────────────────────────────────── */

const SHA = 'ab'.repeat(32);
const AT = '2026-12-24T23:30:05-05:00';   // the 25th in UTC
const year = () => ({
  docId: 'd1', year: '2026-2027', classes: [],
  students: [
    { id: 's1', last: 'Zoë-Núñez', first: 'Łucja', folderId: 'FOLDER_ONE', folderName: 'Łucja – Portfolio' },
    { id: 's2', last: 'Birch', first: 'Dov', folderId: 'FOLDER_TWO_NEW', folderName: 'Dov new' },
    { id: 's3', last: 'Cedar', first: 'Esme', folderId: 'FOLDER_LINK' },
    { id: 's4', last: 'Hazel', first: 'Gwen' },
  ],
  assignments: [{ id: 'a1', title: 'Crucible essay' }],
  portfolios: {
    v: 1,
    filings: [
      { id: 'f1', run: 'rn_1', studentId: 's1', assignmentId: 'a1', folderId: 'FOLDER_ONE', fileId: 'x1', name: 'Crucible essay - Zoë-Núñez, Łucja.pdf', pages: [1, 2] },
      { id: 'f2', run: 'rn_1', studentId: 's2', assignmentId: 'a1', folderId: 'FOLDER_TWO_OLD', fileId: 'x2', name: 'Crucible essay - Birch, Dov.pdf', pages: [3, 4] },
      { id: 'f3', run: 'rn_1', studentId: 's3', assignmentId: 'a1', folderId: 'FOLDER_LINK', fileId: 'x3', name: 'Crucible essay - Cedar, Esme.pdf', pages: [5, 5] },
      { id: 'f4', run: 'rn_1', studentId: 'gone', assignmentId: 'a1', folderId: 'FOLDER_GONE', fileId: 'x4', name: 'Crucible essay - Left, Lee.pdf', pages: [6, 6] },
    ],
    runs: [{
      id: 'rn_1', at: AT, status: 'filing', pagesScanned: 14, pagesFiled: 6, pagesUnresolved: 8,
      scan: { name: 'Block B\r\nUNRESOLVED\u2028- Forged, Line.pdf', bytes: 9, sha256: SHA },
      refused: [{ studentId: 's4', assignmentId: 'a1', pages: [7, 8], why: 'upload_refused', status: 403 }],
      unresolved: [{ pages: [9, 10], reason: 'leading_pages' }, { pages: [11, 12], reason: 'unknown_student', studentId: '2026-0099', assignmentId: 'a9' }],
      open: [{ studentId: 's4', assignmentId: 'a1', pages: [13, 14], name: 'Crucible essay - Hazel, Gwen (2).pdf', folderId: 'F4', at: AT }],
    }],
  },
});
const storeOf = (doc) => ({ holder: { doc }, getDoc() { return this.holder.doc; } });
const NOW = '2026-12-25T08:00:00-05:00';

/* ── the checks ────────────────────────────────────────────────────────────────────────────── */

await check('THE FILE\'S NAME IS A DATE AND NOTHING ELSE: the run\'s own, as written, never converted to UTC', () => {
  assert.equal(R.reportFileName(AT), '2026-12-24.txt');
  for (const bad of ['', undefined, 'Birch, Dov', '2026-12-24 Birch', '../2026-12-24T']) assert.equal(R.reportFileName(bad, NOW), '2026-12-25.txt');
});

await check('THE FILE lists every filed, refused and unresolved section, the upload in doubt, the arithmetic and the SHA-256, one line each', () => {
  const doc = year();
  const text = R.reportText(R.reportOf(doc, 'rn_1', { now: NOW }));
  assert.equal(text[0], '\uFEFF');
  assert.ok(!/[^\r]\n/.test(text), 'CRLF throughout');
  const lines = text.slice(1).split('\r\n');
  const under = (head) => { const i = lines.indexOf(head); assert.ok(i > 0, head + ' in:\n' + text); const end = lines.indexOf('', i); return lines.slice(i + 1, end).join('\n'); };
  const run = doc.portfolios.runs[0];
  const filed = under('FILED: 4 SECTIONS, 6 PAGES');
  for (const f of doc.portfolios.filings) assert.ok(filed.includes(f.name) && filed.includes(f.folderId), f.name);
  assert.ok(filed.includes('- Zoë-Núñez, Łucja\n    Pages 1–2: Crucible essay - Zoë-Núñez, Łucja.pdf'));
  assert.ok(under('REFUSED BY GOOGLE: 1 SECTION, 2 PAGES').startsWith('- Pages 7–8: Hazel, Gwen, Crucible essay\n    Refused: Google did not take the file (its answer: 403)'));
  assert.equal(under('UNRESOLVED: 2 SECTIONS, 4 PAGES'), '- Pages 9–10\n    Not sent: before the first cover sheet in the scan, so nobody’s.\n'
    + '- Pages 11–12: A student not in this year now (id 2026-0099), an assignment not in this year now\n    Not sent: the student was not in this year’s class lists.');
  assert.ok(/^- Pages 13–14: Hazel, Gwen.*\n.*\(2\)\.pdf\n.*may or may not be in the folder/.test(under('IN DOUBT: 1 SECTION, 2 PAGES')));
  assert.ok(lines.includes('SHA-256 of the scan: ' + run.scan.sha256));
  assert.ok(lines.includes('6 pages filed + 8 not known to be filed = 14 scanned'), text);
  assert.ok(lines.includes('Started: ' + 'Dec 24, 2026, 11:30 pm (' + AT + ')') || /Started: .* \(2026-12-24T23:30:05-05:00\)/.test(text));
  assert.ok(lines.includes('Filing id: rn_1') && lines.includes('Keep the paper and the scan until the filed copies are checked.'));
  assert.equal(new TextDecoder().decode(new TextEncoder().encode(text)), text.slice(1), 'UTF-8, its mark read as a mark');
});

await check('FREE TEXT IS ONE LINE: a scan\'s name with line breaks in it, a student\'s and a file\'s, forge no line', () => {
  const doc = year();
  doc.students[0].last = 'Zoë\nSHA-256 of the scan: 00';
  doc.portfolios.filings[0].name = 'a\r\n- b\u0085c\u202Efdp.pdf';
  const report = R.reportOf(doc, 'rn_1', { now: NOW });
  const lines = R.reportText(report).split('\r\n');
  assert.ok(lines.includes('Scan: Block B UNRESOLVED - Forged, Line.pdf'));
  assert.equal(lines.filter((l) => l === 'UNRESOLVED').length, 0);
  assert.equal(lines.filter((l) => l.startsWith('SHA-256 of the scan')).length, 1);
  assert.ok(lines.every((l) => !/[\u0000-\u001f\u007f-\u009f\u2028-\u202e]/.test(l)));
});

await check('THE FOLDER: named only when it is the one they have now; one changed since says NOT and which is; a link\'s is its id, as on the Roster screen; a student gone, the id alone', () => {
  const doc = year();
  const folder = (i) => R.reportOf(doc, 'rn_1').groups[0].items[i].lines[1];
  assert.equal(folder(0), 'Folder: Łucja – Portfolio (id FOLDER_ONE), the folder they have now.');
  assert.equal(folder(1), 'Folder: id FOLDER_TWO_OLD. This is NOT the folder they have now, which is Dov new (id FOLDER_TWO_NEW).');
  assert.equal(folder(2), 'Folder: id FOLDER_LINK, the folder they have now.');
  assert.equal(folder(3), 'Folder: id FOLDER_GONE.');
  delete doc.students[1].folderId;
  assert.equal(folder(1), 'Folder: id FOLDER_TWO_OLD. This is NOT the folder they have now: they have none.');
  delete doc.portfolios.filings[0].folderId;
  assert.ok(/^Folder: not on record\./.test(folder(0)));
});

await check('EVERY REASON the record can hold has words of its own (data-model.md § Runs)', () => {
  const model = read('docs/data-model.md');
  const list = /\*\*Reasons are the core's error names\*\* \(([\s\S]*?)\)/.exec(model)[1];
  const named = [...list.matchAll(/`(\w+)`/g)].map((m) => m[1]).filter((r) => !['upload_refused', 'not_signed_in'].includes(r));
  assert.ok(named.length > 15);
  /* What file-job.js writes to `unresolved` is a review reason or a why of a section that reached no upload. */
  const more = FILE_REFUSALS.filter((w) => !['upload_refused', 'not_signed_in', 'network', 'upload_error'].includes(w));
  for (const r of [...named, ...more]) assert.ok(!R.reasonLine(r).includes('on record'), r);
  assert.ok(R.reasonLine('toString').includes('“toString”'));
});

await check('WHAT EACH KIND OF RUN CLAIMS: going on, cut short, the other window\'s, restored, and one that filed nothing', () => {
  const doc = year();
  const run = doc.portfolios.runs[0];
  assert.ok(/^This filing ended with 1 upload in doubt\. Check against Drive/.test(R.reportOf(doc, 'rn_1').status));
  delete run.pagesFiled; delete run.pagesUnresolved; delete run.unresolved;
  let r = R.reportOf(doc, 'rn_1');
  assert.ok(/^This filing was cut short before its end, with 1 upload in doubt/.test(r.status));
  const left = r.groups.find((g) => g.head.startsWith('With nothing on record'));
  assert.deepEqual([left.items[0].head, r.groups.find((g) => g.head === 'Unresolved').none], ['Pages 9–12', 'None on record.']);
  assert.ok(/going on in the other Portfolios window, or it was cut short/.test(R.reportOf(doc, 'rn_1', { editing: false }).status));
  r = R.reportOf(doc, 'rn_1', { going: 'rn_1' });
  assert.ok(/going on now, or paused/.test(r.status) && r.groups.some((g) => g.head.startsWith('Not reached yet')) && !/cut short/.test(R.reportText(r)));

  doc.portfolios.runs = [{ id: 'rn_1', at: AT, status: 'restored' }];
  r = R.reportOf(doc, 'rn_1');
  assert.ok(/not on record, so there is nothing to add up to/.test(r.sum));
  assert.ok(r.groups.filter((g) => /Refused|Unresolved/.test(g.head)).every((g) => /^Not known/.test(g.none)), 'not "None"');
  assert.deepEqual(r.facts.filter((f) => f.value === 'not on record').map((f) => f.label), ['Scan', 'SHA-256 of the scan', 'Pages scanned']);

  doc.portfolios = { runs: [{ id: 'rn_1', at: AT, status: 'done', pagesScanned: 2, pagesFiled: 0, pagesUnresolved: 2, scan: { name: 'a.pdf', bytes: 1, sha256: SHA }, unresolved: [{ pages: [1, 2], reason: 'no_folder', studentId: 's4', assignmentId: 'a1' }] }] };
  r = R.reportOf(doc, 'rn_1');
  assert.deepEqual([r.groups[0].head, r.groups[0].none, r.sum], ['Filed', 'None. No file was filed.', '0 pages filed + 2 not filed = 2 scanned']);
});

await check('ON THE SCREEN: closed until tapped, the same words as the file, the desk rule, and the download; focus stays on its button', async () => {
  R.forgetReports();
  const store = storeOf(year());
  const paint = () => R.paintReports(IDS, store);
  paint();
  assert.ok(!els.reportList.textContent.includes(SHA));
  const btn = () => els.reportList.querySelectorAll('[data-report-open]')[0];
  btn().focus();
  assert.equal(R.toggleReport(store, 'rn_1', {}, paint), true);
  assert.equal(document.activeElement, btn(), 'the button drawn again has the focus');
  assert.deepEqual([btn().attrs['aria-expanded'], btn().own], ['true', 'Close the report']);
  const shown = els.reportList.textContent;
  const report = R.reportOf(store.getDoc(), 'rn_1');
  for (const words of [report.status, report.sum, SHA, R.KEEP_WORDS, ...report.facts.map((f) => f.value), ...report.groups.flatMap((g) => [g.head, g.none, ...g.items.flatMap((i) => [i.head, ...i.lines])])]) assert.ok(shown.includes(words), words);

  const name = R.downloadReport(store, 'rn_1', {}, paint);
  assert.deepEqual([name, clicked.at(-1).download], ['2026-12-24.txt', '2026-12-24.txt']);
  assert.equal(blobs.at(-1).type, 'text/plain;charset=utf-8');
  const text = await blobs.at(-1).text();
  for (const f of store.getDoc().portfolios.filings) assert.ok(text.includes(f.name));
  assert.ok(els.reportList.textContent.includes('Downloaded 2026-12-24.txt. Inside it are students’ names'));
  assert.equal(R.toggleReport(store, 'rn_1', {}, paint), false);
  assert.ok(!els.reportList.textContent.includes(SHA));
});

await check('THE RECORD CHANGED UNDER IT: a restore without the run closes it, another year shows its own, an unreadable record says so', () => {
  R.forgetReports();
  const store = storeOf(year());
  const paint = () => R.paintReports(IDS, store);
  R.openReport(store, 'rn_1');
  paint();
  assert.ok(els.reportList.textContent.includes(SHA));
  const { portfolios, ...bare } = year();
  store.holder.doc = bare;
  paint();
  assert.ok(els.reportList.classes.has('hidden') && /^No scan has been filed in this school year yet/.test(els.reportStatus.textContent));
  assert.equal(R.downloadReport(store, 'rn_1', {}, paint), '');
  store.holder.doc = { ...year(), docId: 'd2' };
  paint();
  assert.ok(!els.reportList.textContent.includes(SHA), 'closed in another year');
  store.holder.doc = { ...bare, portfolios: { runs: 'x' } };
  paint();
  assert.ok(/could not be read/.test(els.reportStatus.textContent));
  assert.equal(R.openReport(store, 'rn_1'), false);
});

await check('EVERY RUN CAN BE REACHED: 200 of them, ten shown, one open further down is shown too, then all', () => {
  R.forgetReports();
  const doc = year();
  doc.portfolios.runs = Array.from({ length: 200 }, (_, i) => ({ id: 'rn_' + i, at: new Date(Date.UTC(2026, 8, 1 + i)).toISOString(), status: 'done', pagesScanned: 1, pagesFiled: 0, pagesUnresolved: 1, scan: { name: i + '.pdf', bytes: 1, sha256: String(i) } }));
  const store = storeOf(doc);
  const paint = () => R.paintReports(IDS, store);
  const ids = () => els.reportList.querySelectorAll('[data-report-open]').map((b) => b.attrs['data-report-open']);
  paint();
  assert.deepEqual([ids().length, ids()[0], els.reportAll.own], [10, 'rn_199', 'Show all 200 filings']);
  R.openReport(store, 'rn_0');
  paint();
  assert.deepEqual([ids().length, ids().at(-1)], [11, 'rn_0']);
  R.showAllReports(store, IDS, paint);
  assert.equal(ids().length, 200);
  assert.ok(els.reportAll.classes.has('hidden'));
});

await check('IT READS AND NEVER WRITES OR SENDS; its hooks are wired, not on WRITE_CONTROLS, and its files on the worker\'s list', () => {
  const src = read('app/shell/file-report.js').replace(/\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/\.update\s*\(|\bfetch\s*\(|indexedDB|localStorage|sessionStorage|\.(?:src|href)\s*=|innerHTML|console\.|\.flush/.test(src));
  assert.deepEqual([...src.matchAll(/from\s+'([^']+)'/g)].map((m) => m[1]).sort(), ['../core/logic/run-record.js', '../core/logic/run-report.js',
    './backup-file.js', './file-review.js', './file-send.js', './hand-to-browser.js', './live-region.js', './year-document.js']);
  const shell = read('app/shell/shell.js');
  for (const h of ['data-report-open', 'data-report-download', 'data-report-all']) assert.ok(shell.includes("closest('[" + h + "]')"), h);
  assert.ok(!read('app/shell/edit-strip.js').includes('data-report'));
  const html = read('app/index.html');
  for (const id of Object.values(IDS)) assert.equal(html.split('id="' + id + '"').length, 2, id);
  for (const f of ['shell/file-report.js', 'shell/hand-to-browser.js', 'core/logic/run-report.js']) assert.ok(read('app/sw.js').includes("'./" + f + "'"), f);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

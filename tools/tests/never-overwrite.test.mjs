/* Never an overwrite (WO-5.5): nothing in app/google/ updates or replaces an existing file, and a resubmission
   is a new file beside the first.

     1. READ: every call app/google/ makes that is not a GET is on the list below, with its method, its
        address and what it touches, so a new or changed one fails until it is read and listed. There is no
        PATCH and no PUT, which are the only ways Drive's API writes to a file that exists (files.update, and
        its media upload). WHAT IS ON THE LIST THAT DOES CHANGE A FILE: the Docs batchUpdate and two DELETEs of
        export-tab.js, all on the app's own temporary copy of the prompt, never the teacher's Doc and never a
        filed PDF. The claim is no wider than that.
     2. RUN: the file job and the real upload against the stand-in Drive (lib/fake-google.mjs): a student's
        pair in two runs makes four files, and the earlier ones are the same bytes, name and tags after; a
        filed file deleted in Drive still counts; and an export with filed PDFs in Drive changes neither them
        nor the teacher's Doc.

   Every name and id is made up. Run:  node tools/tests/never-overwrite.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeGoogle, TOKEN } from './lib/fake-google.mjs';
import { loadVendored } from './lib/vendored.mjs';
import { createUploadPdf } from '../../app/google/upload-pdf.js';
import { exportTabPdf } from '../../app/google/export-tab.js';
import { fileSections } from '../../app/core/logic/file-job.js';

const GOOGLE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app', 'google');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── 1. read ───────────────────────────────────────────────────────────────────────────────── */

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

/* Every request() call's method and address, as written; request()'s own definition left out. */
function callsIn(src) {
  const out = [];
  for (const m of src.matchAll(/(function\s+)?(?<![\w$.])request\s*\(\s*send\s*,\s*([^,]+(?:\(\))?)\s*,\s*([^,]+?)\s*,\s*([^,\n]+)/g)) {
    if (!m[1]) out.push([m[3], m[4].trim()]);
  }
  return out;
}
const sources = Object.fromEntries(readdirSync(GOOGLE).filter((f) => /\.m?js$/.test(f))
  .map((f) => [f, code(readFileSync(join(GOOGLE, f), 'utf8'))]));

/* [file, method, address, what it touches] */
const WRITES = [
  ['export-tab.js', "'DELETE'", "DRIVE_API + '/' + enc(f.id)", 'a leftover copy the sweep found by its pfTemp tag, which only exportTabPdf() sets'],
  ['export-tab.js', "'DELETE'", "DRIVE_API + '/' + enc(copyId)", 'the copy this export made'],
  ['export-tab.js', "'POST'", "DRIVE_API + '/' + enc(docId) + '/copy?fields=id'", 'files.copy: a NEW file; the Doc is only read'],
  ['export-tab.js', "'POST'", "DOCS_API + enc(copyId) + ':batchUpdate'", 'the copy this export made: deleteTab'],
  ['snapshots.js', "'POST'", "DRIVE_API + '?fields=id'", 'files.create: the snapshots folder'],
  ['snapshots.js', "'POST'", "UPLOAD_API + '?uploadType=multipart&fields=' + enc('id", 'files.create: a prompt snapshot'],
  ['upload-pdf.js', "'POST'", 'UPLOAD_URL', 'files.create: a filed PDF'],
];

await check('READ: every call in app/google/ that is not a GET is on the list; none is an update of a file', () => {
  const found = Object.entries(sources).flatMap(([f, src]) => callsIn(src).filter(([method]) => method !== "'GET'").map((c) => [f, ...c]));
  assert.deepEqual(found.sort(), WRITES.map((w) => w.slice(0, 3)).sort());
});

await check('READ: no PATCH, no PUT, and no other way out: only request.js and list-tabs.js reach fetch, and list-tabs.js only GETs', () => {
  for (const [f, src] of Object.entries(sources)) {
    assert.ok(!/['"`](PATCH|PUT)['"`]|X-HTTP-Method-Override/i.test(src), f);
    const calls = [...src.matchAll(/(?<![\w$.])request\s*\(/g)].length - (/function request\s*\(/.test(src) ? 1 : 0);
    assert.equal(callsIn(src).length, calls, f + ': every request() was read');
    assert.equal(/(?<![\w$.])(fetch|send)\s*\(/.test(src), ['request.js', 'list-tabs.js'].includes(f), f);
  }
  assert.deepEqual([...sources['list-tabs.js'].matchAll(/method:\s*([^,}]+)/g)].map((m) => m[1].trim()), ["'GET'"]);
});

await check('READ: `copyId` is only ever the id files.copy answered with, and the sweep\'s ids only ever come from the pfTemp search', () => {
  const src = sources['export-tab.js'];
  assert.deepEqual([...src.matchAll(/\bcopyId = ([^;]+);/g)].map((m) => m[1]), ["''", 'copy.value.id']);
  const sweep = src.slice(src.indexOf('async function sweepCopies('), src.indexOf('async function exportTabPdf('));
  assert.ok(sweep.includes("enc(SWEEP_QUERY)") && [...sweep.matchAll(/request\(/g)].length === 2);
});

await check('the reader sees what it is for: an update is caught', () => {
  assert.deepEqual(callsIn("const out = await request(send, t, 'PATCH', UPLOAD_API + '/' + enc(fileId), { body });"), [["'PATCH'", "UPLOAD_API + '/' + enc(fileId)"]]);
  assert.deepEqual(callsIn("await request(send, token(), 'PUT', X, {});"), [["'PUT'", 'X']]);
});

/* ── 2. run ────────────────────────────────────────────────────────────────────────────────── */

const FOLDER = 'fakeFolderN1';
const DOC = 'fakeDocId0001';
const student = { id: 'NV07QZ', first: 'Wren', last: 'Tamsin', folderId: FOLDER };
const setUp = () => {
  const g = fakeGoogle();
  g.add({ id: FOLDER, name: 'Tamsin, Wren – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  let block = {};
  let n = 0;
  const run = (text) => fileSections([1, 3].map((from) => ({ from, to: from + 1, pages: 2, status: 'ready', confirmed: true, code: { studentId: student.id, assignmentId: 'a_never001' } })), {
    roster: { classes: [], students: [student] }, titleOf: () => 'Sample essay',
    store: { read: () => structuredClone(block), update: (fn) => { fn(block); return Promise.resolve(true); } }, canRecord: () => true,
    /* Each run a scan of its own: the same scan again would send nothing (WO-5.8). */
    now: () => '2026-12-23T15:30:02-05:00', scan: { name: text + '.pdf', bytes: 1, sha256: text.padEnd(64, 'a'), pages: 4 },
    google: { uploadPdf: createUploadPdf({ token: TOKEN, fetch: g.fetch }) }, newId: (p) => p + '_never' + (++n),
    sectionPdf: async (from) => new TextEncoder().encode('%PDF- ' + text + ' ' + from),
  });
  const filed = () => [...g.files.values()].filter((f) => f.mimeType === 'application/pdf');
  return { g, run, filed, block: () => block };
};
const NAMES = ['Sample essay - Tamsin, Wren.pdf', 'Sample essay - Tamsin, Wren (2).pdf', 'Sample essay - Tamsin, Wren (3).pdf', 'Sample essay - Tamsin, Wren (4).pdf'];

await check('RUN: two sections of one student are two files, numbered; a second run makes two more, and the first two are untouched; every upload is one POST to the constant address naming no file id', async () => {
  const { g, run, filed } = setUp();
  await run('first');
  assert.deepEqual(filed().map((f) => f.name), NAMES.slice(0, 2));
  const before = structuredClone(filed());
  await run('second');
  assert.deepEqual(filed().map((f) => f.name), NAMES);
  assert.equal(new Set(filed().map((f) => f.id)).size, 4);
  assert.deepEqual(filed().slice(0, 2), before, 'same bytes, name, folder and tags');
  assert.ok(g.log.every((q) => q.method === 'POST' && q.step === 'upload' && !('id' in q.upload.meta)));
  assert.equal(new Set(g.log.map((q) => q.url)).size, 1);
});

await check('RUN: a filed file deleted in Drive still counts: its number is not given again, and its filing is still in the record', async () => {
  const { g, run, filed, block } = setUp();
  await run('first');
  const kept = structuredClone(block().filings);
  for (const f of filed()) g.files.delete(f.id);
  await run('second');
  assert.deepEqual(filed().map((f) => f.name), NAMES.slice(2));
  assert.deepEqual(block().filings.slice(0, 2), kept);
});

await check('RUN: exporting a prompt, with a leftover copy to sweep, changes neither the teacher\'s Doc nor a filed PDF', async () => {
  const { g, run, filed } = setUp();
  await run('first');
  g.add({ id: 'leftover1', name: 'x', mimeType: 'application/vnd.google-apps.document', appProperties: { pfTemp: '1' } });
  const doc = structuredClone(g.files.get(DOC));
  const pdfs = structuredClone(filed());
  const from = g.log.length;
  const out = await exportTabPdf(DOC, 't.0', { token: TOKEN, fetch: g.fetch, PDFLib: loadVendored().PDFLib });
  assert.ok(out.ok && out.swept === 1, out.reason);
  assert.ok(['trim', 'delete'].every((s) => g.log.slice(from).some((q) => q.step === s)), 'it did trim and delete');
  assert.deepEqual(g.files.get(DOC), doc);
  assert.deepEqual(filed(), pdfs);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

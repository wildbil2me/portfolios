/* No student id, name or run id can reach a query string app/google/ builds (WO-5.3; CLAUDE.md § Student data
   stays out of the repo). Proved from both ends:

     1. READ: every address app/google/ sends to is read out of the source and held to the list below, so
        a new request, or a changed one, fails until it is read and listed. What an address is made of is on
        that list in full: constants (held to their exact text here), a Drive or Docs id IN THE PATH, and,
        in a query, two values that are not constant and are neither a student's nor a run's: the SHA-256
        of the exported prompt (checked to be 64 hex characters before it is used) and the page cursor
        Google's last answer gave.
     2. RUN: every function of the adapter is run against the stand-in Drive with a made-up student's
        name and id and a run id given to it everywhere it takes one, and every address sent is searched
        for them, whole and in part, as written and decoded.

   addresses.test.mjs is the rule for the whole of app/; this is the adapter's queries, closely.

   Every name and id is made up. Run:  node tools/tests/google-queries.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fakeGoogle, TOKEN } from './lib/fake-google.mjs';
import { loadVendored } from './lib/vendored.mjs';
import * as tabs from '../../app/google/list-tabs.js';
import * as ex from '../../app/google/export-tab.js';
import * as snap from '../../app/google/snapshots.js';
import * as up from '../../app/google/upload-pdf.js';
import * as reach from '../../app/google/reach.js';
import * as find from '../../app/google/find-filed.js';
import { fileSections } from '../../app/core/logic/file-job.js';

const GOOGLE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'app', 'google');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* ── 1. read ───────────────────────────────────────────────────────────────────────────────── */

const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

/* The arguments of the call whose '(' is at `open`, split on its own commas, each on one line. */
function argsAt(src, open) {
  const args = [''];
  let depth = 0;
  let quote = '';
  for (let i = open + 1; i < src.length; i++) {
    const c = src[i];
    if (quote) { if (c === quote && src[i - 1] !== '\\') quote = ''; }
    else if (/['"`]/.test(c)) quote = c;
    else if (/[([{]/.test(c)) depth++;
    else if (/[)\]}]/.test(c)) { if (!depth) break; depth--; }
    else if (c === ',' && !depth) { args.push(''); continue; }
    args[args.length - 1] += c;
  }
  return args.map((a) => a.replace(/\s+/g, ' ').trim());
}

/* Every address sent: request()'s fourth argument, and the first of a bare send() or fetch(). */
function addressesIn(src) {
  const out = [];
  for (const m of src.matchAll(/(function\s+)?(?<![\w$.])(request|send|fetch)\s*\(/g)) {
    if (m[1]) continue;
    out.push(argsAt(src, m.index + m[0].length - 1)[m[2] === 'request' ? 3 : 0]);
  }
  return out;
}

const SENT = {
  'export-tab.js': [
    "DRIVE_API + '?q=' + enc(SWEEP_QUERY) + '&fields=' + enc('files(id)') + '&pageSize=100'",
    "DRIVE_API + '/' + enc(f.id)",
    "DRIVE_API + '/' + enc(copyId)",
    "DRIVE_API + '/' + enc(docId) + '/copy?fields=id'",
    "DOCS_API + enc(copyId) + ':batchUpdate'",
    "DRIVE_API + '/' + enc(copyId) + '/export?mimeType=application/pdf'",
  ],
  'find-filed.js': ["cursor ? LIST_URL + '&pageToken=' + enc(cursor) : LIST_URL"],
  'list-tabs.js': ['u', "DOCS_API + encodeURIComponent(docId) + '?includeTabsContent=true'"],
  'reach.js': ['REACH_URL'],
  'request.js': ['u', 'url'],   // the page's fetch, wrapped; and request() itself, on its caller's address
  'snapshots.js': [
    "DRIVE_API + '?q=' + enc(FOLDER_QUERY) + '&orderBy=createdTime&pageSize=10&fields=' + enc('files(id)')",
    "DRIVE_API + '?fields=id'",
    "UPLOAD_API + '?uploadType=multipart&fields=' + enc('id,size')",
    "DRIVE_API + '?q=' + enc(sameBytesQuery(sha256)) + '&orderBy=createdTime&pageSize=10&fields=' + enc(SAME_BYTES_FIELDS)",
    "DRIVE_API + '/' + enc(ref) + '?alt=media'",
  ],
  'upload-pdf.js': ['UPLOAD_URL'],
};
const sources = Object.fromEntries(readdirSync(GOOGLE).filter((f) => /\.m?js$/.test(f))
  .map((f) => [f, code(readFileSync(join(GOOGLE, f), 'utf8'))]));

await check('READ: every address app/google/ sends to is on the list, as written; a new or changed one fails until it is read', () => {
  assert.deepEqual(Object.fromEntries(Object.entries(sources).map(([f, src]) => [f, addressesIn(src)])), SENT);
});

await check('READ: the constants those addresses are made of are exactly these; no search names anything but a tag', () => {
  assert.equal(ex.DRIVE_API, 'https://www.googleapis.com/drive/v3/files');
  assert.equal(tabs.DOCS_API, 'https://docs.googleapis.com/v1/documents/');
  assert.equal(snap.UPLOAD_API, 'https://www.googleapis.com/upload/drive/v3/files');
  assert.equal(up.UPLOAD_URL, snap.UPLOAD_API + '?uploadType=multipart&supportsAllDrives=true&fields=id');
  assert.equal(reach.REACH_URL, 'https://www.googleapis.com/drive/v3/about?fields=kind');
  assert.equal(ex.SWEEP_QUERY, "appProperties has { key='pfTemp' and value='1' }");
  assert.equal(snap.FOLDER_QUERY, "appProperties has { key='pfRole' and value='snapshots' } and mimeType='application/vnd.google-apps.folder' and trashed=false");
  assert.equal(snap.SAME_BYTES_FIELDS, 'files(id,parents,size)');
  assert.equal(find.FILED_QUERY, "appProperties has { key='pf' and value='1' }");
  assert.equal(decodeURIComponent(find.LIST_URL), ex.DRIVE_API + "?q=appProperties has { key='pf' and value='1' }"
    + '&corpora=user&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=createdTime&pageSize=1000'
    + '&fields=nextPageToken,incompleteSearch,files(id,name,parents,trashed,createdTime,appProperties)');
});

await check('READ: the two query values that are not constant: a SHA-256, checked to be one, and Google\'s own page cursor', () => {
  assert.equal(snap.sameBytesQuery('SHA'), "appProperties has { key='pfRole' and value='snapshot' }"
    + " and appProperties has { key='pfSha256' and value='SHA' } and trashed=false");
  const s = sources['snapshots.js'];
  const at = s.indexOf('async function findSame(');
  const body = s.slice(at, s.indexOf('async function put('));
  assert.ok(at > 0 && body.indexOf('if (!/^[0-9a-f]{64}$/.test(sha256)) return') > 0
    && body.indexOf('if (!/^[0-9a-f]{64}$/.test(sha256)) return') < body.indexOf('sameBytesQuery(sha256)'), 'checked before it is used');
  for (const [f, src] of Object.entries(sources)) {
    const uses = [...src.matchAll(/sameBytesQuery\(/g)].length;
    assert.equal(uses, f === 'snapshots.js' ? 2 : 0, f + ': the function, and its one use in findSame()');
  }
  /* The cursor is set in two places: empty, and from the answer. */
  assert.deepEqual([...sources['find-filed.js'].matchAll(/\bcursor = ([^;]+);/g)].map((m) => m[1]),
    ["''", "typeof page.nextPageToken === 'string' ? page.nextPageToken : ''"]);
});

await check('the reader sees what it is for: a student id put in a query is caught', () => {
  const bad = "const out = await request(send, t, 'GET', DRIVE_API + '?q=' + enc(`key='studentId' and value='${studentId}'`), {});";
  const got = addressesIn(bad);
  assert.equal(got.length, 1);
  assert.ok(got[0].includes('${studentId}') && !Object.values(SENT).flat().includes(got[0]));
  assert.deepEqual(addressesIn('send(BASE + "?q=" + studentId, { method: "GET" })'), ['BASE + "?q=" + studentId']);
});

/* ── 2. run ────────────────────────────────────────────────────────────────────────────────── */

await check('RUN: every adapter function, handed a student\'s name and id and a run id wherever it takes one, sends an address holding none', async () => {
  const { PDFLib } = loadVendored();
  const STUDENT = { id: 'ZQSTUDENT-07', first: 'Philippa', last: 'Quillfeather', folderId: 'fakeFolderQ1' };
  const RUN = 'rn_zqrunzqrun';
  const secrets = [STUDENT.id, 'ZQSTUDENT', STUDENT.first, STUDENT.last, RUN, 'zqrun', 'a_zqessay001', TOKEN];

  const g = fakeGoogle({ listPage: 1 });
  g.add({ id: STUDENT.folderId, name: 'Quillfeather, Philippa – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  const NAME = 'Sample essay - Quillfeather, Philippa.pdf';
  const deps = { token: TOKEN, fetch: g.fetch };

  assert.ok((await tabs.listTabs('fakeDocId0001', deps)).ok);
  const pdf = await ex.exportTabPdf('fakeDocId0001', 't.0', { ...deps, PDFLib });
  assert.ok(pdf.ok, pdf.reason);
  const store = snap.createSnapshots(deps);
  const kept = await store.put(pdf.bytes, { name: NAME });
  assert.ok(kept.ok && (await store.get(kept.ref)).ok);
  assert.ok((await snap.createSnapshots(deps).put(pdf.bytes, { name: NAME })).reused);

  const uploadPdf = up.createUploadPdf(deps);
  const block = {};
  const out = await fileSections([1, 3, 5].map((from) => ({ from, to: from + 1, pages: 2, status: 'ready', confirmed: true, code: { studentId: STUDENT.id, assignmentId: 'a_zqessay001' } })), {
    roster: { classes: [], students: [STUDENT] }, titleOf: () => 'Sample essay', 
    store: { read: () => block, update: (fn) => { fn(block); return Promise.resolve(true); } }, canRecord: () => true,
    now: () => '2026-12-23T15:30:02-05:00', scan: { name: NAME, bytes: 1, sha256: 'a'.repeat(64), pages: 6 },
    google: { uploadPdf }, sectionPdf: async () => pdf.bytes, newId: () => RUN,
  });
  assert.deepEqual([out.filed, out.runId], [3, RUN]);

  const findFiledFiles = find.createFindFiledFiles(deps);
  for (const want of [{}, { studentId: STUDENT.id }, { runId: RUN }, { studentId: STUDENT.id, runId: RUN }]) {
    assert.equal((await findFiledFiles(want)).files.length, 3);
  }

  const steps = new Set(g.log.map((q) => q.step));
  for (const s of ['sweep', 'copy', 'tabs', 'trim', 'export', 'delete', 'folder', 'find', 'upload', 'get', 'filed']) assert.ok(steps.has(s), s + ' was run');
  assert.ok(g.log.filter((q) => q.url.includes('pageToken=')).length >= 8, 'and later pages');
  for (const { url } of g.log) {
    for (const seen of [url, decodeURIComponent(url)]) {
      for (const s of secrets) assert.ok(!seen.toLowerCase().includes(s.toLowerCase()), s + ' in ' + seen);
    }
  }
  /* It did go to Google, in the body: the check above is not passing on nothing. */
  const sent = g.log.find((q) => q.step === 'upload' && q.upload.meta.appProperties.studentId);
  assert.deepEqual([sent.upload.meta.name, sent.upload.meta.appProperties.runId], [NAME, RUN]);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

/* The filed PDFs listed from Drive by their tag (WO-5.3): app/google/find-filed.js createFindFiledFiles() →
   findFiledFiles({ studentId, runId }), against the stand-in Drive (tools/tests/lib/fake-google.mjs), in bare
   Node.

     - A FILE UPLOADED WITH ITS TAGS IS READ BACK with all five, its name, its parents and whether it is in
       the trash; the app's other files (a snapshot, a temporary copy, a folder) are never in the list.
     - FILTERED IN THE PAGE: by student, by run, by both; the addresses sent are the same whatever is asked.
     - PAGED: every page is read, on the cursor the page before gave, encoded.
     - ALL OF IT OR A REFUSAL: a page refused, cut off, malformed, incomplete or repeated gives no files.
     - REFUSALS ARE VALUES: 401 → not_signed_in after onTokenRefused once; no token → nothing sent.

   Every name and id is made up. Run:  node tools/tests/find-filed.test.mjs */
import assert from 'node:assert/strict';
import { fakeGoogle, reply, TOKEN } from './lib/fake-google.mjs';
import { createFindFiledFiles, FILED_QUERY, LIST_URL, FIND_REASONS } from '../../app/google/find-filed.js';
import { createUploadPdf } from '../../app/google/upload-pdf.js';
import { filedTags } from '../../app/core/logic/filed-tags.js';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const FOLDER = 'fakeFolderIdF001';
const RUN_A = 'rn_aaaaaaaaa1';
const RUN_B = 'rn_bbbbbbbbb2';
const BYTES = new TextEncoder().encode('%PDF-1.7\n% a made-up section\n%%EOF\n');

/* A Drive with seven filed PDFs (three students, two runs, one in the trash) and files of the app's other kinds. */
async function drive(opts) {
  const g = fakeGoogle(opts);
  g.add({ id: FOLDER, name: 'Willow, Ada – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  g.add({ name: 'A print snapshot', mimeType: 'application/pdf', appProperties: { pfRole: 'snapshot', pfSha256: 'a'.repeat(64) } });
  g.add({ name: 'A temporary copy', mimeType: 'application/vnd.google-apps.document', appProperties: { pfTemp: '1' } });
  const ids = [];
  for (let i = 0; i < 7; i++) {
    ids.push(g.add({
      name: `Sample essay - ${i}.pdf`, mimeType: 'application/pdf', parents: [FOLDER], bytes: BYTES, trashed: i === 2,
      appProperties: filedTags({ studentId: 'STU' + (i % 3), assignmentId: 'a_sample0001', runId: i < 4 ? RUN_A : RUN_B, from: 2 * i + 1, to: 2 * i + 2 }),
    }));
  }
  g.ids = ids;
  return g;
}
const finder = (g, more = {}) => createFindFiledFiles({ token: TOKEN, fetch: g.fetch, ...more });

await check('AN UPLOADED FILE IS READ BACK with its five tags, name, parents and trashed state', async () => {
  const g = fakeGoogle();
  g.add({ id: FOLDER, name: 'Willow, Ada – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  const tags = filedTags({ studentId: 'RV07QZ', assignmentId: 'a_sample0001', runId: RUN_A, from: 7, to: 7 });
  const up = await createUploadPdf({ token: TOKEN, fetch: g.fetch })({ folderId: FOLDER, name: 'Sample essay - Willow, Ada.pdf', bytes: BYTES, appProperties: tags });
  const out = await finder(g)();
  assert.deepEqual(out, { ok: true, files: [{
    id: up.fileId, name: 'Sample essay - Willow, Ada.pdf', parents: [FOLDER], trashed: false, createdTime: g.createdOf(up.fileId),
    appProperties: { pf: '1', studentId: 'RV07QZ', assignmentId: 'a_sample0001', runId: RUN_A, pages: '7-7' },
  }] });
});

await check('every filed file and nothing else, oldest first, one in the trash listed as trashed', async () => {
  const g = await drive();
  const out = await finder(g)();
  assert.deepEqual(out.files.map((f) => f.id), g.ids);
  assert.deepEqual(out.files.filter((f) => f.trashed).map((f) => f.id), [g.ids[2]]);
  assert.deepEqual((await finder(fakeGoogle())()), { ok: true, files: [] }, 'none is an empty list');
});

await check('FILTERED IN THE PAGE, by student, by run and by both; the address is the same whatever is asked', async () => {
  const g = await drive();
  const find = finder(g);
  const at = async (want) => (await find(want)).files.map((f) => g.ids.indexOf(f.id));
  assert.deepEqual(await at({ studentId: 'STU1' }), [1, 4]);
  assert.deepEqual(await at({ runId: RUN_B }), [4, 5, 6]);
  assert.deepEqual(await at({ studentId: 'STU0', runId: RUN_B }), [6]);
  assert.deepEqual(await at({ studentId: 'STU' }), [], 'an exact match, never a part of one');
  assert.ok(g.log.length === 4 && g.log.every((q) => q.url === LIST_URL && q.method === 'GET' && q.body === undefined));
  for (const bad of [{ studentId: '' }, { studentId: null }, { runId: 7 }]) await assert.rejects(() => find(bad), TypeError);
});

await check('PAGED: every page read, each on the cursor the one before gave, sent back encoded', async () => {
  const g = await drive({ listPage: 3 });
  const out = await finder(g)();
  assert.deepEqual(out.files.map((f) => f.id), g.ids);
  assert.deepEqual(g.log.map((q) => q.url), [LIST_URL, ...g.pageTokens.map((t) => LIST_URL + '&pageToken=' + encodeURIComponent(t.token))]);
  assert.equal(g.log.length, 3);
  const one = await finder(g)({ studentId: 'STU0' });
  assert.deepEqual(one.files.map((f) => g.ids.indexOf(f.id)), [0, 3, 6], 'a filter reads every page too');
});

await check('ALL OF IT OR A REFUSAL: a later page refused, cut off, malformed, incomplete or repeated gives no files', async () => {
  const later = async (answer, wantReason, status) => {
    let n = 0;
    const g = await drive({ listPage: 3, on: { filed: () => (++n === 2 ? answer() : undefined) } });
    const out = await finder(g)();
    assert.deepEqual(out, { ok: false, reason: wantReason, ...(status ? { status } : {}) });
    assert.ok(FIND_REASONS.includes(out.reason));
    assert.equal(g.log.length, 2, 'and stops there');
  };
  await later(() => reply(500, {}), 'list_refused', 500);
  await later(() => reply(403, {}), 'list_refused', 403);
  await later(() => reply(400, {}), 'list_refused', 400);
  await later(() => { throw new TypeError('Failed to fetch'); }, 'network');
  await later(() => reply(200, '{"files": [{"id"'), 'list_refused', 200);
  await later(() => reply(200, {}), 'list_refused', 200);
  await later(() => reply(200, { files: [{ name: 'no id' }] }), 'list_refused', 200);
  await later(() => reply(200, { files: [], incompleteSearch: true }), 'list_refused', 200);
  await later(() => reply(200, { files: [], nextPageToken: '~!!~cursor/+=1' }), 'list_refused', 200);
});

await check('an empty page that gives a cursor is not the end; a file on two pages is listed once', async () => {
  const f = (id) => ({ id, name: id, parents: [FOLDER], trashed: false, appProperties: { pf: '1' } });
  const answers = [{ files: [], nextPageToken: 'one' }, { files: [f('x'), f('y')], nextPageToken: 'two' }, { files: [f('y'), f('z')] }];
  const g = fakeGoogle({ on: { filed: () => reply(200, answers.shift()) } });
  assert.deepEqual((await finder(g)()).files.map((x) => x.id), ['x', 'y', 'z']);
});

await check('401: not_signed_in after onTokenRefused once; no token: not_signed_in and nothing sent', async () => {
  const g = await drive();
  let dropped = 0;
  const out = await finder(g, { token: 'a-token-google-refuses', onTokenRefused: () => { dropped++; } })();
  assert.deepEqual([out, dropped], [{ ok: false, reason: 'not_signed_in' }, 1]);
  const none = await drive();
  assert.deepEqual(await finder(none, { token: () => null, onTokenRefused: () => { dropped++; } })(), { ok: false, reason: 'not_signed_in' });
  assert.deepEqual([none.log.length, dropped], [0, 1]);
});

await check('the query is the pf tag alone, and asks for the trash by leaving it out of the query', () => {
  assert.equal(FILED_QUERY, "appProperties has { key='pf' and value='1' }");
  assert.equal(new URL(LIST_URL).searchParams.get('q'), FILED_QUERY);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

/* The filing upload (WO-5.2): app/google/upload-pdf.js createUploadPdf() → uploadPdf({ folderId, name, bytes,
   appProperties }), against the stand-in Drive (tools/tests/lib/fake-google.mjs), in bare Node.

     - A PDF lands in the folder it names, under its name, its bytes exactly those sent: { ok, fileId }.
     - THE ADDRESS: every request is to the constant UPLOAD_URL, with supportsAllDrives=true, and holds no
       part of the file's name, the student's name or id, or the folder's id; the name, the folder and the
       tags are in the multipart BODY; the token only in the Authorization header.
     - REFUSALS ARE VALUES, never thrown: 401 → not_signed_in, after onTokenRefused (auth.js refused()) is
       called once; no token → not_signed_in with nothing sent; 403, 404, 500 → upload_refused with
       Google's status, and its own word for it when it gave one (WO-5.6); no answer → network; a 2xx with no file id, or cut off → network (it may be there).
     - A caller's bug (no folder, no name, no bytes) is a TypeError.

   Every name and id is made up. Run:  node tools/tests/upload-pdf.test.mjs */
import assert from 'node:assert/strict';
import { fakeGoogle, reply, TOKEN } from './lib/fake-google.mjs';
import { createReachGoogle, REACH_URL } from '../../app/google/reach.js';
import { createUploadPdf, UPLOAD_URL, uploadMeta } from '../../app/google/upload-pdf.js';

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const FOLDER = 'fakeFolderIdU001';
const STUDENT_ID = 'RV07QZ';
const NAME = 'Unit 3-4 - Sample essay - Willow, Ada.pdf';
const BYTES = new TextEncoder().encode('%PDF-1.7\n% a made-up section\n%%EOF\n');

function drive(opts) {
  const g = fakeGoogle(opts);
  g.add({ id: FOLDER, name: 'Willow, Ada – Portfolio', mimeType: 'application/vnd.google-apps.folder' });
  return g;
}

await check('a PDF lands in the folder it names, under its name, holding exactly the bytes sent', async () => {
  const g = drive();
  const up = createUploadPdf({ token: TOKEN, fetch: g.fetch });
  const out = await up({ folderId: FOLDER, name: NAME, bytes: BYTES });
  assert.equal(out.ok, true);
  const f = g.files.get(out.fileId);
  assert.ok(f, 'the file is in the stand-in Drive');
  assert.equal(f.name, NAME);
  assert.deepEqual(f.parents, [FOLDER]);
  assert.equal(f.mimeType, 'application/pdf');
  assert.deepEqual(Buffer.from(f.bytes), Buffer.from(BYTES));
  assert.equal(g.log.length, 1, 'one request');
});

await check('the address is the constant UPLOAD_URL (supportsAllDrives=true); name, folder and tags are in the body; the token only in the header', async () => {
  const g = drive();
  const up = createUploadPdf({ token: () => TOKEN, fetch: g.fetch });
  await up({ folderId: FOLDER, name: NAME, bytes: BYTES, appProperties: { pf: '1', studentId: STUDENT_ID, n: 3 } });
  const req = g.log[0];
  assert.equal(req.url, UPLOAD_URL);
  assert.equal(req.method, 'POST');
  assert.ok(new URL(req.url).searchParams.get('supportsAllDrives') === 'true');
  for (const part of [NAME, 'Willow', 'Ada', STUDENT_ID, FOLDER, TOKEN]) assert.ok(!req.url.includes(part), 'no ' + part + ' in the address');
  assert.equal(req.headers.Authorization, 'Bearer ' + TOKEN);
  assert.ok(/^multipart\/related; boundary=pf_file_[0-9a-f]{24}$/.test(req.headers['Content-Type']));
  assert.equal(req.upload.meta.name, NAME, 'the name is in the body');
  assert.deepEqual(req.upload.meta.parents, [FOLDER], 'the folder is in the body');
  assert.deepEqual(req.upload.meta.appProperties, { pf: '1', studentId: STUDENT_ID }, 'string tags only, in the body');
});

await check('no tags given, none sent', () => {
  assert.deepEqual(uploadMeta({ folderId: FOLDER, name: NAME }), { name: NAME, mimeType: 'application/pdf', parents: [FOLDER] });
  assert.deepEqual(uploadMeta({ folderId: FOLDER, name: NAME, appProperties: {} }), { name: NAME, mimeType: 'application/pdf', parents: [FOLDER] });
});

await check('401: not_signed_in, after onTokenRefused is called once; no token: not_signed_in and nothing sent', async () => {
  const g = drive();
  let dropped = 0;
  const up = createUploadPdf({ token: 'a-token-google-refuses', fetch: g.fetch, onTokenRefused: () => { dropped++; } });
  assert.deepEqual(await up({ folderId: FOLDER, name: NAME, bytes: BYTES }), { ok: false, reason: 'not_signed_in' });
  assert.equal(dropped, 1);
  const none = drive();
  let called = 0;
  const up2 = createUploadPdf({ token: () => null, fetch: none.fetch, onTokenRefused: () => { called++; } });
  assert.deepEqual(await up2({ folderId: FOLDER, name: NAME, bytes: BYTES }), { ok: false, reason: 'not_signed_in' });
  assert.equal(none.log.length, 0, 'nothing sent');
  assert.equal(called, 0, 'no session to drop');
});

await check('403, 404 (the folder gone) and 500 are upload_refused with Google\'s status; nothing is thrown', async () => {
  for (const status of [403, 500, 429, 400]) {
    const g = drive({ on: { upload: () => reply(status, { error: { code: status } }) } });
    assert.deepEqual(await createUploadPdf({ token: TOKEN, fetch: g.fetch })({ folderId: FOLDER, name: NAME, bytes: BYTES }),
      { ok: false, reason: 'upload_refused', status });
  }
  const g = drive();
  assert.deepEqual(await createUploadPdf({ token: TOKEN, fetch: g.fetch })({ folderId: 'fakeFolderGone', name: NAME, bytes: BYTES }),
    { ok: false, reason: 'upload_refused', status: 404 });
});

await check('WO-5.6: Google\'s own word for a refusal comes with it, when it is a word and nothing else', async () => {
  const say = async (body, status = 403) => {
    const g = drive({ on: { upload: () => reply(status, body) } });
    return createUploadPdf({ token: TOKEN, fetch: g.fetch })({ folderId: FOLDER, name: NAME, bytes: BYTES });
  };
  assert.deepEqual(await say({ error: { code: 403, errors: [{ domain: 'global', reason: 'storageQuotaExceeded', message: 'x' }] } }),
    { ok: false, reason: 'upload_refused', status: 403, detail: 'storageQuotaExceeded' });
  for (const body of [{ error: { errors: [{ reason: '<b>not a word</b>' }] } }, { error: { errors: [] } }, 'not json']) {
    assert.deepEqual(await say(body), { ok: false, reason: 'upload_refused', status: 403 });
  }
});

await check('WO-5.6: reachGoogle() sends one GET that changes nothing: any answer is an answer, but no answer and a 5xx are not; a 401 drops the session', async () => {
  const ask = async (answer, token = TOKEN) => {
    const log = [];
    let dropped = 0;
    const out = await createReachGoogle({ token, onTokenRefused: () => { dropped++; }, fetch: async (url, init) => { log.push([init.method, url, init.body]); return answer(); } })();
    return { out, log, dropped };
  };
  const good = await ask(() => reply(200, { kind: 'drive#about' }));
  assert.deepEqual([good.out, good.log], [{ ok: true }, [['GET', REACH_URL, undefined]]]);
  assert.deepEqual((await ask(() => reply(403, {}))).out, { ok: true });
  assert.deepEqual((await ask(() => reply(503, {}))).out, { ok: false, reason: 'network' });
  assert.deepEqual((await ask(() => { throw new TypeError('Failed to fetch'); })).out, { ok: false, reason: 'network' });
  const old = await ask(() => reply(401, {}));
  assert.deepEqual([old.out, old.dropped], [{ ok: false, reason: 'not_signed_in' }, 1]);
  assert.deepEqual((await ask(() => reply(200, {}), null)).log, [], 'no token, nothing sent');
});

await check('no answer, a 2xx with no file id, and a 2xx cut off are network: the file may or may not be there', async () => {
  const off = drive({ on: { upload: () => { throw new TypeError('Failed to fetch'); } } });
  assert.deepEqual(await createUploadPdf({ token: TOKEN, fetch: off.fetch })({ folderId: FOLDER, name: NAME, bytes: BYTES }), { ok: false, reason: 'network' });
  const noId = drive({ on: { upload: () => reply(200, { kind: 'drive#file' }) } });
  assert.deepEqual(await createUploadPdf({ token: TOKEN, fetch: noId.fetch })({ folderId: FOLDER, name: NAME, bytes: BYTES }), { ok: false, reason: 'network' });
  const cut = drive({ on: { upload: () => reply(200, '{"id": "fil', 'application/json') } });
  assert.deepEqual(await createUploadPdf({ token: TOKEN, fetch: cut.fetch })({ folderId: FOLDER, name: NAME, bytes: BYTES }), { ok: false, reason: 'network' });
});

await check('a caller\'s bug is a TypeError: no folder, no name, no bytes', async () => {
  const up = createUploadPdf({ token: TOKEN, fetch: drive().fetch });
  await assert.rejects(() => up({ folderId: '', name: NAME, bytes: BYTES }), TypeError);
  await assert.rejects(() => up({ folderId: FOLDER, name: ' ', bytes: BYTES }), TypeError);
  await assert.rejects(() => up({ folderId: FOLDER, name: NAME, bytes: new Uint8Array() }), TypeError);
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

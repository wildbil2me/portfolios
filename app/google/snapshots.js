/*
  The snapshot store (WO-3.9; docs/core-contract.md § 2d, decision 1): a print's prompt PDF, kept in
  Drive so a reprint in March is byte for byte the sheet printed in December, from any device, even if
  the Doc was edited since (rubricPrint's rule, DESIGN.md § Decisions).

    const snapshots = createSnapshots({ token, fetch });   // token: a string, or a function giving one
    snapshots.put(bytes, { name })   → { ok: true, ref, sha256, folder } | { ok: false, reason, step }
    snapshots.get(ref)               → { ok: true, bytes, sha256 }         | { ok: false, reason, step }

  `ref` is the Drive file id, opaque to the core; the record keeps `sha256` beside it (data-model.md
  § Prints). The SHA-256 is computed in the page (crypto.subtle), never asked of Google, and `get`
  computes it again over what came back, so a reprint can prove it holds the same bytes.

  ── ONE FOLDER, FOUND BY ITS TAG ──

  Every snapshot goes into one folder the app makes in the teacher's Drive, "Portfolios — print
  snapshots", created on first use. It is FOUND BY ITS appProperties TAG (`pfRole: snapshots`), NEVER BY
  ITS NAME: a teacher may rename or move it and it is still the folder, and a folder she makes with that
  name is not. drive.file sees the folder because the app made it. When two devices create one at the
  same moment, both are found next time and the oldest is used. A folder in the trash is not used: a
  new one is made.

  Each snapshot is tagged `pfRole: snapshot` and carries its `pfSha256`, so a later check against Drive
  can find and verify them by tag. Uploaded with Drive's multipart upload, the metadata and the bytes in
  the request BODY: the address holds only constants.

  ── THE ADDRESSES AND THE TOKEN ──

  A constant Google API base; on get, the snapshot's Drive id in Google's path (which the API requires,
  and which goes only to Google); a constant query naming the tag. No name of the teacher's or a
  student's is in any address: the snapshot's name travels in the upload's body. The token goes only in
  the Authorization header (request.js).

  Imports nothing from the shell. A refusal is a value, never thrown (request.js's reasons, and
  `upload_short` when Drive reports a size other than the bytes sent).
*/

import { request, sender } from './request.js';
import { DRIVE_API } from './export-tab.js';

export const UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';
export const FOLDER_NAME = 'Portfolios — print snapshots';
export const FOLDER_TAG = Object.freeze({ key: 'pfRole', value: 'snapshots' });
export const SNAPSHOT_TAG = Object.freeze({ key: 'pfRole', value: 'snapshot' });
const FOLDER_MIME = 'application/vnd.google-apps.folder';

/* Drive's search for the folder: its tag and its kind, never its name. */
export const FOLDER_QUERY = `appProperties has { key='${FOLDER_TAG.key}' and value='${FOLDER_TAG.value}' }`
  + ` and mimeType='${FOLDER_MIME}' and trashed=false`;

const enc = encodeURIComponent;

/* The SHA-256 of bytes, as 64 lowercase hex characters, from the page's own crypto. */
export async function sha256Hex(bytes) {
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function boundary() {
  const r = new Uint8Array(12);
  globalThis.crypto.getRandomValues(r);
  return 'pf_snapshot_' + Array.from(r, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function createSnapshots(opts = {}) {
  const send = sender(opts.fetch);
  const token = () => (typeof opts.token === 'function' ? opts.token() : opts.token);
  /* The folder's id once found or made, for this store's life (the page's session). */
  let folderRef = '';

  async function findFolder() {
    const found = await request(send, token(), 'GET', DRIVE_API + '?q=' + enc(FOLDER_QUERY)
      + '&orderBy=createdTime&pageSize=10&fields=' + enc('files(id)'));
    if (!found.ok) return { ...found, step: 'folder' };
    const files = found.value && Array.isArray(found.value.files) ? found.value.files : [];
    const first = files.find((f) => f && typeof f.id === 'string' && f.id);
    if (first) return { ok: true, id: first.id };
    const made = await request(send, token(), 'POST', DRIVE_API + '?fields=id', {
      body: JSON.stringify({ name: FOLDER_NAME, mimeType: FOLDER_MIME, appProperties: { [FOLDER_TAG.key]: FOLDER_TAG.value } }),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!made.ok) return { ...made, step: 'folder' };
    if (!made.value || typeof made.value.id !== 'string' || !made.value.id) return { ok: false, reason: 'google_error', step: 'folder' };
    return { ok: true, id: made.value.id };
  }

  async function upload(bytes, name, sha256, parent) {
    const b = boundary();
    const meta = {
      name, mimeType: 'application/pdf', parents: [parent],
      appProperties: { [SNAPSHOT_TAG.key]: SNAPSHOT_TAG.value, pfSha256: sha256 },
    };
    const head = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
      + `--${b}\r\nContent-Type: application/pdf\r\n\r\n`;
    const body = new Blob([head, bytes, `\r\n--${b}--`]);
    return request(send, token(), 'POST', UPLOAD_API + '?uploadType=multipart&fields=' + enc('id,size'), {
      body, headers: { 'Content-Type': `multipart/related; boundary=${b}` },
    });
  }

  async function put(bytes, meta = {}) {
    if (!(bytes instanceof Uint8Array) || !bytes.length) throw new TypeError('snapshots.put: bytes must be a non-empty Uint8Array');
    if (typeof token() !== 'string' || !token()) return { ok: false, reason: 'no_token', step: 'folder' };
    const sha256 = await sha256Hex(bytes);
    const name = typeof meta.name === 'string' && meta.name.trim() ? meta.name.trim() : 'Print snapshot.pdf';
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!folderRef) {
        const found = await findFolder();
        if (!found.ok) return found;
        folderRef = found.id;
      }
      const up = await upload(bytes, name, sha256, folderRef);
      /* The folder was deleted for good since it was found: find or make it again, once. */
      if (!up.ok && up.reason === 'not_found' && attempt === 0) { folderRef = ''; continue; }
      if (!up.ok) return { ...up, step: 'upload' };
      if (!up.value || typeof up.value.id !== 'string' || !up.value.id) return { ok: false, reason: 'google_error', step: 'upload' };
      if (up.value.size !== undefined && Number(up.value.size) !== bytes.length) {
        return { ok: false, reason: 'upload_short', step: 'upload', ref: up.value.id };
      }
      return { ok: true, ref: up.value.id, sha256, folder: folderRef };
    }
    return { ok: false, reason: 'not_found', step: 'upload' };
  }

  async function get(ref) {
    if (typeof ref !== 'string' || !ref) return { ok: false, reason: 'not_found', step: 'get' };
    const got = await request(send, token(), 'GET', DRIVE_API + '/' + enc(ref) + '?alt=media', { as: 'bytes' });
    if (!got.ok) return { ...got, step: 'get' };
    return { ok: true, bytes: got.value, sha256: await sha256Hex(got.value) };
  }

  return Object.freeze({ put, get });
}

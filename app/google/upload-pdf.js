/*
  One filed PDF uploaded into a student's folder (WO-5.2; core-contract.md § 2e). The core's file job
  (core/logic/file-job.js) is handed this as its adapter's uploadPdf and never imports it.

    const uploadPdf = createUploadPdf({ token, fetch, onTokenRefused });
    await uploadPdf({ folderId, name, bytes, appProperties })
      → { ok: true, fileId }
      → { ok: false, reason: 'upload_refused', status, detail? }   Google answered, and did not take the file: 403 (the
                                                          folder will not take it), 404 (the folder is gone
                                                          or not visible to the app), 429, a 400. On a
                                                          5xx it may have kept it all the same: the file
                                                          job says so from the status (WO-5.4).
                                                          `detail` is Google's own word for it, when it
                                                          gave one: a 403 may be a full Drive (WO-5.6)
      → { ok: false, reason: 'not_signed_in' }            no token was handed in, or Google answered 401;
                                                          on a 401 `onTokenRefused` (the shell's auth.js
                                                          refused(), WO-2.2) is called first, so the
                                                          session is dropped and the next tap asks for a
                                                          sign-in
      → { ok: false, reason: 'network' }                  no answer, or a 2xx whose answer was cut off:
                                                          THE FILE MAY OR MAY NOT HAVE LANDED, and the
                                                          caller must say so rather than guess

  NEVER THROWS FOR A GOOGLE ANSWER: every status is a value, through request.js. It throws only for a
  caller's bug (no folder id, no name, no bytes), as snapshots.put() does: the file job checks each of
  those before it calls.

  ── ONE CALL, files.create, MULTIPART ──

    POST UPLOAD_URL   https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart
                      &supportsAllDrives=true&fields=id

  A constant: nothing is ever added to it. The file's NAME (which holds the student's name), its folder
  (`parents`) and its `appProperties` travel in the request BODY, as request.js multipart() builds it;
  the token only in the Authorization header. No student's name or id is in any address
  (CLAUDE.md § Student data stays out of the repo; tools/tests/addresses.test.mjs lists the call).
  `supportsAllDrives=true` lets a folder on a shared drive take the file (docs/spike-folder-access.md:
  upload into a folder by id works under drive.file, picked or not). Every upload is a new file: this is
  files.create, never an update, so nothing is overwritten (WO-5.5).

  `appProperties` are handed in by the caller and written as given (string values only, as Drive takes
  them). The file job hands the five every filed PDF carries (core/logic/filed-tags.js, WO-5.3), and
  find-filed.js finds the files by the first. None is sent when none is given.

  Imports request.js and nothing else: no shell, no core (app/google/README.md).
*/

import { request, sender, multipart } from './request.js';
import { UPLOAD_API } from './snapshots.js';

export const UPLOAD_URL = UPLOAD_API + '?uploadType=multipart&supportsAllDrives=true&fields=id';

export const UPLOAD_REASONS = Object.freeze(['upload_refused', 'not_signed_in', 'network']);

const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* The metadata Drive is sent, in the body: the name, the folder, the type, and the tags when given. */
export function uploadMeta({ folderId, name, appProperties }) {
  const meta = { name, mimeType: 'application/pdf', parents: [folderId] };
  if (isPlainObject(appProperties)) {
    const props = {};
    for (const [k, v] of Object.entries(appProperties)) if (typeof v === 'string') props[k] = v;
    if (Object.keys(props).length) meta.appProperties = props;
  }
  return meta;
}

/*
  `opts`: { token, fetch, onTokenRefused }. `token` is a string or a function giving one (read at each
  upload, so a token renewed between uploads is used); `fetch` is a test's stand-in or the page's;
  `onTokenRefused` is called once on each 401.
*/
export function createUploadPdf(opts = {}) {
  const send = sender(opts.fetch);
  const token = () => (typeof opts.token === 'function' ? opts.token() : opts.token);

  return async function uploadPdf({ folderId, name, bytes, appProperties } = {}) {
    if (typeof folderId !== 'string' || !folderId) throw new TypeError('uploadPdf: a folder id is a non-empty string');
    if (typeof name !== 'string' || !name.trim()) throw new TypeError('uploadPdf: a file name is a non-empty string');
    if (!(bytes instanceof Uint8Array) || !bytes.length) throw new TypeError('uploadPdf: bytes must be a non-empty Uint8Array');

    const t = token();
    if (typeof t !== 'string' || !t) return { ok: false, reason: 'not_signed_in' };
    const { body, contentType } = multipart(uploadMeta({ folderId, name, appProperties }), bytes, 'pf_file_');
    const out = await request(send, t, 'POST', UPLOAD_URL, { body, headers: { 'Content-Type': contentType }, detail: true });

    if (out.ok) {
      const id = out.value && typeof out.value.id === 'string' ? out.value.id : '';
      /* A 2xx with no id: Drive said yes and the answer did not say which file. It may be there. */
      return id ? { ok: true, fileId: id } : { ok: false, reason: 'network' };
    }
    if (out.reason === 'token_refused' || out.reason === 'no_token') {
      if (out.reason === 'token_refused' && typeof opts.onTokenRefused === 'function') opts.onTokenRefused();
      return { ok: false, reason: 'not_signed_in' };
    }
    if (out.reason === 'network') return { ok: false, reason: 'network' };
    /* A 2xx whose body was cut off (request.js answers google_error with the 2xx status): uncertain. */
    if (out.status >= 200 && out.status < 300) return { ok: false, reason: 'network' };
    return { ok: false, reason: 'upload_refused', status: out.status, ...(out.detail ? { detail: out.detail } : {}) };
  };
}

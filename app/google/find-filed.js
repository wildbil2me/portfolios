/*
  The PDFs this app has filed, listed from Drive by their tag (WO-5.3; core-contract.md § 2e), so the record
  can be checked against Drive and rebuilt from it (WO-5.7: shell/file-check.js calls it, on a tap).

    const findFiledFiles = createFindFiledFiles({ token, fetch, onTokenRefused });
    await findFiledFiles({ studentId, runId })     each optional; both given, both must match
      → { ok: true, files: [{ id, name, parents, trashed, createdTime, appProperties }] }
                                                      oldest first, [] for none. `createdTime` (WO-5.7) is
                                                      Drive's, '2026-12-14T13:40:00.000Z', or '': the date of a
                                                      filing whose run the record lost
      → { ok: false, reason: 'not_signed_in' }        no token, or a 401 (after `onTokenRefused`, once)
      → { ok: false, reason: 'network' }              no answer
      → { ok: false, reason: 'list_refused', status } any other answer, or one that is not a whole list

  `appProperties` are the five tags core/logic/filed-tags.js puts on each upload. A file in the trash IS
  listed, with `trashed: true`; one deleted for good is not listed at all.

  ── THE STUDENT AND THE RUN NEVER REACH THE QUERY ──

  files.list is a GET, so its `q` is part of a web address. `q=…studentId…` is the natural search, and it
  would put a student's id in one (CLAUDE.md § Student data stays out of the repo). So the search names
  only the app-wide tag (FILED_QUERY, a constant), every filed file comes back, and `studentId` and `runId`
  are matched HERE, in the page. A teacher's whole year is a few thousand files: a handful of pages.

  The addresses, and nothing else:

    GET LIST_URL                        a constant
    GET LIST_URL&pageToken=<token>      the cursor Google's last answer gave, sent straight back to Google.
                                        It is opaque, never one we make, and is in no answer, message or log

  ── ALL OF IT, OR A REFUSAL ──

  NEVER A PART OF THE LIST: a filing whose file is not listed will be read as a file deleted from Drive
  (WO-5.7), so a list cut short would call good filings gone. If any page is refused, is not the list the API
  documents, or says its search was incomplete, the whole call is refused and the pages read so far are
  dropped. A cursor Google has already given is refused too, so a bad answer cannot loop for ever.

  `supportsAllDrives` and `includeItemsFromAllDrives` are there because the upload takes a folder on a shared
  drive (upload-pdf.js): without them its files would be missing here, silently.

  Imports request.js, export-tab.js's DRIVE_API and the core's tag; never the shell (app/google/README.md).
*/

import { request, sender } from './request.js';
import { DRIVE_API } from './export-tab.js';
import { FILED_TAG } from '../core/logic/filed-tags.js';

/* Drive's search for every filed PDF, trashed ones too: the app-wide tag, and never anything else. */
export const FILED_QUERY = `appProperties has { key='${FILED_TAG.key}' and value='${FILED_TAG.value}' }`;
export const FILED_FIELDS = 'nextPageToken,incompleteSearch,files(id,name,parents,trashed,createdTime,appProperties)';

const enc = encodeURIComponent;

/* 1000 is the most Drive gives a page. */
export const LIST_URL = DRIVE_API + '?q=' + enc(FILED_QUERY)
  + '&corpora=user&supportsAllDrives=true&includeItemsFromAllDrives=true'
  + '&orderBy=createdTime&pageSize=1000&fields=' + enc(FILED_FIELDS);

export const FIND_REASONS = Object.freeze(['not_signed_in', 'network', 'list_refused']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

/* A filter not given is no filter; one given as anything but an id is a caller's bug, never "every file". */
function wanted(name, v) {
  if (v === undefined) return null;
  if (typeof v !== 'string' || !v) throw new TypeError(`findFiledFiles: ${name} is a non-empty string, or not given`);
  return v;
}

/* `opts`: { token, fetch, onTokenRefused }, as upload-pdf.js createUploadPdf() takes them. */
export function createFindFiledFiles(opts = {}) {
  const send = sender(opts.fetch);
  const token = () => (typeof opts.token === 'function' ? opts.token() : opts.token);

  return async function findFiledFiles({ studentId, runId } = {}) {
    const student = wanted('studentId', studentId);
    const run = wanted('runId', runId);

    const found = new Map();   // by id, so a file that moves between pages as they are read is listed once
    const cursors = new Set();
    let cursor = '';
    do {
      const out = await request(send, token(), 'GET', cursor ? LIST_URL + '&pageToken=' + enc(cursor) : LIST_URL);
      if (!out.ok) {
        if (out.reason === 'token_refused' && typeof opts.onTokenRefused === 'function') opts.onTokenRefused();
        if (out.reason === 'token_refused' || out.reason === 'no_token') return { ok: false, reason: 'not_signed_in' };
        if (out.reason === 'network') return { ok: false, reason: 'network' };
        return { ok: false, reason: 'list_refused', status: out.status };
      }
      const page = out.value;
      const whole = isObject(page) && Array.isArray(page.files) && page.incompleteSearch !== true
        && page.files.every((f) => isObject(f) && typeof f.id === 'string' && f.id);
      if (!whole) return { ok: false, reason: 'list_refused', status: out.status };
      for (const f of page.files) {
        found.set(f.id, {
          id: f.id,
          name: typeof f.name === 'string' ? f.name : '',
          parents: Array.isArray(f.parents) ? [...f.parents] : [],
          trashed: f.trashed === true,
          createdTime: typeof f.createdTime === 'string' ? f.createdTime : '',
          appProperties: isObject(f.appProperties) ? { ...f.appProperties } : {},
        });
      }
      cursor = typeof page.nextPageToken === 'string' ? page.nextPageToken : '';
      if (cursors.has(cursor)) return { ok: false, reason: 'list_refused', status: out.status };
      if (cursor) cursors.add(cursor);
    } while (cursor);

    const files = [...found.values()].filter(({ appProperties: p }) => p[FILED_TAG.key] === FILED_TAG.value
      && (student === null || p.studentId === student) && (run === null || p.runId === run));
    return { ok: true, files };
  };
}

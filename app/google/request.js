/*
  One request to a Google API, answered as a value (WO-3.9). The adapter's export (export-tab.js), its
  snapshot store (snapshots.js), its upload of a filed PDF (upload-pdf.js, WO-5.2) and its list of the filed
  ones (find-filed.js, WO-5.3) send every call through here, so the token's one place (the Authorization header) and the meaning of each status are
  written once. multipart() below builds the one upload body both uploads send.

    request(send, token, method, url, { body, headers, as, detail })
      → { ok: true, status, value }       value: parsed JSON (as 'json', the default), a Uint8Array
                                          (as 'bytes') or null (as 'none', for a 204)
      → { ok: false, reason, status? }    reason one of REQUEST_REASONS, never thrown. With `detail: true`
                                          (WO-5.6), `detail` too: Google's own word for a refusal
                                          ('storageQuotaExceeded'), when its answer holds one. A 403 is not
                                          always about the file or folder, and only this word says so

  `send` is the page's fetch or a test's stand-in; `token` is the string the shell handed in. The address
  is built by the caller from a constant Google API base and, where the API has no other form, a Drive or
  Docs resource id in its path (CLAUDE.md § Student data stays out of the repo). Nothing here adds to it.

  ── WHAT EACH REFUSAL MEANS ── (list-tabs.js's words, the same statuses)

    no_token        no token was handed in: nothing was sent
    token_refused   401: the token is no good. The shell that handed it drops the session
    no_access       403: the token is fine, but Google will not do this to this file (not granted under
                    drive.file, copying turned off by the Doc's owner, an API not enabled)
    not_found       404: the file is gone, in the trash, or never visible to the app
    network         no answer at all (offline, Google out of reach, refused by the browser)
    google_error    any other answer: a 5xx, a 429, or a body that is not what the API documents

  Plain ES module, imports nothing (app/google/README.md).
*/

export const REQUEST_REASONS = Object.freeze(['no_token', 'token_refused', 'no_access', 'not_found', 'network',
  'google_error']);

/* The answer to a status that is not 2xx. */
export function refusalFor(status) {
  if (status === 401) return { ok: false, reason: 'token_refused', status };
  if (status === 403) return { ok: false, reason: 'no_access', status };
  if (status === 404) return { ok: false, reason: 'not_found', status };
  return { ok: false, reason: 'google_error', status };
}

/* The page's fetch, wrapped so it keeps its `this`, or the stand-in a test hands in. */
export function sender(given) {
  return typeof given === 'function' ? given : (u, init) => fetch(u, init);
}

/*
  A Drive multipart upload's body (snapshots.js put(), WO-3.9; upload-pdf.js uploadPdf(), WO-5.2): the
  file's metadata as JSON, then its bytes, in one multipart/related body, so a name, a folder and every
  tag travel in the BODY and the address holds only constants. `prefix` starts the random boundary.
  → { body: Blob, contentType }
*/
export function multipart(meta, bytes, prefix) {
  const r = new Uint8Array(12);
  globalThis.crypto.getRandomValues(r);
  const b = prefix + Array.from(r, (x) => x.toString(16).padStart(2, '0')).join('');
  const head = `--${b}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n`
    + `--${b}\r\nContent-Type: application/pdf\r\n\r\n`;
  return { body: new Blob([head, bytes, `\r\n--${b}--`]), contentType: `multipart/related; boundary=${b}` };
}

/* Google's word for a refusal: error.errors[0].reason, an identifier and nothing else, or ''. */
async function wordOf(res) {
  try {
    const { error } = await res.json();
    const word = error.errors[0].reason;
    return typeof word === 'string' && /^\w{1,60}$/.test(word) ? word : '';
  } catch {
    return '';
  }
}

export async function request(send, token, method, url, opts = {}) {
  if (typeof token !== 'string' || !token) return { ok: false, reason: 'no_token' };
  const headers = { Authorization: 'Bearer ' + token, ...(opts.headers || {}) };
  const init = { method, headers };
  if (opts.body !== undefined) init.body = opts.body;
  let res;
  try {
    res = await send(url, init);
  } catch (e) {
    return { ok: false, reason: 'network' };
  }
  if (!res || !res.ok) {
    const out = refusalFor(res ? res.status : 0);
    const detail = res && opts.detail ? await wordOf(res) : '';
    return detail ? { ...out, detail } : out;
  }
  const as = opts.as || 'json';
  try {
    if (as === 'none') return { ok: true, status: res.status, value: null };
    if (as === 'bytes') return { ok: true, status: res.status, value: new Uint8Array(await res.arrayBuffer()) };
    return { ok: true, status: res.status, value: await res.json() };
  } catch (e) {
    /* The answer was cut off, or is not the JSON the API documents. */
    return { ok: false, reason: 'google_error', status: res.status };
  }
}

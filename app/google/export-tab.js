/*
  Export the chosen tab as a PDF (WO-3.9): exportTabPdf(docId, tabId, opts), by ROUTE D, the one the
  tab-export spike proved and the Content Security Policy allows (docs/spike-tab-export.md § Decision):

    0. sweep    every file this app made and tagged `pfTemp: 1` that is still in Drive is deleted
    1. copy     Drive files.copy of the Doc, the copy tagged `pfTemp: 1` (appProperties) as it is made
    2. tabs     Docs documents.get on the copy (list-tabs.js listTabs(), the same call)
    3. trim     Docs batchUpdate, one deleteTab for every tab but the chosen one and its parents
    4. export   Drive files.export of the trimmed copy as application/pdf
    5. delete   Drive files.delete of the copy, IN A finally, whatever happened in 2–4

  → { ok: true, bytes, pages, parents, resources, copyDeleted, swept }
       bytes        the PDF exactly as Google sent it (the snapshot: nothing here re-saves it)
       pages        its page count, read with pdf-lib
       parents      the ids of the chosen tab's parents, outermost first; [] for a top-level tab
       resources    whether its pages share one /Resources (or /Font) dictionary: 'shared', 'separate'
                    or 'one_page' (WO-3.3's verdict asked; see resourcesShared() below)
       copyDeleted  false when step 5 failed; the copy keeps its tag, and the next export's sweep takes it
       swept        how many leftover copies step 0 deleted
  → { ok: false, reason, step, … }   never thrown; `step` names the call that refused
       export_not_pdf   the body does not start `%PDF-` (Google can answer 200 with a sign-in page:
                        "HTTP 200 is not success"), or it does and pdf-lib cannot read it (detail:
                        'unreadable')
       not_letter       a page is not US Letter portrait: { page, width, height, rotation }
       tab_not_found    the chosen tab is not in the copy (the Doc changed since its tabs were read)
       and request.js's no_token, token_refused, no_access, not_found, network, google_error

  ── A NESTED CHOSEN TAB KEEPS ITS PARENTS' OWN CONTENT ──

  deleteTab on a parent deletes its children, so a parent of the chosen tab cannot go. Its own text stays
  in the PDF, above the chosen tab's. This file does not try to cut it; it reports `parents`, and the
  shell says so on screen. Every other branch goes: the parents' other children, the chosen tab's own
  children, and every other top-level tab. Only the topmost tab of each unwanted branch is named, since
  deleting it takes its children with it.

  ── NO COPY IS EVER LEFT BEHIND ──

  files.delete is PERMANENT (no trash), so it is called on exactly two kinds of file: the copy this call
  made, and a file found by its `pfTemp` tag. appProperties are private to the app that set them, and
  under drive.file the app sees only files it made or was handed, so a tagged file is always a copy an
  export of this app made. The tag lives on the file, not in browser storage, so a page closed mid-export
  on one device is swept by the next export on another. A copy another export in THIS page is still
  working on is skipped (`working`); one in flight on another device at the same moment is not seen as
  such and may be swept, and that export then fails with not_found and can be run again.

  ── THE ADDRESSES AND THE TOKEN ──

  Every address is a constant Google API base, the Doc's or copy's Drive id in Google's path (which the
  API requires, and which goes only to Google), and a constant query. The sweep's query names only the
  tag. A Doc id is the teacher's prompt, never a student's name or id. The token goes only in the
  Authorization header (request.js).

  ── WHAT IS HANDED IN ──

    opts.token    the shell's token (shell/auth.js); none → no_token, and nothing is sent
    opts.PDFLib   pdf-lib, handed in as core/pdf/ is handed it (docs/libraries.md); required
    opts.tabs     the original Doc's flat tab list (listTabs()), if the shell has it: used only when the
                  copy's tab ids differ from the original's, to find the chosen tab by its position.
                  Without it, and with different ids, the original's tabs are read once more
    opts.fetch    a stand-in for the tests

  Imports nothing from the shell. LETTER is the stamper's (core/pdf/stamp.js), so there is one copy of the
  rule; listTabs() and request() are this folder's own.
*/

import { listTabs, DOCS_API } from './list-tabs.js';
import { request, sender } from './request.js';
import { LETTER } from '../core/pdf/stamp.js';

export const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

/* The tag every copy carries from the moment it is made. */
export const TEMP_TAG = Object.freeze({ key: 'pfTemp', value: '1' });

/* The copy's name, which a teacher could see in Drive for the few seconds it lives. */
export const COPY_NAME = 'Portfolios export copy (deletes itself)';

/* Drive's search for every tagged copy: the tag, and nothing of the teacher's. */
export const SWEEP_QUERY = `appProperties has { key='${TEMP_TAG.key}' and value='${TEMP_TAG.value}' }`;

/* Copies an export in this page is still working on, which the sweep leaves alone. */
const working = new Set();

const enc = encodeURIComponent;

/* ── which tabs go ────────────────────────────────────────────────────────────────────────── */

/*
  For a flat tab list in document order (list-tabs.js flattenTabs()) and the index of the tab to keep:
  { keep, parents, remove } with `parents` the kept tab's parents' ids, outermost first, and `remove` the
  ids to deleteTab: the topmost tab of every branch that holds neither the kept tab nor one of its
  parents. Null for an index not in the list. Pure: exported for the tests.
*/
export function trimPlan(flat, index) {
  if (!Array.isArray(flat) || !(index >= 0 && index < flat.length)) return null;
  const parentOf = [];
  const open = [];
  flat.forEach((t, k) => {
    open.length = t.depth;
    parentOf[k] = t.depth > 0 && open[t.depth - 1] !== undefined ? open[t.depth - 1] : -1;
    open[t.depth] = k;
  });
  const kept = new Set([index]);
  const parents = [];
  for (let p = parentOf[index]; p !== -1; p = parentOf[p]) { kept.add(p); parents.unshift(flat[p].id); }
  const remove = [];
  flat.forEach((t, k) => {
    if (kept.has(k)) return;
    if (parentOf[k] === -1 || kept.has(parentOf[k])) remove.push(t.id);
  });
  return { keep: flat[index].id, parents, remove };
}

/* Where the chosen tab is in the copy's list: by its id, or, when the copy's ids differ, by its position
   in the original's list, if the two trees have the same shape. -1 when it cannot be found. Pure. */
export function findInCopy(copyTabs, tabId, originalTabs) {
  const byId = copyTabs.findIndex((t) => t.id === tabId);
  if (byId !== -1) return byId;
  if (!Array.isArray(originalTabs)) return -1;
  const at = originalTabs.findIndex((t) => t.id === tabId);
  if (at === -1 || originalTabs.length !== copyTabs.length) return -1;
  const sameShape = originalTabs.every((t, k) => t.depth === copyTabs[k].depth);
  return sameShape ? at : -1;
}

/* ── the PDF ──────────────────────────────────────────────────────────────────────────────── */

/* True when the bytes start `%PDF-`. Google's sign-in page, an HTML error or JSON does not. Pure. */
export function startsPdf(bytes) {
  if (!(bytes instanceof Uint8Array) || bytes.length < 5) return false;
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

/* The first page off US Letter portrait, or null: stamp.js's rule, against its LETTER. */
function firstNotLetter(pages) {
  for (let i = 0; i < pages.length; i++) {
    const { width, height } = pages[i].getSize();
    const rotation = ((pages[i].getRotation().angle % 360) + 360) % 360;
    if (Math.abs(width - LETTER.width) > LETTER.tolerance || Math.abs(height - LETTER.height) > LETTER.tolerance
      || rotation !== 0) {
      return { page: i + 1, width, height, rotation };
    }
  }
  return null;
}

/*
  Do the pages share one /Resources dictionary, or one /Font dictionary inside it? (WO-3.3's verdict.)
  Read from the document as loaded, BEFORE anything normalizes a page: pdf-lib's normalize() would give
  each page the dictionary it resolves to, and a dictionary two pages resolve to is then one object that
  the stamp's font is added to for both. 'shared' when any two pages resolve to the same /Resources
  object (an indirect one, or one inherited from their /Pages parent) or the same /Font object;
  'separate' when none do; 'one_page' for a one-page PDF. Pure over the loaded document: exported for
  the tests.
*/
export function resourcesShared(PDFLib, pdfDoc) {
  const pages = pdfDoc.getPages();
  if (pages.length < 2) return 'one_page';
  const ctx = pdfDoc.context;
  const R = PDFLib.PDFName.of('Resources');
  const F = PDFLib.PDFName.of('Font');
  const seenRes = new Set();
  const seenFont = new Set();
  let shared = false;
  for (const page of pages) {
    const raw = page.node.getInheritableAttribute(R);
    const res = raw === undefined ? undefined : ctx.lookupMaybe(raw, PDFLib.PDFDict);
    if (!res) continue;
    if (seenRes.has(res)) shared = true;
    seenRes.add(res);
    const fontRaw = res.get(F);
    const font = fontRaw === undefined ? undefined : ctx.lookupMaybe(fontRaw, PDFLib.PDFDict);
    if (font) {
      if (seenFont.has(font)) shared = true;
      seenFont.add(font);
    }
  }
  return shared ? 'shared' : 'separate';
}

/* What the bytes are: { ok: true, pages, resources } or the refusal. Never throws. */
async function readPdf(PDFLib, bytes) {
  if (!startsPdf(bytes)) return { ok: false, reason: 'export_not_pdf', step: 'export' };
  let doc;
  let pages;
  try {
    doc = await PDFLib.PDFDocument.load(bytes, { updateMetadata: false });
    pages = doc.getPages();
  } catch (e) {
    /* pdf-lib reads leniently: a body that starts %PDF- with no catalog loads, and fails at its pages. */
    return { ok: false, reason: 'export_not_pdf', step: 'export', detail: 'unreadable' };
  }
  if (!pages.length) return { ok: false, reason: 'export_not_pdf', step: 'export', detail: 'unreadable' };
  const off = firstNotLetter(pages);
  if (off) return { ok: false, reason: 'not_letter', step: 'export', ...off };
  return { ok: true, pages: pages.length, resources: resourcesShared(PDFLib, doc) };
}

/* ── the calls ────────────────────────────────────────────────────────────────────────────── */

/* Step 0: delete every tagged copy but those this page is working on. → { ok, deleted, failed } or a
   refusal of the search itself. A copy that will not delete is left for the next sweep. */
export async function sweepCopies(opts = {}) {
  const send = sender(opts.fetch);
  const found = await request(send, opts.token, 'GET',
    DRIVE_API + '?q=' + enc(SWEEP_QUERY) + '&fields=' + enc('files(id)') + '&pageSize=100');
  if (!found.ok) return found;
  const files = found.value && Array.isArray(found.value.files) ? found.value.files : [];
  let deleted = 0;
  let failed = 0;
  for (const f of files) {
    if (!f || typeof f.id !== 'string' || !f.id || working.has(f.id)) continue;
    const gone = await request(send, opts.token, 'DELETE', DRIVE_API + '/' + enc(f.id), { as: 'none' });
    if (gone.ok || gone.reason === 'not_found') deleted++;
    else failed++;
  }
  return { ok: true, deleted, failed };
}

export async function exportTabPdf(docId, tabId, opts = {}) {
  const PDFLib = opts.PDFLib;
  if (!PDFLib || !PDFLib.PDFDocument) throw new TypeError('exportTabPdf: pdf-lib was not handed in (opts.PDFLib)');
  const token = opts.token;
  const send = sender(opts.fetch);
  if (typeof token !== 'string' || !token) return { ok: false, reason: 'no_token', step: 'sweep' };
  if (typeof docId !== 'string' || !docId || typeof tabId !== 'string' || !tabId) {
    return { ok: false, reason: 'tab_not_found', step: 'copy' };
  }

  /* 0 · sweep. A refused token ends it here; anything else about the sweep does not stop the export. */
  const swept = await sweepCopies({ token, fetch: send });
  if (!swept.ok && swept.reason === 'token_refused') return { ...swept, step: 'sweep' };

  let copyId = '';
  let out;
  let copyDeleted = true;
  try {
    out = await trimAndExport();
  } finally {
    if (copyId) {
      const gone = await request(send, token, 'DELETE', DRIVE_API + '/' + enc(copyId), { as: 'none' });
      copyDeleted = gone.ok || gone.reason === 'not_found';
      working.delete(copyId);
    }
  }
  if (!out.ok) return { ...out, copyDeleted };

  const read = await readPdf(PDFLib, out.bytes);
  if (!read.ok) return { ...read, copyDeleted };
  return {
    ok: true, bytes: out.bytes, pages: read.pages, parents: out.parents, resources: read.resources,
    copyDeleted, swept: swept.ok ? swept.deleted : 0,
  };

  async function trimAndExport() {
    /* 1 · copy, tagged as it is made. */
    const copy = await request(send, token, 'POST', DRIVE_API + '/' + enc(docId) + '/copy?fields=id', {
      body: JSON.stringify({ name: COPY_NAME, appProperties: { [TEMP_TAG.key]: TEMP_TAG.value } }),
      headers: { 'Content-Type': 'application/json' },
    });
    if (!copy.ok) return { ...copy, step: 'copy' };
    if (!copy.value || typeof copy.value.id !== 'string' || !copy.value.id) {
      return { ok: false, reason: 'google_error', step: 'copy' };
    }
    copyId = copy.value.id;
    working.add(copyId);

    /* 2 · the copy's tabs, and where the chosen one is in them. */
    const read = await listTabs(copyId, { token, fetch: send });
    if (!read.ok) return { ...read, step: 'tabs' };
    let original = Array.isArray(opts.tabs) ? opts.tabs : null;
    if (!read.tabs.some((t) => t.id === tabId) && !original) {
      const again = await listTabs(docId, { token, fetch: send });
      if (!again.ok) return { ...again, step: 'tabs' };
      original = again.tabs;
    }
    const at = findInCopy(read.tabs, tabId, original);
    if (at === -1) return { ok: false, reason: 'tab_not_found', step: 'tabs' };
    const plan = trimPlan(read.tabs, at);

    /* 3 · trim: one batchUpdate, one deleteTab per unwanted branch. */
    if (plan.remove.length) {
      const trim = await request(send, token, 'POST', DOCS_API + enc(copyId) + ':batchUpdate', {
        body: JSON.stringify({ requests: plan.remove.map((id) => ({ deleteTab: { tabId: id } })) }),
        headers: { 'Content-Type': 'application/json' },
      });
      if (!trim.ok) return { ...trim, step: 'trim' };
    }

    /* 4 · export the trimmed copy. The id map back to the original's: `parents` is in the original's
       ids when the copy's differ, so the shell can name them from the list it drew. */
    const pdf = await request(send, token, 'GET', DRIVE_API + '/' + enc(copyId) + '/export?mimeType=application/pdf',
      { as: 'bytes' });
    if (!pdf.ok) return { ...pdf, step: 'export' };
    const parents = read.tabs[at].id === tabId || !original
      ? plan.parents
      : plan.parents.map((id) => original[read.tabs.findIndex((t) => t.id === id)].id);
    return { ok: true, bytes: pdf.value, parents };
  }
}

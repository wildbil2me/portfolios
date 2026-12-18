/* The chosen tab exported by route D, and kept as the snapshot (WO-3.9), without a browser or Google:
   app/google/export-tab.js exportTabPdf() and app/google/snapshots.js createSnapshots(), run against a
   stand-in Drive and Docs API held in this file (fakeGoogle() below).

   WHAT A GREEN HERE DOES NOT MEAN. No test can sign in to Google, copy a real Doc or read Google's real
   PDF: that is TESTING.md § WO-3.9's hand-run lines. The stand-in answers each call the way Google's
   documentation says it does (files.copy, documents.get with includeTabsContent, batchUpdate deleteTab
   removing a tab and its children, files.export, files.delete, files.list with an appProperties query,
   the multipart upload, alt=media), and its "PDF" is a real one made with the vendored pdf-lib, one page
   per tab left in the copy, on that tab's page size. What this proves is everything around the calls:
   which tabs go, the order of the calls, where the token goes, that every address is on the list in
   tools/tests/addresses.test.mjs, each refusal as a value, that no copy outlives an export, and that
   a snapshot comes back with the same SHA-256.

   The Doc is data/samples/docs-tabs-nested.json, fictional. No real token: 'not-a-real-token'.

   Run:  node tools/tests/export-tab.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVendored } from './lib/vendored.mjs';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const FIXTURE = JSON.parse(readFileSync(join(REPO, 'data', 'samples', 'docs-tabs-nested.json'), 'utf8'));
const TOKEN = 'not-a-real-token';
const { PDFLib } = loadVendored();

const ex = await import('../../app/google/export-tab.js');
const snap = await import('../../app/google/snapshots.js');
const { flattenTabs } = await import('../../app/google/list-tabs.js');

let failures = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');

/* ── the stand-in Google ────────────────────────────────────────────────────────────────────── */

/* Every address a WO-3.9 call may have: tools/tests/addresses.test.mjs's list, as patterns. An id is
   the stand-in's own (fake…, copy…, folder…, file…). */
const ID = '[A-Za-z0-9._%-]+';
const lit = (s) => s.replace(/[()*.?+[\]{}$^|\\]/g, '\\$&');
const ALLOWED = [
  new RegExp('^' + lit(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(ex.SWEEP_QUERY)}&fields=${encodeURIComponent('files(id)')}&pageSize=100`) + '$'),
  new RegExp(`^https://www\\.googleapis\\.com/drive/v3/files/${ID}$`),
  new RegExp(`^https://www\\.googleapis\\.com/drive/v3/files/${ID}/copy\\?fields=id$`),
  new RegExp(`^https://docs\\.googleapis\\.com/v1/documents/${ID}\\?includeTabsContent=true$`),
  new RegExp(`^https://docs\\.googleapis\\.com/v1/documents/${ID}:batchUpdate$`),
  new RegExp(`^https://www\\.googleapis\\.com/drive/v3/files/${ID}/export\\?mimeType=application/pdf$`),
  new RegExp('^' + lit(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(snap.FOLDER_QUERY)}&orderBy=createdTime&pageSize=10&fields=${encodeURIComponent('files(id)')}`) + '$'),
  /^https:\/\/www\.googleapis\.com\/drive\/v3\/files\?fields=id$/,
  /^https:\/\/www\.googleapis\.com\/upload\/drive\/v3\/files\?uploadType=multipart&fields=id%2Csize$/,
  new RegExp(`^https://www\\.googleapis\\.com/drive/v3/files/${ID}\\?alt=media$`),
];

const reply = (status, body, type = 'application/json') => {
  const bytes = body instanceof Uint8Array ? body : new TextEncoder().encode(typeof body === 'string' ? body : JSON.stringify(body ?? {}));
  return {
    ok: status >= 200 && status < 300, status,
    headers: { get: (k) => (k.toLowerCase() === 'content-type' ? type : null) },
    json: async () => JSON.parse(new TextDecoder().decode(bytes)),
    arrayBuffer: async () => bytes.slice().buffer,
  };
};

/* Removes a tab, and its children with it, from a Docs tab tree. True if found. */
function removeTab(list, id) {
  const i = list.findIndex((t) => t.tabProperties.tabId === id);
  if (i !== -1) { list.splice(i, 1); return true; }
  return list.some((t) => Array.isArray(t.childTabs) && removeTab(t.childTabs, id));
}

/* A PDF of the tabs left: one page per tab (or `pagesPerTab`), each on its tab's page size or Letter. */
async function pdfOf(doc, pagesPerTab) {
  const out = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const font = await out.embedFont(PDFLib.StandardFonts.Helvetica);
  for (const t of flattenTabs(doc)) {
    const size = t.pageSize || { width: 612, height: 792 };
    for (let k = 0; k < pagesPerTab; k++) {
      const page = out.addPage([size.width, size.height]);
      page.drawText(`tab ${t.id}`, { x: 72, y: size.height - 144, size: 12, font });
    }
  }
  return out.save();
}

/* Splits a multipart/related body into its JSON metadata and its bytes. */
async function readMultipart(body, contentType) {
  const b = /boundary=([^;]+)/.exec(contentType)[1];
  const all = new Uint8Array(await body.arrayBuffer());
  const text = new TextDecoder('latin1').decode(all);
  const first = text.indexOf('\r\n\r\n') + 4;
  const metaEnd = text.indexOf(`\r\n--${b}`, first);
  const meta = JSON.parse(new TextDecoder().decode(all.slice(first, metaEnd)));
  const second = text.indexOf('\r\n\r\n', metaEnd) + 4;
  const end = text.lastIndexOf(`\r\n--${b}--`);
  return { meta, bytes: all.slice(second, end) };
}

/*
  A stand-in for Drive and Docs. `files` by id: { id, name, mimeType, appProperties, parents, trashed,
  createdTime, doc (a Docs answer, for a Google Doc), bytes (for a PDF) }. `log` is every request.
  `opts`: copyNewIds (the copy's tab ids differ from the original's), pagesPerTab, and `on`, a map from a
  step ('sweep', 'copy', 'tabs', 'trim', 'export', 'delete', 'folder', 'upload', 'get') to a function
  (req) => a reply, a thrown error, or undefined to answer normally.
*/
function fakeGoogle(opts = {}) {
  const files = new Map();
  const log = [];
  let n = 0;
  let clock = 0;
  const add = (f) => { const id = f.id || `file${++n}`; files.set(id, { appProperties: {}, parents: [], trashed: false, createdTime: ++clock, ...f, id }); return id; };
  add({ id: 'fakeDocId0001', name: 'Sample Essay Prompt (fictional)', mimeType: 'application/vnd.google-apps.document', doc: clone(FIXTURE) });

  const tagOf = (q) => /appProperties has \{ key='(\w+)' and value='(\w+)' \}/.exec(q);

  async function fetch(url, init = {}) {
    const method = init.method || 'GET';
    const req = { url, method, headers: init.headers || {}, body: init.body };
    log.push(req);
    const u = new URL(url);
    const step = stepOf(u, method);
    req.step = step;
    if (opts.on && opts.on[step]) {
      const forced = await opts.on[step](req);
      if (forced) return forced;
    }
    if (req.headers.Authorization !== 'Bearer ' + TOKEN) return reply(401, { error: { code: 401 } });

    const drive = u.pathname.match(/^\/drive\/v3\/files(?:\/([^/]+))?(?:\/(copy|export))?$/);
    if (u.host === 'www.googleapis.com' && u.pathname === '/upload/drive/v3/files') {
      const { meta, bytes } = await readMultipart(init.body, req.headers['Content-Type']);
      req.upload = { meta, bytes };
      const parent = files.get(meta.parents[0]);
      if (!parent || parent.mimeType !== 'application/vnd.google-apps.folder') return reply(404, { error: { code: 404 } });
      const id = add({ name: meta.name, mimeType: meta.mimeType, parents: meta.parents, appProperties: meta.appProperties, bytes });
      return reply(200, { id, size: String(bytes.length) });
    }
    if (u.host === 'www.googleapis.com' && drive) {
      const [, rawId, verb] = drive;
      const id = rawId && decodeURIComponent(rawId);
      if (!id && method === 'GET') {
        const q = u.searchParams.get('q');
        const tag = tagOf(q);
        let hits = [...files.values()].filter((f) => f.appProperties[tag[1]] === tag[2]);
        if (/mimeType='([^']+)'/.test(q)) hits = hits.filter((f) => f.mimeType === /mimeType='([^']+)'/.exec(q)[1]);
        if (/trashed=false/.test(q)) hits = hits.filter((f) => !f.trashed);
        hits.sort((a, b) => a.createdTime - b.createdTime);
        return reply(200, { files: hits.map((f) => ({ id: f.id })) });
      }
      if (!id && method === 'POST') {
        const meta = JSON.parse(init.body);
        return reply(200, { id: add({ name: meta.name, mimeType: meta.mimeType, appProperties: meta.appProperties || {} }) });
      }
      const f = files.get(id);
      if (!f) return reply(404, { error: { code: 404 } });
      if (verb === 'copy') {
        const meta = JSON.parse(init.body);
        const doc = clone(f.doc);
        if (opts.copyNewIds) (function re(list) { for (const t of list) { t.tabProperties.tabId = 'k' + t.tabProperties.tabId; re(t.childTabs || []); } })(doc.tabs);
        return reply(200, { id: add({ id: `copy${++n}`, name: meta.name, mimeType: f.mimeType, appProperties: meta.appProperties || {}, doc }) });
      }
      if (verb === 'export') {
        req.tabsLeft = flattenTabs(f.doc).map((t) => t.id);
        return reply(200, await pdfOf(f.doc, opts.pagesPerTab || 1), 'application/pdf');
      }
      if (method === 'DELETE') { files.delete(id); return reply(204, ''); }
      if (u.searchParams.get('alt') === 'media') return reply(200, f.bytes, 'application/pdf');
    }
    if (u.host === 'docs.googleapis.com') {
      const m = u.pathname.match(/^\/v1\/documents\/([^/:]+)(:batchUpdate)?$/);
      const f = m && files.get(decodeURIComponent(m[1]));
      if (!f || !f.doc) return reply(404, { error: { code: 404 } });
      if (m[2]) {
        for (const r of JSON.parse(init.body).requests) {
          if (!removeTab(f.doc.tabs, r.deleteTab.tabId)) return reply(400, { error: { code: 400 } });
        }
        if (!f.doc.tabs.length) return reply(400, { error: { code: 400 } });
        return reply(200, { replies: [] });
      }
      return reply(200, f.doc);
    }
    return reply(404, { error: { code: 404 } });
  }

  function stepOf(u, method) {
    if (u.pathname === '/upload/drive/v3/files') return 'upload';
    if (u.host === 'docs.googleapis.com') return u.pathname.endsWith(':batchUpdate') ? 'trim' : 'tabs';
    if (u.pathname.endsWith('/copy')) return 'copy';
    if (u.pathname.endsWith('/export')) return 'export';
    if (method === 'DELETE') return 'delete';
    if (u.searchParams.get('alt') === 'media') return 'get';
    const q = u.searchParams.get('q') || '';
    if (q.includes('pfTemp')) return 'sweep';
    return 'folder';
  }

  const tagged = () => [...files.values()].filter((f) => f.appProperties.pfTemp === '1');
  return { fetch, files, log, add, tagged };
}

const run = (g, tabId, more = {}) => ex.exportTabPdf('fakeDocId0001', tabId, { token: TOKEN, PDFLib, fetch: g.fetch, ...more });
const ORIGINAL = flattenTabs(FIXTURE);

/* ── 1. which tabs go ──────────────────────────────────────────────────────────────────────── */

await check('trimPlan: a top-level tab keeps itself alone; its own children and every other top-level tab go', () => {
  const at = (id) => ORIGINAL.findIndex((t) => t.id === id);
  assert.deepEqual(ex.trimPlan(ORIGINAL, at('t.0')), { keep: 't.0', parents: [], remove: ['t.a1', 't.a2', 't.b', 't.c'] });
  assert.deepEqual(ex.trimPlan(ORIGINAL, at('t.b')), { keep: 't.b', parents: [], remove: ['t.0', 't.c'] });
});

await check('trimPlan: a nested tab keeps its parents (outermost first), and only the topmost tab of each other branch is named', () => {
  const at = (id) => ORIGINAL.findIndex((t) => t.id === id);
  assert.deepEqual(ex.trimPlan(ORIGINAL, at('t.a1x')), { keep: 't.a1x', parents: ['t.0', 't.a1'], remove: ['t.a2', 't.b', 't.c'] });
  assert.deepEqual(ex.trimPlan(ORIGINAL, at('t.a1')), { keep: 't.a1', parents: ['t.0'], remove: ['t.a1x', 't.a2', 't.b', 't.c'] });
  assert.deepEqual(ex.trimPlan(ORIGINAL, at('t.c1')), { keep: 't.c1', parents: ['t.c'], remove: ['t.0', 't.b'] });
  assert.equal(ex.trimPlan(ORIGINAL, -1), null);
  assert.equal(ex.trimPlan(ORIGINAL, 99), null);
});

await check('findInCopy: by id; by position when the copy\'s ids differ and the trees have one shape; else -1', () => {
  const copy = ORIGINAL.map((t) => ({ ...t, id: 'k' + t.id }));
  assert.equal(ex.findInCopy(ORIGINAL, 't.b', null), 4);
  assert.equal(ex.findInCopy(copy, 't.b', ORIGINAL), 4);
  assert.equal(ex.findInCopy(copy, 't.b', null), -1);
  assert.equal(ex.findInCopy(copy.slice(1), 't.b', ORIGINAL), -1, 'a tab fewer');
  const reshaped = copy.map((t, k) => (k === 1 ? { ...t, depth: 0 } : t));
  assert.equal(ex.findInCopy(reshaped, 't.b', ORIGINAL), -1, 'a different shape');
});

/* ── 2. route D, end to end ────────────────────────────────────────────────────────────────── */

await check('a non-first tab: copy (tagged), the copy\'s tabs, one batchUpdate, export, delete, in that order; the PDF is exactly that tab', async () => {
  const g = fakeGoogle({ pagesPerTab: 2 });
  const out = await run(g, 't.a1x');
  assert.equal(out.ok, true, JSON.stringify({ ...out, bytes: undefined }));
  assert.deepEqual(g.log.map((r) => r.step), ['sweep', 'copy', 'tabs', 'trim', 'export', 'delete']);
  const copyReq = g.log[1];
  assert.deepEqual(JSON.parse(copyReq.body).appProperties, { pfTemp: '1' }, 'tagged as it is made');
  assert.ok(g.log[2].url.includes('copy'), 'the tabs are read on the copy, never the original');
  assert.deepEqual(JSON.parse(g.log[3].body), { requests: [{ deleteTab: { tabId: 't.a2' } }, { deleteTab: { tabId: 't.b' } }, { deleteTab: { tabId: 't.c' } }] });
  assert.deepEqual(g.log[4].tabsLeft, ['t.0', 't.a1', 't.a1x'], 'the chosen tab and its parents, nothing else');
  assert.ok(ex.startsPdf(out.bytes));
  assert.equal(out.pages, 6, 'two pages for each tab left');
  assert.deepEqual(out.parents, ['t.0', 't.a1']);
  assert.equal(out.copyDeleted, true);
  assert.equal(g.tagged().length, 0, 'no copy left in Drive');
  assert.ok(g.files.has('fakeDocId0001'), 'the original is untouched');
  assert.equal(g.log.filter((r) => r.method === 'DELETE').length, 1);
  assert.ok(g.log.every((r) => r.method !== 'DELETE' || !r.url.includes('fakeDocId0001')), 'the original is never deleted');
});

await check('a top-level tab of a Letter Doc: the PDF holds that tab only, its pages counted', async () => {
  const g = fakeGoogle();
  const out = await run(g, 't.0');
  assert.equal(out.ok, true);
  assert.deepEqual(g.log.find((r) => r.step === 'export').tabsLeft, ['t.0']);
  assert.equal(out.pages, 1);
  assert.deepEqual(out.parents, []);
});

await check('a one-tab Doc: nothing to delete, so no batchUpdate is sent', async () => {
  const g = fakeGoogle();
  g.files.get('fakeDocId0001').doc = { tabs: [clone(FIXTURE.tabs[0])] };
  delete g.files.get('fakeDocId0001').doc.tabs[0].childTabs;
  const out = await run(g, 't.0');
  assert.equal(out.ok, true);
  assert.deepEqual(g.log.map((r) => r.step), ['sweep', 'copy', 'tabs', 'export', 'delete']);
});

await check('the copy\'s tab ids differ: the chosen tab is found by position from the list handed in, and `parents` are in the original\'s ids', async () => {
  const g = fakeGoogle({ copyNewIds: true });
  const out = await run(g, 't.a1x', { tabs: ORIGINAL });
  assert.equal(out.ok, true);
  assert.deepEqual(g.log.find((r) => r.step === 'export').tabsLeft, ['kt.0', 'kt.a1', 'kt.a1x']);
  assert.deepEqual(out.parents, ['t.0', 't.a1']);
  const g2 = fakeGoogle({ copyNewIds: true });
  const out2 = await run(g2, 't.a1x');
  assert.equal(out2.ok, true, 'with no list handed in, the original\'s tabs are read once more');
  assert.deepEqual(g2.log.map((r) => r.step), ['sweep', 'copy', 'tabs', 'tabs', 'trim', 'export', 'delete']);
  assert.ok(g2.log[3].url.includes('fakeDocId0001'));
});

await check('a tab no longer in the Doc: tab_not_found, and the copy is still deleted', async () => {
  const g = fakeGoogle();
  const out = await run(g, 't.gone', { tabs: ORIGINAL });
  assert.equal(out.reason, 'tab_not_found');
  assert.equal(out.copyDeleted, true);
  assert.equal(g.tagged().length, 0);
});

/* ── 3. the PDF itself ─────────────────────────────────────────────────────────────────────── */

const HTML = '<!DOCTYPE html><html><head><title>Sign in - Google Accounts</title></head><body>Sign in</body></html>';

await check('a body that is not a PDF (200 with a sign-in page) is refused as export_not_pdf, and the copy is deleted', async () => {
  const g = fakeGoogle({ on: { export: () => reply(200, HTML, 'text/html') } });
  const out = await run(g, 't.0');
  assert.deepEqual({ ok: out.ok, reason: out.reason, step: out.step, copyDeleted: out.copyDeleted },
    { ok: false, reason: 'export_not_pdf', step: 'export', copyDeleted: true });
  assert.equal(out.bytes, undefined, 'no bytes are handed on');
  assert.equal(g.tagged().length, 0);
});

await check('a bare fake fetch answering 200 with HTML to everything never yields bytes', async () => {
  const fetch = async () => reply(200, HTML, 'text/html');
  const out = await ex.exportTabPdf('fakeDocId0001', 't.0', { token: TOKEN, PDFLib, fetch });
  assert.equal(out.ok, false);
  assert.ok(['export_not_pdf', 'google_error'].includes(out.reason), out.reason);
  /* And the export step alone, answered 200 HTML, is export_not_pdf by name (above). */
});

await check('a body that starts %PDF- but is not one is export_not_pdf (unreadable)', async () => {
  const g = fakeGoogle({ on: { export: () => reply(200, new TextEncoder().encode('%PDF-1.4\nnot really'), 'application/pdf') } });
  const out = await run(g, 't.0');
  assert.equal(out.reason, 'export_not_pdf');
  assert.equal(out.detail, 'unreadable');
  assert.equal(g.tagged().length, 0);
});

await check('an A4 or landscape tab\'s PDF is refused as not_letter, naming the page and its size', async () => {
  const g = fakeGoogle();
  const a4 = await run(g, 't.a2');
  assert.equal(a4.reason, 'not_letter');
  assert.equal(a4.page, 2, 'page 1 is its parent\'s, on Letter; page 2 is the A4 tab');
  assert.ok(Math.abs(a4.width - 595.2756) < 0.01);
  const wide = await run(fakeGoogle(), 't.b');
  assert.equal(wide.reason, 'not_letter');
  assert.equal(wide.width, 792);
  assert.equal(wide.height, 612);
});

await check('startsPdf reads the first five bytes only', () => {
  assert.equal(ex.startsPdf(new TextEncoder().encode('%PDF-1.7')), true);
  assert.equal(ex.startsPdf(new TextEncoder().encode(' %PDF-1.7')), false);
  assert.equal(ex.startsPdf(new TextEncoder().encode('%PDF')), false);
  assert.equal(ex.startsPdf(null), false);
});

/* ── 4. no copy is ever left behind ────────────────────────────────────────────────────────── */

await check('a refusal after the copy (trim 500, export 403, network gone): the copy is deleted in the finally', async () => {
  for (const [step, answer] of [['trim', () => reply(500, {})], ['export', () => reply(403, {})], ['export', () => { throw new TypeError('Failed to fetch'); }]]) {
    const g = fakeGoogle({ on: { [step]: answer } });
    const out = await run(g, 't.a1x');
    assert.equal(out.ok, false);
    assert.equal(out.step, step);
    assert.equal(out.copyDeleted, true, step);
    assert.equal(g.tagged().length, 0, step);
  }
});

await check('the page closed mid-export (the network cut after the copy is made): the next export deletes the leftover copy first', async () => {
  let cut = false;
  let armed = true;
  const g = fakeGoogle({ on: {
    copy: () => { if (armed) cut = true; },
    tabs: () => { if (cut) throw new TypeError('Failed to fetch'); },
    delete: () => { if (cut) throw new TypeError('Failed to fetch'); },
  } });
  const first = await run(g, 't.a1x');
  assert.equal(first.reason, 'network');
  assert.equal(first.copyDeleted, false);
  const left = g.tagged().map((f) => f.id);
  assert.equal(left.length, 1, 'one copy left behind, tagged');
  cut = false;
  armed = false;
  g.add({ name: 'A teacher\'s own file', mimeType: 'application/pdf' });
  g.add({ name: 'Some snapshot', mimeType: 'application/pdf', appProperties: { pfRole: 'snapshot' } });
  const before = g.files.size;
  g.log.length = 0;
  const second = await run(g, 't.0');
  assert.equal(second.ok, true);
  assert.equal(second.swept, 1);
  assert.equal(g.log[0].step, 'sweep');
  assert.equal(g.log[1].method, 'DELETE');
  assert.ok(g.log[1].url.endsWith('/' + left[0]), 'the leftover, by its id, before the new copy is made');
  assert.equal(g.tagged().length, 0);
  assert.equal(g.files.size, before - 1, 'only the tagged copy went: untagged and differently tagged files stay');
});

await check('a copy another export in this page is still working on is not swept', async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  let held = false;
  const g = fakeGoogle({ on: { export: async () => { if (!held) { held = true; await gate; } } } });
  const a = run(g, 't.0');
  while (!held) await new Promise((r) => setTimeout(r, 1));
  const aCopy = g.tagged()[0].id;
  const b = await run(g, 't.c');
  assert.equal(b.ok, true);
  assert.equal(b.swept, 0);
  assert.ok(g.files.has(aCopy), 'A\'s copy survived B\'s sweep');
  release();
  assert.equal((await a).ok, true);
  assert.equal(g.tagged().length, 0);
});

await check('files.delete is called only on the copy this export made and on files carrying the pfTemp tag', async () => {
  const g = fakeGoogle();
  const leftover = g.add({ name: 'old copy', mimeType: 'application/vnd.google-apps.document', appProperties: { pfTemp: '1' } });
  await run(g, 't.0');
  const deleted = g.log.filter((r) => r.method === 'DELETE').map((r) => decodeURIComponent(r.url.split('/').pop()));
  assert.equal(deleted.length, 2);
  assert.equal(deleted[0], leftover);
  assert.match(deleted[1], /^copy\d+$/);
});

/* ── 5. refusals before anything is made ───────────────────────────────────────────────────── */

await check('no token: no_token, nothing sent; pdf-lib not handed in is a bug, thrown before anything is sent', async () => {
  const g = fakeGoogle();
  assert.equal((await ex.exportTabPdf('fakeDocId0001', 't.0', { token: '', PDFLib, fetch: g.fetch })).reason, 'no_token');
  await assert.rejects(ex.exportTabPdf('fakeDocId0001', 't.0', { token: TOKEN, fetch: g.fetch }), TypeError);
  assert.equal(g.log.length, 0);
});

await check('a 401 on the sweep ends it there (token_refused); a 403 or 404 on the copy is named, and nothing is deleted', async () => {
  const g = fakeGoogle({ on: { sweep: () => reply(401, {}) } });
  const out = await run(g, 't.0');
  assert.deepEqual([out.reason, out.step], ['token_refused', 'sweep']);
  assert.equal(g.log.length, 1);
  for (const [status, reason] of [[403, 'no_access'], [404, 'not_found'], [500, 'google_error']]) {
    const h = fakeGoogle({ on: { copy: () => reply(status, {}) } });
    const r = await run(h, 't.0');
    assert.deepEqual([r.reason, r.step], [reason, 'copy']);
    assert.equal(h.log.filter((x) => x.method === 'DELETE').length, 0);
  }
});

/* ── 6. /Resources, for WO-3.3's question ──────────────────────────────────────────────────── */

async function twoPages(mode) {
  const doc = await PDFLib.PDFDocument.create({ updateMetadata: false });
  const font = await doc.embedFont(PDFLib.StandardFonts.Helvetica);
  const p1 = doc.addPage([612, 792]);
  const p2 = doc.addPage([612, 792]);
  p1.drawText('one', { x: 72, y: 700, font, size: 12 });
  p2.drawText('two', { x: 72, y: 700, font, size: 12 });
  const R = PDFLib.PDFName.of('Resources');
  const F = PDFLib.PDFName.of('Font');
  if (mode === 'indirect') {
    const ref = doc.context.register(p1.node.Resources());
    p1.node.set(R, ref); p2.node.set(R, ref);
  }
  if (mode === 'inherited') {
    const res = p1.node.Resources();
    p1.node.delete(R); p2.node.delete(R);
    doc.catalog.Pages().set(R, doc.context.register(res));
  }
  if (mode === 'font') {
    const fonts = doc.context.register(doc.context.obj({}));
    p1.node.Resources().set(F, fonts); p2.node.Resources().set(F, fonts);
  }
  return PDFLib.PDFDocument.load(await doc.save(), { updateMetadata: false });
}

await check('resourcesShared: separate, one indirect /Resources, one inherited from /Pages, one shared /Font, one page', async () => {
  assert.equal(ex.resourcesShared(PDFLib, await twoPages('separate')), 'separate');
  assert.equal(ex.resourcesShared(PDFLib, await twoPages('indirect')), 'shared');
  assert.equal(ex.resourcesShared(PDFLib, await twoPages('inherited')), 'shared');
  assert.equal(ex.resourcesShared(PDFLib, await twoPages('font')), 'shared');
  const one = await PDFLib.PDFDocument.create();
  one.addPage([612, 792]);
  assert.equal(ex.resourcesShared(PDFLib, await PDFLib.PDFDocument.load(await one.save())), 'one_page');
});

await check('an export\'s answer says which (the stand-in\'s pdf-lib pages are separate)', async () => {
  const out = await run(fakeGoogle({ pagesPerTab: 2 }), 't.0');
  assert.equal(out.resources, 'separate');
});

/* ── 7. the snapshot store ─────────────────────────────────────────────────────────────────── */

await check('put: the folder is made on first use, tagged and named; the PDF goes into it, tagged with its SHA-256; get returns the same bytes', async () => {
  const g = fakeGoogle();
  const exported = await run(g, 't.c1');
  const store = snap.createSnapshots({ token: TOKEN, fetch: g.fetch });
  g.log.length = 0;
  const put = await store.put(exported.bytes, { name: 'Sample Essay Prompt — Rubric.pdf' });
  assert.equal(put.ok, true, JSON.stringify(put));
  assert.deepEqual(g.log.map((r) => r.step), ['folder', 'folder', 'upload']);
  const folder = g.files.get(put.folder);
  assert.equal(folder.name, 'Portfolios — print snapshots');
  assert.equal(folder.mimeType, 'application/vnd.google-apps.folder');
  assert.deepEqual(folder.appProperties, { pfRole: 'snapshots' });
  const file = g.files.get(put.ref);
  assert.deepEqual(file.parents, [put.folder], 'the snapshot is in the snapshots folder');
  assert.equal(file.name, 'Sample Essay Prompt — Rubric.pdf');
  assert.deepEqual(file.appProperties, { pfRole: 'snapshot', pfSha256: put.sha256 });
  assert.equal(put.sha256, sha(exported.bytes), 'crypto.subtle\'s SHA-256 is node:crypto\'s');
  const got = await store.get(put.ref);
  assert.equal(got.ok, true);
  assert.equal(got.sha256, put.sha256, 'SHA-256 compared');
  assert.equal(sha(got.bytes), sha(exported.bytes));
  assert.deepEqual(got.bytes, exported.bytes);
});

await check('the folder is found by its tag, never its name: renamed, it is still used; a folder of that name without the tag is not', async () => {
  const g = fakeGoogle();
  const bytes = new TextEncoder().encode('%PDF-1.4 fake');
  const first = await snap.createSnapshots({ token: TOKEN, fetch: g.fetch }).put(bytes);
  g.files.get(first.folder).name = 'Old prompts, renamed by the teacher';
  g.add({ name: 'Portfolios — print snapshots', mimeType: 'application/vnd.google-apps.folder' });
  g.log.length = 0;
  const second = await snap.createSnapshots({ token: TOKEN, fetch: g.fetch }).put(bytes);
  assert.equal(second.folder, first.folder);
  assert.deepEqual(g.log.map((r) => r.step), ['folder', 'upload'], 'found, not made');
  const q = new URL(g.log[0].url).searchParams.get('q');
  assert.ok(q.includes("appProperties has { key='pfRole' and value='snapshots' }"));
  assert.ok(!/name/.test(q), 'the query never names the folder');
});

await check('one store finds the folder once; a folder in the trash is not used; a folder deleted for good is found or made again, once', async () => {
  const g = fakeGoogle();
  const bytes = new TextEncoder().encode('%PDF-1.4 fake');
  const store = snap.createSnapshots({ token: () => TOKEN, fetch: g.fetch });
  const a = await store.put(bytes);
  g.log.length = 0;
  await store.put(bytes);
  assert.deepEqual(g.log.map((r) => r.step), ['upload']);
  g.files.get(a.folder).trashed = true;
  const fresh = await snap.createSnapshots({ token: TOKEN, fetch: g.fetch }).put(bytes);
  assert.notEqual(fresh.folder, a.folder, 'a new folder, not the trashed one');
  g.files.delete(fresh.folder);
  const again = await store.put(bytes);
  assert.equal(again.ok, true, 'the store\'s remembered folder is gone: found or made again');
});

await check('snapshot refusals are values: no token, an upload Drive reports short, get of a file not there', async () => {
  const g = fakeGoogle();
  const bytes = new TextEncoder().encode('%PDF-1.4 fake');
  assert.equal((await snap.createSnapshots({ token: '', fetch: g.fetch }).put(bytes)).reason, 'no_token');
  const short = fakeGoogle({ on: { upload: () => reply(200, { id: 'fileX', size: '3' }) } });
  assert.equal((await snap.createSnapshots({ token: TOKEN, fetch: short.fetch }).put(bytes)).reason, 'upload_short');
  const store = snap.createSnapshots({ token: TOKEN, fetch: g.fetch });
  assert.deepEqual(await store.get('nothingHere'), { ok: false, reason: 'not_found', status: 404, step: 'get' });
  const down = snap.createSnapshots({ token: TOKEN, fetch: async () => { throw new TypeError('Failed to fetch'); } });
  assert.equal((await down.put(bytes)).reason, 'network');
});

/* ── 8. the addresses and the token ────────────────────────────────────────────────────────── */

await check('every call, export and snapshot alike, carries the token in the Authorization header only, and every address is on addresses.test.mjs\'s list', async () => {
  const g = fakeGoogle({ copyNewIds: true });
  g.add({ name: 'leftover', mimeType: 'application/vnd.google-apps.document', appProperties: { pfTemp: '1' } });
  const out = await run(g, 't.a1x');
  const store = snap.createSnapshots({ token: TOKEN, fetch: g.fetch });
  const put = await store.put(out.bytes, { name: 'A name with spaces — and a dash.pdf' });
  await store.get(put.ref);
  const steps = new Set(g.log.map((r) => r.step));
  for (const s of ['sweep', 'delete', 'copy', 'tabs', 'trim', 'export', 'folder', 'upload', 'get']) assert.ok(steps.has(s), s);
  for (const r of g.log) {
    assert.equal(r.headers.Authorization, 'Bearer ' + TOKEN, r.url);
    assert.ok(!r.url.includes(TOKEN), 'no token in ' + r.url);
    assert.ok(!/access_token|key=|token=/.test(r.url), r.url);
    assert.ok(ALLOWED.some((re) => re.test(r.url)), 'not on the list: ' + r.url);
    assert.ok(!/A%20name|A name|Sample|Rubric|Portfolios/.test(r.url), 'no name in ' + r.url);
  }
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

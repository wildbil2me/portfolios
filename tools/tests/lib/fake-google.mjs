/* The stand-in Google Drive and Docs API, for the tests (WO-3.9; moved here from export-tab.test.mjs by
   WO-3.12, so print-record.test.mjs can confirm two prints against the same stand-in Drive). Not a test:
   tools/test.mjs runs only files named *.test.mjs, and this one is imported by them.

   It answers each call the way Google's documentation says it does (files.copy, documents.get with
   includeTabsContent, batchUpdate deleteTab removing a tab and its children, files.export, files.delete,
   files.list with an appProperties query, the multipart upload, alt=media), and its "PDF" is a real one
   made with the vendored pdf-lib, one page per tab left in the copy, on that tab's page size.

   files.list honours every `appProperties has { key=… and value=… }` clause of the query, the mimeType
   and trashed=false clauses, orders by createdTime, and answers only the file fields its `fields` names,
   as Drive does (id, name, parents, size, trashed, createdTime, appProperties), so a search that forgets to ask for one
   does not get it. It pages (WO-5.3): at most `pageSize` files (100 when not said, or `listPage` when that is
   smaller, as Drive may give fewer), then a nextPageToken when `fields` names it. A pageToken it did not
   give is a 400.

   The Doc is data/samples/docs-tabs-nested.json, fictional. No real token: TOKEN, 'not-a-real-token'. */
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadVendored } from './vendored.mjs';
import { flattenTabs } from '../../../app/google/list-tabs.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
export const FIXTURE = JSON.parse(readFileSync(join(REPO, 'data', 'samples', 'docs-tabs-nested.json'), 'utf8'));
export const TOKEN = 'not-a-real-token';
const { PDFLib } = loadVendored();
const clone = (o) => JSON.parse(JSON.stringify(o));

export const reply = (status, body, type = 'application/json') => {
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
  `opts`: copyNewIds (the copy's tab ids differ from the original's), pagesPerTab, listPage (the most files
  one files.list answers), and `on`, a map from a
  step ('sweep', 'copy', 'tabs', 'trim', 'export', 'delete', 'folder', 'upload', 'get') to a function
  (req) => a reply, a thrown error, or undefined to answer normally. 'find' is WO-3.12's search for a
  snapshot of the same bytes, 'filed' WO-5.3's list of the filed PDFs. `pageTokens` is every cursor given.
*/
export function fakeGoogle(opts = {}) {
  const files = new Map();
  const log = [];
  const pageTokens = [];
  let n = 0;
  let clock = 0;
  const add = (f) => { const id = f.id || `file${++n}`; files.set(id, { appProperties: {}, parents: [], trashed: false, createdTime: ++clock, ...f, id }); return id; };
  add({ id: 'fakeDocId0001', name: 'Sample Essay Prompt (fictional)', mimeType: 'application/vnd.google-apps.document', doc: clone(FIXTURE) });

  /* Drive's own form of the date a file was made: one second apart, in the order they were. */
  const createdOf = (id) => new Date(Date.UTC(2026, 11, 14, 13, 0, files.get(id).createdTime)).toISOString();
  const tagsOf = (q) => [...q.matchAll(/appProperties has \{ key='(\w+)' and value='(\w+)' \}/g)].map((m) => [m[1], m[2]]);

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
        const tags = tagsOf(q);
        let hits = [...files.values()].filter((f) => tags.every(([k, v]) => f.appProperties[k] === v));
        if (/mimeType='([^']+)'/.test(q)) hits = hits.filter((f) => f.mimeType === /mimeType='([^']+)'/.exec(q)[1]);
        if (/trashed=false/.test(q)) hits = hits.filter((f) => !f.trashed);
        hits.sort((a, b) => a.createdTime - b.createdTime);
        const fields = u.searchParams.get('fields') || '';
        const asked = (/files\(([^)]*)\)/.exec(fields) || ['', ''])[1].split(',');
        const cursor = u.searchParams.get('pageToken');
        const from = cursor === null ? 0 : (pageTokens.find((t) => t.token === cursor) || { at: -1 }).at;
        if (from < 0) return reply(400, { error: { code: 400 } });
        const to = from + Math.min(Number(u.searchParams.get('pageSize')) || 100, opts.listPage || Infinity);
        const answer = { files: hits.slice(from, to).map((f) => {
          const all = { id: f.id, name: f.name, parents: f.parents, trashed: f.trashed, appProperties: f.appProperties,
            createdTime: createdOf(f.id),
            ...(f.bytes ? { size: String(f.bytes.length) } : {}) };
          return Object.fromEntries(Object.entries(all).filter(([k]) => asked.includes(k)));
        }) };
        if (to < hits.length && /\bnextPageToken\b/.test(fields)) {
          /* Opaque, and with characters an address must encode. */
          pageTokens.push({ token: `~!!~cursor/+=${pageTokens.length + 1}`, at: to });
          answer.nextPageToken = pageTokens.at(-1).token;
        }
        return reply(200, answer);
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
    if (q.includes('pfSha256')) return 'find';
    if (q.includes("key='pf'")) return 'filed';
    return 'folder';
  }

  const tagged = () => [...files.values()].filter((f) => f.appProperties.pfTemp === '1');
  return { fetch, files, log, add, tagged, pageTokens, createdOf };
}

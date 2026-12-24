/* No student data in any web address (WO-1.5; the rule is in CLAUDE.md § Student data stays out of the
   repo). The host logs addresses, and the site sends Cloudflare its failed-request reports, which
   include them, so no name, id or token goes in a path, query string or fragment.

   WHAT THIS CAN AND CANNOT CATCH. It is a grep, so it cannot follow data: it cannot tell a student's
   name from a constant once both are in a variable. What it does is make every place in app/ (outside
   vendor/) that sends or navigates to an address a reviewed place. Each one is listed in SINKS below
   with the reason it carries no student data, and:

     - a new one, anywhere, fails until it is read and listed (the next work order that adds a fetch,
       a location write, a pushState, an href or a window.open trips this);
     - a listed one that is gone fails too, so the list stays the truth;
     - a token or key in a query string (access_token=, key=, token=) fails outright, listed or not.

   A literal address (fetch('/vendor/…'), register('./sw.js')) carries no data and is not listed.

   Run:  node tools/tests/addresses.test.mjs */
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = join(REPO, 'app');

let failures = 0;
const check = (label, fn) => {
  try { fn(); console.log(`  ok    ${label}`); }
  catch (e) { failures++; console.log(`  FAIL  ${label}  — ${e.message}`); }
};

/* Where an address is sent, navigated to or stored as a link. A dot may have space before it and an
   optional chain (`location .hash`, `history?.pushState`), so each `.` below is written `\s*\??\.\s*`.
   WO-1.17 added: markup that can hold a link (innerHTML, outerHTML, insertAdjacentHTML, whose address
   a grep cannot see, so every write is a sink); the other link attributes (formAction, srcset, ping),
   set as a property, by setAttribute or by Object.assign; a worker's importScripts; and open() as
   self.open, globalThis.open or bare. WO-3.2 added pdf.js's workerSrc: the address its worker is
   started from, which is a load like any other. WO-2.2 added Google's own revoke,
   google.accounts.oauth2.revoke(token, cb): Google's library builds that request, so the grep cannot
   see its address, and the call is listed as a send like any other. */
const DOT = String.raw`\s*\??\.\s*`;
/* formAction is the property, formaction the attribute; matched as written, not case-blind, so the
   older patterns are no wider than they were. */
const LINK_ATTRS = 'href|src|srcset|action|formAction|formaction|ping';
const SINK = new RegExp([
  String.raw`\blocation(?:${DOT}(?:href|hash|search|pathname))?\s*=(?!=)`,
  String.raw`\blocation${DOT}(?:assign|replace)\s*\(`,
  String.raw`\bhistory${DOT}(?:pushState|replaceState)\s*\(`,
  String.raw`${DOT}(?:${LINK_ATTRS})\s*=(?!=)`,
  String.raw`setAttribute\s*\(\s*['"\`](?:${LINK_ATTRS})['"\`]`,
  String.raw`\bObject${DOT}assign\s*\(.*\b(?:${LINK_ATTRS})\b`,
  String.raw`${DOT}(?:innerHTML|outerHTML)\s*\+?=(?!=)`,
  String.raw`\binsertAdjacentHTML\s*\(`,
  String.raw`\bfetch\s*\(`,
  String.raw`\b(?:window|self|globalThis)${DOT}open\s*\(`,
  String.raw`(?<![\w$]|\.\s*)open\s*\(`,
  String.raw`\bsendBeacon\s*\(`,
  String.raw`\bXMLHttpRequest\b`,
  String.raw`\bnew\s+(?:Worker|SharedWorker|EventSource|WebSocket)\s*\(`,
  String.raw`\bimportScripts\s*\(`,
  String.raw`${DOT}workerSrc\s*=(?!=)`,
  String.raw`\bimport\s*\(`,
  String.raw`\boauth2${DOT}revoke\s*\(`,
].join('|'));

/* A call whose address is one string literal and nothing else carries no data. */
const LITERAL_ONLY = /(?:fetch|open|register|Worker|import|importScripts)\s*\(\s*(['"])[^'"`+$]*\1\s*[,)]/;

/* Every reviewed sink: [file under app/, a piece of the line, why it carries no student data]. */
const SINKS = [
  ['sw.js', 'hit || fetch(req)', "forwards the browser's own same-origin request for a shell file; it builds no address"],
  // Moved from shell/backup.js by WO-5.9, whose filing report is its second caller
  ['shell/hand-to-browser.js', 'a.href = URL.createObjectURL(',
    "the backup download (WO-1.7) and a filing's report (WO-5.9): a blob: address for the file's bytes, already in the page, is a random id that is never sent anywhere; the file's NAME (a.download) is the backup's year and date, or the report's date alone, no student data (backup.test.mjs, file-report.test.mjs)"],
  ['spike/folder-access.js', 'return fetch(url, { method: method',
    "Drive API calls (spike): a Drive folder or file id in Google's path, which the API requires; the token travels in the Authorization header"],
  ['spike/tab-export/tab-export.js', 'return fetch(url, { method: method',
    "Drive and Docs API calls (spike): a Doc's or copy's Drive id in Google's path; the token in the Authorization header"],
  ['spike/tab-export/tab-export.js', 'return fetch(url, init)',
    "a Doc's PDF export (spike): the Doc and tab ids in Google's address; the token in the Authorization header, never the URL (route A2 removed)"],
  ['spike/tab-export/tab-export.js', 'a.href = URL.createObjectURL(blob)',
    'a blob: URL for a PDF already in the page; a blob: address is a random id and is never sent anywhere'],
  ['spike/tab-export/tab-export.js', "window.open(exportUrl(), '_blank'",
    "opens a teacher's own Doc export on docs.google.com (spike route E): the Doc and tab ids, no token; strict-origin sends Google only our origin, never this page's path"],
  ['spike/csp/csp.js', "await fetch(url, { mode: 'no-cors'",
    'the policy probe: fetches the constant https://example.com/, which the policy must refuse'],
  ['spike/folder-access.js', "box.innerHTML = '';",
    'empties the picked-folder list (spike): an empty string holds no markup, so no link and no address'],
  ['spike/folder-access.js', `box.innerHTML = '<span class="status">No folders yet.</span>'`,
    'a constant status line (spike): a <span> with fixed text and no href, src or other address'],
  ['spike/tab-export/tab-export.js', "box.innerHTML = '';",
    'empties the tab list (spike), twice: an empty string holds no markup, so no link and no address'],
  ['spike/csp/csp.js', 'pdfjs.GlobalWorkerOptions.workerSrc = new URL(',
    "pdf.js's worker (spike): the constant vendor/pdfjs-6.5.438/pdf.worker.min.mjs, resolved against the module's own address"],
  // WO-3.5: the field-test builds, downloaded from the PDF check page
  ['spike/pdf-check/pdf-check.js', 'a.href = URL.createObjectURL(',
    "a field-test class PDF's download (spike, WO-3.5): a blob: address for bytes already in the page, a random id never sent anywhere; the file's NAME (a.download) is the sample's page count, field-test-<n>-page-30-students.pdf, no student"],
  // WO-3.2: the libraries, loaded on first use by the Print and File screens (shell/libs.js)
  ['shell/libs.js', 's.src = url(VENDORED[part]);',
    "a classic library script (pdf-lib, fontkit, jsQR): a constant file under app/vendor/, named in VENDORED and resolved against the module's own address; nothing else is ever put in it"],
  ['shell/libs.js', 'res = await env.fetch(url(file));',
    "a Noto Sans file's bytes: a constant file under app/vendor/, named in VENDORED and resolved the same way"],
  ['shell/libs.js', 'fetch: (u) => fetch(u),',
    "the page's fetch, wrapped so it keeps its `this`; libs.js hands it only the two font addresses above"],
  ['shell/libs.js', 'GlobalWorkerOptions.workerSrc = url(VENDORED.pdfjsWorker);',
    "pdf.js's worker: the constant vendor/pdfjs-6.5.438/pdf.worker.min.mjs, named in VENDORED and resolved the same way"],
  // WO-2.1: Google's sign-in library, loaded on a tap of Sign in (shell/auth.js loadGis())
  ['shell/auth.js', 'el.src = GIS_SRC;',
    "Google's sign-in script: the constant GIS_SRC, https://accounts.google.com/gsi/client, with no path, query or fragment added; nothing is ever put in it. strict-origin sends Google only our origin, and the token it later brings lives in memory, never in an address"],
  // WO-2.2: Sign out revokes the token at Google (shell/auth.js signOut())
  ['shell/auth.js', 'window.google.accounts.oauth2.revoke(token,',
    "Sign out's revoke, through Google's own library. Read from gsi/client on 2026-12-16: it POSTs to the constant https://oauth2.googleapis.com/revoke with the token form-encoded in the request BODY ({token: a}), without credentials; nothing is added to the address. The token goes only to Google, and no student data at all"],
  // WO-2.3: Google's Picker loader, loaded on the first tap of Set up folders (shell/picker.js loadScript())
  ['shell/picker.js', 'el.src = LOADER_SRC;',
    "Google's API loader, which then loads the Picker: the constant LOADER_SRC, https://apis.google.com/js/api.js, with no path, query or fragment added; nothing is ever put in it, and it is loaded only after the key's slot is found filled and a token is in hand. THE PICKER'S FRAME IS GOOGLE'S ADDRESS, NOT OURS, AND IT DOES CARRY THE TOKEN AND THE KEY: observed 2026-12-16 in headless Chrome at localhost, Google's library opens https://docs.google.com/picker with oauth_token and developerKey (among protocol, origin, multiselectEnabled, selectableMimeTypes, title, hostId, appId and its own rpc parameters) in the frame's query string. That is Google's documented Picker, built by Google's code from the values handed to setOAuthToken() and setDeveloperKey(); our code writes no such address (the TOKEN_IN_URL check below still holds for every line in app/), it goes only to Google, never to our host's logs, and it carries no student data: the Picker is handed no name or id of ours, and its title is a constant. strict-origin sends Google only our origin"],
  // WO-3.7: the Doc's tabs, read with the Docs API (google/list-tabs.js listTabs())
  ['google/list-tabs.js', '(u, init) => fetch(u, init)',
    "the page's fetch, wrapped so it keeps its `this`; listTabs() hands it one address only: the constant DOCS_API, https://docs.googleapis.com/v1/documents/, then the picked Doc's Drive id (encodeURIComponent) in Google's path, which the API requires and which goes only to Google, then the constant ?includeTabsContent=true. A Doc id is the teacher's prompt, never a student's name or id; the token goes only in the Authorization header"],
  // WO-3.9: the export by route D (google/export-tab.js) and the snapshot store (google/snapshots.js), every
  // call through google/request.js request(). Each address, and nothing else, is built from the constants
  // DRIVE_API (https://www.googleapis.com/drive/v3/files), UPLOAD_API (…/upload/drive/v3/files) and
  // DOCS_API, a Drive id in Google's path, and a constant query:
  //   sweep      GET  DRIVE_API?q=<SWEEP_QUERY, the pfTemp tag>&fields=files(id)&pageSize=100
  //              DELETE DRIVE_API/<a tagged copy's id>
  //   copy       POST DRIVE_API/<the picked Doc's id>/copy?fields=id      (name and tag in the BODY)
  //   tabs       listTabs(<the copy's id>), the WO-3.7 call above; once more on the Doc's id only if the
  //              copy's tab ids differ and the shell handed no list
  //   trim       POST DOCS_API<the copy's id>:batchUpdate                 (deleteTab requests in the BODY)
  //   export     GET  DRIVE_API/<the copy's id>/export?mimeType=application/pdf
  //   delete     DELETE DRIVE_API/<the copy's id>
  //   folder     GET  DRIVE_API?q=<FOLDER_QUERY, the pfRole tag and the folder type>&orderBy=createdTime&pageSize=10&fields=files(id)
  //              POST DRIVE_API?fields=id                                 (the folder's name and tag in the BODY)
  //   find       GET  DRIVE_API?q=<sameBytesQuery(sha256): the pfRole tag and the pfSha256 tag>&orderBy=createdTime&pageSize=10&fields=files(id,parents,size)
  //              (WO-3.12: the one query that is not constant. Its only variable is the SHA-256 of the exported
  //              prompt PDF, 64 hex characters checked before use: a digest of the teacher's own Doc, no
  //              student's name or id. The folder's id is not in it; matches are filtered by parents in the page)
  //   put        POST UPLOAD_API?uploadType=multipart&fields=id,size     (the snapshot's name, folder, tag and bytes in the BODY)
  //   get        GET  DRIVE_API/<the snapshot's id>?alt=media
  // tools/tests/export-tab.test.mjs runs every one against a stand-in Drive and holds each address to that list.
  // WO-5.2 added the filing upload (google/upload-pdf.js uploadPdf(), called by core/logic/file-job.js from
  // shell/file-send.js), through the same request():
  //   file       POST UPLOAD_URL = UPLOAD_API?uploadType=multipart&supportsAllDrives=true&fields=id
  //              A CONSTANT, with nothing added: the file's NAME (which holds the student's name), its folder
  //              (parents) and any appProperties travel in the multipart BODY (request.js multipart()); the
  //              token only in the Authorization header. The check 'the filing upload' below holds the address
  //              to the constant, and tools/tests/upload-pdf.test.mjs reads every address a run sends.
  // WO-5.3 added the list of the filed PDFs (google/find-filed.js findFiledFiles()), through the same request():
  //   filed      GET  LIST_URL = DRIVE_API?q=<FILED_QUERY, the pf tag alone>&corpora=user&supportsAllDrives=true
  //                   &includeItemsFromAllDrives=true&orderBy=createdTime&pageSize=1000&fields=<constant>
  //              GET  LIST_URL&pageToken=<the cursor in Google's last answer>
  //              A CONSTANT, but for the cursor: files.list is a GET and has no other place for it. It is opaque,
  //              made by Google for a search that names only the pf tag, sent straight back to Google and
  //              nowhere else, and is in no answer, message or log. The student and the run asked for are matched
  //              in the page. tools/tests/google-queries.test.mjs proves none reaches any query built here.
  // WO-5.6 added the question Try again asks before a paused filing goes on (google/reach.js), through the same request():
  //   reach      GET  REACH_URL = https://www.googleapis.com/drive/v3/about?fields=kind
  //              A CONSTANT, with nothing added: it asks whether Google answers, about nobody and nothing.
  ['google/request.js', '(u, init) => fetch(u, init)',
    "the page's fetch, wrapped so it keeps its `this`; request() is handed only the addresses listed in the comment above, each a constant Google API base, a Drive or Docs id of the teacher's Doc, its temporary copy, the snapshots folder or a snapshot in Google's own path (which the API requires, and which goes only to Google), and a query naming a tag (and, for find, the SHA-256 of the teacher's exported prompt); WO-5.2's filing upload, the constant UPLOAD_URL and nothing else; and WO-5.3's list of the filed PDFs, the constant LIST_URL and Google's own page cursor; and WO-5.6's constant REACH_URL. No student's name or id, and no name of the teacher's (a copy's, folder's, snapshot's or filed PDF's name travels in the request body); the token goes only in the Authorization header"],
  // WO-3.12: Open to print (shell/print-confirm.js openPdf())
  ['shell/print-confirm.js', "window.open(url, '_blank')",
    "Open to print: the class PDF in a new tab from its blob: address, made by URL.createObjectURL() from bytes already in the page. A blob: address is the page's origin and a random id, never sent to any server and never logged by the host; it carries no name, id or token, and no part of it is built from one. The PDF it shows holds the students' names, which is the point of printing, and never leaves this browser"],
];

/* A token or key in an address, which no listing excuses. */
const TOKEN_IN_URL = /[?&](?:access_token|id_token|token|key|api_key)=/;

function files(dir, acc = []) {
  for (const e of readdirSync(dir)) {
    const p = join(dir, e);
    if (statSync(p).isDirectory()) { if (e !== 'vendor') files(p, acc); }
    else if (/\.(?:m?js|html)$/.test(e)) acc.push(p);
  }
  return acc;
}
const rel = (p) => relative(APP, p).split(sep).join('/');

/* Comments out, crudely: block and HTML comments, and // comments that are not part of a URL. */
const code = (src) => src
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ''))
  .replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');

const hits = [];
for (const f of files(APP)) {
  const r = rel(f);
  code(readFileSync(f, 'utf8')).split('\n').forEach((line, i) => {
    if (!SINK.test(line)) return;
    if (LITERAL_ONLY.test(line) && !/[`+]/.test(line.replace(LITERAL_ONLY, ''))) return;
    hits.push({ file: r, line: i + 1, text: line.trim() });
  });
}

check('every address-building site in app/ (outside vendor/) has been read and listed with its reason', () => {
  const unknown = hits.filter((h) => !SINKS.some(([file, piece]) => file === h.file && h.text.includes(piece)));
  assert.deepEqual(unknown.map((h) => `${h.file}:${h.line}  ${h.text}`), [],
    'read each: does it put a student name, id or token in an address? If not, add it to SINKS with why');
});

check('every listed site still exists (the list is the truth, not a history)', () => {
  const stale = SINKS.filter(([file, piece]) => !hits.some((h) => h.file === file && h.text.includes(piece)));
  assert.deepEqual(stale.map(([f, p]) => `${f}: ${p}`), []);
});

check('no token or key is put in a query string anywhere in app/ (outside vendor/)', () => {
  const found = [];
  for (const f of files(APP)) {
    code(readFileSync(f, 'utf8')).split('\n').forEach((line, i) => {
      if (TOKEN_IN_URL.test(line)) found.push(`${rel(f)}:${i + 1}  ${line.trim()}`);
    });
  }
  assert.deepEqual(found, []);
});

check('nothing in app/ writes the page\'s own address (location or history), where the host would log it', () => {
  const own = hits.filter((h) => /\blocation(?:\s*\??\.\s*\w+)?\s*=(?!=)|\blocation\s*\??\.\s*(?:assign|replace)|\bhistory\s*\??\.\s*(?:push|replace)State/.test(h.text));
  assert.deepEqual(own.map((h) => `${h.file}:${h.line}`), []);
});

/* WO-5.2: the filing upload is listed. Its one address is a constant: Google's upload base and a fixed
   query, built once at load from constants and never added to. The name and folder go in the body. */
const { UPLOAD_URL } = await import('../../app/google/upload-pdf.js');
check('the filing upload (google/upload-pdf.js): its one address is the constant UPLOAD_URL, and the name, folder and tags go in the body', () => {
  assert.equal(UPLOAD_URL, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id');
  const src = code(readFileSync(join(APP, 'google', 'upload-pdf.js'), 'utf8'));
  const calls = [...src.matchAll(/\brequest\s*\(([^)]*)/g)].map((m) => m[1]);
  assert.equal(calls.length, 1, 'one request() call');
  assert.ok(/^send, t, 'POST', UPLOAD_URL, \{/.test(calls[0].trim()), 'its address is UPLOAD_URL, as it is: ' + calls[0]);
  assert.ok(/export const UPLOAD_URL = UPLOAD_API \+ '[^'+`$]*';/.test(src), 'UPLOAD_URL is UPLOAD_API and a literal, nothing else');
  assert.ok(/multipart\(uploadMeta\(/.test(src), 'the metadata (name, parents, appProperties) is the multipart body');
});

/* WO-5.3: the list of filed PDFs is listed. Its search is a constant naming the pf tag alone. */
const { LIST_URL, FILED_QUERY } = await import('../../app/google/find-filed.js');
check('the filed PDFs\' list (google/find-filed.js): its search is the constant pf tag, and only Google\'s page cursor is ever added', () => {
  assert.equal(FILED_QUERY, "appProperties has { key='pf' and value='1' }");
  assert.equal(new URL(LIST_URL).searchParams.get('q'), FILED_QUERY);
  const src = code(readFileSync(join(APP, 'google', 'find-filed.js'), 'utf8'));
  assert.equal([...src.matchAll(/\brequest\s*\(/g)].length, 1, 'one request() call');
  assert.ok(src.includes("cursor ? LIST_URL + '&pageToken=' + enc(cursor) : LIST_URL)"), 'its address');
});

/* WO-5.6: whether Google answers at all, asked at a constant address. */
const { REACH_URL } = await import('../../app/google/reach.js');
check('Try again\'s question (google/reach.js): its one address is the constant REACH_URL', () => {
  assert.equal(REACH_URL, 'https://www.googleapis.com/drive/v3/about?fields=kind');
  const src = code(readFileSync(join(APP, 'google', 'reach.js'), 'utf8'));
  assert.equal([...src.matchAll(/\brequest\s*\(/g)].length, 1, 'one request() call');
  assert.ok(src.includes("'GET', REACH_URL);"), 'its address, as it is');
});

check('the sink grep sees what it is for (fixtures, not the repo)', () => {
  const caught = [
    "location.hash = '#' + student.id;",
    'history.pushState({}, "", `/student/${name}`);',
    'a.href = base + "?id=" + id;',
    'fetch(`/api?name=${name}`)',
    "window.open('/s/' + id)",
    "link.setAttribute('href', url)",
    // WO-1.17: each form the Phase 1 review found the grep let through
    'row.innerHTML = `<a href="/s/${id}">${name}</a>`;',
    'row.outerHTML = \'<img src="/s/\' + id + \'">\';',
    "list.insertAdjacentHTML('beforeend', `<a href=\"?n=${name}\">x</a>`);",
    'button.formAction = "/save?id=" + id;',
    'img.srcset = `/p/${id}.png 2x`;',
    "a.setAttribute('ping', '/log?id=' + id);",
    'Object.assign(a, { href });',
    "importScripts('/w.js?id=' + id);",
    "self.open('/s/' + id);",
    'history?.pushState({}, "", "/s/" + id);',
    "location .hash = '#' + id;",
    // WO-3.2: the address pdf.js starts its worker from
    "pdfjs.GlobalWorkerOptions.workerSrc = '/w.mjs?id=' + id;",
    // WO-2.2: Google's revoke, whose address its library builds
    'window.google.accounts.oauth2.revoke(token, () => {});',
  ];
  for (const s of caught) assert.ok(SINK.test(s), s);
  // open() is a sink bare or on a global object, not as anything else's method.
  assert.ok(SINK.test("return open('/s/' + id);"));
  for (const s of ['indexedDB.open(name, 3)', 'dialog .open()', 'const isOpen = dialog.open;', 'el.innerHTMLish = x'])
    assert.ok(!SINK.test(s), s);
  assert.ok(TOKEN_IN_URL.test("u + '&access_token=' + t"));
  const literal = "fetch('../../vendor/noto-sans-2.015/NotoSans-Regular.ttf');";
  assert.ok(LITERAL_ONLY.test(literal));
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

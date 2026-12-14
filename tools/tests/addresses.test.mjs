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

/* Where an address is sent, navigated to or stored as a link. */
const SINK = new RegExp([
  String.raw`\blocation(?:\.(?:href|hash|search|pathname))?\s*=(?!=)`,
  String.raw`\blocation\.(?:assign|replace)\s*\(`,
  String.raw`\bhistory\.(?:pushState|replaceState)\s*\(`,
  String.raw`\.(?:href|src|action)\s*=(?!=)`,
  String.raw`setAttribute\s*\(\s*['"](?:href|src|action|formaction)['"]`,
  String.raw`\bfetch\s*\(`,
  String.raw`\bwindow\.open\s*\(`,
  String.raw`\bsendBeacon\s*\(`,
  String.raw`\bXMLHttpRequest\b`,
  String.raw`\bnew\s+(?:Worker|SharedWorker|EventSource|WebSocket)\s*\(`,
  String.raw`\bimport\s*\(`,
].join('|'));

/* A call whose address is one string literal and nothing else carries no data. */
const LITERAL_ONLY = /(?:fetch|open|register|Worker|import)\s*\(\s*(['"])[^'"`+$]*\1\s*[,)]/;

/* Every reviewed sink: [file under app/, a piece of the line, why it carries no student data]. */
const SINKS = [
  ['sw.js', 'hit || fetch(req)', "forwards the browser's own same-origin request for a shell file; it builds no address"],
  ['shell/backup.js', 'a.href = URL.createObjectURL(',
    "the backup download (WO-1.7): a blob: address for the file's bytes, already in the page, is a random id that is never sent anywhere; the file's NAME (a.download) is the year and the date, no student data"],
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
  const own = hits.filter((h) => /\blocation(?:\.\w+)?\s*=(?!=)|location\.(?:assign|replace)|history\.(?:push|replace)State/.test(h.text));
  assert.deepEqual(own.map((h) => `${h.file}:${h.line}`), []);
});

check('the sink grep sees what it is for (fixtures, not the repo)', () => {
  const caught = [
    "location.hash = '#' + student.id;",
    'history.pushState({}, "", `/student/${name}`);',
    'a.href = base + "?id=" + id;',
    'fetch(`/api?name=${name}`)',
    "window.open('/s/' + id)",
    "link.setAttribute('href', url)",
  ];
  for (const s of caught) assert.ok(SINK.test(s), s);
  assert.ok(TOKEN_IN_URL.test("u + '&access_token=' + t"));
  const literal = "fetch('../../vendor/noto-sans-2.015/NotoSans-Regular.ttf');";
  assert.ok(LITERAL_ONLY.test(literal));
});

console.log(failures ? `\n${failures} failed` : '\nall passed');
process.exitCode = failures ? 1 : 0;

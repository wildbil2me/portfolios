// Local static server for app/ — the same folder Cloudflare Pages publishes.
//
//   node tools/serve.mjs        → http://localhost:5178/
//
// Why a server at all: Google sign-in refuses file:// origins (hwg-rubricPrint decisions §1).
// Why this port: an origin includes the port, and both the OAuth client's "Authorized JavaScript
// origins" and the browser's storage are keyed to it. Keep it 5178.
// Only app/ is served, so docs/, mockups/ and tools/ are never reachable — the same boundary the
// deployed site has (rubricPrint docs/deploy.md: "app/ only").
//
// app/_headers is applied here too (WO-1.5), read afresh on every request, so the Content Security
// Policy is in force on localhost as it is on the live site and a page the policy breaks breaks here
// first. The one difference: Cache-Control stays no-store locally, whatever _headers says, because a
// dev server's files change between reloads. A _headers file that does not parse stops the request
// with a 500 naming the line, rather than serving with no policy (which is what Pages would do).
//
// app/_redirects is NOT applied here. That is how the test pages under /spike/ (Phase 0's, and the
// PDF check page, WO-3.2) run on localhost, while the live site sends /spike/* to / (WO-1.17).
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHeaders, headersFor } from './pages-headers.mjs';

const ROOT = normalize(join(dirname(fileURLToPath(import.meta.url)), '..', 'app'));
const PORT = 5178;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  // pdf.js ships only as .mjs, and a module script with any other type is refused by the browser.
  '.mjs': 'text/javascript; charset=utf-8', '.ttf': 'font/ttf',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf'
};

createServer(async (req, res) => {
  const pathname = new URL(req.url, 'http://localhost').pathname;
  let extra;
  try {
    extra = headersFor(parseHeaders(await readFile(join(ROOT, '_headers'), 'utf8')), pathname);
  } catch (e) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    return res.end(`app/_headers: ${e.message}`);
  }
  delete extra['cache-control'];
  // An address that does not decode (/%E0) is the client's mistake: answer 400 and keep serving. Thrown
  // here, inside an async handler, it would end the process (WO-1.17).
  let path;
  try { path = decodeURIComponent(pathname); }
  catch { res.writeHead(400, { ...extra, 'Content-Type': 'text/plain' }); return res.end('Bad request: the address does not decode'); }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403, extra); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { ...extra, 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { ...extra, 'Content-Type': 'text/plain' }); res.end('Not found');
  }
}).listen(PORT, 'localhost', () => {
  console.log(`Portfolios: http://localhost:${PORT}/   (test pages, localhost only: folder-access test /spike/, security policy test /spike/csp/; PDF check /spike/pdf-check/)`);
});

// Local static server for app/ — the same folder Cloudflare Pages publishes.
//
//   node tools/serve.mjs        → http://localhost:5178/
//
// Why a server at all: Google sign-in refuses file:// origins (hwg-rubricPrint decisions §1).
// Why this port: an origin includes the port, and both the OAuth client's "Authorized JavaScript
// origins" and the browser's storage are keyed to it. Keep it 5178.
// Only app/ is served, so docs/, mockups/ and tools/ are never reachable — the same boundary the
// deployed site has (rubricPrint docs/deploy.md: "app/ only").
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, dirname, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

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
  let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(ROOT, path));
  if (file !== ROOT && !file.startsWith(ROOT + sep)) { res.writeHead(403); return res.end(); }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain' }); res.end('Not found');
  }
}).listen(PORT, 'localhost', () => {
  console.log(`Portfolios: http://localhost:${PORT}/   (folder-access test: /spike/)`);
});

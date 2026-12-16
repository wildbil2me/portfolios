/*
  The field test's report (WO-4.1): what one scan's pages, read through the fast path, add up to. Pure:
  plain objects in, a plain object out, no DOM, no pdf.js, no clock, so tools/tests/scan-report.test.mjs
  checks every number in Node. pdf-check.js does the reading and hands the pages here.

  A CHECK PAGE'S HELPER, NOT THE CORE. The splitter's own reader is WO-4.2's core/pdf/read-scan.js, and
  what a page's code means for a section is WO-4.3's. This file only counts, for one field-test scan:
  which of the expected codes the crop window read, which it did not, what else it found, how long each
  page took, and the memory figures the page could get.

  ── CODES, NEVER NAMES ──

  Nothing a name could reach goes in. A page's decoded text is classified with the core's readPayload()
  (qr-spec.md § 2) and kept only as a code: for `ours`, the student id and assignment id; for
  `unknown_format` and `unreadable_payload`, the PF… text itself, which is a code by its first two
  letters; for `not_ours` (a QR a student pasted in, a link on a worksheet), its kind and nothing of what
  it says. The student id is the code printed on the sheet's third line, so a miss is found in the stack
  by it, and the report never needs the roster.

  ── THE ANSWER ──

    scanReport({ pages, expected, assignmentId, totalMs, memory })

      pages         one per scanned page, in page order:
                      { page, text, ms, otsu, corners, width, height, heap }
                      text     what readCode() decoded, or null
                      ms       that page's read time: getPage, readCode() and cleanup
                      otsu     readCode()'s `thresholded`: true when the Otsu crop decoded; null when
                               nothing did
                      corners  readCode()'s corners in page inches, or null
                      width, height   the page's size in points (pdf.js's page.view)
                      heap     performance.memory.usedJSHeapSize in bytes after the page, or null
      expected      the student ids the scan should hold, one cover each (the field-test build: 30)
      assignmentId  the assignment those covers were printed for
      totalMs       from opening the PDF to the last page released
      memory        { bytes, why, taskManagerMB }
                      bytes          performance.measureUserAgentSpecificMemory()'s total, or null
                      why            when `bytes` is null, why Chrome would not measure it
                      taskManagerMB  the figure the owner typed from Chrome's Task Manager, or null

      → { pages, expected, found, hitRate, missed, repeated, others, perPage, time, memory, position,
          sizes }
          hitRate   { found, of, percent, text }: expected covers read on the fast path, '29 of 30'
          missed    the expected ids no page read, in `expected`'s order
          repeated  [{ code, pages }]: an expected id read on more than one page (a cover scanned twice)
          others    [{ page, kind, code? }]: every code that is not an expected cover. kind is
                    'not_ours', 'unknown_format', 'unreadable_payload' (code: the PF… text), or
                    'unexpected_code' (ours, but not an expected id or not this assignment; code: the
                    student id, assignment: the assignment id)
          perPage   [{ page, code, kind, ms, otsu, box }]: code is the student id when the page read an
                    expected cover, else null; kind is readPayload()'s kind, 'unexpected_code', or null
                    for a page with no code; box { left, right, top, bottom } in inches, 3 places
          time      { totalMs, meanMs, maxMs, slowestPage }
          memory    { bytes, why, taskManagerMB, heapFirstBytes, heapPeakBytes, heapLastBytes }
          position  over every page that read an expected cover, as rubricPrint's field test measured
                    it: { x: [min, max], y: [min, max], size: [min, max], skewDeg } in inches, size the
                    symbol's top edge, skewDeg the largest tilt of that edge, either way; null when
                    nothing read
          sizes     the distinct page sizes, as '8.50 × 11.00 in'

  `expected` empty, or a page number out of order, throws: the check page's bug, not the scan's.
*/

import { readPayload } from '../../core/logic/payload.js';

const round = (v, places) => { const f = 10 ** places; return Math.round(v * f) / f; };

function classify(text, expectedSet, assignmentId) {
  if (text === null || text === undefined) return { kind: null };
  const read = readPayload(text);
  if (read.kind === 'ours') {
    if (expectedSet.has(read.studentId) && read.assignmentId === assignmentId) return { kind: 'ours', code: read.studentId };
    return { kind: 'unexpected_code', code: read.studentId, assignment: read.assignmentId };
  }
  if (read.kind === 'not_ours') return { kind: 'not_ours' };
  return { kind: read.kind, code: text };
}

function boxOf(corners) {
  if (!corners) return null;
  const xs = Object.values(corners).map((c) => c.x);
  const ys = Object.values(corners).map((c) => c.y);
  return { left: round(Math.min(...xs), 3), right: round(Math.max(...xs), 3), top: round(Math.min(...ys), 3), bottom: round(Math.max(...ys), 3) };
}

export function scanReport({ pages, expected, assignmentId, totalMs, memory = {} }) {
  if (!Array.isArray(expected) || !expected.length) throw new TypeError('scanReport: expected is a non-empty list of student ids');
  if (!Array.isArray(pages)) throw new TypeError('scanReport: pages is a list');
  pages.forEach((p, i) => {
    if (p.page !== i + 1) throw new TypeError(`scanReport: page ${i + 1} is numbered ${p.page}`);
  });

  const expectedSet = new Set(expected);
  const seen = new Map();          // expected id → [page, …]
  const others = [];
  const perPage = [];
  const covers = [];               // the pages that read an expected cover, for position

  for (const p of pages) {
    const c = classify(p.text, expectedSet, assignmentId);
    if (c.kind === 'ours') {
      if (!seen.has(c.code)) seen.set(c.code, []);
      seen.get(c.code).push(p.page);
      if (p.corners) covers.push(p.corners);
    } else if (c.kind !== null) {
      const other = { page: p.page, kind: c.kind };
      if (c.code !== undefined) other.code = c.code;
      if (c.assignment !== undefined) other.assignment = c.assignment;
      others.push(other);
    }
    perPage.push({
      page: p.page,
      code: c.kind === 'ours' ? c.code : null,
      kind: c.kind,
      ms: Math.round(p.ms),
      otsu: p.text == null ? null : !!p.otsu,
      box: boxOf(p.corners),
    });
  }

  const found = expected.filter((id) => seen.has(id)).length;
  const percent = round((100 * found) / expected.length, 1);
  const missed = expected.filter((id) => !seen.has(id));
  const repeated = expected.filter((id) => seen.has(id) && seen.get(id).length > 1).map((id) => ({ code: id, pages: seen.get(id) }));

  const times = perPage.map((p) => p.ms);
  const maxMs = times.length ? Math.max(...times) : 0;
  const time = {
    totalMs: Math.round(totalMs || 0),
    meanMs: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : 0,
    maxMs,
    slowestPage: times.length ? perPage[times.indexOf(maxMs)].page : null,
  };

  const heaps = pages.map((p) => p.heap).filter((h) => typeof h === 'number');
  const mem = {
    bytes: typeof memory.bytes === 'number' ? memory.bytes : null,
    why: typeof memory.bytes === 'number' ? null : (memory.why || null),
    taskManagerMB: typeof memory.taskManagerMB === 'number' && memory.taskManagerMB > 0 ? memory.taskManagerMB : null,
    heapFirstBytes: heaps.length ? heaps[0] : null,
    heapPeakBytes: heaps.length ? Math.max(...heaps) : null,
    heapLastBytes: heaps.length ? heaps[heaps.length - 1] : null,
  };

  let position = null;
  if (covers.length) {
    const span = (vals) => [round(Math.min(...vals), 3), round(Math.max(...vals), 3)];
    const all = covers.flatMap((c) => Object.values(c));
    const edge = covers.map((c) => {
      const dx = c.topRight.x - c.topLeft.x, dy = c.topRight.y - c.topLeft.y;
      return { size: Math.hypot(dx, dy), tilt: Math.abs((Math.atan2(dy, dx) * 180) / Math.PI) };
    });
    position = {
      x: span(all.map((v) => v.x)),
      y: span(all.map((v) => v.y)),
      size: span(edge.map((e) => e.size)),
      skewDeg: round(Math.max(...edge.map((e) => e.tilt)), 2),
    };
  }

  const sizes = [...new Set(pages.map((p) => `${(p.width / 72).toFixed(2)} × ${(p.height / 72).toFixed(2)} in`))];

  return {
    pages: pages.length,
    expected: expected.length,
    found,
    hitRate: { found, of: expected.length, percent, text: `${found} of ${expected.length}` },
    missed,
    repeated,
    others,
    perPage,
    time,
    memory: mem,
    position,
    sizes,
  };
}

const MB = 1048576;
const mbText = (bytes) => `${(bytes / MB).toFixed(0)} MB`;
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

/* The report in sentences, for the panel and for copying into docs/field-test-<date>.md. Codes only,
   like the report. */
export function summaryLines(r) {
  const lines = [];
  lines.push(`Hit rate on the fast path: ${r.hitRate.text} covers read (${r.hitRate.percent} %), from ${r.pages} scanned pages. rubricPrint's field test: 5 of 5.`);
  lines.push(r.missed.length ? `Missed: ${r.missed.join(', ')} (the id on the sheet's third line).` : 'Missed: none.');
  if (r.repeated.length) lines.push(`Read on more than one page: ${r.repeated.map((x) => `${x.code} (pages ${x.pages.join(', ')})`).join('; ')}.`);
  if (r.others.length) {
    lines.push(`Other codes: ${r.others.map((o) => `page ${o.page} ${o.kind}${o.code ? ` ${o.code}` : ''}${o.assignment ? ` for ${o.assignment}` : ''}`).join('; ')}.`);
  }
  lines.push(`Time: ${r.pages} pages in ${seconds(r.time.totalMs)}; ${r.time.meanMs} ms a page on average, ${r.time.maxMs} ms at most (page ${r.time.slowestPage ?? '–'}).`);
  const m = r.memory;
  const parts = [];
  parts.push(m.bytes !== null ? `measured ${mbText(m.bytes)} (performance.measureUserAgentSpecificMemory)` : `not measured by Chrome: ${m.why || 'no reason given'}`);
  parts.push(m.taskManagerMB !== null ? `Task Manager ${m.taskManagerMB} MB (typed in)` : 'Task Manager figure not typed in yet');
  if (m.heapPeakBytes !== null) parts.push(`JS heap ${mbText(m.heapFirstBytes)} after page 1, ${mbText(m.heapPeakBytes)} at most, ${mbText(m.heapLastBytes)} at the end (performance.memory: script only, not canvases or the pdf.js worker)`);
  lines.push(`Memory: ${parts.join('; ')}.`);
  if (r.position) {
    const p = r.position;
    lines.push(`Where the codes landed: x ${p.x[0]}–${p.x[1]} in, y ${p.y[0]}–${p.y[1]} in, symbol ${p.size[0]}–${p.size[1]} in across, tilt up to ${p.skewDeg}° (qr-spec.md § 4: x 7.30–8.10, y 0.30–1.10, 0.80 in).`);
  }
  lines.push(`Page sizes: ${r.sizes.join(', ') || 'none'}.`);
  return lines;
}

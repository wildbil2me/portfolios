/*
  A run read back (WO-5.9): what one filing of a scan did, from the record alone, for the run report. Core, so both
  shells tell a run's story from the same facts (core-contract.md § 3, the File row). It writes nothing.

    runsOnRecord(block)      every run on record, newest first by when it started: [{ run, state, files, pagesFiled }],
                             `files` how many filings it has. One pass over the filings: a year holds thousands
    runReport(block, runId)  what became of its scan's pages, or null when the block has no such run:
      { run, state,
        filed       its filings, by page
        refused     its uploads Google refused     } each { ...the entry, pages, elsewhere }
        unresolved  its sections that reached none }
        open        its uploads whose end is not on record
        unlisted    the pages on none of those lists, as { pages, elsewhere }: a run cut short never wrote them
        scanned     the scan's page count, or null when it is not on record
        pagesFiled, pagesElsewhere, pagesUnfiled
        doubt }     some page of the scan may be filed, and no filing says so

  THE STATES
    done         it reached its end, and nothing is in doubt
    in_doubt     it reached its end, and an upload is still in `open`
    cut_short    it has no totals: it never reached its end, OR IT IS STILL GOING ON. The record cannot tell the two
                 apart; the shell knows its own run
    restored     written by a check against Drive for a run the record lost (WO-5.7): no scan, no page count

  EVERY PAGE IN ONE PLACE. An ended run's lists hold each page once already (run-record.js). One cut short and gone on
  with may not yet, so here a page is its filing's, then its open upload's, then the newest refusal's, then an
  unresolved entry's; what is left is `unlisted`. So, whatever the run's shape,
      filed + open + refused + unresolved + unlisted = scanned
  and it is counted from the lists, not copied from the run's totals.

  `elsewhere` is what OTHER runs of the same scan (the same SHA-256) did with an entry's pages, as they stand now:
  [{ run, kind: 'filed' | 'may_be_filed', pages (how many), name }], a filing first. A page this run left may have been
  filed before it, or since, and "unresolved" alone would read as never filed. `name` is the file's, when one file
  has them all. pagesElsewhere counts the filed ones.

  Pure: no DOM, storage, network or library. Tested in tools/tests/run-report.test.mjs.
*/

import { hasTotals, filingsOfRun } from './run-record.js';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v) => (Array.isArray(v) ? v.filter(isObject) : []);
const isRange = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && p[0] >= 1 && p[0] <= p[1];
const pagesOf = (e, last = Infinity) => {
  const out = [];
  if (isRange(e.pages)) for (let p = e.pages[0]; p <= Math.min(e.pages[1], last); p++) out.push(p);
  return out;
};
const byPage = (a, b) => (isRange(a.pages) ? a.pages[0] : 0) - (isRange(b.pages) ? b.pages[0] : 0);
const runsIn = (block) => objects(isObject(block) ? block.runs : null).filter((r) => typeof r.id === 'string' && r.id);
const startOf = (run) => { const t = Date.parse(run.at); return Number.isFinite(t) ? t : -Infinity; };

const stateOf = (run) => (run.status === 'restored' ? 'restored' : run.status !== 'filing' ? 'done' : hasTotals(run) ? 'in_doubt' : 'cut_short');

export function runsOnRecord(block) {
  const counts = new Map();
  for (const f of objects(isObject(block) ? block.filings : null)) {
    const c = counts.get(f.run) || { files: 0, pages: 0 };
    c.files++;
    if (isRange(f.pages)) c.pages += f.pages[1] - f.pages[0] + 1;
    counts.set(f.run, c);
  }
  return runsIn(block).map((run, i) => ({ run, i })).sort((a, b) => (startOf(b.run) - startOf(a.run)) || b.i - a.i).map(({ run }) => {
    const c = counts.get(run.id);
    return { run, state: stateOf(run), files: c ? c.files : 0, pagesFiled: c ? c.pages : 0 };
  });
}

/* A list of pages as ranges: [1, 2, 3, 7] → [[1, 3], [7, 7]]. */
function ranges(pages) {
  const out = [];
  for (const p of pages) {
    const last = out[out.length - 1];
    if (last && last[1] === p - 1) last[1] = p; else out.push([p, p]);
  }
  return out;
}

export function runReport(block, runId) {
  const run = runsIn(block).find((r) => r.id === runId);
  if (!run) return null;
  const state = stateOf(run);
  const scanned = Number.isInteger(run.pagesScanned) && run.pagesScanned >= 0 ? run.pagesScanned : null;
  const last = scanned === null ? Infinity : scanned;

  /* What other runs of this scan did with each page: a filing, the newest first, before an upload in doubt. */
  const sha = isObject(run.scan) && run.scan.sha256 ? run.scan.sha256 : '';
  const others = new Map(runsIn(block).filter((r) => sha && r !== run && isObject(r.scan) && r.scan.sha256 === sha).map((r) => [r.id, r]));
  const places = objects(block.filings).filter((f) => others.has(f.run)).reverse().map((f) => ({ kind: 'filed', run: others.get(f.run), entry: f }))
    .concat([...others.values()].reverse().flatMap((r) => objects(r.open).map((e) => ({ kind: 'may_be_filed', run: r, entry: e }))));
  const at = new Map();
  for (const place of places) for (const p of pagesOf(place.entry, last)) if (!at.has(p)) at.set(p, place);
  function elsewhere(pages) {
    const found = new Map();
    for (const p of pages) {
      const place = at.get(p);
      if (!place) continue;
      const key = place.kind + ' ' + place.run.id;
      const e = found.get(key) || { run: place.run, kind: place.kind, pages: 0, entries: new Set() };
      e.pages++;
      e.entries.add(place.entry);
      found.set(key, e);
    }
    return [...found.values()].map(({ entries, ...e }) => ({ ...e, name: entries.size === 1 ? String([...entries][0].name || '') : '' }));
  }

  const filed = filingsOfRun(block, runId).slice().sort(byPage);
  const taken = new Set(filed.flatMap((f) => pagesOf(f, last)));
  const pagesFiled = taken.size;
  /* A list's entries, each with the pages nothing before it has: the newest entry first, as run-record.js reads them. */
  function rest(list) {
    const out = [];
    for (const e of objects(list).reverse()) {
      const free = pagesOf(e, last).filter((p) => !taken.has(p));
      free.forEach((p) => taken.add(p));
      for (const pages of ranges(free)) out.push({ ...e, pages, elsewhere: elsewhere(pagesOf({ pages })) });
    }
    return out.sort(byPage);
  }
  const uploads = rest(run.open);
  const refused = rest(run.refused);
  const unresolved = rest(run.unresolved);
  const left = [];
  if (scanned !== null) for (let p = 1; p <= scanned; p++) if (!taken.has(p)) left.push(p);
  const unlisted = ranges(left).map((pages) => ({ pages, elsewhere: elsewhere(pagesOf({ pages })) }));

  const notHere = [...uploads, ...refused, ...unresolved, ...unlisted];
  const count = (kind) => notHere.reduce((n, e) => n + e.elsewhere.reduce((m, x) => m + (x.kind === kind ? x.pages : 0), 0), 0);
  return {
    run, state, filed, refused, unresolved, open: uploads, unlisted, scanned, pagesFiled,
    pagesElsewhere: count('filed'), pagesUnfiled: scanned === null ? null : scanned - pagesFiled,
    doubt: uploads.some((e) => e.elsewhere.reduce((n, x) => n + (x.kind === 'filed' ? x.pages : 0), 0) < e.pages[1] - e.pages[0] + 1) || count('may_be_filed') > 0,
  };
}

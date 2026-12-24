/*
  A scan chosen again (WO-5.8): what the record already says of its pages, so what is filed is locked and is never
  filed twice by accident. Core, so both shells lock the same way (core-contract.md § 3, Review and File). The File
  screen lays it over the review, and file-job.js asks it again before each upload, whatever the screen showed.

  ── MATCHED BY THE SCAN'S BYTES, THEN BY PAGE ──

  A run records its scan's SHA-256 (data-model.md § Runs). Every run on record with this scan's is a run of this scan,
  whatever the file is called now, and whether it was cut short or ended.

  Then BY PAGE, NOT BY SECTION. A review's changes (a split, an assign) are held in the page and forgotten, so a scan
  chosen again has its sections as first read, which need not be the ones that were filed. Pages 1-6, read as Ada's,
  were split and filed as 1-3 for Ada and 4-6 for Ben: compared as sections, 1-6 matches neither, and would be filed
  again whole, into Ada's folder. So any page on record locks, and the sections are cut to fit the record.

    placesOf(block, sha256, skip)
                     every filing and every open upload of this scan's runs:
                     [{ kind: 'filed' | 'may_be_filed', runId, pages, studentId, assignmentId, name }], the filings
                     newest first, then the open uploads newest first. `skip(runId, entry)` leaves an open entry out
    fitToRecord(sections, places)
                     the review's sections (review.js's, unjudged) cut and joined so each place is a section of its own,
                     with the student and assignment it was SENT under. A page two places hold is the first one's in
                     that order. What is left of a section keeps its code when it holds the section's first page, the
                     cover; the rest are pages nobody's code is on, held as 'split_off'. The SAME array when nothing
                     had to change
    outcomesOnRecord(sections, places, own)
                     what is on record, as after-filing.js lays it: a Map by first page. `own` is what this page's own
                     filing left, which counts where the record says nothing (a filing whose save failed). A section
                     filed is 'filed', with
                       recorded   true: a filing holds it, so it can be filed again deliberately
                       part       the pages of that file, when they are not exactly the section's
                       also       the names of the other files on record for these pages
                       doubt      an upload of these pages may have landed as well: not to be sent again until a
                                  check against Drive has settled it
                       refusal    a second filing Google refused, from `own`
    onRecord(block, sha256, section, { runId, opened, again })
                     may this section be sent? '' or 'already_filed' or 'may_be_filed'. `opened`: its own entry in
                     `open`, in run `runId`, is not counted. `again`: the teacher asked for a second file of it, so
                     filings do not count, but for one by this same run; an open upload does
    cutShortRun(block, sha256, pages)
                     the run of this scan to go on with, or null: one left "filing" that never reached its end. The
                     NEWEST, when there are several; the others are ended with it (run-record.js endTakenOver())
    scanRuns(block, sha256)
                     the ids of this scan's runs
    unmatchedFiling(block, section)
                     a filing of the same student, assignment and pages, whose run has no scan on record: one restored
                     from Drive for a run the record lost (WO-5.7). It may be this scan or another, and nothing here
                     can say, so it LOCKS NOTHING: the review says so on the row

  Pure: no DOM, storage, network or library. Tested in tools/tests/scan-record.test.mjs.
*/

import { hasTotals } from './run-record.js';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const objects = (v) => (Array.isArray(v) ? v.filter(isObject) : []);
const runsOf = (block) => objects(isObject(block) ? block.runs : null);
const isRange = (p) => Array.isArray(p) && p.length === 2 && p.every(Number.isInteger) && p[0] <= p[1];
const overlaps = (s, p) => s.from <= p.pages[1] && s.to >= p.pages[0];
const isAll = (s, p) => s.from === p.pages[0] && s.to === p.pages[1];
const sameCode = (code, p) => isObject(code) && code.studentId === p.studentId && code.assignmentId === p.assignmentId;

export function scanRuns(block, sha256) {
  return sha256 ? runsOf(block).filter((r) => isObject(r.scan) && r.scan.sha256 === sha256).map((r) => r.id) : [];
}

export function placesOf(block, sha256, skip = () => false) {
  const ids = new Set(scanRuns(block, sha256));
  if (!ids.size) return [];
  const place = (kind, runId, e) => ({ kind, runId, pages: [...e.pages], studentId: e.studentId, assignmentId: e.assignmentId, name: e.name });
  const legal = (e) => isRange(e.pages) && typeof e.studentId === 'string' && typeof e.assignmentId === 'string';
  const filed = objects(block.filings).filter((f) => ids.has(f.run) && legal(f)).map((f) => place('filed', f.run, f));
  const sent = runsOf(block).filter((r) => ids.has(r.id))
    .flatMap((r) => objects(r.open).filter((e) => legal(e) && !skip(r.id, e)).map((e) => place('may_be_filed', r.id, e)));
  return filed.reverse().concat(sent.reverse());
}

export function fitToRecord(sections, places) {
  if (!sections.length || !places.length) return sections;
  const owner = new Map();
  for (const p of places) for (let n = p.pages[0]; n <= p.pages[1]; n++) if (!owner.has(n)) owner.set(n, p);

  /* The scan's pages in runs of one owner, or, with none, of one section. */
  const cuts = [];
  for (const s of sections) {
    for (let n = s.from; n <= s.to; n++) {
      const p = owner.get(n) || null;
      const last = cuts[cuts.length - 1];
      if (last && last.place === p && (p || last.section === s)) last.to = n;
      else cuts.push({ from: n, to: n, place: p, section: s });
    }
  }
  const pageInfo = sections.every((s) => Array.isArray(s.perPage)) ? sections.flatMap((s) => s.perPage) : null;
  const first = sections[0].from;
  const perPage = (c) => (pageInfo ? { perPage: pageInfo.slice(c.from - first, c.to - first + 1).map((x) => ({ ...x })) } : {});
  let changed = false;
  const out = cuts.map((c) => {
    const s = c.section;
    const whole = s.from === c.from && s.to === c.to;
    if (whole && (!c.place || (sameCode(s.code, c.place) && s.excluded !== true))) return s;
    changed = true;
    if (c.place) {
      const read = s.from === c.from && sameCode(s.code, c.place) && s.assigned !== true;
      return { from: c.from, to: c.to, code: { studentId: c.place.studentId, assignmentId: c.place.assignmentId }, ...(read ? {} : { assigned: true }), ...perPage(c) };
    }
    if (c.from === s.from) return { ...s, to: c.to, ...perPage(c) };
    return { from: c.from, to: c.to, code: null, issue: 'split_off', ...perPage(c) };
  });
  return changed ? out : sections;
}

export function outcomesOnRecord(sections, places, own = new Map()) {
  const out = new Map();
  for (const s of sections) {
    const o = own.get(s.from);
    const mine = o && sameCode(s.code, o) ? o : null;
    const here = places.filter((p) => overlaps(s, p));
    const p = here.find((x) => sameCode(s.code, x));
    if (!p) { if (o) out.set(s.from, o); continue; }
    const base = { why: '', studentId: p.studentId, assignmentId: p.assignmentId, name: p.name, recorded: true };
    if (p.kind === 'may_be_filed') {
      const said = mine && mine.kind === 'may_be_filed' ? { why: mine.why, googleStatus: mine.googleStatus } : {};
      out.set(s.from, { ...base, kind: 'may_be_filed', ...said });
      continue;
    }
    const also = here.filter((x) => x !== p && x.kind === 'filed' && x.name).map((x) => x.name);
    out.set(s.from, {
      ...base, kind: 'filed',
      ...(isAll(s, p) ? {} : { part: p.pages }),
      ...(also.length ? { also } : {}),
      ...(here.some((x) => x.kind === 'may_be_filed') || (mine && mine.kind === 'may_be_filed') ? { doubt: true } : {}),
      ...(mine && mine.kind === 'refused' ? { refusal: mine } : {}),
    });
  }
  return out;
}

export function onRecord(block, sha256, section, { runId = '', opened = false, again = false } = {}) {
  const own = (id, e) => opened && id === runId && isAll(section, e);
  const here = placesOf(block, sha256, own).filter((p) => overlaps(section, p));
  const filed = here.some((p) => p.kind === 'filed' && (!again || p.runId === runId));
  if (filed) return 'already_filed';
  return here.some((p) => p.kind === 'may_be_filed') ? 'may_be_filed' : '';
}

export function cutShortRun(block, sha256, pages) {
  const ids = new Set(scanRuns(block, sha256));
  return runsOf(block).filter((r) => ids.has(r.id) && r.status === 'filing' && !hasTotals(r) && r.pagesScanned === pages).pop() || null;
}

export function unmatchedFiling(block, section) {
  if (!isObject(block) || !isObject(section.code)) return null;
  const known = new Set(runsOf(block).filter((r) => isObject(r.scan) && r.scan.sha256).map((r) => r.id));
  return objects(block.filings).find((f) => !known.has(f.run) && isRange(f.pages) && isAll(section, f) && sameCode(section.code, f)) || null;
}

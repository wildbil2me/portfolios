/*
  The arithmetic (WO-4.6): pages ready + pages unresolved = pages scanned.

  It is the check a teacher can do by hand, on every run, without trusting the app: the pages it will
  file plus the pages it is holding equal the pages in the scan. If the sum is ever wrong, a page has
  vanished or been counted twice, and that must be impossible to miss. Lifted from rubricPrint's
  tools/split.mjs (docs/decisions.md §28, "pages filed + pages unresolved == pages scanned"), which
  throws on a mismatch "rather than merely noted in the report", because a mismatch is a bug in the
  partition, not a paper problem. So here: a thrown error, which core-contract.md § 4 says means a bug.

  ── THE CALL ──

    tally(sections, scanned?)  → { scanned, ready, unresolved }, page counts, ready + unresolved = scanned

  sections  classify()'s answer (quarantine.js), or the sections after any move, merge, split or
            assignment (WO-4.8): [{ from, to, status, pages? }], in any order. Only `from`, `to`,
            `status` and `pages` are read. Every page counts, blank ones included (WO-4.4).
              status 'ready'       its pages count as ready
              status 'unresolved'  its pages count as unresolved: every held section, a `cover_unread`
                                   one (WO-4.12) and an excluded one (WO-4.8, "kept in the arithmetic as
                                   unresolved, never filed") among them
  scanned   the scan's own page count, as the PDF gives it. The shell always hands it in, so a page the
            sections lost at the END of the scan is caught too. Left out, it is the last page any section
            reaches, and only a page lost or doubled before that can be caught.

  What it holds to, and throws an Error naming the page (and no student) when it does not:
    - every page from 1 to `scanned` is in exactly one section: none missing, none doubled, none past
      the end;
    - ready + unresolved = scanned.
  The first follows from nothing else here; the second follows from the first, and is checked again
  anyway, by its own words, because it is the line on the screen.

  A section that is not that shape (from and to not page numbers from 1, from > to, a status other than
  'ready' or 'unresolved', a `pages` that is not to - from + 1) or a `scanned` that is not a whole number
  0 or more is a bug too, and throws a TypeError, as quarantine.js does. The input is not changed.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/tally.test.mjs.
*/

const STATUSES = new Set(['ready', 'unresolved']);

/* The sums of a split, held to the scan's page count. */
export function tally(sections, scanned) {
  if (!Array.isArray(sections)) throw new TypeError(`sections are an array, not ${typeof sections}`);
  sections.forEach((s, i) => {
    if (!s || !Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from < 1 || s.from > s.to) {
      throw new TypeError(`section ${i + 1}: from and to are page numbers, 1 <= from <= to`);
    }
    if (!STATUSES.has(s.status)) {
      throw new TypeError(`section ${i + 1}: status is 'ready' or 'unresolved', not ${JSON.stringify(s.status)}`);
    }
    if ('pages' in s && s.pages !== s.to - s.from + 1) {
      throw new TypeError(`section ${i + 1}: pages is ${s.pages}, not the ${s.to - s.from + 1} from ${s.from} to ${s.to}`);
    }
  });
  const last = sections.reduce((n, s) => Math.max(n, s.to), 0);
  const total = scanned === undefined ? last : scanned;
  if (!Number.isInteger(total) || total < 0) {
    throw new TypeError(`scanned is a whole number of pages, not ${JSON.stringify(scanned)}`);
  }

  let ready = 0;
  let unresolved = 0;
  for (const s of sections) {
    if (s.status === 'ready') ready += s.to - s.from + 1;
    else unresolved += s.to - s.from + 1;
  }
  const sum = `${ready} ready + ${unresolved} unresolved = ${ready + unresolved}`
    + (ready + unresolved === total ? ` of ${total} scanned` : `, not the ${total} pages scanned`);

  if (last > total) {
    throw new Error(`pages do not add up: a section reaches page ${last} of a ${total}-page scan (${sum}). This is a bug, not a paper problem.`);
  }
  const seen = new Uint8Array(total + 1);
  for (const s of sections) {
    for (let p = s.from; p <= s.to; p++) {
      if (seen[p]) throw new Error(`pages do not add up: page ${p} is in more than one section (${sum}). This is a bug, not a paper problem.`);
      seen[p] = 1;
    }
  }
  for (let p = 1; p <= total; p++) {
    if (!seen[p]) throw new Error(`pages do not add up: page ${p} is in no section (${sum}). This is a bug, not a paper problem.`);
  }
  if (ready + unresolved !== total) {
    throw new Error(`pages do not add up: ${sum}. This is a bug, not a paper problem.`);
  }
  return { scanned: total, ready, unresolved };
}

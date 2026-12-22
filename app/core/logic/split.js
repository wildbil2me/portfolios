/*
  The boundary rule (WO-4.3): a scan's pages, cut into sections. rubricPrint docs/decisions.md §3 and
  tools/lib/packets.mjs, by docs/qr-spec.md § 2:

    A CODE STARTS A SECTION, AND EVERY PAGE AFTER IT BELONGS TO THAT STUDENT UNTIL THE NEXT CODE.
    NOTHING ELSE IS INFERRED.

  Not page counts, not blank pages, not a guess at a missing cover. Each of those is a way for one
  student's pages to end up in another's section without anyone seeing why. Judging a section (an
  unknown student, the same student twice, a suspicious length) is WO-4.5's quarantine.js, which reads
  these sections and changes none of their pages.

  ── THE CALL ──

    splitPages(results)

  `results` is the scan, one entry per page in scan order: entry i is page i + 1, and holds the text a
  QR decoder found on that page, exactly as decoded (a string); `null` where nothing decoded; or
  `{ seen: true }` where nothing decoded but the reader saw a QR code's three finder squares (WO-4.12).
  From WO-4.2's readScan() that is
    pages.map((p) => (p.path === 'seen' ? { seen: true } : p.text)) Deciding what the text means is readPayload()'s
  (payload.js), here and nowhere else, so the reader and the split cannot disagree about a code.

    → sections, in page order, each { from, to, code, issue? }
        from, to  page numbers, 1-based and inclusive; a section is never empty
        code      { studentId, assignmentId } when the page at `from` carries a code that is ours,
                  otherwise null
        issue     only on a section to be quarantined:
                    'leading_pages'       the pages before the first code; always the first section
                    'unknown_format'      `from` carries `PF` + a format this build does not know
                    'unreadable_payload'  `from` carries a `PF1|…` that breaks qr-spec.md § 1
                    'cover_unread'        `from` is a page seen but not read: a cover whose code was
                                          defaced (WO-4.12). Its own reason, not unreadable_payload
                                          (a code that decoded and breaks § 1), because the review
                                          shows its name block for the teacher to confirm (WO-4.8)

  What each page's code does (qr-spec.md § 2):
    ours                   starts a section, with its ids
    unknown_format,        start a section too, marked with the issue and with no code, so the pages
    unreadable_payload     after a sheet nobody can read are not handed to the previous student. (Here
                           rubricPrint differs: packets.mjs left them with the previous packet.)
    { seen: true }         starts a section too, marked cover_unread, with no code, for the same
                           reason: the pages after a cover whose code was defaced are not the
                           previous student's (WO-4.12).
    not_ours, null         start nothing: a QR a student pasted in is a picture, and most pages carry
                           no code at all. The page joins the section it is in.

  Every page is in exactly one section: the sections run from page 1 to the last page with no gap and no
  overlap. An empty scan gives no sections. Two codes for the same student, back to back, give two
  sections, never one: merging is the teacher's move (WO-4.8), and the second may be a misread of a
  neighbour's code (rubricPrint `duplicate_code`, WO-4.5).

  A `results` that is not an array, or an entry that is not a string, null or { seen: true }, is a bug
  and throws a TypeError (core-contract.md § 4). Any other object is refused, { seen: false } with it:
  a page not seen is null.

  Pure: no DOM, storage, network or library (tools/check-core.mjs). Tested in tools/tests/split.test.mjs.
*/

import { readPayload } from './payload.js';

/* The kinds that start a section without a code: quarantined by name, never ignored. */
const QUARANTINED = new Set(['unknown_format', 'unreadable_payload']);

/* A page seen but not read (WO-4.12): exactly { seen: true }, a plain object with that one key. */
function isSeen(entry) {
  return entry !== null && typeof entry === 'object' && !Array.isArray(entry)
    && entry.seen === true && Object.keys(entry).length === 1;
}

/* A scan's pages, cut where each code is. */
export function splitPages(results) {
  if (!Array.isArray(results)) throw new TypeError(`a scan's results are an array, not ${typeof results}`);

  const sections = [];
  let current = null;

  results.forEach((text, i) => {
    const page = i + 1;
    const seen = isSeen(text);
    if (text !== null && typeof text !== 'string' && !seen) {
      throw new TypeError(`page ${page}: a page is a decoded string, null or { seen: true }, not ${JSON.stringify(text) ?? typeof text}`);
    }

    const read = text === null || seen ? null : readPayload(text);
    let opened = null;
    if (seen) {
      opened = { from: page, to: page, code: null, issue: 'cover_unread' };
    } else if (read && read.kind === 'ours') {
      opened = { from: page, to: page, code: { studentId: read.studentId, assignmentId: read.assignmentId } };
    } else if (read && QUARANTINED.has(read.kind)) {
      opened = { from: page, to: page, code: null, issue: read.kind };
    } else if (!current) {
      opened = { from: page, to: page, code: null, issue: 'leading_pages' };
    }

    if (opened) {
      current = opened;
      sections.push(current);
    } else {
      current.to = page;
    }
  });

  return sections;
}

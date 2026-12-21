/*
  The print record (WO-3.12): one record per print job, written by the core when the teacher confirms
  the sheets were printed, never when the PDF is made (docs/data-model.md § Prints; core-contract.md § 3,
  the Print row). The core writes it, through the store it is handed, so the two shells cannot record a
  print differently.

    buildPrintRecord(job, { now, newId })         → { ok: true, record } | { ok: false, reason, field }
    recordPrint(store, job, { now, newId })       → { ok: true, record, saved } | { ok: false, reason, field }

  ── THE JOB: WHAT WENT TO THE PRINTER ──

    assignmentId  the assignment's opaque id (the one in every code)
    classId       the class printed for
    docId         the Google Doc printed from
    tabs          [{ id, title }], in print order; one today
    pages         pages in ONE copy, BEFORE padding: core/pdf/class-pdf.js buildClassPdf()'s `pages`
    padded        buildClassPdf()'s `padded`: true when `pages` is odd, so a blank followed every copy.
                  Written only when true (data-model.md: absent = no blank page)
    snapshot      the snapshot store's ref for the exported PDF (core-contract.md § 2d), already kept
    sha256        the snapshot's SHA-256, 64 lowercase hex characters
    copies        THE SAME LIST buildClassPdf() was handed: [{ id, … }] in print order, one per sheet, a
                  second copy of a student (a +1) as a second entry. Only each `id` is kept, as
                  `{ studentId }`: the record holds no name (core-contract.md § 4)

  `reprintOf` is a reprint's (Phase 6), and nothing here writes it: a job that carries one is recorded
  without it.

  ── WHAT IT WRITES ──

  In ONE store.update(fn) (core-contract.md § 2c): the block's `v` when it has none yet, its `prints`
  array when it has none yet, and the record appended. Nothing else in the block is touched, and nothing
  outside it. Prints are history: appended, never edited (data-model.md § Conventions). A block whose
  `prints` is there and is not a list is refused, by name, before anything is written: the core does not
  overwrite a history it cannot read.

  `saved` is store.update()'s promise (true once a write holding the record has landed, false if that
  write failed). The shell may ignore it: the store's save indicator says a failed write.

  ── EVERY REFUSAL IS A VALUE ──

  A job missing a field, or holding one of the wrong shape, is { ok: false, reason: 'bad_job', field },
  and nothing is written. `now()` and `newId(prefix)` are handed in (core-contract.md § 2f); the id is
  newId('pj'), so it reads `pj_…`.

  Pure: no DOM, storage, network or library. Tested in bare Node (tools/tests/print-record.test.mjs).
*/

export const BLOCK_VERSION = 1;
export const PRINT_ID_PREFIX = 'pj';

const SHA256 = /^[0-9a-f]{64}$/;
const isText = (v) => typeof v === 'string' && v.length > 0;
const bad = (field) => ({ ok: false, reason: 'bad_job', field });

/* The record for a job, or the first field that is wrong. Writes nothing. */
export function buildPrintRecord(job, deps = {}) {
  if (!job || typeof job !== 'object') return bad('job');
  if (!isText(job.assignmentId)) return bad('assignmentId');
  if (!isText(job.classId)) return bad('classId');
  if (!isText(job.docId)) return bad('docId');
  if (!Array.isArray(job.tabs) || !job.tabs.length) return bad('tabs');
  for (const t of job.tabs) {
    if (!t || !isText(t.id) || typeof t.title !== 'string') return bad('tabs');
  }
  if (!Number.isInteger(job.pages) || job.pages < 1) return bad('pages');
  if (typeof job.padded !== 'boolean' || job.padded !== (job.pages % 2 === 1)) return bad('padded');
  if (!isText(job.snapshot)) return bad('snapshot');
  if (typeof job.sha256 !== 'string' || !SHA256.test(job.sha256)) return bad('sha256');
  if (!Array.isArray(job.copies) || !job.copies.length) return bad('copies');
  for (const c of job.copies) {
    if (!c || !isText(c.id)) return bad('copies');
  }
  if (typeof deps.now !== 'function') return bad('now');
  if (typeof deps.newId !== 'function') return bad('newId');
  const id = deps.newId(PRINT_ID_PREFIX);
  const at = deps.now();
  if (!isText(id)) return bad('newId');
  if (!isText(at)) return bad('now');

  const record = {
    id,
    at,
    assignmentId: job.assignmentId,
    classId: job.classId,
    docId: job.docId,
    tabs: job.tabs.map((t) => ({ id: t.id, title: t.title })),
    pages: job.pages,
  };
  if (job.padded) record.padded = true;
  record.snapshot = job.snapshot;
  record.sha256 = job.sha256;
  record.copies = job.copies.map((c) => ({ studentId: c.id }));
  return { ok: true, record };
}

/* A fresh copy of a record, so what the block holds shares nothing with what the caller keeps. */
function copyOf(record) {
  const out = { ...record, tabs: record.tabs.map((t) => ({ ...t })), copies: record.copies.map((c) => ({ ...c })) };
  return out;
}

/*
  Writes the print record for `job` through `store` (core-contract.md § 2c: read() and update(fn)), in one
  update. → { ok: true, record, saved } or a refusal; a refusal writes nothing.
*/
export function recordPrint(store, job, deps = {}) {
  if (!store || typeof store.update !== 'function' || typeof store.read !== 'function') {
    throw new TypeError('recordPrint: the store is { read, update } (core-contract.md § 2c)');
  }
  const built = buildPrintRecord(job, deps);
  if (!built.ok) return built;
  const before = store.read();
  if (before && before.prints !== undefined && !Array.isArray(before.prints)) {
    return { ok: false, reason: 'prints_unreadable', field: 'prints' };
  }
  const saved = store.update((block) => {
    if (block.v === undefined) block.v = BLOCK_VERSION;
    if (!Array.isArray(block.prints)) block.prints = [];
    block.prints.push(copyOf(built.record));
  });
  return { ok: true, record: built.record, saved };
}

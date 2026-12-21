/*
  The Print screen's stamp-area warning (WO-3.10): what it says when page 1 of the exported tab is not
  empty where the stamp goes, and whether printing may go on. The check itself is the core's
  (core/pdf/stamp-areas.js checkStampAreas()), run by print-export.js on the exported bytes as soon as they
  arrive, and carried on the export's result as `areas`. This file reads that answer; it runs
  nothing and keeps nothing.

  ── WHAT IT SHOWS ── (in the export's part of the tab step, under its line, once the PDF is ready)

    footprint not clear   a DANGER callout (✕) that blocks: the top-right corner, where each code is
                          printed, holds something, which can break the code (qr-spec.md § 4, § 7). It
                          says the Doc needs that corner emptied, and how to try again
    name block not clear  a CAUTION callout (⚠) that warns: the name will print on top of what is there.
                          Printing is still allowed once it is read (qr-spec.md § 4)
    not checked           a caution callout: the check itself failed (pdf.js could not render page 1).
                          Printing is allowed, because the preflight reads every code back before a sheet
                          is printed (qr-spec.md § 7, WO-3.12)
    both clear            nothing

  Neither callout has a button: emptying the corner is done in the Doc, then the Doc is chosen again
  (Change…), which exports afresh (WO-3.9), as the tab step's own refusals say.

  ── WHAT PRINTING READS ──

  stampAreasVerdict(areas) → 'clear' | 'warn' | 'block' | 'unchecked'. print-export.js chosenSnapshot()
  carries it as `stampAreas.verdict`; WO-3.12's Make the PDF (print-confirm.js printGate()) offers nothing to print while it is 'block'.
*/

import { stampAreaProblems } from '../core/pdf/stamp-areas.js';

const FOOTPRINT_ID = 'printAreasFootprint';
const NAME_ID = 'printAreasName';

const $ = (id) => document.getElementById(id);

/* What the check's answer means for printing. `areas` is checkStampAreas()'s answer, or null when the
   check failed. Pure. */
export function stampAreasVerdict(areas) {
  if (!areas || !areas.footprint || !areas.nameBlock) return 'unchecked';
  const problems = stampAreaProblems(areas);
  if (problems.some((p) => p.blocks)) return 'block';
  return problems.length ? 'warn' : 'clear';
}

/* The danger callout's words, or ''. Pure. */
export function footprintWords(areas) {
  if (!areas || !areas.footprint || areas.footprint.clear) return '';
  return 'Page 1 of this tab has something in its top-right corner (the top 1.2 in and the right 1.3 in of the '
    + 'page), where each student’s code is printed. A code printed over it may not scan, so cover sheets cannot '
    + 'be printed from this tab. Empty that corner in the Doc: move a picture or header text out of it, or set '
    + 'the top margin to 1.25 in (File → Page setup). Then tap Change… and choose the Doc again.';
}

/* The caution callout's words, or ''. Pure. */
export function nameBlockWords(areas) {
  if (!areas) {
    return 'Portfolios could not check whether page 1 is empty where the name and the code are printed. You can '
      + 'still print: every code is read back before a sheet is printed.';
  }
  if (!areas.nameBlock || areas.nameBlock.clear) return '';
  return 'Page 1 of this tab already has something at the top left (the top 1.2 in, from 0.5 in to 5.5 in '
    + 'across), where each student’s name is printed, such as a “Name: ____” line or a heading. The name will '
    + 'print on top of it. You can still print. To keep the name clear, delete it or move it down in the Doc '
    + '(a top margin of 1.25 in leaves room), then tap Change… and choose the Doc again.';
}

/* What is said aloud with "PDF ready", or ''. Pure. */
export function stampAreasAnnouncement(areas) {
  const verdict = stampAreasVerdict(areas);
  if (verdict === 'block') return 'Page 1’s top-right corner is not empty, so cover sheets cannot be printed from this tab.';
  if (verdict === 'warn') return 'Page 1 already has something where the name is printed. You can still print.';
  if (verdict === 'unchecked') return 'Page 1’s corners could not be checked. You can still print.';
  return '';
}

function callout(id, message, glyph) {
  const box = $(id);
  if (!box) return;
  box.textContent = '';
  box.classList.toggle('hidden', !message);
  if (!message) return;
  const sign = document.createElement('span');
  sign.className = 'pf-callout-glyph';
  sign.setAttribute('aria-hidden', 'true');
  sign.textContent = glyph;
  const line = document.createElement('p');
  line.textContent = message;
  box.append(sign, line);
}

/* The two callouts, for an export entry (print-export.js's), or none. Only a ready export has been
   checked; anything else hides both. */
export function paintStampAreas(entry) {
  const ready = !!entry && entry.status === 'ready' && !!entry.result;
  const areas = ready ? entry.result.areas : undefined;
  callout(FOOTPRINT_ID, ready ? footprintWords(areas) : '', '✕');
  callout(NAME_ID, ready ? nameBlockWords(areas) : '', '⚠');
}

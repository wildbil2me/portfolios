# The QR and page spec

> **Frozen 2026-12-13**, with the owner's three decisions (§ Decisions). Roadmap Phase 0, 🚩. Every rule
> marked **on paper** is on every sheet ever printed, and every later build must still read it. Until the
> first real class is printed, only § 8's field test may still move the symbol's size or position. The stamper and the splitter take their numbers from this file and
> nowhere else (rubricPrint §2).

Sources: rubricPrint §2 (the fixed rectangle), §3 (the boundary rule), §4 (the payload), §12 (binarize
before decoding) and its `tools/lib/pdf.mjs`, field-tested on the school copier in September 2026.
DESIGN.md § QR payload and § Header band spec.

---

## 1 · The payload — on paper

```
PF1|<studentId>|<assignmentId>
```

| Part | Rule |
|---|---|
| `PF1` | Literal. Marks this app and this format. A later incompatible format is `PF2`; **readers accept `PF1` forever.** |
| `\|` | The separator, U+007C. Exactly two in a valid payload. |
| `studentId` | 1–**24** bytes from the id alphabet. Opaque (core-contract.md § 2a). |
| `assignmentId` | 1–**12** bytes from the id alphabet. Opaque. |
| **Id alphabet** | `A–Z a–z 0–9 - _ .`, ASCII only, so one character is one byte. Case-sensitive: compared exactly as stored. |
| **Longest payload** | 3 + 1 + 24 + 1 + 12 = **41 bytes** |

Why these limits:

- **Every id in use fits with room to spare.** Planbook's `s_…` and `a_…` are 12 characters (`newId()`: a
  prefix, `_`, 10 base36). Student ids are the app's own codes, never school-issued (the owner,
  2026-12-13): a Planbook `s_…`, a CSV id, a random 6-character code (`K7M3QX`; data-model.md § The
  standalone's year document), or one typed by hand. The 24-byte limit is the ceiling for the last two
  kinds. The standalone's assignment ids use the same `newId('a')`, so 12.
- **Random codes use `23456789ABCDEFGHJKMNPQRSTUVWXYZ`**: no `0 O 1 I L`, so a teacher can type one off a
  sheet when its code will not decode.
- **The alphabet excludes the separator, spaces and anything outside ASCII**, so a payload can never be
  split wrongly and never changes length between characters and bytes.
- **An id outside these limits is refused before anything is printed, by name** (`id_not_encodable`):
  first at CSV import (Phase 1), and again by the core before stamping. It is never truncated and never
  silently given a bigger symbol (rubricPrint §4).

**Not in the payload, on purpose:** the folder id (filing looks it up at upload time, rubricPrint §15),
the class (a student's class is looked up, and a scan may mix classes), the tab printed (looked up in the
print record), names, and dates.

## 2 · Reading a code — on paper

The reader must keep reading every sheet ever printed, so these rules never narrow:

1. **Decode** the crop window (§ 4). If fewer covers were found than expected, run the full-page deep pass
   on the pages where nothing decoded (rubricPrint §12 and `tools/split.mjs`). *(Changed 2026-12-16, with
   WO-4.2's revision. This rule used to run the deep pass on every page where nothing decoded, which is
   almost every page, since only covers carry a code. The change is about when the deep pass runs. It
   doesn't narrow what can be read: every code the old rule would find, a short count still sends to the
   deep pass.)*
2. **Not starting with `PF`** → not ours. **Ignored**: it does not start a section. A QR a student
   pasted into their work, or one in the prompt, is just a picture.
3. **`PF` followed by anything other than `1|`** → a format this build does not know: `unknown_format`,
   quarantined, never ignored. (A sheet from a newer build must not vanish into the previous student's
   section.)
4. **`PF1|…` that breaks § 1** (wrong field count, empty field, bad character, over length) →
   `unreadable_payload`, quarantined.
5. **Valid** → starts a section, and is joined to the roster on `studentId` and the shell's assignments
   on `assignmentId` (`unknown_student` and `unknown_assignment` quarantine; core-contract.md § 2).

Only a code on **page 1 of a copy** is ever printed (§ 6). The reader does not rely on that: any page with
a valid code starts a section, which is the boundary rule (rubricPrint §3).

## 3 · The symbol

| | Value | Why |
|---|---|---|
| Mode | **Byte** | Ids are mixed case with `-` and `_`; alphanumeric mode cannot carry them (rubricPrint §4) |
| Error correction | **M** (~15%) | The sheet may be photocopied before it is scanned (rubricPrint §4) |
| Version | **Exactly 3** (29 × 29 modules), byte capacity 42 at M | Every code is the same symbol, so preflight checks one geometry. The owner's call, 2026-12-13 (§ Decisions) |
| Size | **0.80 in (57.6 pt) square**, quiet zone excluded | rubricPrint's field-tested size (2 cm) |
| Module | 57.6 / 29 = **1.99 pt**, ≈ 8.3 px at 300 dpi | jsQR wants about 3 px (rubricPrint `pdf.mjs`) |
| Quiet zone | **4 modules** (≈ 0.11 in) on every side, white | The QR standard's minimum |

**A payload that does not fit version 3 at M fails loudly** (`id_not_encodable`); the encoder never steps
up a version. With § 1's limits it always fits (41 ≤ 42).

*Policy, not paper:* a reader decodes any version, so version and size could change in a later build
without stranding printed sheets. They are fixed here so the stamper, the preflight and the field test
all describe the same symbol.

## 4 · The page — on paper

**US Letter only, 612 × 792 pt** (DESIGN.md § Decisions). A prompt whose export is any other size is refused
before stamping (`not_letter`, ±1 pt). Coordinates are inches from the **top-left** corner of page 1.

| Box | x | y | w × h | Holds |
|---|---|---|---|---|
| **Code symbol** | 7.30 – 8.10 | 0.30 – 1.10 | 0.80 × 0.80 | The QR, quiet zone outside it |
| **Code footprint** | 7.19 – 8.21 | 0.19 – 1.21 | 1.02 × 1.02 | Symbol + quiet zone: must be white in the prompt |
| **Name block** | 0.50 – 5.50 | 0.30 – 1.21 | 5.00 × 0.91 | Name, class label, student id (§ 5) |
| **Crop window** (reading) | 5.53 – 8.50 | 0.00 – 3.30 | — | As page fractions: **x 0.65–1.00, y 0.00–0.30** |

- **The crop window is rubricPrint's, unchanged.** It was widened from a tighter window after a real
  scan read 2 of 5 codes in the tight one and 5 of 5 in this one, with the code inside both
  (rubricPrint `pdf.mjs`). Our symbol (fractions x 0.859–0.953, y 0.027–0.100) sits well inside it.
- **The symbol is 0.40 in from the right edge and 0.30 in from the top.** That is clear of a copier's
  unprintable edge (≈ 0.17–0.25 in), and it keeps the footprint above **1.25 in**, the top margin
  DESIGN.md § Header band spec asks prompt Docs to keep. rubricPrint's symbol sat about 0.3 in lower
  and 0.2 in further left; both positions are well inside the same crop window.
- **The prompt must leave both boxes empty.** Before stamping, the core looks for text or drawing inside
  the footprint and the name block on page 1, and warns by name (`stamp_area_not_empty`). Printing is
  still allowed after a warning, because a Doc's margin may hold a faint header the teacher accepts.
  **A non-white footprint does block**, because it can break the code (§ 7).

## 5 · The name block

| Line | Content | Type |
|---|---|---|
| 1 | `First Last` | 14 pt, bold, black |
| 2 | Class label (`Block B`) | 10 pt, gray (#6b7a8d) |
| 3 | Student id (`K7M3QX`) | 8 pt, gray, monospace |

- **Fixed frame, rubricPrint §2:** a long name is shrunk to 11 pt at most, then truncated with "…" inside
  the 5.0 in width. It never pushes into the footprint.
- **The student id is printed in the name block, not under the code** (the owner, 2026-12-13). DESIGN.md
  had it beneath the code. Under the code it would sit below 1.21 in and enter the prompt's margin, while
  the name block has room. It is there so a teacher can type the id when a code will not decode.
- **Names need a font that covers them.** pdf-lib's built-in Helvetica covers Western European letters
  only, so a name like `Nguyễn` would fail. An embedded Unicode font is a library decision (Phase 0,
  libraries), and the stamper must refuse a name it cannot draw (`name_not_drawable`), never drop letters.

## 6 · Copies and padding

- **Only page 1 of each student's copy carries a code.** Every other page of the generated PDF has nothing
  in the code footprint. Preflight checks this (§ 7), because a code on a later page would start a phantom
  section and cut a student in half (rubricPrint §3).
- **Odd page count:** a blank Letter page follows each copy, so duplex printing starts every cover on a
  fresh sheet. The blank carries nothing at all.
- **Byte-identical reprints:** the stamper writes no timestamps, random ids or producer strings that
  change between runs. The same snapshot, student and assignment always give the same bytes, and the print
  record's `sha256` (data-model.md) lets a reprint prove it.

## 7 · Preflight — before printing is allowed

The core renders the generated PDF at 300 dpi, through the **same crop and binarize path the splitter
uses**, and checks every page (rubricPrint's `verify-sheet`):

| Check | Fails as | Effect |
|---|---|---|
| Each copy's page 1 decodes to exactly the expected payload | `preflight_decode` | **Blocks printing** |
| Its symbol's corners fall inside the code footprint (§ 4) | `preflight_position` | **Blocks** |
| No other page decodes a `PF` code anywhere in the crop window | `preflight_extra_code` | **Blocks**. Usually a prompt page with a code-like image in that corner. |
| Every page is 612 × 792 pt | `not_letter` | **Blocks** |
| The name block and footprint were empty before stamping | `stamp_area_not_empty` | Warns (§ 4) |

A blocked preflight names the student and page. Nothing is recorded as printed until the teacher confirms
a passing preflight (data-model.md § Prints).

## 8 · What the field test must confirm (Phase 4, first box)

This spec takes rubricPrint's measured numbers and moves the symbol. Before the full pipeline is built:

- Print a class set with this layout, mark it as a student would, scan at **300 dpi** on the school
  copier, and decode in the browser. Record the hit rate, time and memory per page.
- **If the hit rate is below rubricPrint's 5 of 5 on the crop path**, change the symbol size or the
  position here **before any real class is printed**. After the first real print, only additions are
  allowed.

**Verdict (the owner, 2026-12-16): the symbol stands.** On the school copier at 300 dpi, colour,
two-sided, the fast path read 30 of 30 covers in each of two passes. That included a sheet with a pen cross
over the code, one with lines drawn around it, one folded in quarters, one crumpled and flattened, and one
followed by a lined sheet. rubricPrint's field test read 5 of 5 on clean sheets. The sheets were printed at
"Fit to printable area", the copier's default, buried in a hidden setting. That shrank every code by up to
8% and moved it up to 0.3 in from where it was placed. The reader's search window took up the difference.
Version 3 at 0.80 in is kept. WO-4.2 must treat a Fit-shrunk page as normal and keep the search window's
margin at least as large as it is now. A full stack used about 228 MB in Chrome and took about 6 s.
The measurements: [field-test-2026-12-16.md](field-test-2026-12-16.md).

---

## Decisions — the owner, 2026-12-13

- **(A) Version 3, not rubricPrint's 4.** Our payload has no folder id, so it is 41 bytes at most, against
  rubricPrint's 54. At the same 0.80 in, version 3's modules are bigger than the field-tested version 4's:
  8.3 px at 300 dpi against 7.2, an easier read.
- **(B) The student id goes in the name block**, not under the code (§ 5).
- **(C) Student ids are the app's own, never school-issued.** They come from Planbook or the CSV, then a
  random code, and the teacher may override any of them by hand until the first print (data-model.md).
  So the 24-byte limit no longer has to fit a school's format. It is a ceiling for ids from a CSV or typed
  by hand. Raising it later remains possible, because a reader decodes any version and the reading rules
  may widen, but longer ids would need version 4 on every sheet printed after the change.

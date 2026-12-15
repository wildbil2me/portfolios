# Proposals for the style book

> **Written 2026-12-15, WO-1.18.** Four things this app needs that the educator suite style book
> (`edu-style-guide`, vendored read-only in `design/`) does not have, or has twice. Nothing in `design/` is
> edited here: it is vendored and must match its source. Each section names the rule it would add or
> change, so the book's owner can take it, change it or refuse it there; when the book rules, `design/`
> is re-vendored and the app follows.

## 1. An in-dialog callout: `.pf-callout`

**Would add** a component, `BANNER-04` (or a `MODAL-` rule), and **change** `SHAPE-02`.

**What the book lacks.** `BANNER-01..03` cover a strip under the header: `.presentation-strip` for a mode
and `.backup-nag` for a standing condition. Inside a dialog there is nothing. `FORM-04`'s `.field-error`
is one line under one field, and the save chip is the place for an error that just happened. A warning
that is about the whole dialog ("these students will be taken off the roster"), or a list of refusals
that blocks its button, has no specimen. This app improvised four boxes for it (`.backup-notice`,
`.import-notes`, `.import-refusals`, `.id-warning`), each a little different, three with a 1.5px border
all round, one red with none, and one whose text lost its colour to `.modal-body p`.

**As built here** (`app/shell/shell.css` § THE IN-DIALOG CALLOUT):

```css
.pf-callout {
  display: grid; grid-template-columns: auto minmax(0, 1fr); column-gap: 8px; align-items: start;
  margin-top: 14px; padding: 12px 14px; border-radius: 0 10px 10px 0;
  border-left: 3px solid transparent;
  font-size: 12px; line-height: 1.5;
}
.pf-callout > * { grid-column: 2; }
.pf-callout > .pf-callout-glyph { grid-column: 1; grid-row: 1; font-weight: 700; }
.pf-callout-caution { background: #fff8e6; color: #8a6d1a; border-left-color: #c9a83f; }
.pf-callout-danger  { background: #fdeaea; color: #c0392b; border-left-color: #e74c3c; }
.modal-body .pf-callout p { color: inherit; font-size: 12px; line-height: 1.5; }
.modal-body .pf-callout p + p { margin-top: 6px; }
/* (pointer: coarse) */ .pf-callout, .modal-body .pf-callout p { font-size: 13px; }
```

```html
<div class="pf-callout pf-callout-caution">
  <span class="pf-callout-glyph" aria-hidden="true">⚠</span>
  <p>…</p>
</div>
```

- **Two tones, from `tokens.json` alone.** Caution (`accent.caution`: wash, deep text, strong bar) for a
  thing to know before saving; danger (`accent.danger`) for what blocks the save. Gold, not amber,
  because what the callout says is still true while the dialog is open (`ACCENT-04`).
- **A wash and a bar, no border.** The banners' grammar (a wash and a 1px rule), turned on its side so
  it reads as "attached to this content" rather than "a strip across the page". The bar is the width of
  the book's selected-row bar (`shadow.selectedRowInset`, 3px), in the tone's strong colour.
- **Padding and radius from the ladders.** The subdued card's `12px 14px` (`SHAPE-05`'s 12–16 step) and
  its radius, 10 (`SHAPE-01`), kept off the barred side so the bar runs straight.
- **Deep text at a selector that beats `.modal-body p`** (0,2,1 over 0,1,1), so a paragraph in a callout
  cannot turn grey (`ACCENT-06`).
- **One signpost**, ⚠ for caution and ✕ for danger, in its own `aria-hidden` span in the first grid
  column, so wrapped lines hang clear of it and a screen reader reads only the words (`ICON-03`).

**The rule it would add:** "Put a warning or a refusal that is about a whole dialog in a callout: the
caution or danger wash, deep text, a 3px left bar in the strong tone and no other border, the subdued
card's padding and radius with the barred corners square, and one ⚠ or ✕ signpost, `aria-hidden`."

**The rule it would change: `SHAPE-02`.** It allows exactly two widths other than 1.5px and 1px (the
header's 2px identity rule, the spinner ring). The callout's 3px bar is a third, carried here with a
`conformance-ignore SHAPE-02` comment. The book could instead allow "a 3px accent bar, the selected
row's width, on one side only", or draw the bar as an inset shadow and add the callout's two tones to
`shadow` beside `selectedRowInset` (`SHAPE-03`).

## 2. A screen switcher: `.screen-nav`

**Would add** a component to § Navigation, and **touch** `ARCH-06` and `BTN-01`.

**What the book lacks.** `DARK-01` gives two navigation levels in the header: the primary class tabs
(`.cls-tab`) and the context pills (`.q-btn`). Planbook, and this app after it, need a third level that
lives on a light panel: which screen of the class you are on (Print cover sheets, File a scan,
Assignments, Roster). The book has no specimen for it, so each app would invent one, which is what
`ARCH-06` exists to stop.

**As kept here** (lifted from Planbook's `src/assignments.css`): a `#f0f2f5` trough, radius 9, padding
3px, gap 2px; each segment a borderless 12px/700 button in `#6b7a8d`, the active one white with
`#1a1a2e` text, `flex-wrap: wrap` so it wraps on a phone rather than scrolling out of sight; 44px on touch.
WO-1.18 removed the active segment's `0 1px 3px` shadow, a fifth shadow `SHAPE-03` forbids; the white on
the grey trough carries "you are here" without it.

**The rule it would add:** "Switch between the screens of one context with `.screen-nav` on the panel,
the white-on-trough inversion of `DARK-01` read the other way up." Its trough radius, 9, is off the
`SHAPE-01` ladder (it is the button's 7 plus the 3px padding, so the segment's corners sit concentric);
the book would either add 9 or move the trough to 10. And `BTN-01` ("`.class-action-btn` for every
ordinary button") would name `.screen-nav-btn` beside `.cls-tab` and `.q-btn` as a navigation control,
not an ordinary button, so the two rules do not appear to disagree.

## 3. `aria-current` on navigation, where `STATE-04` says `aria-pressed`

**Would change** `STATE-04` (and `A11Y-02`).

**What the book says.** `STATE-04`: keep `.active` in step with `aria-pressed`. `A11Y-02`: put
`aria-pressed` on toggles and pills.

**What this app does, and why** (`app/shell/shell.js`, the ARIA paragraph of its header comment, after
Planbook's `src/screen-nav.js`): the class tabs and the screen switcher mark the open one with
`aria-current`, not `aria-pressed` and not `role="tab"`. A tab or a screen is not a switch that is on or
off; pressing the open one does not turn it off. `aria-pressed` would announce "Roster, toggle button,
pressed", which describes a control that is not there. `role="tab"` is no better: each screen carries
its own copy of the switcher inside the panel a tab would claim to control, so a tablist would contain
itself. A group of buttons that says which one you are on (`aria-current="true"`) is the
truthful markup.

**The rule it would change:** "`.active` with `aria-pressed` on a toggle or pill; with `aria-current` on
a navigation control (a class tab, a context pill that picks a view, a screen switcher segment)."

## 4. Neither gear specimen draws a gear

**Would change** both gear specimens: the header specimen at `style-guide.html:787-789` and the on-dark
specimen at `style-guide.html:2137` (§ 7 Components). **Add** an icon rule beside `ICON-01`: one path
per meaning.

**What the book shows.** The header specimen's `.hdr-icon-btn` draws a circle with 8 straight spokes:
`M12 1v6m0 10v6M4.2 4.2l4.3 4.3m7 7l4.3 4.3M1 12h6m10 0h6M4.2 19.8l4.3-4.3m7-7l4.3-4.3`.
The on-dark specimen, the same `.hdr-icon-btn`, draws 4: `M12 1v6m0 10v6M1 12h6m10 0h6`. Neither has
teeth; the first reads as a sun, the second as a crosshair.

**What the suite ships.** Planbook's live settings button (`index.html:470-474`, at 127e962) and its
decided settings-hub mockup draw a toothed cog: the same circle of radius 3, with an outline path
starting `M19.4 15a1.65 1.65 0 0 0 .33 1.82`, at the same 16px, 24-unit viewBox and 2.2 stroke. Planbook's
older mockups still carry the 8-spoke path, copied from the book.

**What it cost.** This app copied the 4-spoke path (WO-1.3), then the 8-spoke one (WO-1.18), and the
owner caught on the iPad that neither looks like settings. It now draws Planbook's cog.

**The change it would make:** draw both specimens with Planbook's cog path, and add to § Icons: "Draw
one path per meaning, copied from the book's header specimen; settings is the toothed cog." If a spoked
glyph is wanted for something else, it gets its own name there.

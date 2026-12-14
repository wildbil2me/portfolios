/*
  The modal system: open, close, and the four keyboard and focus behaviours that make a `<div>` an
  actual dialog (MODAL-04, MODAL-05). Lifted from Planbook's src/modal.js (Apache 2.0, same owner).

  Markup contract: an overlay in index.html looks like this and nothing else (MODAL-03):

      <div class="modal-overlay hidden" id="settingsModal">
        <div class="modal-panel" role="dialog" aria-modal="true" aria-labelledby="settingsTitle">
          <div class="modal-header"><h2 id="settingsTitle">…</h2><button class="modal-close" data-modal-close …>✕</button></div>
          <div class="modal-body">…</div>
        </div>
      </div>

  Semantics live in the HTML; this module owns behaviour only:

    - opening moves focus into the panel,
    - Tab and Shift+Tab cycle inside the open panel and cannot leave it,
    - Escape closes it,
    - a click on the backdrop closes it,
    - closing returns focus to whatever opened it.

  WHAT WAS LEFT BEHIND. Planbook's file has since grown a close guard (its WO-3.50) and a close hook
  (its WO-1.72), each for one dialog of its own. Neither has a caller here, so neither is lifted; the
  day a dialog needs one, lift it with the comment that explains it.

  MODAL-06: never stack a second modal over the first. The stack below is kept from Planbook because
  it is how the focus return is remembered, not as permission to stack.

  Two divergences Planbook made from Roll Call!, both because of Safari, and both kept:

    - The opener is passed in rather than read from document.activeElement. Safari, desktop and
      iPadOS both, does not focus a <button> when you click it, so document.activeElement at open
      time is <body> and focus returns to nowhere. The caller says who opened it; activeElement is
      only the fallback.

    - Backdrop close needs the press AND the release on the backdrop: a text selection that starts
      inside the panel and finishes outside it is not a click on the backdrop.
*/

/* Open modals, innermost last. Each entry remembers what to give focus back to and the backdrop
   listeners to unbind on close. */
const stack = [];

function resolve(overlay) {
  return typeof overlay === 'string' ? document.getElementById(overlay) : overlay;
}

function panelOf(overlay) {
  return overlay.querySelector('[role="dialog"]') || overlay;
}

/* Tab order inside the panel. Zero-size elements are skipped: a hidden control is not a place Tab
   should stop, and `.hidden` children are common inside a dialog. */
function focusablesIn(el) {
  const selector = 'a[href], button:not([disabled]), input:not([disabled]), ' +
    'select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  return Array.from(el.querySelectorAll(selector)).filter(
    (node) => node.offsetWidth > 0 || node.offsetHeight > 0 || node === document.activeElement
  );
}

function top() {
  return stack.length ? stack[stack.length - 1] : null;
}

/* Is anything on top of the page right now. For a keyboard path that must not act behind a dialog. */
export function anyModalOpen() { return stack.length > 0; }

/* `opener` is the control that opened the modal, and closing gives focus back to it. Pass it
   whenever there is one: see the Safari note above. */
export function openModal(overlay, opener) {
  const el = resolve(overlay);
  if (!el || stack.some((entry) => entry.overlay === el)) return;

  const entry = {
    overlay: el,
    returnFocus: opener || document.activeElement,
    pressedBackdrop: false,
  };
  /* Backdrop listeners are bound to the overlay rather than to document, on purpose: iOS Safari
     only delivers synthesized click events on a non-interactive element when that element itself
     carries a listener. A document-level handler would work on the laptop and quietly do nothing
     on the iPad. */
  entry.onPress = (e) => { entry.pressedBackdrop = (e.target === el); };
  entry.onClick = (e) => {
    /* Both press and release must land on the backdrop. */
    if (e.target === el && entry.pressedBackdrop) closeModal(el);
    entry.pressedBackdrop = false;
  };
  el.addEventListener('mousedown', entry.onPress);
  el.addEventListener('touchstart', entry.onPress, { passive: true });
  el.addEventListener('click', entry.onClick);

  stack.push(entry);
  el.classList.remove('hidden');

  /* Focus the first control, or the panel itself if the dialog is all text. preventScroll keeps
     the page from lurching while the panel is still animating in. */
  const panel = panelOf(el);
  const focusable = focusablesIn(panel);
  if (focusable.length) {
    focusable[0].focus({ preventScroll: true });
  } else {
    panel.setAttribute('tabindex', '-1');
    panel.focus({ preventScroll: true });
  }
}

export function closeModal(overlay) {
  const el = resolve(overlay);
  if (!el) return;

  const index = stack.findIndex((entry) => entry.overlay === el);
  el.classList.add('hidden');
  if (index === -1) return;

  const [entry] = stack.splice(index, 1);
  el.removeEventListener('mousedown', entry.onPress);
  el.removeEventListener('touchstart', entry.onPress);
  el.removeEventListener('click', entry.onClick);

  /* The opener can be gone by now (a re-render). try/catch rather than a check, because a detached
     node still has .focus. document.body is excluded because focusing it is not a focus return. */
  const back = entry.returnFocus;
  if (back && back !== document.body && typeof back.focus === 'function') {
    try { back.focus({ preventScroll: true }); } catch (e) { /* opener is gone */ }
  }
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Tab' && e.key !== 'Escape') return;
  const entry = top();
  if (!entry) return;

  if (e.key === 'Escape') {
    e.preventDefault();
    closeModal(entry.overlay);
    return;
  }

  const panel = panelOf(entry.overlay);
  const focusable = focusablesIn(panel);
  if (!focusable.length) { e.preventDefault(); return; }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  } else if (!panel.contains(document.activeElement)) {
    /* Focus escaped: browser chrome, an extension, a stray script. Pull it back. */
    e.preventDefault();
    first.focus();
  }
});

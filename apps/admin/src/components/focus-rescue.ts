// admin-10 L3, L11, C25, D11 (WCAG 2.4.3 Focus Order): one rule for the whole admin, so keyboard and screen-reader users never lose their place
// when the control they used stops being there.
//
// - A button that is disabled while its request runs drops the focus to <body> (the browser's focus fix-up). When it is enabled again and nothing
//   else has taken the focus meanwhile (a refusal notice, a dialog, a step's heading), the focus goes back to it: the person is where they were.
// - A control that is removed by its own action (a save bar that hides once the form is clean, a card confirmed away, a deleted row, a dialog body
//   swapped for the next step) drops the focus too. The focus then goes to the nearest heading of what is still on screen around it: the dialog's
//   title, the list's or section's heading, else the page's h1. Script-only focus, as route changes already do with the h1.
// - admin-10 T5: a control removed from outside the reading area (a toast's Dismiss, or the toast timing out under the focus; anything outside
//   `#main`, the sign-in card's <main> and an open dialog) never sends the focus to the page's h1 and never scrolls the page: the focus goes back to
//   the last control the person used inside the reading area, with `preventScroll`, else it stays where the browser left it. A dismissed toast
//   low on a long page leaves the person where they were reading.
//
// Anything that places the focus itself (useRefusalFocus, useFocusOnChange, dialog-focus.ts, a step's heading) wins: the rescue acts only while the
// focus is on <body>. A focus the person moved away themselves (a click on empty space, another window) is never brought back.
//
// The decision is pure (duck-typed, tested in the Workers pool); `installFocusRescue` wires it to the document.

/** What the rescue needs of an element: whether it is still on the page and can take the focus. */
export type RescueNode = {
  readonly isConnected: boolean;
  readonly disabled?: boolean | undefined;
  readonly hidden?: boolean | "until-found" | undefined;
};

/** How the last focused control stands now that the focus is on <body>. */
export type LossKind = "none" | "wait" | "restore" | "fallback";

/**
 * - `none`: the focus is somewhere (not <body>), or nothing was focused, or the control is still usable and the person left it (nothing to do);
 * - `wait`: the control is still on the page but disabled or hidden (busy): wait until it can take the focus again;
 * - `restore`: it was lost while the control was busy and the control is usable again: focus it;
 * - `fallback`: the control is gone: focus the nearest heading around where it was.
 */
export function lossKind(s: { onBody: boolean; last: RescueNode | null; waiting: boolean }): LossKind {
  if (!s.onBody || !s.last) return "none";
  if (!s.last.isConnected) return "fallback";
  if (s.last.disabled === true || (s.last.hidden !== undefined && s.last.hidden !== false)) return "wait";
  return s.waiting ? "restore" : "none";
}

/** The first of `chain` (the lost control's ancestors, nearest first, as they were) still on the page, skipping the document's root and body. */
export function nearestLiving<T extends { readonly isConnected: boolean; readonly tagName?: string }>(
  chain: readonly T[],
): T | null {
  for (const el of chain) {
    const tag = el.tagName?.toUpperCase();
    if (tag === "BODY" || tag === "HTML") return null;
    if (el.isConnected) return el;
  }
  return null;
}

/** What the rescue needs of an ancestor to tell the reading area (the page's main landmark or an open dialog) from the toast stack or the rail. */
export type ZoneNode = {
  readonly id?: string | undefined;
  readonly tagName?: string | undefined;
  readonly open?: boolean | undefined;
};

/** Whether a control with these ancestors (nearest first) sits in the reading area: `#main`, a <main> (the sign-in card), or an open dialog. */
export function inReadingArea(chain: readonly ZoneNode[]): boolean {
  return chain.some((el) => {
    const tag = el.tagName?.toUpperCase();
    return el.id === "main" || tag === "MAIN" || (tag === "DIALOG" && el.open === true);
  });
}

/** Whether a remembered control can take the focus back: still on the page, enabled and shown. */
export function canTakeFocus(n: RescueNode | null): boolean {
  return !!n && n.isConnected && n.disabled !== true && (n.hidden === undefined || n.hidden === false);
}

/**
 * Where a lost control's focus goes, by where it sat (admin-10 T5):
 * - `heading`: it sat in the reading area: the nearest heading around it (the rule above), scrolled into view if needed;
 * - `return`: it sat outside (the toast stack, the rail): back to the last control used in the reading area, without scrolling;
 * - `stay`: it sat outside and that control can't take the focus: nothing moves (never the page's h1, never a scroll).
 */
export function fallbackPlan(s: {
  lostInReadingArea: boolean;
  lastInReadingArea: RescueNode | null;
}): "heading" | "return" | "stay" {
  if (s.lostInReadingArea) return "heading";
  return canTakeFocus(s.lastInReadingArea) ? "return" : "stay";
}

const HEADINGS = "h1, h2, h3, h4";

/** Where the focus goes once the control is gone: a heading in the nearest living ancestor (its dialog's title first), else the page's h1. */
function fallbackTarget(chain: readonly HTMLElement[]): HTMLElement | null {
  let from = nearestLiving(chain);
  while (from) {
    const dialog = from.closest("dialog[open]");
    if (dialog) return dialog.querySelector<HTMLElement>(":scope > .dialog__title, h2");
    const heading = from.matches(HEADINGS) ? from : from.querySelector<HTMLElement>(HEADINGS);
    if (heading && heading.getClientRects().length > 0) return heading;
    const up: HTMLElement | null = from.parentElement;
    from = up && up !== document.body ? up : null;
  }
  return document.querySelector<HTMLElement>("#main h1, main h1");
}

function nodeOf(el: HTMLElement | null): RescueNode | null {
  return el
    ? { isConnected: el.isConnected, disabled: (el as HTMLButtonElement).disabled, hidden: el.hidden }
    : null;
}

/** Wires the rule to the document once (main.tsx). Returns the clean-up (tests, hot reload). */
export function installFocusRescue(doc: Document = document): () => void {
  let last: HTMLElement | null = null;
  let chain: HTMLElement[] = [];
  // admin-10 T5: the last control focused in the reading area, where a control lost outside it (a toast's Dismiss) sends the focus back
  let lastInReadingArea: HTMLElement | null = null;
  // the control was seen busy (disabled or hidden) while the focus was on <body>: bring the focus back once it is usable
  let waiting = false;
  let queued = 0;

  const onFocusIn = (e: FocusEvent) => {
    const t = e.target;
    if (!(t instanceof HTMLElement) || t === doc.body) return;
    last = t;
    waiting = false;
    chain = [];
    for (let p = t.parentElement; p && p !== doc.body; p = p.parentElement) chain.push(p);
    if (inReadingArea(chain)) lastInReadingArea = t;
  };

  // The person moved the focus away themselves (a click on empty space): nothing to bring back later.
  const onFocusOut = (e: FocusEvent) => {
    if (e.relatedTarget) return;
    const was = e.target;
    setTimeout(() => {
      // a control in the reading area the person left for nowhere is not brought back by a toast either
      if (was === lastInReadingArea && canTakeFocus(nodeOf(lastInReadingArea))) lastInReadingArea = null;
      if (was !== last || !last) return;
      if (last.isConnected && !(last as HTMLButtonElement).disabled && !last.hidden) {
        last = null;
        chain = [];
      }
    }, 0);
  };

  const check = () => {
    queued = 0;
    const kind = lossKind({
      onBody: doc.activeElement === doc.body || doc.activeElement === null,
      last: nodeOf(last),
      waiting,
    });
    if (kind === "wait") waiting = true;
    else if (kind === "restore" && last) {
      waiting = false;
      last.focus({ preventScroll: true });
    } else if (kind === "fallback") {
      const plan = fallbackPlan({
        lostInReadingArea: inReadingArea(chain),
        lastInReadingArea: nodeOf(lastInReadingArea),
      });
      const target = plan === "heading" ? fallbackTarget(chain) : null;
      const back = plan === "return" ? lastInReadingArea : null;
      last = null;
      chain = [];
      waiting = false;
      if (back) {
        back.focus({ preventScroll: true });
        return;
      }
      if (!target) return;
      if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: "nearest" });
    }
  };

  // The browser's focus fix-up runs at its next rendering step, so look after the frame, not in the mutation's microtask.
  const schedule = () => {
    if (queued) return;
    queued = requestAnimationFrame(() => setTimeout(check, 0));
  };
  const watch = new MutationObserver(schedule);
  watch.observe(doc.body, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ["disabled", "hidden"],
  });
  doc.addEventListener("focusin", onFocusIn);
  doc.addEventListener("focusout", onFocusOut);
  return () => {
    watch.disconnect();
    doc.removeEventListener("focusin", onFocusIn);
    doc.removeEventListener("focusout", onFocusOut);
    if (queued) cancelAnimationFrame(queued);
  };
}

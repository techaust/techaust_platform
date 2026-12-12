// admin-10 L3, L11, C25, D11 (WCAG 2.4.3 Focus Order): one rule for the whole admin, so keyboard and screen-reader users never lose their place
// when the control they used stops being there.
//
// - A button that is disabled while its request runs drops the focus to <body> (the browser's focus fix-up). When it is enabled again and nothing
//   else has taken the focus meanwhile (a refusal notice, a dialog, a step's heading), the focus goes back to it: the person is where they were.
// - A control that is removed by its own action (a save bar that hides once the form is clean, a card confirmed away, a deleted row, a dialog body
//   swapped for the next step) drops the focus too. The focus then goes to the nearest heading of what is still on screen around it: the dialog's
//   title, the list's or section's heading, else the page's h1. Script-only focus, as route changes already do with the h1.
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

/** Wires the rule to the document once (main.tsx). Returns the clean-up (tests, hot reload). */
export function installFocusRescue(doc: Document = document): () => void {
  let last: HTMLElement | null = null;
  let chain: HTMLElement[] = [];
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
  };

  // The person moved the focus away themselves (a click on empty space): nothing to bring back later.
  const onFocusOut = (e: FocusEvent) => {
    if (e.relatedTarget) return;
    const was = e.target;
    setTimeout(() => {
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
      last: last
        ? {
            isConnected: last.isConnected,
            disabled: (last as HTMLButtonElement).disabled,
            hidden: last.hidden,
          }
        : null,
      waiting,
    });
    if (kind === "wait") waiting = true;
    else if (kind === "restore" && last) {
      waiting = false;
      last.focus({ preventScroll: true });
    } else if (kind === "fallback") {
      const target = fallbackTarget(chain);
      last = null;
      chain = [];
      waiting = false;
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

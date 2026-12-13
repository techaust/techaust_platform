// admin-10 L3, L11, C25, D11: the focus rescue's decision (components/focus-rescue.ts).
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  canTakeFocus,
  fallbackPlan,
  inReadingArea,
  installFocusRescue,
  lossKind,
  nearestLiving,
} from "./focus-rescue.ts";

const node = (
  o: Partial<{ isConnected: boolean; disabled: boolean; hidden: boolean; tagName: string }> = {},
) => ({
  isConnected: true,
  ...o,
});

describe("lossKind", () => {
  it("does nothing while the focus is somewhere", () => {
    expect(lossKind({ onBody: false, last: node({ isConnected: false }), waiting: false })).toBe("none");
  });
  it("does nothing when nothing was focused", () => {
    expect(lossKind({ onBody: true, last: null, waiting: true })).toBe("none");
  });
  it("waits while the control is busy (disabled or hidden)", () => {
    expect(lossKind({ onBody: true, last: node({ disabled: true }), waiting: false })).toBe("wait");
    expect(lossKind({ onBody: true, last: node({ hidden: true }), waiting: true })).toBe("wait");
  });
  it("gives the focus back once a busy control is usable again", () => {
    expect(lossKind({ onBody: true, last: node(), waiting: true })).toBe("restore");
  });
  it("never brings the focus back to a control the person left themselves", () => {
    expect(lossKind({ onBody: true, last: node(), waiting: false })).toBe("none");
  });
  it("falls back to a heading once the control is gone", () => {
    expect(lossKind({ onBody: true, last: node({ isConnected: false }), waiting: false })).toBe("fallback");
    expect(lossKind({ onBody: true, last: node({ isConnected: false }), waiting: true })).toBe("fallback");
  });
});

describe("nearestLiving", () => {
  it("takes the nearest ancestor still on the page", () => {
    const row = node({ isConnected: false, tagName: "LI" });
    const list = node({ tagName: "UL" });
    const section = node({ tagName: "SECTION" });
    expect(nearestLiving([row, list, section])).toBe(list);
  });
  it("never goes up to the body or the root", () => {
    expect(
      nearestLiving([node({ isConnected: false, tagName: "DIV" }), node({ tagName: "BODY" })]),
    ).toBeNull();
    expect(nearestLiving([node({ tagName: "html" })])).toBeNull();
    expect(nearestLiving([])).toBeNull();
  });
});

describe("inReadingArea (admin-10 T5)", () => {
  it("is the page's #main, the sign-in card's <main> or an open dialog", () => {
    expect(inReadingArea([{ tagName: "SECTION" }, { id: "main", tagName: "MAIN" }])).toBe(true);
    expect(inReadingArea([{ tagName: "main" }])).toBe(true);
    expect(inReadingArea([{ tagName: "FORM" }, { tagName: "DIALOG", open: true }])).toBe(true);
  });
  it("is not the toast stack, the rail or a closed dialog", () => {
    expect(inReadingArea([{ tagName: "DIV" }, { tagName: "DIV" }, { tagName: "DIV" }])).toBe(false);
    expect(inReadingArea([{ tagName: "NAV" }, { tagName: "ASIDE" }])).toBe(false);
    expect(inReadingArea([{ tagName: "DIALOG", open: false }])).toBe(false);
    expect(inReadingArea([])).toBe(false);
  });
});

describe("canTakeFocus and fallbackPlan (admin-10 T5)", () => {
  it("a control can take the focus back only while it is on the page, enabled and shown", () => {
    expect(canTakeFocus(node())).toBe(true);
    expect(canTakeFocus(node({ isConnected: false }))).toBe(false);
    expect(canTakeFocus(node({ disabled: true }))).toBe(false);
    expect(canTakeFocus(node({ hidden: true }))).toBe(false);
    expect(canTakeFocus(null)).toBe(false);
  });
  it("a control lost in the reading area keeps the heading rule", () => {
    expect(fallbackPlan({ lostInReadingArea: true, lastInReadingArea: node() })).toBe("heading");
    expect(fallbackPlan({ lostInReadingArea: true, lastInReadingArea: null })).toBe("heading");
  });
  it("a control lost outside it goes back to the last control used in it, else nothing moves", () => {
    expect(fallbackPlan({ lostInReadingArea: false, lastInReadingArea: node() })).toBe("return");
    expect(fallbackPlan({ lostInReadingArea: false, lastInReadingArea: node({ isConnected: false }) })).toBe(
      "stay",
    );
    expect(fallbackPlan({ lostInReadingArea: false, lastInReadingArea: node({ disabled: true }) })).toBe(
      "stay",
    );
    expect(fallbackPlan({ lostInReadingArea: false, lastInReadingArea: null })).toBe("stay");
  });
});

// The wiring on a stand-in document (the pool has no DOM): the shell's layout with a long page in #main and the toast stack beside it.
type Log = (string | boolean | undefined)[][];
class FakeEl {
  id = "";
  parentElement: FakeEl | null = null;
  children: FakeEl[] = [];
  disabled = false;
  hidden = false;
  open?: boolean;
  tabIndex = 0;
  constructor(
    readonly tagName: string,
    readonly name: string,
    readonly page: FakePage,
  ) {}
  get isConnected(): boolean {
    for (let p: FakeEl | null = this; p; p = p.parentElement) if (p === this.page.body) return true;
    return false;
  }
  add(...kids: FakeEl[]): this {
    for (const k of kids) {
      k.parentElement = this;
      this.children.push(k);
    }
    return this;
  }
  remove(): void {
    const p = this.parentElement;
    if (p) p.children = p.children.filter((k) => k !== this);
    this.parentElement = null;
  }
  focus(o?: { preventScroll?: boolean }): void {
    this.page.log.push(["focus", this.name, o?.preventScroll]);
    this.page.move(this);
  }
  scrollIntoView(): void {
    this.page.log.push(["scroll", this.name]);
  }
  closest(sel: string): FakeEl | null {
    if (sel !== "dialog[open]") throw new Error(`unexpected closest(${sel})`);
    for (let p: FakeEl | null = this; p; p = p.parentElement) if (p.tagName === "DIALOG" && p.open) return p;
    return null;
  }
  matches(sel: string): boolean {
    if (sel !== "h1, h2, h3, h4") throw new Error(`unexpected matches(${sel})`);
    return /^H[1-4]$/.test(this.tagName);
  }
  querySelector(sel: string): FakeEl | null {
    const want =
      sel === "#main h1, main h1"
        ? (e: FakeEl) => e.tagName === "H1" && !!e.parentElement?.closestMain()
        : (e: FakeEl) => e.matches(sel);
    for (const k of this.children) {
      if (want(k)) return k;
      const deep = k.querySelector(sel);
      if (deep) return deep;
    }
    return null;
  }
  closestMain(): boolean {
    for (let p: FakeEl | null = this; p; p = p.parentElement) if (p.id === "main") return true;
    return false;
  }
  getClientRects(): { length: number } {
    return { length: this.isConnected ? 1 : 0 };
  }
  hasAttribute(): boolean {
    return true;
  }
}

class FakePage {
  log: Log = [];
  readonly body: FakeEl;
  activeElement: FakeEl | null;
  private listeners = new Map<string, ((e: unknown) => void)[]>();
  private onMutation: () => void = () => {};
  readonly h1: FakeEl;
  readonly save: FakeEl;
  readonly toast: FakeEl;
  readonly dismiss: FakeEl;
  readonly rail: FakeEl;
  constructor() {
    this.body = new FakeEl("BODY", "body", this);
    this.activeElement = this.body;
    const main = new FakeEl("MAIN", "#main", this);
    main.id = "main";
    this.h1 = new FakeEl("H1", "h1", this);
    this.save = new FakeEl("BUTTON", "save", this);
    this.rail = new FakeEl("NAV", "rail", this);
    this.toast = new FakeEl("DIV", "toast", this);
    this.dismiss = new FakeEl("BUTTON", "dismiss", this);
    const form = new FakeEl("FORM", "form", this).add(this.save);
    const region = new FakeEl("DIV", ".toasts__region", this).add(this.toast.add(this.dismiss));
    const root = new FakeEl("DIV", "#root", this).add(
      this.rail,
      main.add(this.h1, form),
      new FakeEl("DIV", ".toasts", this).add(region),
    );
    this.body.add(root);
  }
  addEventListener(type: string, fn: (e: unknown) => void): void {
    this.listeners.set(type, [...(this.listeners.get(type) ?? []), fn]);
  }
  removeEventListener(): void {}
  fire(type: string, target: FakeEl, relatedTarget: FakeEl | null = null): void {
    for (const fn of this.listeners.get(type) ?? []) fn({ target, relatedTarget });
  }
  /** The browser moving the focus: focusout on the old control, focusin on the new one. */
  move(to: FakeEl | null): void {
    const from = this.activeElement;
    this.activeElement = to ?? this.body;
    if (from && from !== this.body) this.fire("focusout", from, to);
    if (to) this.fire("focusin", to, from === this.body ? null : from);
  }
  observer(cb: () => void) {
    this.onMutation = cb;
    return { observe() {}, disconnect() {} };
  }
  /** A control removed under the focus: the browser drops it to <body> without a focusout (Chromium), then the observer fires. */
  removeFocused(el: FakeEl): void {
    el.remove();
    if (this.activeElement === el || (this.activeElement && !this.activeElement.isConnected))
      this.activeElement = this.body;
    this.onMutation();
  }
}

async function settle(): Promise<void> {
  for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
}

function stage(): { page: FakePage; stop: () => void } {
  const page = new FakePage();
  vi.stubGlobal("HTMLElement", FakeEl);
  vi.stubGlobal("document", page);
  vi.stubGlobal("MutationObserver", function MutationObserver(cb: () => void) {
    return page.observer(cb);
  });
  vi.stubGlobal("requestAnimationFrame", (fn: () => void) => {
    queueMicrotask(fn);
    return 1;
  });
  vi.stubGlobal("cancelAnimationFrame", () => {});
  const stop = installFocusRescue(page as unknown as Document);
  return { page, stop };
}

describe("installFocusRescue on the toast stack (admin-10 T5)", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("keyboard: Tab from Save to the toast's Dismiss, Enter: the focus goes back to Save, no scroll, never the h1", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.dismiss.focus(); // Tab (relatedTarget: Save)
    page.log = [];
    page.removeFocused(page.toast); // Enter: the toast leaves
    await settle();
    expect(page.log).toEqual([["focus", "save", true]]);
    expect(page.activeElement).toBe(page.save);
    stop();
  });

  it("mouse (a browser that focuses a clicked button): the same, back to Save without scrolling", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.move(page.dismiss); // mousedown focuses Dismiss
    page.log = [];
    page.removeFocused(page.toast); // click
    await settle();
    expect(page.log).toEqual([["focus", "save", true]]);
    stop();
  });

  it("mouse (a browser that doesn't focus a clicked button): Save was left for nowhere, so nothing moves", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.move(null); // mousedown on the toast: the focus leaves Save for <body>
    await settle();
    page.log = [];
    page.removeFocused(page.toast);
    await settle();
    expect(page.log).toEqual([]);
    expect(page.activeElement).toBe(page.body);
    stop();
  });

  it("the toast times out under the focus: back to the last control in #main", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.dismiss.focus();
    page.log = [];
    page.removeFocused(page.toast);
    await settle();
    expect(page.log).toEqual([["focus", "save", true]]);
    stop();
  });

  it("the last control in #main is gone too: the focus stays, never the page's h1, no scroll", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.dismiss.focus();
    page.save.remove(); // e.g. the save bar hid while the toast had the focus
    page.log = [];
    page.removeFocused(page.toast);
    await settle();
    expect(page.log).toEqual([]);
    stop();
  });

  it("nothing in #main was used yet (a toast reached from the rail): the focus stays", async () => {
    const { page, stop } = stage();
    page.rail.focus();
    page.dismiss.focus();
    page.log = [];
    page.removeFocused(page.toast);
    await settle();
    expect(page.log).toEqual([]);
    stop();
  });

  it("a control removed inside #main still goes to the nearest heading, scrolled into view (the earlier rule)", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.log = [];
    page.removeFocused(page.save);
    await settle();
    expect(page.log).toEqual([
      ["focus", "h1", true],
      ["scroll", "h1"],
    ]);
    stop();
  });

  it("a busy Save (disabled while its request runs) still gets the focus back once enabled", async () => {
    const { page, stop } = stage();
    page.save.focus();
    page.save.disabled = true;
    page.move(null); // the browser's fix-up: Save is disabled, the focus drops to <body>
    page.log = [];
    (page as unknown as { onMutation: () => void }).onMutation();
    await settle();
    page.save.disabled = false;
    (page as unknown as { onMutation: () => void }).onMutation();
    await settle();
    expect(page.log).toEqual([["focus", "save", true]]);
    stop();
  });
});

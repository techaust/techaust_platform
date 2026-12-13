// admin-10 d1 (analyst's check of b3, items 1 and 9): a lazily loaded part that fails to load shows the app's own "didn't load" words and Reload in its
// own box, and the screen around it stays; the loading rows are announced.
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import mainSrc from "../main.tsx?raw";
import { LazyBoundary, LazyFailed, LoadingRows, PART_FAILED, partShape } from "./lazy.tsx";

describe("LazyPart", () => {
  it("uses the words of the app's own failed screen, no new copy", () => {
    expect(mainSrc).toContain(`<p>${PART_FAILED}</p>`);
  });

  it("a part that failed to load shows the line and Reload, and the screen's heading around it stays", () => {
    expect(LazyBoundary.getDerivedStateFromError()).toEqual({ failed: true });
    const b = new LazyBoundary({ children: createElement("span", null, "part") });
    b.state = { ...b.state, failed: true };
    const html = renderToStaticMarkup(
      createElement(Fragment, null, createElement("h1", null, "Invoice TH/INV/2627/0001"), b.render()),
    );
    expect(html).toContain("<h1>Invoice TH/INV/2627/0001</h1>");
    expect(html).toContain('role="alert"');
    expect(html).toContain(PART_FAILED);
    expect(html).toContain(">Reload</button>");
    expect(renderToStaticMarkup(createElement(LazyFailed))).toBe(
      html.replace("<h1>Invoice TH/INV/2627/0001</h1>", ""),
    );
  });

  it("R6: a failure belongs to its part: another part (the next tab) tries again; the same part stays failed", () => {
    const Statement = () => null;
    const Activity = () => null;
    const failed = { failed: true, shape: partShape(createElement(Statement)) };
    expect(
      LazyBoundary.getDerivedStateFromProps({ children: null, watch: createElement(Statement) }, failed),
    ).toBeNull();
    expect(
      LazyBoundary.getDerivedStateFromProps({ children: null, watch: createElement(Activity) }, failed),
    ).toEqual({
      failed: false,
      shape: partShape(createElement(Activity)),
    });
    // a tab chosen by a condition: an empty slot and the element's key count as the part's shape
    expect(partShape([false, createElement(Activity, { key: "a" })])).toEqual([null, null, Activity, "a"]);
    // with no `watch`, the children are the part
    const plain = new LazyBoundary({ children: createElement(Statement) });
    expect(plain.state).toEqual({ failed: false, shape: partShape(createElement(Statement)) });
  });

  it("a part that loaded renders as itself", () => {
    const b = new LazyBoundary({ children: createElement("span", null, "part") });
    expect(renderToStaticMarkup(createElement(Fragment, null, b.render()))).toBe("<span>part</span>");
  });

  it("the loading rows say Loading… to screen readers", () => {
    const html = renderToStaticMarkup(createElement(LoadingRows, { n: 2 }));
    expect(html).toContain('<p class="visually-hidden" role="status">Loading…</p>');
    expect(html).toContain('aria-hidden="true"');
  });
});

// P-F1 review R2-1: the screens' stylesheet gate always reads its load promise and never draws a screen unstyled: a loaded one draws the screen, a
// pending or failed one never does (a server render shows the boundary's fallback for both; in the browser a failed load is thrown to the route's
// error element, checked live in the final review) [NFR-3].
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { tracked, WithPortalStyles } from "./portal-styles.tsx";

const screen = createElement("p", null, "the screen");
const html = (load: () => Promise<void>) =>
  renderToStaticMarkup(createElement(WithPortalStyles, { load, children: screen }));
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("WithPortalStyles [R2-1, NFR-3]", () => {
  it("a loaded stylesheet draws the screen at once (the settled promise is read without suspending)", async () => {
    const p = tracked(Promise.resolve());
    await settle();
    expect(p.status).toBe("fulfilled");
    expect(html(() => p)).toContain("the screen");
  });

  it("a stylesheet still loading draws the loading card, never the screen", () => {
    const p = tracked(new Promise<void>(() => {}));
    const out = html(() => p);
    expect(out).not.toContain("the screen");
  });

  it("a stylesheet that failed to load is marked rejected with its reason and never draws the screen", async () => {
    const failure = new Error("Unable to preload CSS");
    const p = tracked(Promise.reject(failure));
    await settle();
    expect(p.status).toBe("rejected");
    expect(p.reason).toBe(failure);
    expect(html(() => p)).not.toContain("the screen");
  });
});

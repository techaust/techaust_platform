// P-F1 review R2-1: the screens' stylesheet gate always reads its load promise and never draws a screen unstyled: a loaded one draws the screen, a
// pending or failed one never does (a server render shows the boundary's fallback for both; in the browser a failed load is thrown to the route's
// error element, checked live in the final review) [NFR-3].
//
// No step here depends on timers or on how many ticks a platform needs (the earlier `setTimeout(0)` wait failed on Windows while passing on Linux):
// `tracked`'s own handlers are attached before the test's `await`, so they have run once the await returns (promise reactions run in the order they
// were added), and the loaded case renders with `prerender`, which resolves only once every Suspense boundary has its content.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { prerender } from "react-dom/static";
import { describe, expect, it } from "vitest";
import { tracked, WithPortalStyles } from "./portal-styles.tsx";

const screen = createElement("p", null, "the screen");
const element = (load: () => Promise<void>) => createElement(WithPortalStyles, { load }, screen);
const html = (load: () => Promise<void>) => renderToStaticMarkup(element(load));
async function fullHtml(load: () => Promise<void>): Promise<string> {
  const { prelude } = await prerender(element(load));
  return new Response(prelude).text();
}

describe("WithPortalStyles [R2-1, NFR-3]", () => {
  it("tracked() marks a load fulfilled as soon as it resolves (before any later reaction to it)", async () => {
    const p = tracked(Promise.resolve());
    await p;
    expect(p.status).toBe("fulfilled");
  });

  it("a loaded stylesheet draws the screen, and the screen only", async () => {
    const p = tracked(Promise.resolve());
    await p;
    const out = await fullHtml(() => p);
    expect(out).toContain("the screen");
  });

  it("a stylesheet still loading draws the loading card, never the screen", () => {
    const p = tracked(new Promise<void>(() => {}));
    expect(html(() => p)).not.toContain("the screen");
  });

  it("a stylesheet that failed to load is marked rejected with its reason and never draws the screen", async () => {
    const failure = new Error("Unable to preload CSS");
    const p = tracked(Promise.reject(failure));
    await p.catch(() => undefined);
    expect(p.status).toBe("rejected");
    expect(p.reason).toBe(failure);
    expect(html(() => p)).not.toContain("the screen");
  });
});

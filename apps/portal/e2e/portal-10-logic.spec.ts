// portal-10 stage 2, item 18: the logic the unit tests can't reach, in the browser, on the labelled sample API (`?sample=on`; nothing saved or sent).
//   - P-C1: a slow answer for one invoice never replaces a newer one, and a pay return never shows on another document;
//   - P-C15: Escape doesn't close Pay, "I've paid" or New request while their request is out;
//   - Q1 A (08-C RA-10): `/i#t=…` sends no `/api/v1/t/document` before "Open document" (07-ZX X23) and one after;
//   - P-C3: a failed later page shows the status line on Invoices and Proposals;
//   - P-V17 (ADM-PROP-07): with `ta.return-to` set, the sign-in callback lands there.
// The sample API answers inside the page (it replaces `window.fetch`), so `page.route` never sees /api/v1. An init script wraps whatever `window.fetch`
// becomes: every /api/v1 call is recorded, and a test can hold, delay or rewrite one answer (`window.__p10.rules`).
import { expect, type Page, test } from "@playwright/test";

const TOKEN = `I${"a".repeat(42)}`;
const SERVER = "Something went wrong on our side. Try again in a moment.";

type Call = { url: string; method: string; body: string };
type Rule = {
  test: (url: string, method: string) => boolean;
  respond: (inner: () => Promise<Response>, url: string) => Promise<Response>;
  once?: boolean;
};
type P10 = { calls: Call[]; rules: Rule[]; release?: () => void };

/** Installed before the app runs: records /api/v1 calls and applies the test's rules, around the sample API (or the real fetch). */
async function instrument(page: Page) {
  await page.addInitScript(() => {
    const original = window.fetch.bind(window);
    let current: typeof window.fetch = original;
    const state = { calls: [] as Call[], rules: [] as Rule[] };
    (window as unknown as { __p10: unknown }).__p10 = state;
    const wrapped = async (input: RequestInfo | URL, init?: RequestInit) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const u = new URL(raw, location.href);
      // only the API goes through the sample (which calls the real fetch for everything else): no loop
      if (!u.pathname.startsWith("/api/v1/")) return original(input, init);
      const at = u.pathname + u.search;
      const method = init?.method ?? "GET";
      state.calls.push({ url: at, method, body: typeof init?.body === "string" ? init.body : "" });
      const rule = state.rules.find((r) => r.test(at, method));
      if (!rule) return current(input, init);
      if (rule.once) state.rules.splice(state.rules.indexOf(rule), 1);
      return rule.respond(() => current(input, init), at);
    };
    Object.defineProperty(window, "fetch", {
      configurable: true,
      get: () => wrapped,
      set: (f: typeof window.fetch) => {
        current = f;
      },
    });
  });
}

const callsTo = (page: Page, part: string) =>
  page.evaluate(
    (p) => (window as unknown as { __p10: P10 }).__p10.calls.filter((c) => c.url.includes(p)).length,
    part,
  );

/** Holds the next answer to `method prefix…` until the returned release runs (the dialog's request is "out"). */
async function hold(page: Page, method: string, prefix: string) {
  await page.evaluate(
    ([m, p]) => {
      const s = (window as unknown as { __p10: P10 }).__p10;
      let open: () => void = () => undefined;
      const gate = new Promise<void>((r) => {
        open = r;
      });
      s.release = open;
      s.rules.push({
        test: (u, mm) => mm === m && u.startsWith(p),
        respond: async (inner) => {
          await gate;
          return inner();
        },
        once: true,
      });
    },
    [method, prefix] as const,
  );
  return () => page.evaluate(() => (window as unknown as { __p10: P10 }).__p10.release?.());
}

test.describe("P-C1: each invoice page is its own", () => {
  test("a slow answer for the invoice left behind never replaces the one now shown", async ({ page }) => {
    await instrument(page);
    await page.goto("/invoices/dn-due?sample=on");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toContainText("TH/DN/2627/0001");
    // the debit note's invoice answers slowly
    await page.evaluate(() => {
      (window as unknown as { __p10: P10 }).__p10.rules.push({
        test: (u, m) => m === "GET" && u.startsWith("/api/v1/invoices/inv-overdue"),
        respond: async (inner) => {
          await new Promise((r) => setTimeout(r, 2500));
          return inner();
        },
        once: true,
      });
    });
    await page.getByRole("link", { name: /Against invoice/ }).click();
    await expect(page).toHaveURL(/\/invoices\/inv-overdue/);
    // back to the debit note before the slow answer lands
    await page.goBack();
    await expect(page).toHaveURL(/\/invoices\/dn-due/);
    await expect(h1).toContainText("TH/DN/2627/0001");
    // the slow answer for the invoice has landed by now: the debit note stays
    await page.waitForTimeout(3000);
    await expect(h1).toContainText("TH/DN/2627/0001");
    await expect(h1).not.toContainText("TH/INV/2627/0004");
  });

  test("a pay return shows on its own document only", async ({ page }) => {
    // the sample API is switched on first: main.tsx strips a return's query (sample=on with it) before the app reads it
    await page.goto("/?sample=on");
    await expect(page.locator("main h1")).toBeVisible();
    await page.goto("/invoices/dn-due?pay=return");
    await expect(page.locator('.pay-status[data-phase="checking"]')).toBeVisible();
    await page.getByRole("link", { name: /Against invoice/ }).click();
    await expect(page).toHaveURL(/\/invoices\/inv-overdue/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("TH/INV/2627/0004");
    await expect(page.locator('.pay-status[data-phase="checking"]')).toHaveCount(0);
  });
});

test.describe("P-C15: Escape waits while a dialog's request is out", () => {
  test("Pay", async ({ page }) => {
    await instrument(page);
    await page.goto("/invoices/pp-usd?sample=on");
    await page.getByRole("button", { name: "Pay by card" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const release = await hold(page, "POST", "/api/v1/invoices/pp-usd/pay");
    await dialog.getByRole("button", { name: "Continue to Stripe" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await release();
    // the answer arrived (the sample's 07-ZN line 13): the request is no longer out, and Escape closes the dialog again
    await expect(dialog.getByRole("button", { name: "Continue to Stripe" })).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("I've paid", async ({ page }) => {
    await instrument(page);
    await page.goto("/invoices/inv-due?sample=on");
    await page.getByRole("button", { name: "I've paid" }).click();
    const dialog = page.getByRole("dialog", { name: "Tell us about your payment" });
    await dialog.getByRole("textbox", { name: "Amount paid" }).fill("1,000");
    await dialog.locator(".datefield__input").fill("03/11/2026");
    await dialog
      .getByRole("textbox", { name: "Transaction reference (UTR or similar)" })
      .fill("UTR0000000009");
    const release = await hold(page, "POST", "/api/v1/invoices/inv-due/paid-notice");
    await dialog.getByRole("button", { name: "Send" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await release();
  });

  test("New request", async ({ page }) => {
    await instrument(page);
    await page.goto("/profile?sample=on");
    await page.getByRole("button", { name: "New request" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Get a copy of my personal data" }).check();
    const release = await hold(page, "POST", "/api/v1/requests");
    await dialog.getByRole("button", { name: "Send" }).click();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await release();
  });
});

test("Q1 A: the emailed link sends nothing before Open document, and one read after", async ({ page }) => {
  await instrument(page);
  await page.goto(`/i?sample=on#t=${TOKEN}`);
  const open = page.getByRole("button", { name: "Open document" });
  await expect(open).toBeVisible();
  await expect(
    page.getByText(
      "Your document from TecHaust Technologies is ready. Press the button to see it on this device.",
    ),
  ).toBeVisible();
  // the token left the address at once, and nothing was asked of the server
  expect(page.url()).not.toContain(TOKEN);
  await page.waitForTimeout(500);
  expect(await callsTo(page, "/api/v1/t/document")).toBe(0);
  await open.click();
  await expect(page.getByRole("button", { name: "Bank transfer" })).toBeVisible();
  // read after the press (the dev server's StrictMode runs the load effect twice, so the count is 1 in a build and 2 here)
  expect(await callsTo(page, "/api/v1/t/document")).toBeGreaterThan(0);
  // a reload in the same tab opens it directly (the press is kept for the tab)
  await page.reload();
  await expect(page.getByRole("button", { name: "Bank transfer" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open document" })).toHaveCount(0);
});

/** The first page of a list answers with a next cursor; the later page (`after=`) fails with a 500. */
async function failLaterPage(page: Page, list: "invoices" | "offers", cursor: string) {
  await page.addInitScript(
    ([l, next]) => {
      (window as unknown as { __p10: P10 }).__p10.rules.push({
        test: (u, m) => m === "GET" && (u === `/api/v1/${l}` || u.startsWith(`/api/v1/${l}?`)),
        respond: async (inner, url) => {
          if (new URL(url, location.href).searchParams.has("after"))
            return new Response("{}", { status: 500 });
          const j = (await (await inner()).json()) as Record<string, unknown>;
          return new Response(JSON.stringify({ ...j, next }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        },
      });
    },
    [list, cursor] as const,
  );
}

test.describe("P-C3: a failed later page says so", () => {
  test("Invoices", async ({ page }) => {
    await instrument(page);
    await failLaterPage(page, "invoices", "2026-11-01:inv-zzz");
    await page.goto("/invoices?sample=on");
    await page.getByRole("button", { name: "Show more" }).click();
    await expect(page.getByRole("status").filter({ hasText: SERVER })).toBeVisible();
  });

  test("Proposals and estimates", async ({ page }) => {
    await instrument(page);
    await failLaterPage(page, "offers", "1:sample-zzz");
    await page.goto("/proposals?sample=on");
    await page.getByRole("button", { name: "Show more" }).click();
    await expect(page.getByRole("status").filter({ hasText: SERVER })).toBeVisible();
  });
});

test("P-V17: the callback lands on the page the link was asked for from", async ({ page }) => {
  await instrument(page);
  await page.addInitScript(() => {
    if (location.pathname === "/auth/callback")
      localStorage.setItem("ta.return-to", JSON.stringify({ p: "/invoices", at: Date.now() }));
    (window as unknown as { __p10: P10 }).__p10.rules.push({
      test: (u, m) => m === "POST" && u === "/api/v1/auth/magic/verify",
      respond: async () =>
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
    });
  });
  await page.goto(`/auth/callback?sample=on#t=${"c".repeat(43)}`);
  await page.getByRole("button", { name: "Continue to the portal" }).click();
  await expect(page).toHaveURL(/\/invoices$/);
  // read once: it is gone
  expect(await page.evaluate(() => localStorage.getItem("ta.return-to"))).toBeNull();
});

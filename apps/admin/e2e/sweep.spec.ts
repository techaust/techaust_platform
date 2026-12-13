// The admin sweep (FX-3, audit A3 1 and 2; ADM-G-03, NFR-1): every route, signed in as an Owner, at 375, 768, 1024 and 1440 px (admin-10 d1 added
// the phone and the laptop), and for reflow at 320 px (WCAG 1.4.10) and 1280 to 1920 px.
//   - Every screen names itself in the browser's tab: "{screen} · TecHaust Admin", never the bare default (admin-10 L1, WCAG 2.4.2).
//   - A row's own link is a 44 px target where the audit found one short (admin-10 L6, D24, L20).
//   - Long data (admin-10 d2, review 1 R1–R3; with E2E_SAMPLE=1): a 100-character email address, a 58-character bank reference and crore amounts hold at
//     320 px with no sideways scroll, and the dashboard's Invoiced tile keeps its figures inside its border.
//   - The page never scrolls sideways: `scrollWidth` ≤ `clientWidth` on the document (a wide table scrolls inside its own box).
//   - axe finds no moderate, serious or critical violation (WCAG 2.2 AA), in the light and the dark theme. This includes
//     `scrollable-region-focusable`: a box that scrolls sideways is a keyboard stop (components/scroll-region.ts).
//   - A box that does scroll sideways takes focus from the keyboard and moves with the arrow keys.
// The record pages are found from the lists (the first client, project, lead, care plan, document, invoice, catalogue item and
// template the local database holds); a list that is empty in this database is checked as its empty state. A lead, a client and a
// template must be found (global-setup adds a sample lead when there is none), and the keyboard test must meet a scroll box.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

const FAILING = new Set(["moderate", "serious", "critical"]);
const WIDTHS = [375, 768, 1024, 1440] as const;
/** The row links the audit measured under 44 px (admin-10 L6, D24) and the send panel's section names (L20): each a full target now. */
const ROW_LINKS = ".ml-to, .dp-row-open, .fin-list__main, a.rf-date, a.blockers__place";
const THEMES = ["light", "dark"] as const;

const LISTS = [
  "/",
  "/leads",
  "/leads/new",
  "/clients",
  "/clients/new",
  "/projects",
  "/projects/new",
  "/care-plans",
  "/care-plans/new",
  "/time",
  "/proposals",
  "/estimates",
  "/invoices",
  // admin-10 d2 (review 1 R2): the payment lists, where a long bank reference or gateway id must wrap at 320 px rather than run into the amount
  "/payments",
  "/payments?tab=all",
  // M6.5: the Refunds tab and reconciliation (their empty states on a fresh database)
  "/payments?tab=refunds",
  "/reconciliation",
  "/reconciliation?tab=unmatched&list=manual",
  "/approvals",
  "/catalogue",
  "/catalogue?tab=templates",
  "/catalogue?tab=publish",
  "/catalogue/new",
  // M7.3: the management reports
  "/reports/revenue",
  "/reports/ageing",
  "/reports/pipeline",
  "/reports/care-hours",
  "/reports/gst",
  "/reports/sales-register",
  "/reports/edf",
  "/reports/realisation",
  "/reports/payments",
  "/reports/refunds",
  "/audit",
  // admin-10 d2 (review 1 R1): the email log, where a 100-character address must wrap inside its 44 px link
  "/emails",
  "/account",
  "/settings",
  "/settings/users",
  "/settings/company",
  "/settings/bank",
  "/settings/tax",
  "/settings/numbering",
  "/settings/payment-terms",
  "/settings/gateways",
  "/settings/email",
  "/settings/terms",
  "/settings/retention",
  "/settings/flags",
];

/** The record pages the sweep must reach in any prepared database (the seed's templates, the sample clients, global-setup's lead). */
const REQUIRED = ["lead", "client", "template"] as const;

/**
 * The first record of each list, by its API's own first page (no `limit`: the lists take only their default page size, and any other
 * value is a 400, which once left every record page out of the sweep: FX-3 review 3). A list that answers anything but 200 fails here.
 */
async function records(page: Page): Promise<Record<string, string>> {
  const first = async (kind: string, path: string, key: string, to: (id: string) => string) => {
    const res = await page.request.get(`/api/v1${path}`);
    expect(res.status(), `GET /api/v1${path}`).toBe(200);
    const body = (await res.json()) as Record<string, { id: string }[] | undefined>;
    expect(Array.isArray(body[key]), `GET /api/v1${path} has "${key}"`).toBe(true);
    const id = body[key]?.[0]?.id;
    return [kind, id ? to(encodeURIComponent(id)) : null] as const;
  };
  const found = await Promise.all([
    first("lead", "/leads", "leads", (id) => `/leads/${id}`),
    first("client", "/clients", "clients", (id) => `/clients/${id}`),
    first("project", "/projects", "projects", (id) => `/projects/${id}`),
    first("care plan", "/care-plans", "carePlans", (id) => `/care-plans/${id}`),
    first("document", "/documents", "documents", (id) => `/documents/${id}`),
    first("catalogue item", "/catalogue", "items", (id) => `/catalogue/${id}`),
    first("template", "/templates", "templates", (id) => `/catalogue/templates/${id}`),
    // admin-10 d2 (R2): a payment's record (with E2E_SAMPLE, the crore invoice's part payment under its 58-character reference)
    first("payment", "/payments", "payments", (id) => `/payments/${id}`),
  ]);
  // Every invoice of the first page (up to 8): a tax invoice, a void one, an export, a credit note and a draft debit note each draw their own
  // panels, and a landmark or target fault on one type alone was missed when only the newest was swept (final sweep A4).
  const inv = await page.request.get("/api/v1/invoices");
  expect(inv.status(), "GET /api/v1/invoices").toBe(200);
  const { invoices = [] } = (await inv.json()) as { invoices?: { id: string }[] };
  const invoicePages = invoices
    .slice(0, 8)
    .map((v, i) => [`invoice ${i + 1}`, `/invoices/${encodeURIComponent(v.id)}`] as const);
  return Object.fromEntries([
    ...found.filter((f): f is readonly [string, string] => f[1] !== null),
    ...invoicePages,
  ]);
}

/** Waits until the route has drawn its content: no skeleton and nothing busy (the lists load after the shell). */
async function settled(page: Page) {
  await page.waitForLoadState("networkidle");
  // admin-10 d1: a sweep this fast meets the per-session limit (240 a minute); a read answered 429 is retried after its Retry-After with the skeleton
  // kept (M7.5 L32, by design), so the wait covers one limiter window
  await expect(page.locator(".skeleton, [aria-busy='true']")).toHaveCount(0, { timeout: 75_000 });
  await page.evaluate(() => document.fonts.ready);
}

test.describe("admin sweep", () => {
  // Each test visits every route (about 65), with axe on each, and meets the per-session limit (admin-10 d1): minutes, not seconds.
  test.describe.configure({ timeout: 30 * 60_000 });
  let routes: string[] = [];
  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage();
    await page.goto("/");
    const found = await records(page);
    for (const kind of REQUIRED) expect(found[kind], `the sweep finds a ${kind} to visit`).toBeTruthy();
    console.log(
      `record pages swept: ${Object.entries(found)
        .map(([k, p]) => `${k} ${p}`)
        .join(", ")}`,
    );
    routes = [...LISTS, ...Object.values(found)];
    await page.close();
  });

  for (const width of WIDTHS) {
    for (const theme of THEMES) {
      test(`every route at ${width} px, ${theme}: no sideways page scroll and no axe violations`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height: 900 });
        // The in-app theme (stored on this device) against the opposite OS theme: the app's choice must win.
        await page.addInitScript((t) => localStorage.setItem("ta-admin-theme", t), theme);
        await page.emulateMedia({
          colorScheme: theme === "light" ? "dark" : "light",
          reducedMotion: "reduce",
        });
        const problems: string[] = [];
        for (const route of routes) {
          await page.goto(route);
          await settled(page);
          expect(await page.locator("html").getAttribute("data-theme"), route).toBe(theme);
          const sideways = await page.evaluate(() => {
            const d = document.documentElement;
            return { scroll: d.scrollWidth, client: d.clientWidth };
          });
          if (sideways.scroll > sideways.client)
            problems.push(`${route}: the page scrolls sideways (${sideways.scroll} > ${sideways.client})`);
          const title = await page.title();
          if (!/^.+ · TecHaust Admin$/.test(title)) problems.push(`${route}: the tab's title is "${title}"`);
          const short = await page.evaluate((sel) => {
            const out: string[] = [];
            for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
              const r = el.getBoundingClientRect();
              if (r.width > 0 && r.height < 44) out.push(`${el.className} ${Math.round(r.height)} px`);
            }
            return out;
          }, ROW_LINKS);
          for (const s of short) problems.push(`${route}: a row link under 44 px: ${s}`);
          const results = await new AxeBuilder({ page })
            .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
            .analyze();
          for (const v of results.violations.filter((x) => FAILING.has(x.impact ?? "")))
            problems.push(
              `${route}: ${v.id} (${v.impact}) ${v.nodes
                .slice(0, 3)
                .map((n) => n.target.join(" "))
                .join(" | ")}`,
            );
        }
        expect(problems, problems.join("\n")).toEqual([]);
      });
    }
  }

  // The other widths of the audit's set (the smallest phone, WCAG 1.4.10's 320 px; a laptop; wide screens): no sideways page scroll, in the light theme. One test per width (M7.3 D2):
  // together they visit every route three times, and on a loaded machine that once outran one test's 15 minutes (M7.3 D1's run; about 4 minutes in all here).
  for (const width of [320, 1280, 1600, 1920] as const) {
    test(`every route at ${width} px: no sideways page scroll`, async ({ page }) => {
      const problems: string[] = [];
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(route);
        await settled(page);
        const d = await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.clientWidth,
        ]);
        if ((d[0] ?? 0) > (d[1] ?? 0)) problems.push(`${route} at ${width}: ${d[0]} > ${d[1]}`);
      }
      expect(problems, problems.join("\n")).toEqual([]);
    });
  }

  // admin-10 d2 (review 1 R1–R3, R13): the screens that hold long data, at the phone widths, as they are and with WCAG 1.4.12's text spacing: no sideways page
  // scroll, and nothing drawn past its card's or tile's border (the dashboard's crore figures crossed the Invoiced tile's border without scrolling the page).
  // final-sweep-10 W-6: and at 1280 px, where text spacing made an invoice's payments table 975 px in a 950 px panel; a table that scrolls in its own box
  // ([data-scrolls]) is that box's to show, so only what is drawn outside such a box counts.
  test("long data at 320, 375 and 1280 px, with and without text spacing: no sideways scroll, nothing past its card", async ({
    page,
  }) => {
    const SPACING =
      "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";
    const long = [
      "/",
      "/payments",
      "/payments?tab=all",
      "/emails",
      ...routes.filter((r) => /^\/(payments|invoices|documents)\//.test(r)),
    ];
    const problems: string[] = [];
    for (const width of [320, 375, 1280] as const) {
      await page.setViewportSize({ width, height: 900 });
      for (const spaced of [false, true]) {
        for (const route of long) {
          await page.goto(route);
          await settled(page);
          if (spaced) await page.addStyleTag({ content: SPACING });
          const at = `${route} at ${width}${spaced ? " with text spacing" : ""}`;
          const d = await page.evaluate(() => [
            document.documentElement.scrollWidth,
            document.documentElement.clientWidth,
          ]);
          if ((d[0] ?? 0) > (d[1] ?? 0))
            problems.push(`${at}: the page scrolls sideways (${d[0]} > ${d[1]})`);
          const past = await page.evaluate(() => {
            const out: string[] = [];
            for (const box of Array.from(
              document.querySelectorAll<HTMLElement>(".fin-tile, .dcard, .lead-panel"),
            )) {
              const edge = box.getBoundingClientRect().right;
              for (const el of Array.from(
                box.querySelectorAll<HTMLElement>(".fin-money__value, .docno, .ml-to"),
              )) {
                const r = el.getBoundingClientRect();
                if (el.closest("[data-scrolls]")) continue;
                if (r.width > 0 && r.right > edge + 0.5)
                  out.push(
                    `"${(el.textContent ?? "").slice(0, 40)}" ends ${Math.round(r.right - edge)} px past its box`,
                  );
              }
            }
            return out;
          });
          for (const p of past) problems.push(`${at}: ${p}`);
        }
      }
    }
    expect(problems, problems.join("\n")).toEqual([]);
  });

  test("a table wider than its box is a keyboard stop that the arrow keys scroll", async ({ page }) => {
    // Every route at 768, and Settings › Numbering at 1024, where its table sits beside the settings menu and is known to scroll in its
    // own box: the test must meet at least one such box, so it can't pass on none (FX-3 review 3).
    const visits = [
      ...routes.map((route) => ({ route, width: 768 })),
      { route: "/settings/numbering", width: 1024 },
    ];
    let met = 0;
    for (const { route, width } of visits) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(route);
      await settled(page);
      const at = `${route} at ${width}`;
      const regions = page.locator("[data-scrolls]");
      const n = await regions.count();
      for (let i = 0; i < n; i++) {
        const r = regions.nth(i);
        if (!(await r.isVisible())) continue;
        met++;
        await expect(r, at).toHaveAttribute("tabindex", "0");
        await expect(r, at).toHaveAttribute("role", "region");
        expect(await r.getAttribute("aria-label"), at).toBeTruthy();
        await r.focus();
        const before = await r.evaluate((el) => el.scrollLeft);
        await page.keyboard.press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        await expect.poll(() => r.evaluate((el) => el.scrollLeft), { message: at }).toBeGreaterThan(before);
      }
    }
    console.log(`scroll boxes met by the keyboard: ${met}`);
    expect(met, "the keyboard test meets at least one box that scrolls sideways").toBeGreaterThan(0);
  });
});

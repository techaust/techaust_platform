// The M7.1 signed-in portal (POR-04, POR-07 to POR-11; run file I "E2E"), on the labelled sample API (`?sample=on`: sample data only, nothing saved or
// sent; preview/sample-m71.ts), so no sign-in or database is needed: home → a project → a download (one no longer shared) → the profile (save, a stale save)
// → a request (C21, C22, C24) → receipts → an invoice's "I've paid"; a contact without finance sees no money; every screen passes axe (WCAG 2.2 AA) at 390
// and 1280 px in the light and the dark theme, with no sideways scroll. The real-stack payment (finance `GATEWAY_TRANSPORT=stub` and
// scripts/pay-simulate.mjs) is not in this file: see the run file's designer report.
import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, test } from "@playwright/test";

// 07-ZP is owner-approved (2026-11-05): the lines show unmarked
const P = "";

async function axe(page: Page) {
  const r = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("#sample-label")
    .analyze();
  return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`);
}

const noSideways = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("home shows the money, the projects and what is shared", async ({ page }) => {
  await page.goto("/?sample=on");
  await expect(page.getByRole("heading", { level: 1, name: "Kestrel Distributors (sample)" })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${P}Invoices to pay` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${P}Recent receipts` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${P}Your projects` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${P}Shared with you` })).toBeVisible();
  // a "View and pay" link per invoice to pay, each named by its number (07-ZX X1)
  await expect(page.getByRole("link", { name: "View and pay TH/INV/2627/0007" })).toBeVisible();
  // Receipts is in the navigation for a finance contact
  await expect(
    page.getByRole("navigation", { name: "Portal sections" }).getByRole("link", { name: `${P}Receipts` }),
  ).toBeVisible();
});

test("a contact without finance sees no money anywhere", async ({ page }) => {
  await page.goto("/?sample=nofinance");
  await expect(page.getByRole("heading", { name: `${P}Your projects` })).toBeVisible();
  await expect(page.getByRole("heading", { name: `${P}Invoices to pay` })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: `${P}Recent receipts` })).toHaveCount(0);
  const nav = page.getByRole("navigation", { name: "Portal sections" });
  await expect(nav.getByRole("link", { name: "Invoices" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: `${P}Receipts` })).toHaveCount(0);
  await page.goto("/projects/prj-web?sample=nofinance");
  await expect(page.getByRole("heading", { level: 1, name: "Website rebuild (sample)" })).toBeVisible();
  await expect(page.getByText("₹50,000.00")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /View invoice/ })).toHaveCount(0);
  await page.goto("/receipts?sample=nofinance");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("home's read failed: the page's title, the reason and a way to reload", async ({ page }) => {
  await page.goto("/?sample=fail");
  await expect(page.getByRole("heading", { level: 1, name: "Kestrel Distributors (sample)" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
});

test("a project: milestones in order, notes, files, and a file no longer shared", async ({ page }) => {
  await page.goto("/?sample=on");
  await page.getByRole("link", { name: "Website rebuild (sample)" }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Website rebuild (sample)" })).toBeVisible();
  const track = page.locator(".m71-track > li");
  await expect(track).toHaveCount(4);
  await expect(track.first()).toContainText("Discovery and site plan");
  await expect(page.getByRole("link", { name: `${P}View invoice TH/INV/2627/0002` })).toBeVisible();
  // the note's Markdown: its heading is a heading under the Notes h2 (h3), never an h1 or h2
  await expect(page.getByRole("heading", { level: 3, name: "Week 6 update" })).toBeVisible();
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: `${P}Download Sitemap v2 (sample).pdf` })
    .first()
    .click();
  expect((await download).suggestedFilename()).toBe("Sitemap v2 (sample).pdf");
  await page
    .getByRole("button", { name: `${P}Download Old brief (sample, no longer shared).pdf` })
    .first()
    .click();
  await expect(
    page.getByText(`${P}This file is no longer shared. Ask us if you still need it.`).first(),
  ).toBeVisible();
});

test("another client's project is the plain Page not found", async ({ page }) => {
  await page.goto("/projects/another-client?sample=on");
  await expect(page.getByRole("heading", { level: 1, name: "Page not found" })).toBeVisible();
});

test("profile: save, a stale save, and a new request", async ({ page }) => {
  await page.goto("/profile?sample=on");
  const name = page.getByRole("textbox", { name: `${P}Name` });
  await expect(name).toHaveValue("Asha Iyer (sample)");
  // the email is shown, never a field
  await expect(page.getByRole("textbox", { name: `${P}Email` })).toHaveCount(0);
  await name.fill("Asha R. Iyer (sample)");
  await page.getByRole("button", { name: `${P}Save` }).click();
  await expect(page.getByRole("status").filter({ hasText: `${P}Saved.` })).toBeVisible();
  await name.fill("stale (sample)");
  await page.getByRole("button", { name: `${P}Save` }).click();
  await expect(
    page.getByText(`${P}Your details changed in another window. Reload to see them.`),
  ).toBeVisible();

  // a new request: the kind is required, the erasure line shows for an erasure, the details for a correction
  await page.getByRole("button", { name: `${P}New request` }).click();
  const dialog = page.getByRole("dialog", { name: `${P}New request` });
  await dialog.getByRole("radio", { name: `${P}Erase my personal data` }).check();
  await expect(
    dialog.getByText(
      `${P}Some records, such as invoices, must be kept by law even after an erasure request.`,
    ),
  ).toBeVisible();
  await dialog.getByRole("radio", { name: `${P}Correct my personal data` }).check();
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(dialog.locator(".field-error")).toBeVisible();
  await dialog
    .getByRole("textbox", { name: `${P}Details` })
    .fill("My phone number on your records is old (sample).");
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  // 07-ZX X7: the notice names the reply date the server gave the request
  await expect(
    page.getByText(/^Request sent\. We'll reply by email by \d{2} [A-Z][a-z]{2} \d{4}\.$/),
  ).toBeVisible();
  await expect(page.locator(".m71-req").first()).toContainText(`${P}Correct my personal data`);

  // M7.4 (E): an open request says the day we reply by (07-ZR C1, "[Placeholder]" until the owner approves it)
  await expect(page.locator(".m71-req").first().locator(".m71-req__reply")).toContainText(
    /^(\[Placeholder\] )?We'll reply by email by \d{2} [A-Z][a-z]{2} \d{4}\.$/,
  );

  // M7.4 (E, L9): the two new kinds are offered (07-ZR C5 and C6)
  await page.getByRole("button", { name: `${P}New request` }).click();
  await expect(dialog.getByRole("radio", { name: /Withdraw my consent$/ })).toBeVisible();
  await expect(dialog.getByRole("radio", { name: /Nominate someone to act for me$/ })).toBeVisible();
  await dialog.getByRole("radio", { name: /Nominate someone to act for me$/ }).check();
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(page.locator(".m71-req").first()).toContainText("Nominate someone to act for me");
  // M74_SHOTS=<dir>: the requests with their reply dates, at 1280 and 390 px, for the designer's visual check
  const shots = process.env.M74_SHOTS;
  if (shots) {
    for (const [w, theme] of [
      [1280, "light"],
      [390, "light"],
      [390, "dark"],
    ] as const) {
      await page.setViewportSize({ width: w, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await page.locator(".m71-requests").screenshot({ path: `${shots}/portal-requests-${w}-${theme}.png` });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.emulateMedia({ colorScheme: "light" });
  }

  // a second open request of a kind is refused by its code (C24)
  await page.getByRole("button", { name: `${P}New request` }).click();
  await dialog.getByRole("radio", { name: `${P}Add, remove or change a person's access` }).check();
  await dialog.getByRole("textbox", { name: `${P}Details` }).fill("Remove Zara (sample).");
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(
    dialog.getByText(`${P}You already have an open request of this kind. We'll answer it first.`),
  ).toBeVisible();
});

test("receipts and credit notes, with the receipt that lists more invoices than it names", async ({
  page,
}) => {
  await page.goto("/receipts?sample=on");
  await expect(page.getByRole("heading", { level: 1, name: `${P}Receipts` })).toBeVisible();
  await expect(page.getByText(`${P}and 2 more`).first()).toBeVisible();
  // a credit note's invoice is a link to its page
  await expect(page.getByRole("link", { name: "TH/INV/2627/0002" }).first()).toBeVisible();
});

test("I've paid: the form's checks, a refusal by its code, then the thanks", async ({ page }) => {
  await page.goto("/invoices/inv-due?sample=on");
  await page.getByRole("button", { name: `${P}Bank transfer` }).click();
  await expect(page.getByRole("heading", { name: "How to pay" })).toBeFocused();
  await page.getByRole("button", { name: `${P}I've paid` }).click();
  const dialog = page.getByRole("dialog", { name: `${P}Tell us about your payment` });
  await expect(dialog.getByText(`${P}Never type card or bank account numbers here.`)).toBeVisible();
  // no card or bank-account field anywhere (ADM-PAY-12)
  await expect(
    dialog.locator("input[autocomplete^='cc-'], input[name*='card' i], input[name*='account' i]"),
  ).toHaveCount(0);
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(dialog.locator(".field-error")).toHaveCount(3);
  await dialog.getByRole("textbox", { name: `${P}Amount paid` }).fill("99,99,999");
  await dialog.locator(".datefield__input").fill("03/11/2026");
  await dialog
    .getByRole("textbox", { name: `${P}Transaction reference (UTR or similar)` })
    .fill("UTR0000000001");
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(dialog.getByText(`${P}That's more than the balance due (₹23,600.00).`)).toBeVisible();
  await dialog.getByRole("textbox", { name: `${P}Amount paid` }).fill("23,600");
  await dialog.getByRole("textbox", { name: `${P}Transaction reference (UTR or similar)` }).fill("DUP-1");
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(dialog.getByText(`${P}We already have a notice with this reference.`)).toBeVisible();
  await dialog
    .getByRole("textbox", { name: `${P}Transaction reference (UTR or similar)` })
    .fill("UTR0000000001");
  await dialog.getByRole("button", { name: `${P}Send` }).click();
  await expect(dialog).toBeHidden();
  await expect(
    page.getByText(
      `${P}Thanks. We'll check our bank and confirm the payment. Until then the balance stays as it is.`,
    ),
  ).toBeVisible();
});

test("a withdrawn payment request offers no way to pay at all", async ({ page }) => {
  await page.goto("/invoices/pro-withdrawn?sample=on");
  await expect(page.getByRole("button", { name: `${P}Bank transfer` })).toHaveCount(0);
  await expect(page.getByRole("button", { name: `${P}I've paid` })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "How to pay" })).toHaveCount(0);
});

const SCREENS = [
  "/?sample=on",
  "/?sample=empty",
  "/?sample=nofinance",
  "/projects?sample=on",
  "/projects?sample=empty",
  "/projects/prj-web?sample=on",
  "/projects/prj-care?sample=on",
  "/receipts?sample=on",
  "/receipts?sample=empty",
  "/profile?sample=on",
  "/invoices/inv-due?sample=on",
];
for (const scheme of ["light", "dark"] as const)
  for (const width of [390, 1280] as const)
    test(`every M7.1 screen passes axe at ${width} px in the ${scheme} theme, with no sideways scroll`, async ({
      page,
    }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      for (const path of SCREENS) {
        await page.goto(path);
        await expect(page.locator("main h1")).toBeVisible();
        await page.waitForLoadState("networkidle");
        expect(await axe(page), path).toEqual([]);
        expect(await noSideways(page), path).toBe(true);
      }
      // the two dialogs, open
      await page.goto("/profile?sample=on");
      await page.getByRole("button", { name: `${P}New request` }).click();
      // the dialog fades in (app.css dialog-in): axe reads its colours once the fade has finished
      await page.getByRole("dialog").evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
      expect(await axe(page), "new request").toEqual([]);
      await page.goto("/invoices/inv-due?sample=on");
      await page.getByRole("button", { name: `${P}I've paid` }).click();
      await page.getByRole("dialog").evaluate((d) => Promise.all(d.getAnimations().map((a) => a.finished)));
      expect(await axe(page), "I've paid").toEqual([]);
    });

// portal-10 P-V2 (WCAG 1.4.10, 1.4.12): at 320 px, and with wider text spacing at 375 and 768 px, no fact of an offer card or the offer's paper runs into
// its neighbour or past its box, and nothing scrolls sideways.
const TEXT_SPACING =
  "*{line-height:1.5!important;letter-spacing:0.12em!important;word-spacing:0.16em!important}p{margin-bottom:2em!important}";

async function factsClash(page: Page, selector: string) {
  return page.evaluate((sel) => {
    const out: string[] = [];
    for (const grid of document.querySelectorAll(sel)) {
      const box = grid.getBoundingClientRect();
      const cells = [...grid.querySelectorAll(":scope > div")].map((d) => d.getBoundingClientRect());
      cells.forEach((a, i) => {
        if (a.right > box.right + 1 || a.left < box.left - 1) out.push(`${sel} cell ${i} past its box`);
        cells.slice(i + 1).forEach((b, j) => {
          const overlap =
            a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          if (overlap) out.push(`${sel} cells ${i} and ${i + j + 1} overlap`);
        });
      });
      for (const dd of grid.querySelectorAll("dd"))
        if (dd.scrollWidth > dd.clientWidth + 1) out.push(`${sel} dd overflows`);
    }
    return out;
  }, selector);
}

for (const [width, spacing] of [
  [320, false],
  [375, true],
  [768, true],
] as const)
  test(`offer facts never collide at ${width} px${spacing ? " with wider text spacing" : ""} [P-V2]`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ["/?sample=on", "/proposals?sample=on", "/proposals/sample-sent?sample=on"]) {
      await page.goto(path);
      await expect(page.locator("main h1")).toBeVisible();
      await page.waitForLoadState("networkidle");
      if (spacing) await page.addStyleTag({ content: TEXT_SPACING });
      expect(await factsClash(page, ".dcard__facts"), path).toEqual([]);
      expect(await factsClash(page, ".cover__facts"), path).toEqual([]);
      expect(await noSideways(page), path).toBe(true);
    }
  });

test("every list and document screen fits 320 px with no sideways scroll [P-V2]", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of [
    "/?sample=on",
    "/proposals?sample=on",
    "/proposals/sample-long?sample=on",
    "/invoices?sample=on",
    "/invoices/exp-usd?sample=on",
    "/invoices/inv-long?sample=on",
    "/receipts?sample=on",
    "/projects?sample=on",
    "/profile?sample=on",
  ]) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await noSideways(page), path).toBe(true);
  }
});

// admin-10 b3 (NFR-3: the first visit's JavaScript at most 250 KB gzipped): the parts a screen loads only when shown stay behind `lazyNamed`. A static
// import of one of them would put its code (and everything it imports) back into the screen's first load, so this test fails on it.
import { describe, expect, it } from "vitest";
import documentScreen from "../routes/documents/document.tsx?raw";
import invoiceRead from "../routes/invoices/read.tsx?raw";
import typesParts from "../routes/invoices/types-parts.tsx?raw";
import paymentsScreen from "../routes/payments.tsx?raw";
import projectScreen from "../routes/projects/project.tsx?raw";
import settingsScreen from "../routes/settings.tsx?raw";

const staticFrom = (src: string, mod: string) =>
  new RegExp(`^import [^;]*from "${mod.replace(/[.]/g, "\\.")}";`, "m").test(src);
const lazyFrom = (src: string, mod: string) => src.includes(`import("${mod}")`);

const CASES: [string, string, string[]][] = [
  ["documents/document", documentScreen, ["./editor.tsx", "./read.tsx"]],
  ["invoices/read", invoiceRead, ["../payments/panel.tsx", "./proforma-parts.tsx", "./note-dialog.tsx"]],
  ["projects/project", projectScreen, ["./deed.tsx", "./files.tsx", "./milestones.tsx", "./notes.tsx"]],
  [
    "payments",
    paymentsScreen,
    [
      "./payments/panel.tsx",
      "./payments/credit-held-tab.tsx",
      "./payments/notices-tab.tsx",
      "./payments/receipt-send.tsx",
      "./payments/record-dialog.tsx",
      "./payments/refund-dialog.tsx",
      "./payments/refunds-tab.tsx",
      "./payments/review-tab.tsx",
    ],
  ],
  [
    "settings",
    settingsScreen,
    [
      "bank",
      "company",
      "email",
      "flags",
      "gateways",
      "numbering",
      "payment-terms",
      "retention",
      "tax",
      "terms",
    ].map((g) => `./settings/${g}.tsx`),
  ],
];

describe("lazy boundaries (NFR-3)", () => {
  for (const [name, src, mods] of CASES)
    it(`${name} loads its rarely shown parts on demand`, () => {
      for (const mod of mods) {
        expect(staticFrom(src, mod), `${name} imports ${mod} statically`).toBe(false);
        expect(lazyFrom(src, mod), `${name} loads ${mod} lazily`).toBe(true);
      }
    });

  it("the invoice types' shared parts no longer hold the editor's or the proforma's", () => {
    expect(typesParts).not.toMatch(
      /export function (ExportPanel|FxPanel|FxDialog|ProformaPanel|ProformaPayments|AdvanceDialog)\b/,
    );
    expect(typesParts).not.toContain('"../payments/panel.tsx"');
  });
});

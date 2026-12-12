// admin-10 (project-10 stream A), fix step b1, the screens' Tier B logic [ADM-G-03]: the lead note posts once (C19), the time CSV saves through the shared
// save (C21), one money formatter name (C24). The screens' wiring read as text; the shared helpers are tested where they live.
import { describe, expect, it } from "vitest";
import leadSource from "../routes/leads/lead.tsx?raw";
import timeExportSource from "../routes/time/export.tsx?raw";
import { moneyText } from "./format.ts";

const sources = import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("C19: a lead note is posted once", () => {
  it("a press while one runs is ignored; the button is busy; a failure keeps the text and says why under the box", () => {
    expect(leadSource).toMatch(/if \(notePosting\.current\) return;\s*notePosting\.current = true;/);
    expect(leadSource).toContain("disabled={!note.trim() || noteBusy}");
    expect(leadSource).toContain('<FormField id="lead-note" label="Add a note" error={noteError}>');
  });
});

describe("C21: the time CSV saves through saveFile", () => {
  it("no own link that lets go of the address in the same tick", () => {
    expect(timeExportSource).toContain("saveFile(csvBlob(timeCsv(all))");
    expect(timeExportSource).not.toContain("URL.revokeObjectURL");
  });
});

describe("C24: one money formatter", () => {
  it("formats minor units in their currency", () => {
    expect(moneyText(12_345_600, "INR")).toBe("₹1,23,456.00");
    expect(moneyText(123_400, "USD")).toBe("$1,234.00");
  });

  it("only lib/format.ts builds the amount from formatMoney(money(…)); the old names are gone", () => {
    const builders = Object.entries(sources)
      .filter(([, text]) => /=>\s*formatMoney\(money\([a-z]+, [a-z]+\)\)/i.test(text))
      .map(([path]) => path);
    expect(builders).toEqual(["./format.ts"]);
    for (const [path, text] of Object.entries(sources)) {
      expect(text, path).not.toMatch(/\bamountText\b/);
      expect(text, path).not.toMatch(/export const amount = /);
    }
  });
});

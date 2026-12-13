// admin-10 C1 (07-ZW S8): a unit or currency shown as a symbol is said in words by screen readers, on every field that shows one.
import { describe, expect, it } from "vitest";
import { currencyWords, describedWith, unitWords } from "./form.tsx";

const sources = import.meta.glob("../routes/**/*.tsx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("units and currencies in words", () => {
  it("says the symbols in the approved words", () => {
    expect(unitWords("%")).toBe("per cent");
    expect(unitWords("days")).toBe("days");
    expect(unitWords("months")).toBe("months");
    expect(currencyWords("₹")).toBe("rupees");
    expect(currencyWords("$")).toBe("US dollars");
    expect(currencyWords("x")).toBe("");
  });

  it("joins only the descriptions there are", () => {
    expect(describedWith("a-hint", null, undefined, false, "a-cur")).toBe("a-hint a-cur");
    expect(describedWith(null, undefined)).toBeUndefined();
  });

  it("every money field draws its currency through CurrencyMark (never a bare hidden symbol)", () => {
    const bare: string[] = [];
    for (const [file, src] of Object.entries(sources)) {
      for (const m of src.matchAll(/className="money-in[^"]*">\s*<span aria-hidden="true">/g))
        bare.push(`${file}@${m.index}`);
    }
    expect(bare).toEqual([]);
    expect(Object.values(sources).filter((s) => s.includes('className="money-in')).length).toBeGreaterThan(
      10,
    );
  });
});

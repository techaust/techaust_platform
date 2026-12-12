// Quantities as typed and shown (milli-units, no floats): their own tiny module, so a screen that shows a line's quantity doesn't load the catalogue's
// words, zod and the core catalogue with them (admin-10 b3; lib/catalogue.ts re-exports them).

/** "1", "2.5", "0.125" → 1000, 2500, 125 milli-units; null unless more than 0 with at most 3 decimals. No floats. */
export function qtyToMilli(input: string): number | null {
  const m = /^(\d{1,7})(?:\.(\d{1,3}))?$/.exec(input.trim());
  if (!m) return null;
  const milli = Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0"));
  return milli > 0 ? milli : null;
}

/** 1000 → "1", 2500 → "2.5". */
export function milliToQty(milli: number): string {
  const whole = Math.trunc(milli / 1000);
  const frac = String(milli % 1000)
    .padStart(3, "0")
    .replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : String(whole);
}

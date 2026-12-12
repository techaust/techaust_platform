// Country names and the country picker's options: their own tiny module (admin-10 b3). Core's `countryName` sits in `@techaust/core/form-labels`, whose
// module also loads the shared form schemas (classic zod) into the same chunk, so every screen that named a country loaded zod. The same ICU rule here,
// pinned to core's by a test over every code; the codes are core's own list.
import { COUNTRY_CODES } from "@techaust/core";

let regionNames: Intl.DisplayNames | undefined; // built on first use and kept (constructing one is not free)
/** A country's English name from its ISO 3166-1 code (ICU data), "and" never "&"; the code itself when unknown (core `countryName`). */
export function countryName(code: string): string {
  regionNames ??= new Intl.DisplayNames("en-IN", { type: "region", fallback: "none" });
  let name: string | undefined;
  try {
    name = regionNames.of(code);
  } catch {
    name = undefined;
  }
  return name ? name.replace(/\s*&\s*/g, " and ") : code;
}

/** Every assigned ISO country, India first, then by English name (ICU data, as the API checks them). */
let countries: { value: string; label: string }[] | undefined;
export function countryOptions(): { value: string; label: string }[] {
  if (countries) return countries;
  const all = COUNTRY_CODES.map((code) => ({ value: code, label: countryName(code) }));
  all.sort((a, b) => (a.value === "IN" ? -1 : b.value === "IN" ? 1 : a.label.localeCompare(b.label)));
  countries = all;
  return all;
}

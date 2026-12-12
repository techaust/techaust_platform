// admin-10 b3 (NFR-3): the small modules split out so a screen doesn't load a big one for a few words stay identical to the rules they copy: the stages to
// core's LEAD_STAGES, the country names to core's `countryName` for every code. Their source modules re-export them unchanged.
import { COUNTRY_CODES } from "@techaust/core";
import { countryName as coreCountryName } from "@techaust/core/form-labels";
import { LEAD_STAGES } from "@techaust/core/lead-lifecycle";
import { describe, expect, it } from "vitest";
import * as catalogue from "./catalogue.ts";
import { countryName, countryOptions } from "./countries.ts";
import { STAGES } from "./lead-stages.ts";
import * as leads from "./leads.ts";
import { milliToQty, qtyToMilli } from "./qty.ts";

describe("split modules equal their sources", () => {
  it("the stages are core's, in core's order", () => {
    expect(STAGES).toEqual(LEAD_STAGES);
    expect(leads.STAGES).toBe(STAGES);
  });

  it("every country's name is core's", () => {
    for (const code of COUNTRY_CODES) expect(countryName(code), code).toBe(coreCountryName(code));
    expect(countryName("XX")).toBe(coreCountryName("XX"));
    expect(countryOptions()[0]?.value).toBe("IN");
    expect(leads.countryOptions).toBe(countryOptions);
  });

  it("the quantity helpers are the catalogue's", () => {
    expect(catalogue.milliToQty).toBe(milliToQty);
    expect(catalogue.qtyToMilli).toBe(qtyToMilli);
    expect(qtyToMilli("2.5")).toBe(2500);
    expect(milliToQty(2500)).toBe("2.5");
  });
});

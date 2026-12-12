import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { financialYear } from "../src/dates.ts";
import { gstinCheckChar } from "../src/gstin.ts";
import { formatDocumentNumber, MAX_NUMBER_LENGTH, maxNumber } from "../src/numbering.ts";
import { GATEWAY_MIN_MINOR } from "../src/online-pay.ts";
import {
  BRAND_LOGOS,
  CARD_FLOOR_ABOVE_MAXIMUM,
  CARD_MAXIMUM_BELOW_MINIMUM,
  floorRetention,
  numberingClashMessage,
  panOf,
  RETENTION_FLOORS,
  resolveSetting,
  SETTINGS_DEFAULTS,
  SETTINGS_SCHEMAS,
  type SeededSettingKey,
} from "../src/schemas/settings.ts";
import {
  isSealedUdyam,
  isUdyam,
  isUdyamNumber,
  normaliseUdyamNumber,
  SEALED_UDYAM_MAX,
  UDYAM_CATEGORIES,
  UDYAM_NUMBER_ERROR,
  UDYAM_NUMBER_RE,
  udyamPrintedOn,
} from "../src/udyam.ts";

describe("settings defaults (docs/08 §7.1, researched in 08-C)", () => {
  it.each(Object.keys(SETTINGS_SCHEMAS) as SeededSettingKey[])("%s validates against its schema", (key) => {
    expect(SETTINGS_SCHEMAS[key].parse(SETTINGS_DEFAULTS[key])).toEqual(SETTINGS_DEFAULTS[key]);
  });

  it("matches the researched defaults", () => {
    const { tax, payment_terms, retention, company, flags } = SETTINGS_DEFAULTS;
    expect(tax.defaultRateBp).toBe(1_800);
    expect(tax.exportMode).toBe("lut");
    expect(tax.eInvoicing).toBe(false);
    expect(payment_terms.dueDays).toBe(7);
    expect(payment_terms.proposalValidityDays).toBe(15);
    expect(payment_terms.buildSchedule.map((s) => s.pctBp)).toEqual([4_000, 3_000, 3_000]);
    expect(retention).toEqual({
      leadsMonths: 12,
      emailLogMonths: 13,
      securityLogMonths: 13,
      financialYears: 10,
      // M7.4 (A.8; L14; owner 2026-10-07)
      requestsMonths: 36,
      consentProofMonths: 36,
    });
    expect(RETENTION_FLOORS.requestsMonths).toBe(12);
    expect(RETENTION_FLOORS.consentProofMonths).toBe(12);
    expect(SETTINGS_SCHEMAS.retention.safeParse({ ...retention, requestsMonths: 11 }).success).toBe(false);
    expect(SETTINGS_SCHEMAS.retention.safeParse({ ...retention, consentProofMonths: 11 }).success).toBe(
      false,
    );
    expect(flags.dpdpReadinessPage).toBe(false);
    // Nothing identifying is committed to the public repository.
    expect([company.legalName, company.gstin, company.address, company.documentsPhone]).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it("every default numbering format fits GST's 16 characters", () => {
    for (const f of Object.values(SETTINGS_DEFAULTS.numbering)) {
      expect(formatDocumentNumber(f, financialYear(2026), maxNumber(f)).length).toBeLessThanOrEqual(
        MAX_NUMBER_LENGTH,
      );
    }
  });

  it("a stored numbering row that breaks LD18's first-character rule still reads; saving it is refused (review 4)", () => {
    const stored = { ...SETTINGS_DEFAULTS.numbering, invoice: { template: "{N}/{FY}", padding: 4 } };
    expect(resolveSetting("numbering", stored).invoice).toEqual({ template: "{N}/{FY}", padding: 4 });
    expect(SETTINGS_SCHEMAS.numbering.safeParse(stored).success).toBe(false);
    // what was never valid still fails to read (a corrupted row is a 500, not a silent default)
    const corrupt = {
      ...SETTINGS_DEFAULTS.numbering,
      invoice: { template: "TH/INVOICE/{FY}/{N}", padding: 4 },
    };
    expect(() => resolveSetting("numbering", corrupt)).toThrow();
  });

  it("refuses a save where two series could print the same number, on both series' fields (A0 2, 08-C RA-09)", () => {
    const clash = {
      ...SETTINGS_DEFAULTS.numbering,
      proforma: { template: "TH/INV/{FY}/{N}", padding: 4 },
    };
    const r = SETTINGS_SCHEMAS.numbering.safeParse(clash);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => [i.path, i.message])).toEqual([
      [["invoice"], numberingClashMessage("proforma")],
      [["proforma"], numberingClashMessage("invoice")],
    ]);
    expect(numberingClashMessage("proforma")).toBe(
      "Numbers in this series could be the same as in the Proforma invoice series. Give each series its own letters.",
    );
    // Reading a stored row is not refused (the rule applies to a save).
    expect(resolveSetting("numbering", clash).proforma).toEqual(clash.proforma);
  });

  it("rejects unsafe changes", () => {
    const bad = { ...SETTINGS_DEFAULTS.numbering, invoice: { template: "TH/INVOICE/{FY}/{N}", padding: 4 } };
    expect(SETTINGS_SCHEMAS.numbering.safeParse(bad).success).toBe(false);
    const { invoice: _, ...missing } = SETTINGS_DEFAULTS.numbering;
    expect(SETTINGS_SCHEMAS.numbering.safeParse(missing).success).toBe(false);
    const schedule = { ...SETTINGS_DEFAULTS.payment_terms, buildSchedule: [{ label: "All", pctBp: 9_000 }] };
    expect(SETTINGS_SCHEMAS.payment_terms.safeParse(schedule).success).toBe(false);
    // A last step of 0 % (the tax engine refuses it; M4.2 re-check).
    const zeroLast = {
      ...SETTINGS_DEFAULTS.payment_terms,
      buildSchedule: [
        { label: "Start", pctBp: 10_000 },
        { label: "End", pctBp: 0 },
      ],
    };
    expect(SETTINGS_SCHEMAS.payment_terms.safeParse(zeroLast).success).toBe(false);
    expect(
      SETTINGS_SCHEMAS.retention.safeParse({ ...SETTINGS_DEFAULTS.retention, leadsMonths: 6 }).success,
    ).toBe(false);
    expect(
      SETTINGS_SCHEMAS.retention.safeParse({ ...SETTINGS_DEFAULTS.retention, financialYears: 7 }).success,
    ).toBe(false);
  });

  it("M6.3 review finding 2 [ADM-SET-06]: the card floor can't be above the card maximum on a save; a stored row older than the rule still reads", () => {
    const base = SETTINGS_DEFAULTS.payment_terms;
    expect(base.onlineMinPartialUsdMinor).toBeLessThanOrEqual(base.overseasOnlineMaxUsdMinor);
    expect(SETTINGS_SCHEMAS.payment_terms.safeParse(base).success).toBe(true);
    // Equal is allowed (one card payment of exactly that amount).
    expect(
      SETTINGS_SCHEMAS.payment_terms.safeParse({
        ...base,
        onlineMinPartialUsdMinor: 5_000,
        overseasOnlineMaxUsdMinor: 5_000,
      }).success,
    ).toBe(true);
    const above = { ...base, onlineMinPartialUsdMinor: 10_000, overseasOnlineMaxUsdMinor: 5_000 };
    const parsed = SETTINGS_SCHEMAS.payment_terms.safeParse(above);
    expect(parsed.success).toBe(false);
    // One issue, on the floor's field, with the approved line (07-ZM "Review changes").
    expect(parsed.error?.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
      { path: ["onlineMinPartialUsdMinor"], message: CARD_FLOOR_ABOVE_MAXIMUM },
    ]);
    expect(CARD_FLOOR_ABOVE_MAXIMUM).toBe(
      "The smallest part-payment by card can't be more than the largest card payment.",
    );
    // The INR floor has no maximum: any floor saves.
    expect(
      SETTINGS_SCHEMAS.payment_terms.safeParse({ ...base, razorpayMinPartialInrMinor: 10_000_000_00 })
        .success,
    ).toBe(true);
    // Reading a row stored before the rule is not refused (the portal and finance offer no payment the limits can't take).
    const read = resolveSetting("payment_terms", above);
    expect(read.onlineMinPartialUsdMinor).toBe(10_000);
    expect(read.overseasOnlineMaxUsdMinor).toBe(5_000);
    // The read keeps every other rule (a broken schedule is still a corrupted row).
    expect(() =>
      resolveSetting("payment_terms", { ...above, buildSchedule: [{ label: "All", pctBp: 9_000 }] }),
    ).toThrow();
  });

  it("M6.3 re-check finding 2 [ADM-SET-06]: a save refuses a card maximum under the gateway minimum, on the maximum's field; a stored row still reads", () => {
    const base = SETTINGS_DEFAULTS.payment_terms;
    expect(GATEWAY_MIN_MINOR).toBe(100); // the line says $1.00
    expect(CARD_MAXIMUM_BELOW_MINIMUM).toBe("The largest card payment must be at least $1.00.");
    const at = { ...base, onlineMinPartialUsdMinor: 100, overseasOnlineMaxUsdMinor: 100 };
    expect(SETTINGS_SCHEMAS.payment_terms.safeParse(at).success).toBe(true);
    for (const max of [1, 50, 99]) {
      const parsed = SETTINGS_SCHEMAS.payment_terms.safeParse({
        ...base,
        onlineMinPartialUsdMinor: 0,
        overseasOnlineMaxUsdMinor: max,
      });
      expect(parsed.success, String(max)).toBe(false);
      expect(parsed.error?.issues.map((i) => ({ path: i.path, message: i.message }))).toEqual([
        { path: ["overseasOnlineMaxUsdMinor"], message: CARD_MAXIMUM_BELOW_MINIMUM },
      ]);
    }
    const stored = { ...base, onlineMinPartialUsdMinor: 0, overseasOnlineMaxUsdMinor: 50 };
    expect(resolveSetting("payment_terms", stored).overseasOnlineMaxUsdMinor).toBe(50);
  });

  it("the email-log retention is at least 12 months (DPDP Rule 8(3), from 13 May 2027; Researched 2026-10-28, 08-C RB-09): the schema refuses less, a stored row below it reads as 12, and nothing else is raised", () => {
    const base = SETTINGS_DEFAULTS.retention;
    expect(SETTINGS_SCHEMAS.retention.safeParse({ ...base, emailLogMonths: 12 }).success).toBe(true);
    for (const bad of [11, 1, 0, -1, 12.5])
      expect(
        SETTINGS_SCHEMAS.retention.safeParse({ ...base, emailLogMonths: bad }).success,
        String(bad),
      ).toBe(false);
    expect(RETENTION_FLOORS.emailLogMonths).toBe(12);
    // a row saved before the floor existed
    expect(resolveSetting("retention", { ...base, emailLogMonths: 1 }).emailLogMonths).toBe(12);
    expect(resolveSetting("retention", { emailLogMonths: 6 }).emailLogMonths).toBe(12);
    expect(resolveSetting("retention", { ...base, emailLogMonths: 24 }).emailLogMonths).toBe(24);
    // only that figure: the others below their floors are still a corrupted row
    expect(() => resolveSetting("retention", { ...base, securityLogMonths: 6 })).toThrow();
    expect(() => resolveSetting("retention", { ...base, emailLogMonths: "x" })).toThrow();
    expect(floorRetention(null)).toBeNull();
    expect(floorRetention({ emailLogMonths: 1.5 })).toEqual({ emailLogMonths: 1.5 });
  });
});

describe("company GSTIN and state code (ADM-SET-01)", () => {
  const company = (patch: Record<string, unknown>) =>
    SETTINGS_SCHEMAS.company.safeParse({ ...SETTINGS_DEFAULTS.company, ...patch });
  const first14 = "19ABCDE1234F1Z";
  const valid = `${first14}${gstinCheckChar(first14)}`;

  it("accepts a real GSTIN (normalised) or none", () => {
    expect(company({ gstin: null }).success).toBe(true);
    const parsed = company({ gstin: valid.toLowerCase(), stateCode: "19" });
    expect(parsed.success && parsed.data.gstin).toBe(valid);
  });

  it("rejects a wrong check character, a wrong length, a shapeless value and an unknown state", () => {
    const wrong = `${first14}${gstinCheckChar(first14) === "A" ? "B" : "A"}`;
    expect(company({ gstin: wrong }).success).toBe(false);
    expect(company({ gstin: valid.slice(0, 14) }).success).toBe(false);
    expect(company({ gstin: "x".repeat(15) }).success).toBe(false);
    const unknown = `39ABCDE1234F1Z`;
    expect(company({ gstin: `${unknown}${gstinCheckChar(unknown)}`, stateCode: "39" }).success).toBe(false);
  });

  it("the state code must be a real GST state code, and agree with the GSTIN", () => {
    expect(company({ stateCode: "99" }).success).toBe(false);
    expect(company({ stateCode: "1" }).success).toBe(false);
    expect(company({ gstin: valid, stateCode: "27" }).success).toBe(false);
    expect(company({ gstin: valid, stateCode: "19" }).success).toBe(true);
  });
});

describe("T10: the Udyam registration (ADM-SET-01; 07-ZC lines 4-5; 08-C RB-39)", () => {
  const company = (patch: Record<string, unknown>) =>
    SETTINGS_SCHEMAS.company.safeParse({ ...SETTINGS_DEFAULTS.company, ...patch });
  const udyam = (number: string, category = "micro") => company({ udyam: { number, category } });

  it("defaults to none; null and an absent key both parse, and an absent key reads as null", () => {
    expect(SETTINGS_DEFAULTS.company.udyam).toBeNull();
    expect(company({ udyam: null }).success).toBe(true);
    const { udyam: _drop, ...without } = SETTINGS_DEFAULTS.company;
    expect(SETTINGS_SCHEMAS.company.safeParse(without).success).toBe(true);
    expect(resolveSetting("company", without).udyam).toBeNull();
  });

  it("normaliseUdyamNumber drops every inner and outer space, tab and non-breaking space, then upper-cases (test-hardening 4b)", () => {
    const canonical = "UDYAM-WB-01-0012345";
    for (const pasted of [
      canonical,
      "  udyam-wb-01-0012345 ",
      "UDYAM - WB - 01 - 0012345",
      "UDYAM-WB-01-\t0012345",
      "\tUDYAM-WB\t-01-0012345\n",
      "UDYAM-WB-01-\u00a00012345",
      "\u00a0UDYAM\u00a0-\u00a0WB-01-0012345\u00a0",
      "udyam\u2009-wb-01-0012345\u3000",
    ]) {
      const n = normaliseUdyamNumber(pasted);
      expect(n, JSON.stringify(pasted)).toBe(canonical);
      expect(isUdyamNumber(n)).toBe(true);
    }
    // only whitespace is dropped: another wrong shape stays wrong, and blank stays blank
    expect(normaliseUdyamNumber(" \t\u00a0 ")).toBe("");
    expect(isUdyamNumber(normaliseUdyamNumber("UDYAM_WB-01-0012345"))).toBe(false);
    expect(isUdyamNumber(normaliseUdyamNumber("UDYAM-WB-01-001234 5 6"))).toBe(false);
  });

  it("accepts the canonical form with each category", () => {
    for (const category of UDYAM_CATEGORIES) {
      const r = udyam("UDYAM-WB-01-0012345", category);
      expect(r.success && r.data.udyam).toEqual({ number: "UDYAM-WB-01-0012345", category });
    }
    expect(
      resolveSetting("company", { udyam: { number: "UDYAM-WB-01-0012345", category: "small" } }).udyam,
    ).toEqual({ number: "UDYAM-WB-01-0012345", category: "small" });
  });

  it("refuses lower case, digits for the state letters, 6 or 8 digits, no prefix, spaces, an unknown category or an extra key", () => {
    for (const bad of [
      "udyam-wb-01-0012345",
      "UDYAM-wb-01-0012345",
      "UDYAM-W1-01-0012345",
      "UDYAM-12-01-0012345",
      "UDYAM-WB-01-001234",
      "UDYAM-WB-01-00123456",
      "WB-01-0012345",
      "UDYAM-WB-1-0012345",
      " UDYAM-WB-01-0012345",
      "UDYAM-WB-01-0012345 ",
      "",
    ])
      expect(udyam(bad).success, bad).toBe(false);
    const r = udyam("udyam-wb-01-0012345");
    expect(!r.success && r.error.issues[0]?.message).toBe("Enter the number as UDYAM-XX-00-0000000.");
    // 07-ZC line 4 lives once, in core (code review 5): the schema answers with that very constant
    expect(UDYAM_NUMBER_ERROR).toBe("Enter the number as UDYAM-XX-00-0000000.");
    expect(udyam("UDYAM-WB-01-0012345", "large").success).toBe(false);
    expect(company({ udyam: { number: "UDYAM-WB-01-0012345", category: "micro", extra: 1 } }).success).toBe(
      false,
    );
    expect(company({ udyam: { number: "UDYAM-WB-01-0012345" } }).success).toBe(false);
  });

  it("isUdyam is the zod-free twin of the schema", () => {
    expect(isUdyam({ number: "UDYAM-WB-01-0012345", category: "medium" })).toBe(true);
    for (const v of [
      null,
      "UDYAM-WB-01-0012345",
      [],
      { number: "UDYAM-WB-01-0012345" },
      { number: "udyam-wb-01-0012345", category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "large" },
      { number: "UDYAM-WB-01-0012345", category: "micro", extra: 1 },
      { number: 1, category: "micro" },
    ])
      expect(isUdyam(v), JSON.stringify(v)).toBe(false);
    expect(UDYAM_NUMBER_RE.test("UDYAM-WB-01-0012345")).toBe(true);
    // second review 5b: one shape check, read by the schema and by isUdyam alike, so the two can never disagree
    for (const n of ["UDYAM-WB-01-0012345", "UDYAM-KA-99-9999999"]) {
      expect(isUdyamNumber(n), n).toBe(true);
      expect(isUdyam({ number: n, category: "micro" }), n).toBe(true);
      expect(udyam(n).success, n).toBe(true);
    }
    for (const n of [
      "udyam-wb-01-0012345",
      "UDYAM-WB-1-0012345",
      "UDYAM-WB-01-001234",
      " UDYAM-WB-01-0012345",
      "UDYAM-W1-01-0012345",
      "UDYAM-WB-01-0012345\n",
      "",
    ]) {
      expect(isUdyamNumber(n), JSON.stringify(n)).toBe(false);
      expect(isUdyam({ number: n, category: "micro" }), JSON.stringify(n)).toBe(false);
      const r = udyam(n);
      expect(!r.success && r.error.issues[0]?.message, JSON.stringify(n)).toBe(UDYAM_NUMBER_ERROR);
    }
    for (const n of [12, null, undefined, {}]) expect(isUdyamNumber(n), String(n)).toBe(false);
    expect(udyamPrintedOn("tax_invoice")).toBe(true);
    for (const t of ["export_invoice", "proforma", "credit_note", "debit_note", "proposal"])
      expect(udyamPrintedOn(t), t).toBe(false);
  });

  it("a sealed block is read by its shape only, never by today's format or categories (final re-check; OPEN 08-C RB-39)", () => {
    // every live block is a sealed one
    for (const category of UDYAM_CATEGORIES)
      expect(isSealedUdyam({ number: "UDYAM-WB-01-0012345", category }), category).toBe(true);
    // blocks today's rule refuses, as a later change of the format or the categories would leave older invoices: still sealed blocks
    for (const v of [
      { number: "udyam-wb-01-0012345", category: "micro" },
      { number: "UDYAM-WB-01-001234", category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "large" },
      { number: "UDYAM-WB-001-00123456", category: "tiny" },
      { number: "x".repeat(SEALED_UDYAM_MAX), category: "c".repeat(SEALED_UDYAM_MAX) },
    ]) {
      expect(isUdyam(v), JSON.stringify(v)).toBe(false);
      expect(isSealedUdyam(v), JSON.stringify(v)).toBe(true);
    }
    // a wrong shape is never one: not an object, a missing or extra key, a value not a string, empty or blank, longer than the bound
    for (const v of [
      null,
      undefined,
      "UDYAM-WB-01-0012345",
      [],
      ["UDYAM-WB-01-0012345", "micro"],
      {},
      { number: "UDYAM-WB-01-0012345" },
      { category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "micro", extra: 1 },
      { number: 12, category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: null },
      { number: "", category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "" },
      { number: "   ", category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "\t" },
      { number: "x".repeat(SEALED_UDYAM_MAX + 1), category: "micro" },
      { number: "UDYAM-WB-01-0012345", category: "c".repeat(SEALED_UDYAM_MAX + 1) },
    ])
      expect(isSealedUdyam(v), String(JSON.stringify(v))).toBe(false);
    expect(SEALED_UDYAM_MAX).toBe(40);
  });
});

describe("M3.1 settings fields", () => {
  const S = SETTINGS_SCHEMAS;
  it("the PAN comes from the GSTIN and is never a stored field", () => {
    const first14 = "19ABCDE1234F1Z";
    expect(panOf(`${first14}${gstinCheckChar(first14)}`)).toBe("ABCDE1234F");
    expect(panOf(null)).toBeNull();
    expect(Object.keys(SETTINGS_DEFAULTS.company)).not.toContain("pan");
  });

  it("logos come from the fixed brand list", () => {
    expect(S.company.safeParse({ ...SETTINGS_DEFAULTS.company, logoLight: "evil.svg" }).success).toBe(false);
    expect(BRAND_LOGOS).toContain(SETTINGS_DEFAULTS.company.logoLight);
    expect(BRAND_LOGOS).toContain(SETTINGS_DEFAULTS.company.logoDark);
  });

  it("every logo in the list is a generated brand file that exists", () => {
    for (const name of BRAND_LOGOS)
      expect(existsSync(join(import.meta.dirname, "../../ui/brand", name)), name).toBe(true);
  });

  it("flags: Cal.com is https, WhatsApp is E.164, GA4 has its shape [ADM-SET-10]", () => {
    const f = (patch: Record<string, unknown>) => S.flags.safeParse({ ...SETTINGS_DEFAULTS.flags, ...patch });
    expect(f({ calComUrl: "https://cal.com/techaust" }).success).toBe(true);
    expect(f({ calComUrl: "http://cal.com/techaust" }).success).toBe(false);
    expect(f({ whatsappNumber: "+919800000000" }).success).toBe(true);
    expect(f({ whatsappNumber: "9800000000" }).success).toBe(false);
    expect(f({ ga4Id: "G-ABC123XYZ9" }).success).toBe(true);
    expect(f({ ga4Id: "UA-1234-1" }).success).toBe(false);
  });

  it("gateways hold the mode only and email's templates are known ones", () => {
    const g = SETTINGS_DEFAULTS.gateways;
    expect(S.gateways.safeParse({ ...g, stripe: { mode: "live", key: "x" } }).success).toBe(false);
    expect(S.gateways.safeParse({ ...g, paypal: { mode: "sandbox" } }).success).toBe(false);
    const e = SETTINGS_DEFAULTS.email;
    expect(S.email.safeParse({ ...e, bccOwner: { "lead.alert": true } }).success).toBe(true);
    expect(S.email.safeParse({ ...e, bccOwner: { nope: true } }).success).toBe(false);
  });

  it("the liability cap default is the figure the website printed before (INR 10,000; OPEN (08-C RB-23): is it enforceable against a consumer?)", () => {
    expect(SETTINGS_DEFAULTS.payment_terms.websiteLiabilityCapInrMinor).toBe(1_000_000);
    expect(SETTINGS_DEFAULTS.payment_terms.razorpayMinPartialInrMinor).toBe(1_000_000);
  });

  it("resolveSetting merges the defaults under a row stored in today's shape (before these fields existed)", () => {
    // The shapes staging holds now: the M1.3 seed is insert-only, so those rows are never updated.
    const oldCompany = {
      tradeName: "TecHaust Technologies",
      legalName: null,
      gstin: null,
      stateCode: "19",
      address: null,
      documentsEmail: "contact@techaust.com",
      documentsPhone: null,
    };
    const oldPayment = {
      dueDays: 7,
      proposalValidityDays: 15,
      buildSchedule: SETTINGS_DEFAULTS.payment_terms.buildSchedule,
      smallJobThreshold: { INR: 1_00_000_00, USD: 2_000_00 },
      reminderOffsetsDays: [-3, 0, 3, 7, 14],
      reminderWindowIst: { fromHour: 9, toHour: 19 },
    };
    const oldFlags = { dpdpReadinessPage: false, weeklyDigest: true };
    expect(S.company.safeParse(oldCompany).success).toBe(false); // the bare schema refuses the old row
    expect(resolveSetting("company", oldCompany)).toEqual(SETTINGS_DEFAULTS.company);
    expect(resolveSetting("payment_terms", oldPayment).websiteLiabilityCapInrMinor).toBe(1_000_000);
    expect(resolveSetting("flags", oldFlags)).toEqual(SETTINGS_DEFAULTS.flags);
    expect(resolveSetting("gateways", undefined)).toEqual(SETTINGS_DEFAULTS.gateways); // no row at all
    // A stored value still wins over the default, and a corrupted row throws rather than falling back.
    expect(resolveSetting("flags", { ...oldFlags, weeklyDigest: false }).weeklyDigest).toBe(false);
    expect(() => resolveSetting("retention", { leadsMonths: 3 })).toThrow();
  });

  it("resolveSetting ignores a stored __proto__ key and inherited names (re-check L-e)", () => {
    const stored = JSON.parse(
      '{"__proto__": {"weeklyDigest": false}, "toString": 1, "dpdpReadinessPage": true}',
    );
    const out = resolveSetting("flags", stored) as Record<string, unknown>;
    expect(Object.getPrototypeOf(out)).toBe(Object.prototype);
    expect(out.dpdpReadinessPage).toBe(true);
    expect(out.weeklyDigest).toBe(SETTINGS_DEFAULTS.flags.weeklyDigest); // the dropped payload changes nothing
  });

  it("resolveSetting merges nested objects too (a field added inside a nested object)", () => {
    // P7 LUT fold: the old example (`tax.lut`) is no longer a field; `realisation` is a nested object of the same row
    const { inrMonths: _inr, ...realisationOld } = SETTINGS_DEFAULTS.tax.realisation;
    const stored = { ...SETTINGS_DEFAULTS.tax, realisation: { ...realisationOld, warnMonths: 8 } };
    const tax = resolveSetting("tax", stored);
    expect(tax.realisation).toEqual({ ...SETTINGS_DEFAULTS.tax.realisation, warnMonths: 8 });
    // an explicit stored value of the wrong type is not hidden by the default
    expect(() => resolveSetting("tax", { ...SETTINGS_DEFAULTS.tax, realisation: null })).toThrow();
  });
});

describe("FX-4 (full audit A5 12): the default SAC of a custom line", () => {
  it("empty by default, and a stored row without it reads empty", () => {
    expect(SETTINGS_DEFAULTS.tax.defaultSac).toBe("");
    const { defaultSac: _d, ...old } = SETTINGS_DEFAULTS.tax;
    expect(resolveSetting("tax", old).defaultSac).toBe("");
    expect(SETTINGS_SCHEMAS.tax.parse(old).defaultSac).toBe("");
  });

  it("six digits or empty; anything else is refused", () => {
    const parse = (defaultSac: unknown) =>
      SETTINGS_SCHEMAS.tax.safeParse({ ...SETTINGS_DEFAULTS.tax, defaultSac }).success;
    expect(parse("")).toBe(true);
    expect(parse("998314")).toBe(true);
    for (const bad of ["99831", "9983140", "99831a", " 998314", null, 998314])
      expect(parse(bad), String(bad)).toBe(false);
  });
});

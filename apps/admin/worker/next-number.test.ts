// admin-10 S13 (L12) [ADM-INV-03, ADM-INV-04]: GET /invoices/:id/next-number tells the Issue dialog the number the next issue of a draft would take,
// read-only and only when it can be read with certainty; the issue then takes exactly that number when nothing is issued in between. Invented data.
import { issueFyOf } from "@techaust/core/invoices";
import { SETTINGS_DEFAULTS } from "@techaust/core/settings";
import { beforeAll, describe, expect, it } from "vitest";
import { ROUTES } from "./guard.ts";
import { nextNumberOf } from "./invoice-issue.ts";
import { call, sessionFor } from "./test-helpers.ts";
import {
  invoiceCounter,
  issueInvoice,
  json,
  mkInvoice,
  mkInvoiceClient,
  putBank,
  putCompany,
} from "./test-invoices.ts";

const owner = () => sessionFor("owner", { stepUp: true });
const nextOf = async (cookie: string, id: string) => call(`/invoices/${id}/next-number`, { cookie });

beforeAll(async () => {
  await putCompany();
  await putBank();
});

describe("the next number, read-only", () => {
  it("names the number the issue then takes, and changes nothing", async () => {
    const o = await owner();
    const c = await mkInvoiceClient();
    const inv = await mkInvoice(o, { clientId: c.clientId });
    const before = await invoiceCounter();
    const res = await nextOf(o.cookie, inv.id);
    expect(res.status).toBe(200);
    const { number } = (await json(res)) as { number: string };
    const n = before ?? 1;
    expect(number).toBe(`TH/INV/${issueFyOf(Date.now())}/${String(n).padStart(4, "0")}`);
    expect(await invoiceCounter()).toBe(before); // nothing reserved
    const issued = await issueInvoice(o, inv.id);
    expect(issued.status).toBe(200);
    expect(((await json(issued)) as { number: string }).number).toBe(number);
    // issued: no next number for it any more
    expect(await json(await nextOf(o.cookie, inv.id))).toEqual({ number: null });
  });

  it("Staff and the Accountant read it as they read the invoice; an unknown id is 404", async () => {
    const o = await owner();
    const inv = await mkInvoice(o);
    for (const role of ["staff", "accountant"] as const) {
      const s = await sessionFor(role);
      expect((await nextOf(s.cookie, inv.id)).status, role).toBe(200);
    }
    expect((await nextOf(o.cookie, "01900000-0000-7000-8000-000000000000")).status).toBe(404);
    expect(ROUTES.find((r) => r.path === "/api/v1/invoices/:id/next-number")).toMatchObject({
      method: "GET",
      access: "invoices.read",
      on: "invoices",
    });
  });

  it("null whenever it can't be read with certainty", () => {
    const now = Date.UTC(2026, 11, 12, 6);
    const draft = { type: "tax_invoice", status: "draft", frozen_at: null };
    const numbering = JSON.stringify(SETTINGS_DEFAULTS.numbering);
    expect(nextNumberOf(draft, numbering, [{ series: "invoice", next_no: 3 }], now)).toBe("TH/INV/2627/0003");
    expect(nextNumberOf(draft, numbering, [], now)).toBe("TH/INV/2627/0001");
    expect(nextNumberOf({ ...draft, status: "issued" }, numbering, [], now)).toBeNull();
    expect(nextNumberOf({ ...draft, frozen_at: 1 }, numbering, [], now)).toBeNull();
    expect(nextNumberOf({ ...draft, type: "estimate" }, numbering, [], now)).toBeNull();
    expect(nextNumberOf(draft, numbering, [{ series: "invoice", next_no: 10_000 }], now)).toBeNull();
    expect(nextNumberOf(draft, "{not json", [], now)).toBeNull();
    expect(nextNumberOf(undefined, numbering, [], now)).toBeNull();
  });
});

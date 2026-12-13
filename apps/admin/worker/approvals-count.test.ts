// admin-10 T7 (NFR-2, ADM-APR-01, ADM-G-02): GET /approvals/count, the pending counts of the approval queues in one statement, for the navigation's
// Approvals item and the Approvals page's tabs (they read three list pages before). Each role sees what its lists show: the Owner every queue; Staff and
// Sales their own requests; issue requests for the roles that read invoices; payments only for the roles that read payments; the Accountant nothing.
import { env } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core/ids";
import { decide, ROLES } from "@techaust/core/permissions";
import { beforeAll, describe, expect, it } from "vitest";
import { APPROVALS_COUNT_PAGE, APPROVALS_COUNT_SQL, waitingOfCount } from "./approvals.ts";
import { ROUTES } from "./guard.ts";
import { insert, mkClient, mkDoc } from "./test-clients.ts";
import { call, counting, sessionFor, type TestSession } from "./test-helpers.ts";
import { recordBody, recorded } from "./test-payments.ts";
import { json } from "./test-quotes.ts";

type Counts = {
  discount: { n: number; more: boolean } | null;
  issue: { n: number; more: boolean } | null;
  payment: { n: number; more: boolean } | null;
};

const count = async (s: TestSession) => {
  const res = await call("/approvals/count", { cookie: s.cookie });
  return { status: res.status, body: res.status === 200 ? ((await json(res)) as Counts) : null };
};

/** A pending request of `kind` on a fresh document, made by `by` (discount on a proposal draft, issue on an invoice draft). */
async function request(kind: "discount" | "issue", by: string, clientId: string, status = "pending") {
  const documentId = await mkDoc(clientId, kind === "discount" ? "proposal" : "tax_invoice");
  await insert("approvals", {
    id: uuidv7(),
    kind,
    document_id: documentId,
    requested_by: by,
    content_sha256: "0".repeat(64),
    status,
  });
}

let owner: TestSession;
let staff: TestSession;
let sales: TestSession;
let accountant: TestSession;
let clientId: string;

beforeAll(async () => {
  owner = await sessionFor("owner");
  staff = await sessionFor("staff");
  sales = await sessionFor("sales");
  accountant = await sessionFor("accountant");
  clientId = await mkClient();
});

describe("GET /approvals/count [admin-10 T7]", () => {
  it("is one guarded row on the invoices Worker with the list's permission", () => {
    const row = ROUTES.find((r) => r.method === "GET" && r.path === "/api/v1/approvals/count");
    const list = ROUTES.find((r) => r.method === "GET" && r.path === "/api/v1/approvals");
    expect(row).toBeDefined();
    expect(row?.access).toBe(list?.access);
    expect(row?.on).toBe("invoices");
  });

  it("nothing waits: every queue the role sees is 0; queues it doesn't see are null", async () => {
    expect((await count(owner)).body).toEqual({
      discount: { n: 0, more: false },
      issue: { n: 0, more: false },
      payment: { n: 0, more: false },
    });
    // Staff read invoices and payments; Sales read neither (the page shows them the discount tab only)
    expect((await count(staff)).body).toEqual({
      discount: { n: 0, more: false },
      issue: { n: 0, more: false },
      payment: { n: 0, more: false },
    });
    expect((await count(sales)).body).toEqual({
      discount: { n: 0, more: false },
      issue: null,
      payment: null,
    });
  });

  it("refuses a role that can't read the queue (the Accountant), with no count", async () => {
    const r = await count(accountant);
    expect(r.status).toBe(403);
    expect(r.body).toBeNull();
    expect(decide("accountant", "approvals.readOwn")).toBe("deny");
  });

  it("counts only pending requests; the Owner sees everyone's, Staff and Sales only their own", async () => {
    await request("discount", staff.id, clientId);
    await request("discount", sales.id, clientId);
    await request("discount", sales.id, clientId, "approved");
    await request("issue", staff.id, clientId);
    await request("issue", staff.id, clientId, "rejected");
    await recorded(staff, recordBody(clientId, 1_000));
    expect((await count(owner)).body).toEqual({
      discount: { n: 2, more: false },
      issue: { n: 1, more: false },
      payment: { n: 1, more: false },
    });
    expect((await count(staff)).body).toEqual({
      discount: { n: 1, more: false },
      issue: { n: 1, more: false },
      payment: { n: 1, more: false },
    });
    expect((await count(sales)).body).toEqual({
      discount: { n: 1, more: false },
      issue: null,
      payment: null,
    });
  });

  it("agrees with the list's first page of 50 for every queue (the tabs' and the navigation's numbers)", async () => {
    const page = async (q: string) =>
      (await json(await call(`/approvals?status=pending&limit=50${q}`, { cookie: owner.cookie }))) as {
        approvals: unknown[];
        next: string | null;
      };
    const c = (await count(owner)).body as Counts;
    for (const [q, w] of [
      ["", c.discount],
      ["&kind=issue", c.issue],
      ["&kind=payment", c.payment],
    ] as const) {
      const p = await page(q);
      expect(w).toEqual({ n: p.approvals.length, more: p.next !== null });
    }
  });

  it("stops at one past the page: 51 or more read as '50' with more", async () => {
    const before = ((await count(owner)).body as Counts).discount?.n ?? 0;
    for (let i = before; i < APPROVALS_COUNT_PAGE + 3; i++) await request("discount", staff.id, clientId);
    expect(((await count(owner)).body as Counts).discount).toEqual({ n: 50, more: true });
    // the statement itself never counts past 51 for a queue
    const raw = await env.DB.prepare(APPROVALS_COUNT_SQL({ own: false, issue: true, payments: true })).first<{
      discount: number;
    }>();
    expect(raw?.discount).toBe(APPROVALS_COUNT_PAGE + 1);
    // Staff own every one of them: their own count is capped the same way
    expect(((await count(staff)).body as Counts).discount).toEqual({ n: 50, more: true });
  });

  it("is one D1 read beyond the session, as many calls as ONE list page (it replaces three)", async () => {
    const countCalls = (await counting("/approvals/count", { cookie: owner.cookie })).calls;
    const listCalls = (await counting("/approvals?status=pending&limit=50", { cookie: owner.cookie })).calls;
    expect(countCalls).toBe(listCalls);
  });

  it("the statement binds the member only when it counts their own requests", () => {
    expect(APPROVALS_COUNT_SQL({ own: false, issue: true, payments: true })).not.toContain("?1");
    expect(APPROVALS_COUNT_SQL({ own: true, issue: true, payments: true })).toContain("a.requested_by = ?1");
    expect(APPROVALS_COUNT_SQL({ own: true, issue: false, payments: false })).toMatch(
      /NULL AS issue, NULL AS payment$/,
    );
    expect(
      APPROVALS_COUNT_SQL({ own: false, issue: true, payments: true }).match(/LIMIT 51\)/g),
    ).toHaveLength(3);
  });

  it("every role's answer follows the permission matrix", async () => {
    for (const role of ROLES) {
      const s = role === "owner" ? owner : role === "staff" ? staff : role === "sales" ? sales : accountant;
      const r = await count(s);
      if (decide(role, "approvals.readOwn") === "deny") {
        expect(r.status, role).toBe(403);
        continue;
      }
      expect(r.status, role).toBe(200);
      expect(r.body?.issue === null, role).toBe(decide(role, "invoices.read") === "deny");
      expect(r.body?.payment === null, role).toBe(decide(role, "payments.read") === "deny");
    }
  });
});

describe("waitingOfCount", () => {
  it("turns a capped count into the tabs' first page and 'more'", () => {
    expect(waitingOfCount(null)).toBeNull();
    expect(waitingOfCount(0)).toEqual({ n: 0, more: false });
    expect(waitingOfCount(50)).toEqual({ n: 50, more: false });
    expect(waitingOfCount(51)).toEqual({ n: 50, more: true });
  });
});

// POST /api/v1/t/document and /t/document/pdf: a single-document link, bound to one contact [POR-06, NFR-9, LD55, LD62, M5.4]. The token is in the body only, resolves exactly one
// document of the contact's own organisation, and the answer is that document's summary (frozen row and frozen lines) and nothing else. Failure paths first.
import { env } from "cloudflare:workers";
import { docTokenStmt, newDocToken, PORTAL_FAIL_LIMIT, portalFailKey, tokenHash } from "@techaust/auth";
import { uuidv7 } from "@techaust/core";
import { schema } from "@techaust/db";
import { describe, expect, it, vi } from "vitest";
import { DOC_READ, VIEW_PAY_TYPES } from "./doc-token.ts";
import { type FxContact, fixtures } from "./fixtures.ts";
import { ROUTES } from "./guard.ts";
import { CLIENT_INVOICE_STATUSES } from "./invoice-summary.ts";
import {
  attemptsRow,
  beforeBatch,
  bodyOf,
  call,
  counting,
  countOf,
  extraContact,
  one,
  rows,
  sessionFor,
  spyConsole,
  withDb,
  writes,
} from "./test-helpers.ts";

const NOT_FOUND = { error: { code: "not_found", message: "Not found" } };
const use = (token: string, init: { ip?: string | null; headers?: Record<string, string> } = {}) =>
  call("/t/document", { body: { token }, ...init });
const usePdf = (token: string, init: { ip?: string | null; headers?: Record<string, string> } = {}) =>
  call("/t/document/pdf", { body: { token }, ...init });

let seq = 0;
/**
 * settle-08c T4 (rt2): a credit note, a debit note and an invoice for a payment received freeze only with a signature reference in the issuer block (trigger
 * `documents_signature_required`, migration 0055). The same reference as db `SIGNED_ISSUER` (no image: the trigger checks the reference only).
 */
const TEST_SIGNATURE = {
  key: "settings/signature-00112233aabbccdd.png",
  sha256: "ab".repeat(32),
  mime: "image/png",
} as const;
/** A frozen document of an organisation with two lines (the lines go in while it is still a draft, as the issue does); its issuer is signed (T4). */
async function frozenDoc(
  orgId: string,
  type: string,
  o: { status?: string; parentId?: string; pdfKey?: string; balance?: number } = {},
) {
  const id = uuidv7();
  const n = ++seq + 900;
  await env.DB.prepare(
    "INSERT INTO documents (id, type, status, client_id, currency, subtotal_minor, taxable_minor, cgst_minor, sgst_minor, total_minor, balance_minor, parent_id) VALUES (?1, ?2, 'draft', ?3, 'INR', 100000, 100000, 9000, 9000, 118000, 0, ?4)",
  )
    .bind(id, type, orgId, o.parentId ?? null)
    .run();
  await env.DB.batch([
    env.DB.prepare(
      "INSERT INTO document_lines (id, document_id, position, description, qty_milli, unit, rate_minor, taxable_minor, gst_rate_bp, cgst_minor, sgst_minor, line_total_minor, sac) VALUES (?1, ?2, 1, 'Care plan, Growth', 1000, 'month', 100000, 100000, 1800, 9000, 9000, 118000, '998313')",
    ).bind(uuidv7(), id),
  ]);
  await env.DB.prepare(
    "UPDATE documents SET status = ?2, series = 'inv-t', fy = '2627', number = ?3, number_display = ?4, frozen_at = 1000, issue_date = '2026-11-05', due_date = ?5, balance_minor = ?6, pdf_r2_key = ?7, issuer = ?8 WHERE id = ?1",
  )
    .bind(
      id,
      o.status ?? "issued",
      n,
      `TH/T/${n}`,
      type === "credit_note" ? null : "2026-11-12",
      o.balance ?? 118000,
      o.pdfKey ?? null,
      JSON.stringify({
        signature: TEST_SIGNATURE,
        bank: {
          inr: {
            accountName: "TecHaust",
            accountNo: "123",
            ifsc: "BANK0001",
            bankName: "Bank",
            branch: null,
          },
        },
      }),
    )
    .run();
  return id;
}

async function link(
  contact: FxContact,
  documentId: string,
  o: { expiresIn?: number; sendId?: string | null } = {},
) {
  const { token, stmt } = await docTokenStmt(env.DB, {
    documentId,
    purpose: "view_pay",
    expiresAt: Date.now() + (o.expiresIn ?? 86_400_000),
    contactId: contact.id,
    clientId: contact.clientId,
    email: contact.email,
    sendId: o.sendId ?? null,
  });
  await stmt.run();
  return token;
}

describe("a valid link opens exactly one document [POR-06]", () => {
  it("200 with the summary of the frozen row and its lines; 2 D1 calls; nothing of the client or another document", async () => {
    const f = await fixtures();
    const doc = await frozenDoc(f.a.id, "tax_invoice");
    const token = await link(f.a.finance, doc);
    const { res, calls } = await counting("/t/document", { body: { token } });
    expect(res.status).toBe(200);
    expect(calls).toBe(2);
    const body = (await bodyOf(res)) as { document: Record<string, unknown> };
    expect(Object.keys(body)).toEqual(["document"]);
    expect(Object.keys(body.document).sort()).toEqual(
      [
        "balance",
        "balanceMinor",
        "bank",
        "creditedMinor",
        // final sweep P2: the issued credit notes against an invoice (none here)
        "creditNotes",
        "currency",
        "dueDate",
        // Q3 (portal-10): an export invoice's sealed facts (null here, a tax invoice)
        "exportFacts",
        // FX-4 (A5 5): false here (a tax invoice); true only for a proforma sealed with the estimate marker
        "gstEstimate",
        "id",
        // designer P follow-up 1 (Q3): the PDF's "Value in INR" block (null here, an INR invoice)
        "inr",
        "issueDate",
        "lines",
        "numberDisplay",
        // final sweep P15: a note's reason and its invoice's id (both null on an invoice)
        "noteReason",
        "paidMinor",
        "parentId",
        "parentNumber",
        "pdfReady",
        // core-10 (R-D6, 07-ZX X31): a proforma's notice as sealed (null here)
        "proformaNotice",
        "status",
        // M6.1 (07-ZH line 18): the TDS the client deducted, and its summary row (null when none)
        "tdsMinor",
        "tdsRow",
        "total",
        "totals",
        "type",
        // ADM-INV-10: the day a proforma was withdrawn (null here)
        "withdrawnOn",
        // M6.2 (POR-06): the Pay now block, bound to the link's client
        "payOnline",
        "wholeRupees",
        "online",
        // M6.3: the gateway of the document's currency (Stripe for USD, Razorpay for INR)
        "provider",
        "providers",
        // M7.1 (L10): whether "I've paid" is offered
        "paidNotice",
      ].sort(),
    );
    expect(body.document).toMatchObject({
      id: doc,
      type: "tax_invoice",
      status: "issued",
      currency: "INR",
      gstEstimate: false,
      inr: null,
      issueDate: "2026-11-05",
      dueDate: "2026-11-12",
      total: "₹1,180.00",
      balance: "₹1,180.00",
      pdfReady: false,
      bank: { inr: { accountNo: "123", ifsc: "BANK0001" } },
    });
    expect(
      (body.document.lines as { description: string; qtyMilli: number; lineTotalMinor: number }[])[0],
    ).toMatchObject({
      description: "Care plan, Growth",
      qtyMilli: 1000,
      lineTotalMinor: 118000,
    });
    const text = JSON.stringify(body);
    for (const secret of [f.a.id, f.a.name, f.a.finance.email, "recipient", "content_sha256", "pdf_r2_key"])
      expect(text).not.toContain(secret);
  });

  it("a USD invoice shows the SWIFT account, never the INR one (early check finding 8)", async () => {
    const clientId = uuidv7();
    await env.DB.prepare(
      "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, currency) VALUES (?1, ?2, 'U', 'U', 'business', 'US', 'overseas', 'USD')",
    )
      .bind(clientId, `CL-U${++seq}`)
      .run();
    const contactId = uuidv7();
    const email = `u${seq}@example.test`;
    await env.DB.prepare(
      "INSERT INTO contacts (id, client_id, name, email, portal_access, can_see_finance) VALUES (?1, ?2, 'U', ?3, 1, 1)",
    )
      .bind(contactId, clientId, email)
      .run();
    const id = uuidv7();
    await env.DB.prepare(
      "INSERT INTO documents (id, type, status, client_id, currency, total_minor, balance_minor) VALUES (?1, 'export_invoice', 'draft', ?2, 'USD', 1000, 0)",
    )
      .bind(id, clientId)
      .run();
    const issuer = JSON.stringify({
      bank: {
        inr: {
          accountName: "TecHaust",
          accountNo: "INR123",
          ifsc: "BANK0001",
          bankName: "Bank",
          branch: null,
        },
        swift: {
          accountName: "TecHaust",
          accountNo: "USD456",
          swift: "SAMPUS33",
          bankName: "US Bank",
          branch: null,
          bankAddress: "1 Main St",
          intermediary: null,
          purposeCode: "P0802",
        },
      },
    });
    await env.DB.prepare(
      "UPDATE documents SET status = 'issued', series = 'exp-t', fy = '2627', number = 31, number_display = 'TH/EXP/2627/0031', frozen_at = 1000, issue_date = '2026-11-05', balance_minor = 1000, issuer = ?2 WHERE id = ?1",
    )
      .bind(id, issuer)
      .run();
    const res = await use(await link({ id: contactId, clientId, email, name: "U", finance: false }, id));
    expect(res.status).toBe(200);
    const body = JSON.stringify(await res.json());
    expect(body).toContain('"swift":{');
    expect(body).toContain("SAMPUS33");
    expect(body).toContain("USD456");
    expect(body).not.toContain("INR123");
    expect(body).not.toContain("BANK0001");
  });

  it("each organisation's link opens its own document and no other", async () => {
    const f = await fixtures();
    const a = (await (await use(f.tokens.aIssued)).json()) as { document: { id: string } };
    const b = (await (await use(f.tokens.bIssued)).json()) as { document: { id: string } };
    expect(a.document.id).toBe(f.a.docs.issued);
    expect(b.document.id).toBe(f.b.docs.issued);
  });

  it("every type of the invoice family opens: proforma, tax invoice, export invoice, credit note (no due date, no bank) and debit note (its own due date)", async () => {
    const f = await fixtures();
    expect(VIEW_PAY_TYPES).toEqual([
      "proforma",
      "tax_invoice",
      "export_invoice",
      "credit_note",
      "debit_note",
    ]);
    expect(
      ((await (await use(f.tokens.aProforma)).json()) as { document: { type: string } }).document.type,
    ).toBe("proforma");
    const parent = f.a.docs.issued;
    const dn = await frozenDoc(f.a.id, "debit_note", { parentId: parent });
    const dnRes = await use(await link(f.a.finance, dn));
    expect(dnRes.status).toBe(200);
    const d = (
      (await dnRes.json()) as {
        document: { type: string; dueDate: string | null; parentNumber: string | null };
      }
    ).document;
    expect(d).toMatchObject({ type: "debit_note", dueDate: "2026-11-12" });
    expect(d.parentNumber).toMatch(/^TH\/INV\/2627\//);
    // a credit note is inserted frozen (its issue batch sets the IMS status; lines are refused on a frozen row, so it has none here)
    const cn = uuidv7();
    await env.DB.prepare(
      "INSERT INTO documents (id, type, status, client_id, currency, parent_id, frozen_at, series, fy, number, number_display, issue_date, total_minor, balance_minor, issuer) VALUES (?1, 'credit_note', 'issued', ?2, 'INR', ?3, 1000, 'cn-t', '2627', 77, 'TH/CN/2627/0077', '2026-11-06', 5000, 0, ?4)",
    )
      .bind(
        cn,
        f.a.id,
        parent,
        JSON.stringify({
          bank: { inr: { accountName: "T", accountNo: "1", ifsc: null, bankName: "B", branch: null } },
        }),
      )
      .run();
    const cnRes = await use(await link(f.a.finance, cn));
    expect(cnRes.status).toBe(200);
    expect(((await cnRes.json()) as { document: Record<string, unknown> }).document).toMatchObject({
      type: "credit_note",
      dueDate: null,
      balanceMinor: 0,
      bank: null,
    });
  });

  it("final sweep P2, P15: the link to an invoice names its issued credit notes; the link to a note names its invoice (id, number) and its frozen reason", async () => {
    const f = await fixtures();
    const parent = await frozenDoc(f.a.id, "tax_invoice");
    const parentNumber = (
      await one<{ n: string }>("SELECT number_display AS n FROM documents WHERE id = ?", parent)
    )?.n;
    const noteOf = {
      kind: "credit",
      parent: {
        id: parent,
        type: "tax_invoice",
        fy: "2627",
        number: parentNumber,
        issueDate: "2026-11-05",
        supplyType: "intra",
        recipientStatus: "unregistered",
        placeOfSupplyCode: "19",
        totalMinor: 118000,
        totalInrMinor: null,
      },
      reason: { code: "price_correction", text: "Agreed rate" },
      request: { mode: "full", takes: [{ line: 0, taxableMinor: 100000 }] },
    };
    const cn = uuidv7();
    await env.DB.prepare(
      "INSERT INTO documents (id, type, status, client_id, currency, parent_id, frozen_at, series, fy, number, number_display, issue_date, total_minor, balance_minor, header_extras) VALUES (?1, 'credit_note', 'issued', ?2, 'INR', ?3, 1000, 'cn-p', '2627', 78, 'TH/CN/2627/0078', '2026-11-06', 5000, 0, ?4)",
    )
      .bind(cn, f.a.id, parent, JSON.stringify({ noteOf }))
      .run();
    const inv = (await (await use(await link(f.a.finance, parent))).json()) as {
      document: Record<string, unknown>;
    };
    expect(inv.document).toMatchObject({
      creditNotes: [{ id: cn, numberDisplay: "TH/CN/2627/0078" }],
      parentId: null,
      noteReason: null,
    });
    const note = (await (await use(await link(f.a.finance, cn))).json()) as {
      document: Record<string, unknown>;
    };
    expect(note.document).toMatchObject({
      parentId: parent,
      parentNumber,
      noteReason: { code: "price_correction", text: "Agreed rate" },
      creditNotes: [],
    });
    // another organisation's link opens its own document only: none of A's notes or invoice
    const theirs = (await (await use(f.tokens.bIssued)).json()) as { document: Record<string, unknown> };
    expect(theirs.document).toMatchObject({ creditNotes: [], parentId: null });
    expect(JSON.stringify(theirs)).not.toContain(cn);
  });

  it("is declared public, a POST, with no token in the path or query of any route", () => {
    for (const path of ["/api/v1/t/document", "/api/v1/t/document/pdf"])
      expect(ROUTES.find((r) => r.path === path)).toMatchObject({ method: "POST", access: "public" });
    for (const r of ROUTES) {
      // the only path parameters are ids of the session's own offers and invoices; a token is never in a path
      expect(
        r.path
          .replace("/offers/:id", "/offers")
          .replace("/invoices/:id", "/invoices")
          .replace("/receipts/:id", "/receipts")
          // M7.1: a project's and a shared file's ids (the session's own, bound to its client).
          .replace("/projects/:id", "/projects")
          .replace("/files/:id", "/files"),
        r.path,
      ).not.toMatch(/:|\?|token/i);
    }
  });

  it("the token in a query or a path does nothing", async () => {
    const f = await fixtures();
    const viaQuery = await call(`/t/document?token=${f.tokens.aIssued}`, { method: "POST", body: {} });
    expect(viaQuery.status).toBe(400);
    expect((await call(`/t/${f.tokens.aIssued}`)).status).toBe(404);
    expect((await call(`/t/document/${f.tokens.aIssued}`)).status).toBe(404);
  });

  it("a bad body is a 400 with no D1 call", async () => {
    for (const body of [{}, { token: 1 }, { token: null }, { token: "x".repeat(257) }]) {
      const { res, calls } = await counting("/t/document", { body });
      expect(res.status).toBe(400);
      expect(calls).toBe(0);
    }
  });
});

describe("a link is bound to its contact [POR-06, LD55]", () => {
  const closes: [string, (f: Awaited<ReturnType<typeof fixtures>>, c: FxContact) => Promise<void>][] = [
    [
      "portal access turned off",
      async (_f, c) =>
        void (await env.DB.prepare("UPDATE contacts SET portal_access = 0 WHERE id = ?").bind(c.id).run()),
    ],
    [
      "finance access turned off (POR-03)",
      async (_f, c) =>
        void (await env.DB.prepare("UPDATE contacts SET can_see_finance = 0 WHERE id = ?").bind(c.id).run()),
    ],
    [
      "the address changed",
      async (_f, c) =>
        void (await env.DB.prepare("UPDATE contacts SET email = ? WHERE id = ?")
          .bind(`moved-${c.id}@example.test`, c.id)
          .run()),
    ],
    [
      "the contact anonymised",
      async (_f, c) =>
        void (await env.DB.prepare("UPDATE contacts SET anonymised_at = ? WHERE id = ?")
          .bind(Date.now(), c.id)
          .run()),
    ],
    [
      "the client anonymised",
      async (_f, c) =>
        void (await env.DB.prepare(
          "UPDATE clients SET anonymised_at = ? WHERE id = (SELECT client_id FROM contacts WHERE id = ?)",
        )
          .bind(Date.now(), c.id)
          .run()),
    ],
  ];
  for (const [name, close] of closes)
    it(`${name}: the same 404 as an unknown link, counted`, async () => {
      const f = await fixtures();
      const org = await (async () => {
        // a fresh organisation, so closing it does not disturb the shared fixtures
        const clientId = uuidv7();
        await env.DB.prepare(
          "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency) VALUES (?1, ?2, 'L', 'D', 'business', 'IN', 'unregistered', '19', 'INR')",
        )
          .bind(clientId, `CL-Z${++seq}`)
          .run();
        const contactId = uuidv7();
        const email = `z${seq}@example.test`;
        await env.DB.prepare(
          "INSERT INTO contacts (id, client_id, name, email, portal_access, can_see_finance) VALUES (?1, ?2, 'Z', ?3, 1, 1)",
        )
          .bind(contactId, clientId, email)
          .run();
        return {
          clientId,
          contact: { id: contactId, clientId, email, name: "Z", finance: false } as FxContact,
        };
      })();
      void f;
      const token = await link(org.contact, await frozenDoc(org.clientId, "tax_invoice"));
      expect((await use(token)).status).toBe(200);
      await close(f, org.contact);
      const ip = `192.0.2.${100 + seq}`;
      const { res, calls } = await counting("/t/document", { body: { token }, ip });
      expect(res.status).toBe(404);
      expect(await bodyOf(res)).toEqual(NOT_FOUND);
      expect(calls).toBe(2);
      expect((await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip)))?.failures).toBe(1);
      expect((await usePdf(token)).status).toBe(404);
    });

  it("a link names ONE document: it never opens another invoice of the same organisation", async () => {
    const f = await fixtures();
    const one_ = await frozenDoc(f.a.id, "tax_invoice");
    const other = await frozenDoc(f.a.id, "tax_invoice");
    const res = await use(await link(f.a.finance, one_));
    expect(((await res.json()) as { document: { id: string } }).document.id).toBe(one_);
    expect(one_).not.toBe(other);
  });

  it("the database refuses a link that is not bound, or for a draft, another client's document or another client's contact (the trigger of 0044)", async () => {
    const f = await fixtures();
    await expect(
      env.DB.prepare(
        "INSERT INTO doc_access_tokens (token_hash, document_id, purpose, expires_at) VALUES ('h-unbound', ?1, 'view_pay', 9999999999999)",
      )
        .bind(f.a.docs.issued)
        .run(),
    ).rejects.toThrow(/doc_access_tokens_bound_insert/);
    await expect(link(f.a.finance, f.a.docs.draft)).rejects.toThrow(/doc_access_tokens_bound_insert/);
    await expect(link(f.a.finance, f.a.docs.pending)).rejects.toThrow(/doc_access_tokens_bound_insert/);
    await expect(link(f.a.finance, f.b.docs.issued)).rejects.toThrow(/doc_access_tokens_bound_insert/);
    await expect(link(f.b.finance, f.a.docs.issued)).rejects.toThrow(/doc_access_tokens_bound_insert/);
  });
});

describe("tokens are random and stored hashed [POR-06]", () => {
  it("newDocToken: 32 random bytes; docTokenStmt stores SHA-256 and resolves exactly one document", async () => {
    const f = await fixtures();
    const t = newDocToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    const token = await link(f.a.finance, f.a.docs.proforma);
    const stored = await rows<{ token_hash: string; document_id: string; contact_id: string; email: string }>(
      "SELECT token_hash, document_id, contact_id, email FROM doc_access_tokens WHERE token_hash = ?",
      await tokenHash(token),
    );
    expect(stored).toEqual([
      {
        token_hash: await tokenHash(token),
        document_id: f.a.docs.proforma,
        contact_id: f.a.finance.id,
        email: f.a.finance.email,
      },
    ]);
    expect(JSON.stringify(await rows("SELECT * FROM doc_access_tokens"))).not.toContain(token);
    const res = await use(token);
    expect(((await res.json()) as { document: { id: string } }).document.id).toBe(f.a.docs.proforma);
  });

  it("the database can hold only the view_pay purpose (the query asks for it too)", async () => {
    const f = await fixtures();
    await expect(
      env.DB.prepare(
        "INSERT INTO doc_access_tokens (token_hash, document_id, purpose, expires_at, contact_id, client_id, email) VALUES ('h-other', ?1, 'pay_only', 9999999999999, ?2, ?3, ?4)",
      )
        .bind(f.a.docs.issued, f.a.finance.id, f.a.id, f.a.finance.email)
        .run(),
    ).rejects.toThrow(/doc_access_tokens_purpose|CHECK/);
    expect(DOC_READ).toContain("t.purpose = 'view_pay'");
  });
});

describe("everything else is the same 404 [POR-06]", () => {
  it("revoked, expired, void, wrong type (a proposal), unknown and malformed: identical status and body, 2 calls", async () => {
    const f = await fixtures();
    const cases: [string, string][] = [
      ["revoked", f.tokens.aIssuedRevoked],
      ["expired", f.tokens.aIssuedExpired],
      ["void", f.tokens.aVoid],
      ["wrong type (a proposal)", f.tokens.aProposal],
      ["unknown", "A".repeat(43)],
      ["malformed", "not-a-token"],
      ["empty", ""],
      ["a document id instead of a token", f.a.docs.issued],
    ];
    for (const [name, token] of cases) {
      const { res, calls } = await counting("/t/document", { body: { token } });
      expect(res.status, name).toBe(404);
      expect(await bodyOf(res), name).toEqual(NOT_FOUND);
      expect(calls, name).toBe(2);
    }
  });

  it("the status rule is an allow-list: every schema status is either open or closed, and each opens or not accordingly", async () => {
    const f = await fixtures();
    const CLOSED_QUOTES = [
      "draft",
      "pending_approval",
      "void",
      "sent",
      "viewed",
      "accepted",
      "rejected",
      "expired",
      "revised",
    ];
    // the allow-list the SQL really uses: every schema status except the closed ones and the quote statuses
    expect([...CLIENT_INVOICE_STATUSES].sort()).toEqual(
      [...schema.DOCUMENT_STATUSES].filter((s) => !CLOSED_QUOTES.includes(s)).sort(),
    );
    expect(DOC_READ).toContain("d.status IN (");
    expect(DOC_READ).not.toContain("NOT IN");
    for (const status of schema.DOCUMENT_STATUSES) {
      const did = uuidv7();
      // inserted frozen, as a link needs (a draft cannot get one); the quote statuses are never open for an invoice-family document
      await env.DB.prepare(
        // M7.1 L12: frozen now, so a paid or credited one is inside its 30 days after settlement (its own freeze, no allocation).
        "INSERT INTO documents (id, type, status, client_id, currency, frozen_at, series, fy, number, number_display, voided_at, void_reason) VALUES (?1, 'proforma', ?2, ?3, 'INR', ?8, 'p', '2627', ?4, ?5, ?6, ?7)",
      )
        .bind(
          did,
          status,
          f.a.id,
          ++seq + 5000,
          `TH/S/${seq}`,
          status === "void" ? 5 : null,
          status === "void" ? "x" : null,
          Date.now(),
        )
        .run();
      const token = await link(f.a.finance, did);
      const open = (CLIENT_INVOICE_STATUSES as readonly string[]).includes(status);
      expect((await use(token)).status, status).toBe(open ? 200 : 404);
    }
    expect(CLOSED_QUOTES.length).toBeGreaterThan(0);
  });

  it("a voided document stops opening even if it was open when the link was made", async () => {
    const f = await fixtures();
    const doc = await frozenDoc(f.b.id, "tax_invoice");
    const token = await link(f.b.finance, doc);
    // FX-5 (owner decision 2026-10-30, 08-C RA-10): a document the client has opened is never voided (trigger documents_viewed_no_void), so
    // the void lands before the first use here; the link made while it was open stops working.
    await env.DB.prepare(
      "UPDATE documents SET status = 'void', voided_at = ?1, void_reason = 'test' WHERE id = ?2",
    )
      .bind(Date.now(), doc)
      .run();
    expect((await use(token)).status).toBe(404);
    // and once opened, a document can't be voided at all
    const opened = await frozenDoc(f.b.id, "tax_invoice");
    const openedToken = await link(f.b.finance, opened);
    expect((await use(openedToken)).status).toBe(200);
    await expect(
      env.DB.prepare(
        "UPDATE documents SET status = 'void', voided_at = ?1, void_reason = 'test' WHERE id = ?2",
      )
        .bind(Date.now(), opened)
        .run(),
    ).rejects.toThrow(/documents_viewed_no_void/);
  });
});

describe("the first view and the audit rows [NFR-9, Q1 = A]", () => {
  it("viewed_at is set once, by the first use", async () => {
    const f = await fixtures();
    const doc = await frozenDoc(f.a.id, "tax_invoice");
    const token = await link(f.a.finance, doc);
    expect(
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc))?.v,
    ).toBeNull();
    await use(token);
    const first = (await one<{ v: number }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc))?.v;
    expect(first).toBeGreaterThan(0);
    await use(token);
    expect((await one<{ v: number }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc))?.v).toBe(
      first,
    );
  });

  it("a valid use writes one doc_token.use row (actor type contact, the contact the link is bound to, the document) and one access row; a second use within 15 minutes an access row only (L11)", async () => {
    const f = await fixtures();
    // A fresh document and link: the shared fixtures' link was used by earlier tests within the 15 minutes.
    const fresh = await frozenDoc(f.a.id, "tax_invoice");
    const token = await link(f.a.finance, fresh);
    await call("/t/document", {
      body: { token },
      ip: "192.0.2.81",
      headers: { "cf-ray": "ray-doc-1", "User-Agent": "doc-agent" },
    });
    await call("/t/document", { body: { token }, headers: { "cf-ray": "ray-doc-2" } });
    expect(
      await rows(
        "SELECT actor_type, actor_id, role, action, entity_type, entity_id, ip, user_agent FROM audit_log WHERE request_id = 'ray-doc-1'",
      ),
    ).toEqual([
      {
        actor_type: "contact",
        actor_id: f.a.finance.id,
        role: null,
        action: "doc_token.use",
        entity_type: "document",
        entity_id: fresh,
        ip: "192.0.2.81",
        user_agent: "doc-agent",
      },
    ]);
    expect(await countOf("audit_log", "request_id = 'ray-doc-2' AND action = 'doc_token.use'")).toBe(0);
    expect(
      await rows("SELECT realm, actor_id, route, status FROM access_log WHERE request_id = 'ray-doc-1'"),
    ).toEqual([{ realm: "portal", actor_id: f.a.finance.id, route: "/api/v1/t/document", status: 200 }]);
    expect(await countOf("access_log", "request_id = 'ray-doc-2'")).toBe(1);
    // After 15 minutes the next use is audited again (the audit log is append-only, so the Worker's clock moves 16 minutes on instead).
    const real = Date.now();
    const clock = vi.spyOn(Date, "now").mockImplementation(() => real + 16 * 60_000);
    try {
      await call("/t/document", { body: { token }, headers: { "cf-ray": "ray-doc-3" } });
    } finally {
      clock.mockRestore();
    }
    expect(await countOf("audit_log", "request_id = 'ray-doc-3' AND action = 'doc_token.use'")).toBe(1);
    expect(await countOf("audit_log", `entity_id = '${fresh}' AND action = 'doc_token.use'`)).toBe(2);
  });

  it("a failed check writes its counter and an access row (404) and NO audit row", async () => {
    const before = await countOf("audit_log");
    const ip = "192.0.2.82";
    const res = await call("/t/document", {
      body: { token: "q".repeat(43) },
      ip,
      headers: { "cf-ray": "ray-doc-bad" },
    });
    expect(res.status).toBe(404);
    expect(await countOf("audit_log")).toBe(before);
    expect(
      await rows("SELECT actor_id, route, status FROM access_log WHERE request_id = 'ray-doc-bad'"),
    ).toEqual([{ actor_id: null, route: "/api/v1/t/document", status: 404 }]);
    expect((await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip)))?.failures).toBe(1);
  });
});

describe("the wall clock of the summary (local; the staging reading is the gate)", () => {
  it("a 100-line invoice is one read of the frozen row and its lines, summarised without the envelope", async () => {
    const f = await fixtures();
    const id = uuidv7();
    await env.DB.prepare(
      "INSERT INTO documents (id, type, status, client_id, currency, subtotal_minor, taxable_minor, total_minor, balance_minor) VALUES (?1, 'tax_invoice', 'draft', ?2, 'INR', 100000, 100000, 118000, 0)",
    )
      .bind(id, f.a.id)
      .run();
    await env.DB.batch(
      Array.from({ length: 100 }, (_, i) =>
        env.DB.prepare(
          "INSERT INTO document_lines (id, document_id, position, description, qty_milli, unit, rate_minor, taxable_minor, gst_rate_bp, cgst_minor, sgst_minor, line_total_minor, sac) VALUES (?1, ?2, ?3, ?4, 1000, 'fixed', 1000, 1000, 1800, 90, 90, 1180, '998313')",
        ).bind(uuidv7(), id, i + 1, `Line ${i + 1} of a long invoice`),
      ),
    );
    await env.DB.prepare(
      "UPDATE documents SET status = 'issued', series = 'inv-t', fy = '2627', number = 4242, number_display = 'TH/T/4242', frozen_at = 1000, issue_date = '2026-11-05', due_date = '2026-11-12', balance_minor = 118000 WHERE id = ?1",
    )
      .bind(id)
      .run();
    const token = await link(f.a.finance, id);
    const t0 = performance.now();
    const res = await use(token);
    const ms = Math.round((performance.now() - t0) * 10) / 10;
    expect(res.status).toBe(200);
    expect(((await res.json()) as { document: { lines: unknown[] } }).document.lines).toHaveLength(100);
    expect(ms).toBeLessThan(2_000);
    console.info(`[M5.4 wall clock ms] portal summary of 100 lines: ${ms}`);
  });
});

describe("the PDF behind the link [POR-06, M4.5 headers]", () => {
  it("409 pdf_pending until it exists; then the bytes as an attachment, never rendered, never cached, never sniffed", async () => {
    const f = await fixtures();
    const none = await frozenDoc(f.a.id, "tax_invoice");
    const pending = await usePdf(await link(f.a.finance, none));
    expect(pending.status).toBe(409);
    expect(((await bodyOf(pending)).error as { code: string }).code).toBe("pdf_pending");
    // a PDF not delivered yet is not a view (lead, FX-5 fix round 1, question 2)
    expect(
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", none))?.v ?? null,
    ).toBeNull();
    const key = `docs/tax_invoice/2026-27/${9000 + ++seq}-v1.pdf`;
    await env.DOCS.put(key, "%PDF-1.4 test");
    const doc = await frozenDoc(f.a.id, "tax_invoice", { pdfKey: key });
    const res = await usePdf(await link(f.a.finance, doc));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("%PDF-1.4 test");
    expect(res.headers.get("Content-Type")).toBe("application/pdf");
    // M7.5 (C3b, L12): the shared download headers (contentDisposition: both filename forms; `default-src 'none'; sandbox`)
    expect(res.headers.get("Content-Disposition")).toMatch(
      /^attachment; filename="TH-T-\d+-v1\.pdf"; filename\*=UTF-8''TH-T-\d+-v1\.pdf$/,
    );
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("Content-Security-Policy")).toBe("default-src 'none'; sandbox");
  });
  it("FX-5 (early check 2; 08-C RA-10): opening the PDF through the link records the first view before the answer, once; a bad link writes none", async () => {
    const f = await fixtures();
    const viewedAt = async (id: string) =>
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", id))?.v ?? null;
    const key = `docs/tax_invoice/2026-27/${9000 + ++seq}-v1.pdf`;
    await env.DOCS.put(key, "%PDF-1.4 view");
    const doc = await frozenDoc(f.a.id, "tax_invoice", { pdfKey: key });
    const token = await link(f.a.finance, doc);
    const res = await usePdf(token);
    expect(res.status).toBe(200);
    await res.arrayBuffer();
    const first = await viewedAt(doc);
    expect(first).not.toBeNull();
    const again = await usePdf(token);
    expect(again.status).toBe(200);
    await again.arrayBuffer();
    expect(await viewedAt(doc)).toBe(first);
    const other = await frozenDoc(f.a.id, "tax_invoice", { pdfKey: key });
    expect((await usePdf(`${token}x`)).status).toBe(404);
    expect(await viewedAt(other)).toBeNull();
  });
  it("review L1: a tax invoice voided after the link was checked is the 404, read again in the batch of the view; R2 not read, no view, not counted", async () => {
    const f = await fixtures();
    const key = `docs/tax_invoice/2026-27/${9000 + ++seq}-v1.pdf`;
    await env.DOCS.put(key, "%PDF-1.4 raced");
    const doc = await frozenDoc(f.a.id, "tax_invoice", { pdfKey: key });
    const token = await link(f.a.finance, doc);
    const ip = "192.0.2.84";
    const voidIt = () =>
      env.DB.prepare(
        "UPDATE documents SET status = 'void', voided_at = ?1, void_reason = 'test' WHERE id = ?2",
      )
        .bind(Date.now(), doc)
        .run();
    const get = vi.spyOn(env.DOCS, "get");
    try {
      const res = await call(
        "/t/document/pdf",
        { body: { token }, ip, headers: { "cf-ray": "ray-doc-l1" } },
        withDb(beforeBatch(env.DB, 2, voidIt)),
      );
      expect(res.status).toBe(404);
      expect(await bodyOf(res)).toEqual(NOT_FOUND);
      expect(get).not.toHaveBeenCalled();
    } finally {
      get.mockRestore();
    }
    expect(
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc))?.v ?? null,
    ).toBeNull();
    expect(await rows("SELECT status FROM access_log WHERE request_id = 'ray-doc-l1'")).toEqual([
      { status: 404 },
    ]);
    expect(await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip))).toBeNull();
  });
  it("full audit AU12: the summary of a tax invoice voided after the link was checked is the 404; no view, no audit row, one 404 access row, not counted", async () => {
    const f = await fixtures();
    const doc = await frozenDoc(f.a.id, "tax_invoice");
    const token = await link(f.a.finance, doc);
    const ip = "192.0.2.85";
    const voidIt = () =>
      env.DB.prepare(
        "UPDATE documents SET status = 'void', voided_at = ?1, void_reason = 'test' WHERE id = ?2",
      )
        .bind(Date.now(), doc)
        .run();
    const res = await call(
      "/t/document",
      { body: { token }, ip, headers: { "cf-ray": "ray-doc-au12" } },
      withDb(beforeBatch(env.DB, 2, voidIt)),
    );
    expect(res.status).toBe(404);
    expect(await bodyOf(res)).toEqual(NOT_FOUND);
    expect(
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc))?.v ?? null,
    ).toBeNull();
    expect(
      await rows("SELECT 1 FROM audit_log WHERE action = 'doc_token.use' AND entity_id = ?", doc),
    ).toEqual([]);
    expect(await rows("SELECT status FROM access_log WHERE request_id = 'ray-doc-au12'")).toEqual([
      { status: 404 },
    ]);
    expect(await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip))).toBeNull();
  });
  it("full audit AU12: the link revoked after it was checked is the 404 too; nothing changes in the gap serves the page from the re-read, with the view", async () => {
    const f = await fixtures();
    const doc = await frozenDoc(f.a.id, "tax_invoice");
    const token = await link(f.a.finance, doc);
    const revoke = () =>
      env.DB.prepare("UPDATE doc_access_tokens SET revoked_at = ?1 WHERE document_id = ?2")
        .bind(Date.now(), doc)
        .run();
    const gone = await call(
      "/t/document",
      { body: { token }, ip: "192.0.2.86" },
      withDb(beforeBatch(env.DB, 2, revoke)),
    );
    expect(gone.status).toBe(404);
    const doc2 = await frozenDoc(f.a.id, "tax_invoice");
    const token2 = await link(f.a.finance, doc2);
    const ok = await call(
      "/t/document",
      { body: { token: token2 }, ip: "192.0.2.87", headers: { "cf-ray": "ray-doc-au12-ok" } },
      withDb(beforeBatch(env.DB, 2, async () => {})),
    );
    expect(ok.status).toBe(200);
    expect(((await bodyOf(ok)).document as { id: string }).id).toBe(doc2);
    expect(
      (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", doc2))?.v,
    ).not.toBeNull();
    expect(await rows("SELECT status FROM access_log WHERE request_id = 'ray-doc-au12-ok'")).toEqual([
      { status: 200 },
    ]);
  });
  it("a bad link is the same 404 and counts", async () => {
    const ip = "192.0.2.83";
    const res = await call("/t/document/pdf", { body: { token: "z".repeat(43) }, ip });
    expect(res.status).toBe(404);
    expect((await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip)))?.failures).toBe(1);
  });
});

describe("failed checks count per address; a blocked address writes nothing [POR-06]", () => {
  it("20 failures block the address: even a valid link is a 429 in ONE call and nothing is written", async () => {
    const f = await fixtures();
    const ip = "192.0.2.91";
    for (let i = 0; i < PORTAL_FAIL_LIMIT; i++) expect((await use(`wrong-${i}`, { ip })).status).toBe(404);
    const before = {
      ...(await writes()),
      counters: JSON.stringify(await rows("SELECT * FROM auth_attempts ORDER BY key")),
    };
    const { res, calls } = await counting("/t/document", { body: { token: f.tokens.aIssued }, ip });
    expect(res.status).toBe(429);
    expect(calls).toBe(1);
    expect(Number(res.headers.get("Retry-After"))).toBeGreaterThan(0);
    expect({
      ...(await writes()),
      counters: JSON.stringify(await rows("SELECT * FROM auth_attempts ORDER BY key")),
    }).toEqual(before);
    expect((await use(f.tokens.aIssued, { ip: "192.0.2.92" })).status).toBe(200); // another address is fine
  });

  it("failed sign-in links and failed document links share the address's counter", async () => {
    const ip = "192.0.2.93";
    for (let i = 0; i < 10; i++) await call("/auth/magic/verify", { body: { token: `m-${i}` }, ip });
    for (let i = 0; i < 10; i++) await use(`d-${i}`, { ip });
    expect((await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip)))?.failures).toBe(20);
    expect((await use("one-more", { ip })).status).toBe(429);
  });
});

describe("M7.1 L12: a link ends 30 days after the document is settled", () => {
  /** A paid invoice whose only allocation was made `ago` ms before now (a confirmed payment, as M6.1 records one). */
  async function paidAgo(orgId: string, ago: number, status = "paid") {
    const owner = uuidv7();
    await env.DB.prepare(
      "INSERT INTO staff_users (id, email, name, role, status) VALUES (?1, ?2, 'Owner', 'owner', 'active')",
    )
      .bind(owner, `${owner}@example.test`)
      .run();
    const doc = await frozenDoc(orgId, "tax_invoice");
    const pid = uuidv7();
    await env.DB.prepare(
      `INSERT INTO payments (id, client_id, kind, provider, status, currency, amount_minor, received_on, mode, recorded_by, recorded_at, verified_by, verified_at)
       VALUES (?1, ?2, 'payment', 'manual', 'confirmed', 'INR', 100000, '2026-11-02', 'neft', ?3, 1000, ?3, 1000)`,
    )
      .bind(pid, orgId, owner)
      .run();
    await env.DB.prepare(
      "INSERT INTO payment_allocations (id, payment_id, document_id, amount_minor, kind, created_at) VALUES (?1, ?2, ?3, 100000, 'allocate', ?4)",
    )
      .bind(uuidv7(), pid, doc, Date.now() - ago)
      .run();
    const paid = status === "paid" ? 118000 : 100000;
    await env.DB.prepare(
      "UPDATE documents SET status = ?2, paid_minor = ?3, balance_minor = 118000 - ?3, updated_at = updated_at + 1 WHERE id = ?1",
    )
      .bind(doc, status, paid)
      .run();
    return doc;
  }

  it("29 days after full payment it opens; 31 days after it is the 404, NOT counted on p:fail: (review 1, L3), while a wrong token still counts; a refund that reopens the balance opens it again", async () => {
    const f = await fixtures();
    const DAY_MS = 86_400_000;
    expect((await use(await link(f.a.finance, await paidAgo(f.a.id, 29 * DAY_MS)))).status).toBe(200);
    const ip = "192.0.2.171";
    const failKey = await portalFailKey(env.PORTAL_KEY_PEPPER, ip);
    const oldToken = await link(f.a.finance, await paidAgo(f.a.id, 31 * DAY_MS));
    const old = await use(oldToken, { ip, headers: { "cf-ray": "ray-l3-ended" } });
    expect(old.status).toBe(404);
    expect(await bodyOf(old)).toEqual(NOT_FOUND);
    expect(await attemptsRow(failKey)).toBeNull();
    // One access row (404, the link's contact), and nothing else.
    expect(await rows("SELECT status, actor_id FROM access_log WHERE request_id = 'ray-l3-ended'")).toEqual([
      { status: 404, actor_id: f.a.finance.id },
    ]);
    // The same ended link through Pay now, the PDF and "I've paid": the 404, still not counted.
    for (const path of ["/t/document/pay", "/t/document/pdf", "/t/document/paid-notice"]) {
      const body =
        path === "/t/document/pdf"
          ? { token: oldToken }
          : path === "/t/document/pay"
            ? { token: oldToken, amountMinor: 1000 }
            : { token: oldToken, amountMinor: 1000, paidOn: "2026-11-04", reference: "UTRL3" };
      const res = await call(path, { body, ip });
      expect(res.status, path).toBe(404);
    }
    expect(await attemptsRow(failKey)).toBeNull();
    // A wrong token from the same address still counts.
    expect((await use("w".repeat(43), { ip })).status).toBe(404);
    expect((await attemptsRow(failKey))?.failures).toBe(1);
    // M6.5 L1: a refund releases the allocation and the status leaves `paid`: the link opens again whatever the old allocation's age.
    expect(
      (await use(await link(f.a.finance, await paidAgo(f.a.id, 365 * DAY_MS, "partially_paid")))).status,
    ).toBe(200);
  });
});

describe("M7.1 L13: the PDF is served only from the state read in the view's batch", () => {
  async function pdfDoc(orgId: string, withPdf: boolean) {
    const key = `docs/tax_invoice/2026-27/${9500 + ++seq}-v1.pdf`;
    await env.DOCS.put(key, "%PDF-1.4 l13");
    const doc = await frozenDoc(orgId, "tax_invoice", withPdf ? { pdfKey: key } : {});
    return { doc, key };
  }
  const viewedAt = async (id: string) =>
    (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", id))?.v ?? null;

  it("a link revoked, or its contact's finance turned off, after the link was checked: the 404, R2 not read, no view, not counted", async () => {
    const f = await fixtures();
    for (const change of ["revoke", "finance"] as const) {
      const who = await extraContact(f.a.id, { finance: true });
      const { doc } = await pdfDoc(f.a.id, true);
      const token = await link(who, doc);
      const ip = change === "revoke" ? "192.0.2.172" : "192.0.2.173";
      const apply = () =>
        change === "revoke"
          ? env.DB.prepare("UPDATE doc_access_tokens SET revoked_at = ?1 WHERE document_id = ?2")
              .bind(Date.now(), doc)
              .run()
          : env.DB.prepare("UPDATE contacts SET can_see_finance = 0 WHERE id = ?1").bind(who.id).run();
      const get = vi.spyOn(env.DOCS, "get");
      try {
        const res = await call(
          "/t/document/pdf",
          { body: { token }, ip },
          withDb(beforeBatch(env.DB, 2, apply)),
        );
        expect(res.status, change).toBe(404);
        expect(await bodyOf(res), change).toEqual(NOT_FOUND);
        expect(get, change).not.toHaveBeenCalled();
      } finally {
        get.mockRestore();
      }
      expect(await viewedAt(doc), change).toBeNull();
      expect(await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip)), change).toBeNull();
    }
  });

  it("a PDF that finished after the link was checked is served from the state read (not the earlier read's empty key)", async () => {
    const f = await fixtures();
    const { doc, key } = await pdfDoc(f.a.id, false);
    const token = await link(f.a.finance, doc);
    const finish = () =>
      env.DB.prepare("UPDATE documents SET pdf_r2_key = ?2 WHERE id = ?1").bind(doc, key).run();
    const res = await call("/t/document/pdf", { body: { token } }, withDb(beforeBatch(env.DB, 2, finish)));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("%PDF-1.4 l13");
    expect(await viewedAt(doc)).not.toBeNull();
  });
});

describe("P-C13 (08-C RA-10): a PDF view is written only once the stored PDF has been read", () => {
  const viewedAt = async (id: string) =>
    (await one<{ v: number | null }>("SELECT viewed_at AS v FROM documents WHERE id = ?", id))?.v ?? null;
  const voidNow = (id: string) => () =>
    env.DB.prepare("UPDATE documents SET status = 'void', voided_at = ?1, void_reason = 'test' WHERE id = ?2")
      .bind(Date.now(), id)
      .run();
  /** A tax invoice whose row records a PDF key; `stored` puts the object in R2 too. */
  async function keyed(orgId: string, stored: boolean) {
    const key = `docs/tax_invoice/2026-27/${9700 + ++seq}-v1.pdf`;
    if (stored) await env.DOCS.put(key, "%PDF-1.4 c13");
    return frozenDoc(orgId, "tax_invoice", { pdfKey: key });
  }

  it("signed in: a key with no object is the plain 404, viewed_at stays NULL, logged with the request id only", async () => {
    const f = await fixtures();
    const doc = await keyed(f.a.id, false);
    const { cookie } = await sessionFor(f.a.finance);
    const spy = spyConsole();
    try {
      const res = await call(`/invoices/${doc}/pdf`, { cookie });
      expect(res.status).toBe(404);
      expect(await bodyOf(res)).toEqual(NOT_FOUND);
    } finally {
      spy.stop();
    }
    expect(await viewedAt(doc)).toBeNull();
    expect(spy.lines.filter((l) => l.includes("pdf object missing"))).toHaveLength(1);
    expect(spy.lines.some((l) => l.includes("docs/tax_invoice"))).toBe(false);
  });

  it("signed in: a void landing after the R2 read is the 404, no view; with nothing in between it is served with the view", async () => {
    const f = await fixtures();
    const { cookie } = await sessionFor(f.a.finance);
    const doc = await keyed(f.a.id, true);
    // batch 1 reads the row, then R2, then batch 2 writes the view: the void lands just before batch 2
    const res = await call(`/invoices/${doc}/pdf`, { cookie }, withDb(beforeBatch(env.DB, 2, voidNow(doc))));
    expect(res.status).toBe(404);
    expect(await bodyOf(res)).toEqual(NOT_FOUND);
    expect(await viewedAt(doc)).toBeNull();
    const ok = await keyed(f.a.id, true);
    const served = await call(`/invoices/${ok}/pdf`, { cookie });
    expect(served.status).toBe(200);
    expect(await served.text()).toBe("%PDF-1.4 c13");
    expect(await viewedAt(ok)).not.toBeNull();
  });

  it("link: a key with no object is the 404 with one 404 access row; no view, no doc_token row, not counted", async () => {
    const f = await fixtures();
    const doc = await keyed(f.a.id, false);
    const token = await link(f.a.finance, doc);
    const ip = "192.0.2.191";
    const spy = spyConsole();
    try {
      const res = await call("/t/document/pdf", {
        body: { token },
        ip,
        headers: { "cf-ray": "ray-c13-gone" },
      });
      expect(res.status).toBe(404);
      expect(await bodyOf(res)).toEqual(NOT_FOUND);
    } finally {
      spy.stop();
    }
    expect(await viewedAt(doc)).toBeNull();
    expect(await rows("SELECT status FROM access_log WHERE request_id = 'ray-c13-gone'")).toEqual([
      { status: 404 },
    ]);
    expect(
      await rows("SELECT 1 FROM audit_log WHERE action = 'doc_token.use' AND entity_id = ?", doc),
    ).toEqual([]);
    expect(await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip))).toBeNull();
    expect(spy.lines.filter((l) => l.includes("pdf object missing"))).toHaveLength(1);
  });

  it("link: a void landing after the R2 read is the 404 with one 404 access row; no view, not counted", async () => {
    const f = await fixtures();
    const doc = await keyed(f.a.id, true);
    const token = await link(f.a.finance, doc);
    const ip = "192.0.2.192";
    const get = vi.spyOn(env.DOCS, "get");
    let res: Response;
    try {
      // batch 1 opens the link, batch 2 reads the state, then R2, then batch 3 writes the view: the void lands just before batch 3
      res = await call(
        "/t/document/pdf",
        { body: { token }, ip, headers: { "cf-ray": "ray-c13-void" } },
        withDb(beforeBatch(env.DB, 3, voidNow(doc))),
      );
      expect(get).toHaveBeenCalled();
    } finally {
      get.mockRestore();
    }
    expect(res.status).toBe(404);
    expect(await bodyOf(res)).toEqual(NOT_FOUND);
    expect(await viewedAt(doc)).toBeNull();
    expect(await rows("SELECT status FROM access_log WHERE request_id = 'ray-c13-void'")).toEqual([
      { status: 404 },
    ]);
    expect(await attemptsRow(await portalFailKey(env.PORTAL_KEY_PEPPER, ip))).toBeNull();
  });
});

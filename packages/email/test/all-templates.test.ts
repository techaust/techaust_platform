// Every email template in one suite (ADM-MAIL-01; M7.2 run file G and I "Templates"): each `EMAIL_TEMPLATES` entry and its variants (the five reminder
// stages, the three two-step changes, both currencies of a document email) rendered from the shared fixtures (`@techaust/email/fixtures`, made-up data on
// example.test) to file snapshots of the HTML and the plain text, so a reviewer can open any of them. Then the rules every email keeps in real mail clients
// (`emailClientProblems`), and the non-transactional footer: the digest alone carries S2 and S3; no transactional email does.
import { EMAIL_TEMPLATES, type EmailTemplate } from "@techaust/core/email-templates";
import { INVOICE_EMAIL_DATA } from "@techaust/core/invoice-email";
import { describe, expect, it } from "vitest";
import { DEED_SIGNED_KEYS } from "../src/deeds.ts";
import { sampleData } from "../src/fixtures.ts";
import { renderEmail, vmlButtonWidth, WHY, whyLineFor } from "../src/index.ts";
import { REFUND_REVERSED_KEYS, REFUND_SENT_KEYS } from "../src/notifications.ts";
import { RECEIPT_SENT_KEYS } from "../src/receipts.ts";
import { REQUEST_RECEIVED_KEYS } from "../src/requests.ts";
import { innerOf } from "../src/templates.ts";
import { emailClientProblems } from "./client-problems.ts";
import { cutFirst, decodeEntities, stripMarkup } from "./html-text.ts";

const OPTS = { assetBase: "https://assets.example.test/brand/" };
const WHO = { name: "Sample Owner", role: "owner" };
const TIME = "5 Nov 2026, 10:00 IST";
const S2 = "Why you're receiving this: you're an owner of TecHaust admin and the weekly digest is on.";
const S3 = "Switch off the weekly digest";

type Case = { name: string; template: EmailTemplate; data: Record<string, string> };

/** The emails to a client's portal contacts (07-ZX X36). */
const CLIENT: readonly string[] = [
  "invoice.sent",
  "proforma.sent",
  "credit_note.sent",
  "debit_note.sent",
  "reminder.sent",
  "receipt.sent",
  "refund.sent",
  "refund.reversed",
  "deed.signed",
  "offer.sent",
  "offer.accepted.client",
  "request.received",
];

/** The words of an email's HTML as a reader sees them: no head, hidden preheader, Outlook-only copy or tags; entities read. */
const shownWords = (html: string): string[] =>
  decodeEntities(stripMarkup(cutFirst(cutFirst(html, "<head", "</head>"), "<div data-preheader", "</div>")))
    .toLowerCase()
    .match(/[\p{L}\p{N}]+/gu) ?? [];
const textWords = (text: string): string[] => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
/** the words of `a` that never appear in `b` (each once; an HTML line may repeat words the text says once, as the lead alert's subtitle) */
const missing = (a: string[], b: string[]): string[] => {
  const has = new Set(b);
  return [...new Set(a.filter((w) => !has.has(w)))];
};

/** The variants: a template's own fixture, plus the shapes a template branches on. */
function cases(): Case[] {
  const out: Case[] = [];
  for (const t of EMAIL_TEMPLATES) {
    // final-sweep-10 S-L1: the fixtures themselves carry the client's name every client email's "why" line needs (07-ZX X36)
    const base = sampleData(t, WHO, TIME);
    out.push({ name: t, template: t, data: base });
    if (t === "reminder.sent") {
      const stages: [string, string, string][] = [
        ["before", "before", "3"],
        ["on", "on", "0"],
        ["second", "after", "7"],
        ["final", "after", "14"],
      ];
      for (const [stage, when, offset] of stages)
        out.push({ name: `${t}.${stage}`, template: t, data: { ...base, when, offset_days: offset } });
    }
    if (t === "staff.2fa_change")
      for (const change of ["recovery_code_used", "reset_by_owner", "password_changed"])
        out.push({ name: `${t}.${change}`, template: t, data: { ...base, change } });
    if (t === "invoice.sent")
      out.push({
        name: `${t}.usd`,
        template: t,
        data: { ...base, total: "$1,200.00", balance: "$1,200.00", number: "TH/EXP/2627/0001" },
      });
    // final-sweep-10 S-L1: the fixture is the list case ("View invoices", no credit note); the invoice case opens one invoice and names its credit note
    if (t === "refund.sent")
      out.push({
        name: `${t}.invoice`,
        template: t,
        data: {
          ...base,
          document_number: "TH/INV/2627/0001",
          credit_note_number: "TH/CN/2627/0001",
          url: "https://example.test/sample/invoices/1",
          button: "View invoice",
        },
      });
  }
  return out;
}

const file = (name: string, ext: "html" | "txt") => `./__snapshots__/all/${name.replaceAll(".", "-")}.${ext}`;

describe("every email template (ADM-MAIL-01)", () => {
  const all = cases();

  it("has a fixture for every template (a template without one fails here)", () => {
    for (const t of EMAIL_TEMPLATES)
      expect(Object.keys(sampleData(t, WHO, TIME)).length, t).toBeGreaterThan(0);
    // 5 reminder stages (the fixture's "after" plus four), 4 two-step changes (portal-10 D-N1: password changed)
    expect(all.filter((c) => c.template === "reminder.sent")).toHaveLength(5);
    expect(all.filter((c) => c.template === "staff.2fa_change")).toHaveLength(4);
  });

  for (const c of all) {
    it(`${c.name}: HTML and text snapshots, and the mail-client rules`, async () => {
      const r = renderEmail(c.template, c.data, OPTS);
      await expect(r.html).toMatchFileSnapshot(file(c.name, "html"));
      await expect(r.text).toMatchFileSnapshot(file(c.name, "txt"));
      expect(emailClientProblems(r.html, r.text), c.name).toEqual([]);
    });
  }

  it("only the weekly digest is non-transactional; it alone carries S2 and the S3 switch-off link, in the footer", () => {
    for (const c of all) {
      const r = renderEmail(c.template, c.data, OPTS);
      if (c.template === "digest.weekly") {
        expect(r.nonTransactional).toBe(true);
        const footer = r.html.slice(r.html.lastIndexOf('class="ln" style="border-top'));
        expect(footer).toContain("Why you&#39;re receiving this");
        expect(footer).toContain(`>${S3}</a>`);
        expect(r.text).toContain(S2);
        expect(r.text).toContain(`${S3}:\n`);
      } else {
        expect(r.nonTransactional, c.name).toBe(false);
        expect(r.text, c.name).not.toContain(S2);
        expect(r.text, c.name).not.toContain(S3);
      }
    }
  });

  it("portal-10 D-C6: the plain text says what the HTML shows, word for word, for every template and variant", () => {
    for (const c of all) {
      const r = renderEmail(c.template, c.data, OPTS);
      const heading = textWords(stripMarkup(innerOf(r.html, "<h1", "</h1>") ?? "", ""));
      // the HTML's words bar its heading (the subject) are all in the text; the text's words are all in the HTML (07-ZX X32: the text's "link
      // below" is the HTML's "button below")
      const html = shownWords(r.html);
      const text = textWords(r.text.replaceAll("with the link below", "with the button below"));
      expect(missing(html, [...text, ...heading]), `${c.name}: HTML words missing from the text`).toEqual([]);
      expect(missing(text, html), `${c.name}: text words missing from the HTML`).toEqual([]);
      // the text never starts with a bare button line (the staff notification's did: D-C6)
      expect(r.text.split("\n")[0], c.name).not.toMatch(/^[^.]{1,40}:$/);
    }
  });

  it("07-ZX X36, ZX-S7: the why line by reader, in the HTML footer and the text after '-- '", () => {
    for (const c of all) {
      const r = renderEmail(c.template, c.data, OPTS);
      const why = whyLineFor(c.template, c.data);
      if (
        c.template === "staff.invite" ||
        c.template === "digest.weekly" ||
        c.template === "staff.notification"
      )
        expect(why, c.name).toBeUndefined();
      else if (c.template === "lead.acknowledgement" || c.template === "lead.reply")
        expect(why, c.name).toBe(WHY.website);
      else if (CLIENT.includes(c.template)) expect(why, c.name).toBe(WHY.client("Sample Company"));
      else if (c.template === "portal.magic_link")
        expect(why, c.name).toBe(WHY.client(c.data.org_name ?? ""));
      else expect(why, c.name).toBe(WHY.staff);
      if (!why) continue;
      const footer = r.html.slice(r.html.lastIndexOf('class="ln" style="border-top'));
      expect(footer.replaceAll("&#39;", "'"), c.name).toContain(why);
      expect(r.text, c.name).toContain(`\n\n-- \n${why}\n`);
    }
    // a client email without the client's name carries no client line (never a guessed name)
    expect(whyLineFor("invoice.sent", {})).toBeUndefined();
    expect(WHY.client("Sample Company")).toBe(
      "You're receiving this because you're a contact of Sample Company in the TecHaust client portal.",
    );
    expect(WHY.website).toBe("You're receiving this because you sent us a message on techaust.com.");
    expect(WHY.staff).toBe("You're receiving this because you're a member of TecHaust admin.");
  });

  it("final-sweep-10 S-L1: every client email's fixture names the sample client; the refund fixtures carry the list button", () => {
    for (const t of CLIENT)
      expect(sampleData(t as EmailTemplate, WHO, TIME).client_name, t).toBe("Sample Company");
    for (const t of ["refund.sent", "refund.reversed"] as const) {
      const d = sampleData(t, WHO, TIME);
      expect(d.button, t).toBe("View invoices");
      expect(d.url, t).toBe("https://example.test/sample/invoices");
      expect(renderEmail(t, d, OPTS).html, t).toContain(">View invoices</a>");
    }
    // the team's acceptance notice is not a client email: no client name in its fixture
    expect(sampleData("offer.accepted.staff", WHO, TIME).client_name).toBeUndefined();
  });

  it("core-10 (07-ZX X36, R-D2): every client email's data list carries client_name, the key the why line reads", () => {
    const lists: [string, readonly string[]][] = [
      ...(
        ["invoice.sent", "proforma.sent", "credit_note.sent", "debit_note.sent", "reminder.sent"] as const
      ).map((t): [string, readonly string[]] => [t, INVOICE_EMAIL_DATA[t]]),
      ["receipt.sent", RECEIPT_SENT_KEYS],
      ["refund.sent", REFUND_SENT_KEYS],
      ["refund.reversed", REFUND_REVERSED_KEYS],
      ["deed.signed", DEED_SIGNED_KEYS],
      ["request.received", REQUEST_RECEIVED_KEYS],
    ];
    for (const [t, keys] of lists) {
      expect(keys, t).toContain("client_name");
      expect(CLIENT, t).toContain(t);
    }
  });

  it("portal-10 D-V18: the Outlook button is as wide as its label, never under 200 px", () => {
    expect(vmlButtonWidth("Sign in")).toBe(200);
    expect(vmlButtonWidth("View payment request")).toBeGreaterThanOrEqual(20 * 9.5 + 48);
    for (const c of all) {
      const r = renderEmail(c.template, c.data, OPTS);
      for (const m of r.html.matchAll(/width:(\d+)px;" arcsize[\s\S]*?font-weight:bold;">([^<]+)<\/center>/g))
        expect(Number(m[1]), `${c.name}: ${m[2]}`).toBe(
          vmlButtonWidth((m[2] ?? "").replaceAll("&amp;", "&")),
        );
    }
  });

  it("portal-10 D-V15: dates, times and '{number} v{n}' never break at their spaces in the HTML body (the heading keeps its spaces)", () => {
    for (const c of all) {
      // (the heading is set large: held together there, "(TH/PRP/2627/0001 v2)" would run past a phone's width, so it is left out here)
      const body = (renderEmail(c.template, c.data, OPTS).html.split("<body")[1] ?? "").replace(
        /<h1[\s\S]*?<\/h1>/,
        "",
      );
      const shown = body.replace(/<[^>]+>/g, "\u0000");
      expect(shown, c.name).not.toMatch(
        /\b\d{1,2} (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]* \d{4}\b/,
      );
      expect(shown, c.name).not.toMatch(/\b\d{1,2}:\d{2} IST\b/);
      expect(shown, c.name).not.toMatch(/\S v\d+\b/);
    }
  });

  it("a staff notification says its title once (subject and heading), with S4 in the footer", () => {
    const r = renderEmail("staff.notification", sampleData("staff.notification", WHO, TIME), OPTS);
    const title = "TH/PRP/2627/0001 was opened by the client";
    expect(r.subject).toBe(title);
    // the <title> and the heading; the hidden preheader and the article's name (portal-10) aren't shown text
    const shown = r.html
      .replace(/<div data-preheader[^>]*>[\s\S]*?<\/div>/, "")
      .replace(/ aria-label="[^"]*"/, "");
    expect(shown.split(title).length - 1).toBe(2);
    const footer = r.html.slice(r.html.lastIndexOf('class="ln" style="border-top'));
    expect(footer).toContain("notification settings");
  });

  it("the digest sets one line per currency and keeps every figure as given", () => {
    const d = sampleData("digest.weekly", WHO, TIME);
    const r = renderEmail("digest.weekly", d, OPTS);
    expect(r.html).toContain("₹4,50,000.00");
    expect(r.html).toContain("$2,000.00");
    expect(r.text).toContain(`Pipeline: ${d.pipeline}`);
    expect(r.html).toContain("font-variant-numeric:tabular-nums");
  });
});

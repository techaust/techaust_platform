// admin-10 (project-10 stream A), fix step b1, the screens' Tier A logic [ADM-PAY-06, ADM-PAY-08, ADM-PAY-09, ADM-INV-17, ADM-CLI-05]: a stale save reads the panel
// again (D4), the client's credit read has its own state (D5), a data export starts once (D6), finance files are checked before upload (D7), the client picker
// keeps the chosen client (D10), the refund picker's amounts (D14), a payment's receipt and refunds say when they didn't load (D16), and an erasure request
// finds its own audit row past the first page (D22). Pure helpers, and the screens' wiring read as text. Invented ids and names.
import { describe, expect, it } from "vitest";
import deedsWorker from "../../worker/deeds.ts?raw";
import { type AuditEntry, RequestError } from "../api.ts";
import exportRunner from "../components/export-runner.tsx?raw";
import clientDataTools from "../routes/clients/data-tools.tsx?raw";
import leadDataTools from "../routes/leads/data-tools.tsx?raw";
import clientCredit from "../routes/payments/client-credit.tsx?raw";
import gatewayParts from "../routes/payments/gateway-parts.tsx?raw";
import linkDialog from "../routes/payments/link-dialog.tsx?raw";
import panel from "../routes/payments/panel.tsx?raw";
// admin-10 b4 (NFR-3): the panel's small dialogs and the link dialog moved to their own modules, unchanged
import panelDialogs from "../routes/payments/panel-dialogs.tsx?raw";
import payParts from "../routes/payments/parts.tsx?raw";
import recordDialog from "../routes/payments/record-dialog.tsx?raw";
import refundDialog from "../routes/payments/refund-dialog.tsx?raw";
import refundParts from "../routes/payments/refund-parts.tsx?raw";
import deedSource from "../routes/projects/deed.tsx?raw";
import { clientsFoundLine, extensionLetterFailed, PANEL_STALE_LINE, refundIdInvalidLine } from "./copy-zw.ts";
import { DEED_COPY } from "./deeds.ts";
import type { RequestView } from "./m74-api.ts";
import { isStaleVersion, PAY_ERRORS, payErrorText, withChosen } from "./payments.ts";
import { refundAvailableMinor } from "./refunds-api.ts";
import { ERASURE_PAGE_LIMIT, readErasures } from "./requests.ts";
import { DEED_UPLOAD, EMPTY_FILE_LINE, PROOF_UPLOAD, uploadProblem } from "./upload-limits.ts";

describe("D4: a 409 stale_version reads the panel again; the dialog stays open with the line", () => {
  it("isStaleVersion is that code only", () => {
    expect(isStaleVersion(new RequestError(409, "stale_version", "x"))).toBe(true);
    expect(isStaleVersion(new RequestError(409, "exceeds_credit", "x"))).toBe(false);
    expect(isStaleVersion(new Error("stale_version"))).toBe(false);
    expect(payErrorText(new RequestError(409, "stale_version", "x"))).toMatch(/at the same moment/);
  });

  it("Use credit, Move excess and Create payment link call onStale; the client's Use credit reads its invoices and credit again", () => {
    for (const src of [panelDialogs, linkDialog])
      expect(src).toMatch(
        /if \(isStaleVersion\(err\)\) \{\s*props\.onStale\(\);\s*setFailure\(PANEL_STALE_LINE\);/,
      );
    expect(panel.match(/onStale=\{props\.onChanged\}/g)?.length).toBe(2);
    expect(PANEL_STALE_LINE).toBe(
      "Someone else saved this at the same moment. The latest figures are shown now, so check them and try again.",
    );
    expect(gatewayParts).toContain("onStale={props.onChanged}");
    expect(clientCredit).toMatch(
      /if \(isStaleVersion\(err\)\) \{\s*setDocsTry\(\(n\) => n \+ 1\);\s*setCreditTry\(\(n\) => n \+ 1\);/,
    );
  });

  it("the panel is keyed on the invoice and reads itself again quietly on a new version, so an open dialog isn't unmounted", () => {
    expect(panel).toContain("const panel = useLoad(() => paymentsApi.invoicePanel(v.id), v.id);");
    expect(panel).toContain("reloadPanel(true);");
  });
});

describe("D5: the client's credit read has its own state", () => {
  it("a failed read is LoadFailed with Try again; none left reads as held 0; the form can't be sent until read", () => {
    expect(clientCredit).toContain(
      "<LoadFailed error={creditFailed} onRetry={() => setCreditTry((n) => n + 1)} headingLevel={3} />",
    );
    expect(clientCredit).toContain("const heldMinor = credit === null ? null : (held?.creditMinor ?? 0);");
    expect(clientCredit).toContain("heldMinor !== null && m.minor > heldMinor");
    expect(clientCredit).toContain("disabled={busy || docs === null || heldMinor === null}");
    expect(clientCredit).not.toContain(".catch((e) => live && setFailure(payErrorText(e)))");
  });
});

describe("D6: a data export starts once", () => {
  // admin-10 D18: the contact's and the lead's exports are one runner (components/export-runner.tsx)
  it.each([
    ["contact", clientDataTools],
    ["lead", leadDataTools],
  ])("the %s export is the shared runner", (_name, src) => {
    expect(src).toContain("<ExportRunner<");
    expect(src).not.toContain("inRun");
    expect(src).not.toContain("createObjectURL");
  });

  it.each([["the shared runner", exportRunner]])(
    "%s is busy before the first request and ignores a second press",
    (_name, src) => {
      expect(src).toContain('| { step: "starting" }');
      expect(src).toContain('const running = state.step === "running" || state.step === "starting";');
      expect(src).toMatch(/if \(inRun\.current\) return;\s*inRun\.current = true;/);
      expect(src).toMatch(/finally \{\s*inRun\.current = false;\s*\}/);
      // the guard is taken before the summary request
      expect(src.indexOf("inRun.current = true;")).toBeLessThan(src.indexOf("await withCode"));
    },
  );
});

describe("D7: finance files are checked before upload", () => {
  const f = (name: string, size: number) => ({ name, size });
  it("proofs, letters and advices: PDF, JPEG or PNG up to 5 MB, as the server's PROOF_RULES", () => {
    expect(uploadProblem(f("scan.PDF", 5 * 1024 * 1024))).toBeNull();
    expect(uploadProblem(f("photo.jpeg", 10))).toBeNull();
    expect(uploadProblem(f("photo.png", 10))).toBeNull();
    expect(uploadProblem(f("scan.pdf", 5 * 1024 * 1024 + 1))).toBe("file_too_large");
    expect(uploadProblem(f("sheet.xlsx", 10))).toBe("file_type_not_allowed");
    expect(uploadProblem(f("noext", 10))).toBe("file_type_not_allowed");
    // review 2 T3: an empty file is refused when picked (the server answers 400 empty_file), before its size or type
    expect(uploadProblem(f("scan.pdf", 0))).toBe("empty_file");
    expect(uploadProblem(f("deed.pdf", 0), DEED_UPLOAD)).toBe("empty_file");
    expect(EMPTY_FILE_LINE).toBe("The file is empty. Choose the file again.");
    expect(PROOF_UPLOAD.extensions).toEqual(["pdf", "jpg", "jpeg", "png"]);
    expect(PAY_ERRORS.file_too_large).toBe("The file is larger than 5 MB.");
    expect(PAY_ERRORS.file_type_not_allowed).toBe("Attach a PDF, JPEG or PNG file.");
  });

  it("the signed deed: a PDF up to 10 MB, in the server's own words", () => {
    expect(uploadProblem(f("deed.pdf", 10 * 1024 * 1024), DEED_UPLOAD)).toBeNull();
    expect(uploadProblem(f("deed.pdf", 10 * 1024 * 1024 + 1), DEED_UPLOAD)).toBe("file_too_large");
    expect(uploadProblem(f("deed.png", 10), DEED_UPLOAD)).toBe("file_type_not_allowed");
    expect(deedsWorker).toContain("maxBytes: 10 * 1024 * 1024");
    expect(deedsWorker).toContain(`message: "${DEED_COPY.upload.tooLarge}"`);
    expect(deedsWorker).toContain(`message: "${DEED_COPY.upload.notPdf}"`);
  });

  it("FilePick and the deed's picker refuse such a file when picked, so it is never hashed or sent", () => {
    expect(payParts).toContain("const problem = f ? uploadProblem(f, PROOF_UPLOAD) : null;");
    expect(payParts).toContain("props.onFile(problem ? null : f);");
    expect(deedSource).toContain("const problem = f ? uploadProblem(f, DEED_UPLOAD) : null;");
    expect(deedSource).toContain("setFile(problem ? null : f);");
  });
});

describe("D10: the client picker keeps the chosen client; a failed search says so", () => {
  it("the chosen client stays among the options whatever the search returns", () => {
    const a = { id: "a" };
    const b = { id: "b" };
    expect(withChosen([b], a)).toEqual([a, b]);
    expect(withChosen([a, b], a)).toEqual([a, b]);
    expect(withChosen([b], null)).toEqual([b]);
    expect(withChosen([], a)).toEqual([a]);
  });

  it("07-ZW S11: the result count, and a client given to the dialog keeps its option (early check item 5)", () => {
    expect(clientsFoundLine(0)).toBe("No client matches.");
    expect(clientsFoundLine(1)).toBe("1 client found");
    expect(clientsFoundLine(12)).toBe("12 clients found");
    expect(recordDialog).toContain("clientsFoundLine(list.length)");
    expect(recordDialog).toContain("{given && <option value={given.id}>{given.name}</option>}");
  });

  it("the dialog shows the search's failure with Try again, never an empty list alone", () => {
    expect(recordDialog).toContain("setFailed(payErrorText(e));");
    expect(recordDialog).toContain("const options = withChosen(list ?? [], held);");
    expect(recordDialog).not.toContain(".catch(() => live && setList([]))");
  });
});

describe("D14: the refund picker's amounts", () => {
  it("the payment's own credit, or from an invoice the larger of that and what it holds up to the excess", () => {
    expect(refundAvailableMinor({ freeMinor: 500 }, undefined)).toBe(500);
    expect(refundAvailableMinor({ freeMinor: 0, holdingMinor: 3_000 }, 1_000)).toBe(1_000);
    expect(refundAvailableMinor({ freeMinor: 0, holdingMinor: 400 }, 1_000)).toBe(400);
    expect(refundAvailableMinor({ freeMinor: 2_000, holdingMinor: 400 }, 1_000)).toBe(2_000);
    expect(refundAvailableMinor({ freeMinor: 0 }, 1_000)).toBe(0);
  });

  it("each option is in its own payment's currency", () => {
    expect(refundDialog).toContain(
      "moneyText(refundAvailableMinor(x, props.document?.excessMinor), x.currency)",
    );
  });
});

describe("D16: a payment's receipt and refunds say when they didn't load", () => {
  it("a failed receipt read says it didn't load, with Try again; a failed refunds read is LoadFailed", () => {
    expect(refundParts).toMatch(
      /receipt\.state === "failed" \?[\s\S]{0,300}LOAD_FAILED_TITLE[\s\S]{0,200}receipt\.reload\(\)/,
    );
    expect(refundParts).toContain(
      "<LoadFailed error={refunds.error} onRetry={() => refunds.reload()} headingLevel={3} />",
    );
  });
});

describe("D22: an erasure request finds its own audit row past the first page", () => {
  const T = 1_800_000_000_000;
  const req = {
    kind: "data_erasure",
    contactRef: "p1",
    lead: null,
    receivedAt: T,
    createdAt: T,
  } as unknown as RequestView;
  const row = (id: string, contactId: string, action = "contact.erase") =>
    ({
      id,
      at: T + 1,
      action,
      entityType: "client",
      entityId: "c1",
      summary: { contactId },
    }) as unknown as AuditEntry;

  it("reads on until a page holds this person's row, per action", async () => {
    const asked: string[] = [];
    const pages: Record<string, { entries: AuditEntry[]; next: string | null }[]> = {
      "contact.erase": [
        { entries: [row("x1", "p9"), row("x2", "p8")], next: "1" },
        { entries: [row("x3", "p7")], next: "2" },
        { entries: [row("mine", "p1")], next: "3" },
        { entries: [row("older", "p1")], next: null },
      ],
      "contact.anonymise": [{ entries: [], next: null }],
    };
    const items = await readErasures(req, async (action, after) => {
      asked.push(`${action}:${after ?? ""}`);
      return pages[action]?.[after === undefined ? 0 : Number(after)] ?? { entries: [], next: null };
    });
    expect(items.map((i) => i.id)).toEqual(["mine"]);
    expect(asked).toEqual(["contact.erase:", "contact.erase:1", "contact.erase:2", "contact.anonymise:"]);
  });

  it("stops at the page limit", async () => {
    let n = 0;
    const items = await readErasures(req, async () => {
      n++;
      return { entries: [row(`o${n}`, "p9")], next: String(n) };
    });
    expect(items).toEqual([]);
    expect(n).toBe(ERASURE_PAGE_LIMIT * 2); // both actions, each to the limit
  });
});

describe("D8: a bank letter that didn't upload after the extension saved is an error, in 07-ZW S6's words", () => {
  it("the reason ends with one full stop, never two", () => {
    expect(extensionLetterFailed("The file is larger than 5 MB.")).toBe(
      "Extension recorded, but the bank's letter didn't upload: The file is larger than 5 MB. Attach it again from the extension.",
    );
    expect(extensionLetterFailed("The gateway didn't answer. Try again")).toBe(
      "Extension recorded, but the bank's letter didn't upload: The gateway didn't answer. Try again. Attach it again from the extension.",
    );
    expect(extensionLetterFailed("Done?")).toContain("Done? Attach");
  });

  it("the panel toasts it as an error, and a saved letter as before", () => {
    expect(panelDialogs).toContain('else props.onDone(extensionLetterFailed(letterFailed), "error");');
    expect(panelDialogs).toContain("if (letterFailed === null) props.onDone(PAY_UI.extensionSaved);");
    expect(panel).toContain("onDone={(t, tone) => done(t, tone)}");
  });
});

describe("S-L1 wording (early check item 3): 07-ZW S10 on the refund id field", () => {
  it("names the gateway and its prefix; PayPal has none", () => {
    expect(refundIdInvalidLine("razorpay")).toBe(
      "That isn't a Razorpay refund id. Copy it from the refund in Razorpay's dashboard (it starts with rfnd_).",
    );
    expect(refundIdInvalidLine("stripe")).toBe(
      "That isn't a Stripe refund id. Copy it from the refund in Stripe's dashboard (it starts with re_).",
    );
    expect(refundIdInvalidLine("paypal")).toBe(
      "That isn't a PayPal refund id. Copy it from the refund in PayPal's dashboard.",
    );
  });

  it("the refund dialog puts it on the id field", () => {
    expect(refundDialog).toMatch(
      /err\.code === "provider_refund_id_invalid"\) \{\s*setErrors\(\(x\) => \(\{ \.\.\.x, gwRef: refundIdInvalidLine\(provider\) \}\)\);\s*focusBlock\("rf-gwRef"\);/,
    );
  });
});

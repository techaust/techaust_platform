// admin-10 (project-10 stream A), fix step b1, the screens' Tier B logic [ADM-G-03]: the lead note posts once (C19), the time CSV saves through the shared
// save (C21), one money formatter name (C24). The screens' wiring read as text; the shared helpers are tested where they live.
import { describe, expect, it } from "vitest";
import leadSource from "../routes/leads/lead.tsx?raw";
import timeExportSource from "../routes/time/export.tsx?raw";
import { readSummary } from "./audit.ts";
import { copyGate, PLACEHOLDER_MARK } from "./copy-gate.ts";
import {
  APPROVALS_ISSUE_EMPTY,
  approvalsEmptyLine,
  firstWaitingTab,
  INVITE_LINK_INCOMPLETE,
  PREFS_UNSAVED_WHAT,
  signInMissing,
} from "./copy-zw.ts";
import { inviteStartFailure, moneyText } from "./format.ts";
import { APP_TITLE, pageTitle } from "./page-title.ts";

const sources = import.meta.glob(["../**/*.ts", "../**/*.tsx", "!../**/*.test.ts"], {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

describe("C19: a lead note is posted once", () => {
  it("a press while one runs is ignored; the button is busy; a failure keeps the text and says why under the box", () => {
    expect(leadSource).toMatch(/if \(notePosting\.current\) return;\s*notePosting\.current = true;/);
    expect(leadSource).toContain("disabled={!note.trim() || noteBusy}");
    expect(leadSource).toContain('<FormField id="lead-note" label="Add a note" error={noteError}>');
  });
});

describe("C21: the time CSV saves through saveFile", () => {
  it("no own link that lets go of the address in the same tick", () => {
    expect(timeExportSource).toContain("saveFile(csvBlob(timeCsv(all))");
    expect(timeExportSource).not.toContain("URL.revokeObjectURL");
  });
});

describe("C24: one money formatter", () => {
  it("formats minor units in their currency", () => {
    expect(moneyText(12_345_600, "INR")).toBe("₹1,23,456.00");
    expect(moneyText(123_400, "USD")).toBe("$1,234.00");
  });

  it("only lib/format.ts builds the amount from formatMoney(money(…)); the old names are gone", () => {
    const builders = Object.entries(sources)
      .filter(([, text]) => /=>\s*formatMoney\(money\([a-z]+, [a-z]+\)\)/i.test(text))
      .map(([path]) => path);
    expect(builders).toEqual(["./format.ts"]);
    for (const [path, text] of Object.entries(sources)) {
      expect(text, path).not.toMatch(/\bamountText\b/);
      expect(text, path).not.toMatch(/export const amount = /);
    }
  });
});

describe("D9, D15, D17: payment screens", () => {
  it("D9: the notice's Record payment props are memoised and its currency narrowed, never cast", () => {
    const src = sources["../routes/payments/notices-tab.tsx"] as string;
    expect(src).toContain("const recordingProps = useMemo(() => {");
    expect(src).toContain("!isCurrency(recording.currency)");
    expect(src).not.toContain("recording.currency as Currency");
  });

  it("D15: the proof dialog stays open while its file uploads", () => {
    const src = sources["../routes/payments/proof-form.tsx"] as string;
    expect(src).toContain("busy={busy}");
    expect(src).toContain("onBusy={setBusy}");
  });

  it("D17: the Payments panel's failure is the shared LoadFailed, and a 404 draws nothing", () => {
    const src = sources["../routes/payments/panel.tsx"] as string;
    expect(src).toContain(
      "<LoadFailed error={panel.error} onRetry={() => panel.reload()} headingLevel={3} />",
    );
    expect(src).not.toContain("This didn't load. Try again in a moment.");
  });
});

describe("D18: one copy of each shared piece", () => {
  it("the copy gate: a line behind the mark until its page is approved", () => {
    expect(copyGate(true)("Saved.")).toBe("Saved.");
    expect(copyGate(false)("Saved.")).toBe(`${PLACEHOLDER_MARK} Saved.`);
    for (const [path, text] of Object.entries(sources)) {
      if (path === "./copy-gate.ts") continue;
      expect(text, path).not.toContain('PLACEHOLDER_MARK = "[Placeholder]"');
      expect(text, path).not.toMatch(/\? line : `\$\{PLACEHOLDER_MARK\} \$\{line\}`/);
    }
  });

  it("the step-up's missing-code line, the zero-amount line and the browser's download live once", () => {
    for (const [path, text] of Object.entries(sources)) {
      if (path !== "./step-up.ts") expect(text, path).not.toContain('CODE_MISSING = "Enter the 6-digit code');
      if (path !== "./settings-form.ts") expect(text, path).not.toContain('"Enter an amount above zero."');
      expect(text, path).not.toMatch(/^function download\(/m);
    }
  });
});

describe("D20: Your account › Notifications guards unsaved changes", () => {
  it("the shared guard, with 07-ZW S7's words", () => {
    const src = sources["../routes/account-notifications.tsx"] as string;
    expect(src).toContain(
      "<UnsavedChangesGuard dirty={dirty && !busy && !stale} what={PREFS_UNSAVED_WHAT} />",
    );
    expect(PREFS_UNSAVED_WHAT).toBe("your notification settings");
  });
});

describe("L1: every screen names itself in the browser's tab", () => {
  it("'{screen} · TecHaust Admin', the app's name alone with no title", () => {
    expect(pageTitle("Invoices")).toBe("Invoices · TecHaust Admin");
    expect(pageTitle("TH/INV/2627/0002")).toBe("TH/INV/2627/0002 · TecHaust Admin");
    expect(pageTitle("  ")).toBe(APP_TITLE);
  });

  it("PageHeader and Card, the only places an h1 is drawn, set it from their title", () => {
    for (const path of ["../components/display.tsx", "../components/ui.tsx"])
      expect(sources[path], path).toContain("useEffect(() => setPageTitle(props.title), [props.title]);");
  });
});

describe("live C2: /proposals and /estimates name themselves as the menu does", () => {
  it("the h1 and the table's caption are the menu item's label", () => {
    const src = sources["../routes/documents.tsx"] as string;
    expect(src).toContain(
      'const heading = navItem(fromPath === "estimate" ? "estimates" : "proposals").label;',
    );
    expect(src).toMatch(/<PageHeader\s+title=\{heading\}/);
    expect(src).toContain("caption={heading}");
  });
});

describe("L17 (07-ZW S14): an invite link that won't open says why in the invite page's words", () => {
  it("network: the connection's line; invite_invalid: the server's words; the shape refusal: S14", () => {
    expect(inviteStartFailure({ code: "network", message: "x" }, "OFFLINE", INVITE_LINK_INCOMPLETE)).toBe(
      "OFFLINE",
    );
    expect(
      inviteStartFailure(
        { code: "invite_invalid", message: "This invite link is invalid or has expired" },
        "OFFLINE",
        INVITE_LINK_INCOMPLETE,
      ),
    ).toBe("This invite link is invalid or has expired");
    expect(
      inviteStartFailure(
        { code: "invalid", message: "Check the form and try again" },
        "OFFLINE",
        INVITE_LINK_INCOMPLETE,
      ),
    ).toBe(INVITE_LINK_INCOMPLETE);
    // review 1 R5: only the shape refusal gets S14; anything else keeps errorText's line (admin10-b5.test.ts)
    expect(inviteStartFailure(null, "OFFLINE", INVITE_LINK_INCOMPLETE)).toBe("OFFLINE");
    expect(INVITE_LINK_INCOMPLETE).toBe(
      "This invite link isn't complete. Open it again from your email, or ask the owner for a new invite.",
    );
  });
});

describe("L4 (07-ZW S15): sign-in's empty fields", () => {
  it("the app's own words for each empty field; nothing for filled ones", () => {
    expect(signInMissing("", "")).toEqual({
      email: "Enter your email address.",
      password: "Enter your password.",
    });
    expect(signInMissing("  ", "x")).toEqual({ email: "Enter your email address." });
    expect(signInMissing("a@example.test", " ")).toEqual({});
  });

  it("the password form is noValidate and checks before anything is sent", () => {
    const src = sources["../routes/sign-in.tsx"] as string;
    expect(src).toContain("<form onSubmit={submitPassword} noValidate>");
    expect(src.indexOf("const missing = signInMissing(email, password);")).toBeLessThan(
      src.indexOf("await signIn.attempt("),
    );
  });
});

describe("L15 (07-ZW S16): the audit log in plain words", () => {
  it("money in its currency, changed parts and fields, a short fingerprint, enums by their labels, an empty id as none, ids folded away", () => {
    const r = readSummary({
      amountMinor: 9_876_543_210,
      totalMinor: 4_720_000,
      currency: "INR",
      parts: ["lines"],
      fields: [],
      contentSha256: "6142a15d29e5aa0011223344",
      status: "pending_verification",
      type: "tax_invoice",
      milestoneId: null,
      clientId: "7838ba72-0000-4000-8000-000000000001",
    });
    expect(r.facts).toEqual([
      { field: "Amount", value: "₹9,87,65,432.10" },
      { field: "Total", value: "₹47,200.00" },
      { field: "Currency", value: "INR" },
      { field: "Changed parts", value: "lines" },
      { field: "Changed fields", value: "none" },
      { field: "Text fingerprint", value: "6142a15d29e5" },
      { field: "Status", value: "Waiting for the owner's check" },
      { field: "Type", value: "Tax invoice" },
      { field: "Milestone", value: "none" },
    ]);
    expect(r.technical).toEqual([{ field: "Client id", value: "7838ba72-0000-4000-8000-000000000001" }]);
  });

  it("with no currency named, money stays in minor units under its old label (never a guessed currency)", () => {
    expect(readSummary({ amountMinor: 500 }).facts).toEqual([
      { field: "Amount (minor units)", value: "500" },
    ]);
  });

  it("the screen folds the ids under Technical details", () => {
    const src = sources["../routes/audit.tsx"] as string;
    expect(src).toMatch(
      /technical\.length > 0 && \(\s*<details className="diff">\s*<summary>\s*Technical details/,
    );
  });
});

describe("L16 (07-ZW S17): Approvals", () => {
  it("an empty tab names what it is empty of; a plural tab name as it is; the shared line when every tab is empty", () => {
    const shared = "Nothing waiting for your approval.";
    expect(approvalsEmptyLine("Discount", false, shared)).toBe("No discounts waiting for your approval.");
    expect(approvalsEmptyLine("Payments", false, shared)).toBe("No payments waiting for your approval.");
    // S47 (R9): the "Issue invoices" tab has its own line; the shared one still wins when every tab is empty
    expect(approvalsEmptyLine("Issue invoice", false, shared, APPROVALS_ISSUE_EMPTY)).toBe(
      "No invoices waiting for your approval to be issued.",
    );
    expect(approvalsEmptyLine("Issue invoice", true, shared, APPROVALS_ISSUE_EMPTY)).toBe(shared);
    expect(approvalsEmptyLine("Discount", true, shared)).toBe(shared);
  });

  it("opens on the first tab, in order, with something waiting", () => {
    const order = ["discount", "issue", "payment"] as const;
    expect(firstWaitingTab(order, { discount: 0, issue: 0, payment: 1 })).toBe("payment");
    expect(firstWaitingTab(order, { discount: 2, issue: 1 })).toBe("discount");
    expect(firstWaitingTab(order, { discount: 0, issue: 0, payment: 0 })).toBeNull();
    expect(firstWaitingTab(order, {})).toBeNull();
  });

  it("each queue takes its line from the page", () => {
    const page = sources["../routes/approvals.tsx"] as string;
    expect(page).toContain("emptyLine={emptyLine(DOC_COPY.colDiscount)}");
    expect(page).toContain("emptyLine={emptyLine(INV_COPY.kindIssue, APPROVALS_ISSUE_EMPTY)}");
    expect(page).toContain("emptyLine(PAY_COPY.heading)");
    expect(page).toContain("const first = firstWaitingTab(tabOrder, waitingBy);");
  });
});

describe("L10 (07-ZW S18): a confirm's toast is short; its RA-41 line stays in the list", () => {
  it("the RA-41 line is passed apart from the toast and shown as a notice", () => {
    const src = sources["../routes/payments.tsx"] as string;
    expect(src).toMatch(
      /props\.onDone\(\s*\[PAY_UI\.confirmed, w \? earlierMonthLine\(w\.month\) : ""\]\.filter\(Boolean\)\.join\(" "\),\s*note \|\| undefined,\s*\);/,
    );
    expect(src).toContain('{ra41Note && <Notice tone="info">{ra41Note}</Notice>}');
    expect(src).not.toMatch(/\[PAY_UI\.confirmed,[^\]]*ra41ConfirmLine/);
  });
});

describe("L12 (07-ZW S13): the Issue dialog names what is issued", () => {
  it("the client, total and due date, and the next number only as the server read it", () => {
    const src = sources["../routes/invoices/dialogs.tsx"] as string;
    expect(src).toContain("invoicesApi.nextNumber(v.id)");
    expect(src).toContain("issueBody(nextNumber, props.issueDate)");
    for (const label of ["ISSUE_SUMMARY.client", "ISSUE_SUMMARY.total", "ISSUE_SUMMARY.due"])
      expect(src).toContain(label);
    expect(src).not.toContain("p.example");
  });
});

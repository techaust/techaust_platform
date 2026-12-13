// admin-10 T7 (NFR-2): the navigation's Approvals count reads ONE count route (worker/approvals.ts `GET /approvals/count`) when the shell opens, on the
// bell's poll and when a queue changed elsewhere, never on a section change; the Approvals page reads the same route for its tabs and publishes what it
// read, so the navigation doesn't read it again beside it. The pool has no DOM: the events run on a stand-in window, the wiring is read in the source.
import { afterEach, describe, expect, it, vi } from "vitest";
import apiSource from "../api.ts?raw";
import approvalsSource from "../routes/approvals.tsx?raw";
import shellSource from "../routes/shell.tsx?raw";
import {
  APPROVALS_CHANGED,
  APPROVALS_COUNTED,
  publishApprovalsWaiting,
  publishedWaiting,
  totalWaiting,
} from "./approvals-nav.ts";
import navSource from "./approvals-nav.ts?raw";
import { approvalsChanged, changesApprovals } from "./approvals-signal.ts";
import invoicesApiSource from "./invoices-api.ts?raw";

afterEach(() => vi.unstubAllGlobals());

function standInWindow() {
  const w = new EventTarget();
  const heard: Event[] = [];
  for (const type of [APPROVALS_CHANGED, APPROVALS_COUNTED]) w.addEventListener(type, (e) => heard.push(e));
  vi.stubGlobal("window", w);
  return heard;
}

describe("the counts' shape", () => {
  it("adds the queues the member sees; a queue they don't see is null and adds nothing", () => {
    expect(
      totalWaiting({ discount: { n: 2, more: false }, issue: { n: 50, more: true }, payment: null }),
    ).toEqual({ n: 52, more: true });
    expect(totalWaiting({ discount: { n: 0, more: false }, issue: null, payment: null })).toEqual({
      n: 0,
      more: false,
    });
  });
});

describe("the page publishes, the navigation takes", () => {
  it("publishes the queues together on APPROVALS_COUNTED, read back as they were sent", () => {
    const heard = standInWindow();
    publishApprovalsWaiting({ n: 3, more: false });
    expect(heard.map((e) => e.type)).toEqual([APPROVALS_COUNTED]);
    expect(publishedWaiting(heard[0] as Event)).toEqual({ n: 3, more: false });
  });

  it("ignores an event that carries no count it can show", () => {
    expect(publishedWaiting(new Event(APPROVALS_COUNTED))).toBeNull();
    for (const detail of [
      null,
      { n: -1, more: false },
      { n: 1.5, more: false },
      { n: 2 },
      { n: "2", more: true },
    ])
      expect(publishedWaiting(new CustomEvent(APPROVALS_COUNTED, { detail }))).toBeNull();
  });

  it("a payment check or an invoice for a payment received says APPROVALS_CHANGED once answered, and passes the answer on", async () => {
    const heard = standInWindow();
    await expect(changesApprovals(Promise.resolve({ ok: true }))).resolves.toEqual({ ok: true });
    expect(heard.map((e) => e.type)).toEqual([APPROVALS_CHANGED]);
    // a refused request changed nothing: no signal
    await expect(changesApprovals(Promise.reject(new Error("409")))).rejects.toThrow("409");
    expect(heard).toHaveLength(1);
  });

  it("says nothing outside a browser (no window)", () => {
    expect(() => approvalsChanged()).not.toThrow();
  });
});

describe("the wiring", () => {
  it("the navigation reads the count route only, once when it opens and on its poll and the change signal, never on a section change", () => {
    expect(navSource).toContain('request<ApprovalCounts>("/approvals/count")');
    expect(navSource).not.toMatch(/`\/approvals\$\{qs/);
    const hook = shellSource.slice(shellSource.indexOf("function useApprovalsCount("));
    const body = hook.slice(0, hook.indexOf("\n}\n"));
    expect(body).toMatch(/useEffect\(\(\) => \{\s*read\(\);\s*\}, \[read\]\);/);
    expect(body).not.toMatch(/section|pathname/);
    expect(body).toContain("window.addEventListener(APPROVALS_CHANGED, read);");
    expect(body).toContain("window.addEventListener(APPROVALS_COUNTED, published);");
    expect(body).toContain("BELL_POLL_MS");
  });

  it("the Approvals page reads the same route for its tabs (no list pages to count) and publishes what it read", () => {
    expect(approvalsSource).toContain("invoices ? readApprovalCounts() : Promise.resolve(null)");
    expect(approvalsSource).not.toContain('approvals({ status: "pending"');
    expect(approvalsSource).not.toContain("paymentsApi");
    expect(approvalsSource).toContain(
      "if (owner && countsRead) publishApprovalsWaiting(totalWaiting(countsRead));",
    );
  });

  it("the payment check and the invoice for a payment received signal the change", () => {
    expect(apiSource).toMatch(
      /changesApprovals\(\s*request<[\s\S]*?>\(`\/payments\/\$\{pid\(id\)\}\/verify`, \{ body \}\),\s*\)/,
    );
    expect(invoicesApiSource).toMatch(
      /changesApprovals\(request<AdvanceResult>\(`\/invoices\/\$\{enc\(id\)\}\/advance-invoice`, \{ body \}\)\)/,
    );
  });
});

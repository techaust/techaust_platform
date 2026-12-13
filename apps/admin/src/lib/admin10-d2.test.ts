// admin-10 (project-10 stream A), designer's fix step d2 after review 1 [ADM-G-03]: R6 (lazy parts, components/lazy.test.ts), R8, R11, R14 and the
// invite's "Try again". The layout fixes (R1–R3, R12, R13) are proved by the e2e sweep's long data (e2e/sweep.spec.ts); their wiring is read here.
import { describe, expect, it } from "vitest";
import { HIT_MIN, hitSpans } from "../components/chart/segmented.tsx";
import dataTableSource from "../components/data-table.tsx?raw";
import approvalsSource from "../routes/approvals.tsx?raw";
import dashboardFinanceSource from "../routes/dashboard-finance.tsx?raw";
import inviteSource from "../routes/invite.tsx?raw";
import shellSource from "../routes/shell.tsx?raw";
import { APPROVALS_CHANGED, pendingBadge, sumWaiting, waitingOf } from "./approvals-nav.ts";

describe("R11: the navigation's Approvals count and Clear filters", () => {
  it("adds the queues' first pages; '+' when any has more; the tabs' own words", () => {
    const w = sumWaiting([
      waitingOf({ approvals: [1, 2], next: null }),
      null,
      waitingOf({ approvals: [1], next: "c" }),
    ]);
    expect(w).toEqual({ n: 3, more: true });
    expect(pendingBadge(w)).toEqual({ text: "3+", label: "3+ pending" });
    expect(pendingBadge(sumWaiting([waitingOf({ approvals: [], next: null })]))).toBeNull();
  });

  it("the shell shows the count to the roles that decide, read once per section, and again when the Approvals page decides", () => {
    expect(shellSource).toContain('allowed(user.role, "approvals.decide")');
    expect(shellSource).toContain("...(approvalsBadge ? { approvals: approvalsBadge } : {}),");
    expect(shellSource).toMatch(/useEffect\(\(\) => \{\s*read\(\);\s*\}, \[read, section\]\);/);
    expect(approvalsSource).toContain("window.dispatchEvent(new Event(APPROVALS_CHANGED));");
    expect(APPROVALS_CHANGED).toBe("techaust:approvals-changed");
  });

  it("'Clear filters' stays hidden while the filters are the screen's defaults (Approvals' Pending)", () => {
    expect(dataTableSource).toContain("{active && !props.atDefault && (");
    expect(approvalsSource).toContain("atDefault={state === defaultState}");
  });
});

describe("R8: the sign-out failure notice belongs to the screen it was said on", () => {
  it("is kept with that screen's location key, so another screen clears it", () => {
    expect(shellSource).toContain("const signOutFailed = signOutFailedAt === locationKey;");
    expect(shellSource).toContain("setSignOutFailedAt(locationKey);");
  });
});

describe("R14: every part of a segmented bar is a pointer target at least 24 px long", () => {
  it("widens a narrow part about its centre without overlapping its neighbours, and keeps a wide one on its paint", () => {
    const h = hitSpans(
      [
        { left: 0, width: 200 },
        { left: 202, width: 2 },
        { left: 206, width: 2 },
        { left: 210, width: 90 },
      ],
      300,
    );
    for (const s of h) expect(s.end - s.start).toBeGreaterThanOrEqual(HIT_MIN);
    for (let i = 1; i < h.length; i++) expect(h[i]?.start).toBeGreaterThanOrEqual(h[i - 1]?.end ?? 0);
    expect(h[0]).toEqual({ start: 0, end: 200 });
    expect(h.at(-1)?.end).toBeLessThanOrEqual(300);
  });

  it("a part at the bar's end is pushed back inside the bar", () => {
    const h = hitSpans(
      [
        { left: 0, width: 296 },
        { left: 298, width: 2 },
      ],
      300,
    );
    expect(h[1]).toEqual({ start: 276, end: 300 });
    expect(h[0]?.end).toBeLessThanOrEqual(276);
  });

  it("a bar too short for every part at 24 px keeps the painted spans", () => {
    const spans = [
      { left: 0, width: 10 },
      { left: 12, width: 10 },
    ];
    expect(hitSpans(spans, 30)).toEqual([
      { start: 0, end: 10 },
      { start: 12, end: 22 },
    ]);
  });
});

describe("R3: the Invoiced tile has a stacked form for a narrow tile", () => {
  it("draws the table and the stack from the same figures (one shown by the tile's container query)", () => {
    expect(dashboardFinanceSource).toContain('<div className="fin-invoiced-box">');
    expect(dashboardFinanceSource).toContain('<div className="fin-invoiced-stack">');
    expect(dashboardFinanceSource.match(/\{monthFigure\(r\)\}/g)).toHaveLength(2);
    expect(dashboardFinanceSource.match(/\{fyFigure\(r\)\}/g)).toHaveLength(2);
  });
});

describe("Invite: a temporary failure has Try again", () => {
  it("retries the check without a reload, and a second failure moves focus to its line", () => {
    expect(inviteSource).toMatch(
      /onClick=\{\(\) => \{\s*setFailed\(null\);\s*setAttempt\(\(n\) => n \+ 1\);\s*\}\}\s*>\s*Try again/,
    );
    expect(inviteSource).toContain("}, [token, attempt]);");
    expect(inviteSource).toContain("if (attempt > 0) retryRefusal.show();");
  });
});

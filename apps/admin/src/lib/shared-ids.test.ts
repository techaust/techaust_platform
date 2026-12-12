// admin-10 C14, C15 [ADM-G-03; WCAG 1.3.1, 4.1.2]: shared components take their ids from useId (two error summaries or two filter bars on one page never
// share an id, so aria-labelledby never names the wrong one), and the filter toggle controls the chip groups it folds, not the section holding itself.
import { describe, expect, it } from "vitest";
import tableSource from "../components/data-table.tsx?raw";
import formSource from "../components/form.tsx?raw";

describe("admin-10 C14, C15", () => {
  it("no fixed ids left in ErrorSummary, Pager and FilterBar", () => {
    expect(formSource).not.toContain('"error-summary-title"');
    expect(formSource).toContain("aria-labelledby={titleId}");
    for (const fixed of ['"page-size"', '"filter-q"', "`chips-"])
      expect(tableSource).not.toContain(fixed);
    expect(tableSource).toContain("const sizeId = useId();");
    expect(tableSource).toContain("const baseId = useId();");
  });

  it("the toggle's aria-controls names the chip groups, and the section has no id of its own", () => {
    expect(tableSource).toContain(
      'aria-controls={props.groups.map((g) => groupId(g.key)).join(" ") || undefined}',
    );
    expect(tableSource).toContain("id={groupId(g.key)}");
    expect(tableSource).not.toMatch(/<section className=\{classes\}[^>]*\bid=/);
  });
});

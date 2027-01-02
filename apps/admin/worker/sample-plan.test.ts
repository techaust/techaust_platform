// The pure parts of `pnpm sample:data` (docs/runs/p0c-sample-data.md §1 and §6), so a mistake shows here and not only in a run: the clock mapping, and the
// rules the made-up identities follow (the repository is public).
import { env } from "cloudflare:workers";
import { validateGstin } from "@techaust/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dbNow,
  endOf,
  goTo,
  holdsTime,
  idTime,
  monthsBefore,
  newClock,
  runStories,
  type Story,
  simulated,
  sync,
} from "../sample/clock.ts";
import * as plan from "../sample/plan.ts";
import { weight } from "../sample/weight.ts";

describe("the clock mapping", () => {
  const moves = [
    { real: 1_000, delta: -900 },
    { real: 2_000, delta: -1_500 },
    { real: 3_000, delta: -1_000 },
  ];
  it.each([
    ["before the run", 999, 999],
    ["the first move itself", 1_000, 100],
    ["inside the first step", 1_999, 1_099],
    ["exactly on a boundary", 2_000, 500],
    ["inside the second step", 2_500, 1_000],
    ["after the last move", 3_456, 2_456],
  ])("%s", (_what, stored, expected) => {
    expect(simulated(stored, moves)).toBe(expected);
  });
});

describe("the simulated clock", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("moves the Worker's clock only, journals both clocks, and never goes back", async () => {
    const clock = newClock();
    const before = await dbNow();
    const first = Date.parse("2026-02-10T11:00:00+05:30");
    await goTo(clock, first);
    expect(Date.now() - first).toBeLessThan(5_000);
    const stored = await dbNow();
    expect(stored).toBeGreaterThanOrEqual(before);
    expect(simulated(stored, clock.moves) - first).toBeLessThan(5_000);
    await expect(goTo(clock, first - 1)).rejects.toThrow(/only moves forward/);
    await goTo(clock, first + 86_400_000);
    expect(clock.moves).toHaveLength(2);
  });

  it("a row written in the very millisecond a move reads stays in the step that wrote it", async () => {
    const clock = newClock();
    const first = Date.parse("2026-01-09T12:00:00+05:30");
    await goTo(clock, first);
    for (let day = 1; day <= 20; day++) {
      // the last value the old step could have written, and the first of the new one
      const last = await dbNow();
      await goTo(clock, first + day * 86_400_000);
      expect(simulated(last, clock.moves)).toBeLessThan(first + (day - 1) * 86_400_000 + 5_000);
    }
  });

  it("dates the rows the app edits later as it leaves their step, and only those", async () => {
    const clock = newClock();
    const first = Date.parse("2026-02-10T11:00:00+05:30");
    await goTo(clock, first);
    await env.DB.prepare(
      "INSERT INTO clients (id, code, legal_name, display_name, type, country, gst_status, state_code, currency) VALUES ('sample-clock', 'Z0001', 'A', 'A', 'business', 'IN', 'unregistered', '19', 'INR')",
    ).run();
    await goTo(clock, first + 86_400_000);
    const read = () =>
      env.DB.prepare("SELECT created_at, updated_at FROM clients WHERE id = 'sample-clock'").first<{
        created_at: number;
        updated_at: number;
      }>();
    const row = await read();
    expect((row?.created_at ?? 0) - first).toBeLessThan(5_000);
    expect(row?.updated_at).toBe(row?.created_at);
    await goTo(clock, first + 2 * 86_400_000);
    expect(await read()).toEqual(row);
  });

  it("refuses anything before the clock starts", () => {
    expect(() => sync(newClock())).toThrow(/every story yields first/);
  });

  it("counts months back from the run day across a year, in IST, and ends the evening before", () => {
    const at = monthsBefore("2027-01-01");
    expect(new Date(at(0, 1, "10:00")).toISOString()).toBe("2027-01-01T04:30:00.000Z");
    expect(new Date(at(12, 5, "11:00")).toISOString()).toBe("2026-01-05T05:30:00.000Z");
    expect(new Date(at(13, 1, "00:00")).toISOString()).toBe("2025-11-30T18:30:00.000Z");
    expect(new Date(endOf("2027-01-01")).toISOString()).toBe("2026-12-31T12:30:00.000Z");
  });
});

describe("the stories", () => {
  const told: string[] = [];
  async function* story(name: string, times: number[]): Story {
    for (const t of times) {
      yield t;
      told.push(`${name}${t}`);
    }
  }
  const run = async (...stories: Story[]) => {
    told.length = 0;
    const moves: number[] = [];
    await runStories(stories, async (t) => {
      moves.push(t);
    });
    return moves;
  };

  it("always resumes the earliest, in list order when two are at the same time", async () => {
    const moves = await run(story("a", [10, 30, 40]), story("b", [20, 30, 35]), story("c", []));
    expect(told).toEqual(["a10", "b20", "a30", "b30", "b35", "a40"]);
    expect(moves).toEqual([10, 20, 30, 30, 35, 40]);
  });

  it("a story whose own times go back is a mistake in the plan", async () => {
    await expect(run(story("a", [20, 10]))).rejects.toThrow(/goes back/);
  });
});

describe("what the export checks", () => {
  it("reads the time inside a UUIDv7, and no other id's", () => {
    expect(idTime("019b8ca2-37c3-7a06-865c-4ad2ffbd29f6")).toBe(0x019b8ca237c3);
    for (const id of ["rct_019b8ca2", "47b3e94f-fcba-8a50-8f27-23da5060ae60", 7, null])
      expect(idTime(id)).toBeNull();
  });

  it("finds a date and time of the run in a text, in any of its forms", () => {
    const from = Date.parse("2027-01-01T18:00:00Z");
    const to = from + 600_000;
    for (const text of [
      '{"at":"2027-01-01T18:05:00.123Z"}',
      "2027-01-01 18:05:00",
      "2027-01-01T23:35:00+05:30",
    ])
      expect(holdsTime(text, from, to), text).toBe(true);
    for (const text of ["2027-01-01", "2026-01-01T18:05:00Z", "2027-01-01T18:11:00Z", ""])
      expect(holdsTime(text, from, to), text).toBe(false);
  });
});

describe("the made-up identities", () => {
  const texts: string[] = [];
  const walk = (v: unknown): void => {
    if (typeof v === "string") texts.push(v);
    else if (v && typeof v === "object") for (const x of Object.values(v)) walk(x);
  };
  walk({ ...plan });

  it("every GSTIN passes our validator and holds a PAN that is never issued", () => {
    const gstins = texts.filter((t) => /^\d{2}[A-Z]{5}\d{4}/.test(t));
    expect(gstins.length).toBeGreaterThan(0);
    for (const g of gstins) {
      expect(validateGstin(g).ok, g).toBe(true);
      expect(g.slice(2, 12)).toMatch(/^TESX[A-Z]0000[A-Z]$/);
    }
  });

  it("every address, phone and bank detail is one that can't be real, and no text has an ampersand", () => {
    for (const t of texts) {
      if (t.includes("@")) expect(t).toMatch(/^[a-z.]+@example\.test$/);
      if (t.startsWith("+"))
        expect(t).toMatch(/^(\+91 00000 000\d\d|\+1 \d{3} 555-01\d\d|\+44 1632 960\d{3})$/);
      expect(t).not.toContain("&");
    }
    for (const bank of [plan.BANK_INR, plan.BANK_USD]) {
      expect(bank.accountNo).toMatch(/^SAMPLE\d+$/);
      expect(bank.bankName).toBe("SAMPLE BANK");
    }
    expect([plan.BANK_INR.ifsc, plan.BANK_USD.swift]).toEqual(["SAMP0000001", "SAMPINBBXXX"]);
    expect(plan.lutArn("2627")).toMatch(/^AD190000/);
  });
});

describe("the enquiries of plan.ts", () => {
  it("every one has an address that can't be real, and no text has an ampersand", () => {
    expect(plan.ENQUIRIES).toHaveLength(51);
    for (const row of plan.ENQUIRIES) {
      const [, , , name, company, ...rest] = row;
      expect(plan.enquirerEmail(name, company)).toMatch(/^[a-z.]+@example\.test$/);
      expect([name, company, ...rest].join(" ")).not.toMatch(/[&@]|https?:|\+\d/);
    }
  });
});

describe("the weight of an answer, which tells a full screen from an empty one", () => {
  it("a fixed list weighs the same with nothing in it, so only what is inside makes the difference", () => {
    const months = (invoiced: object[]) => ({
      fy: "2627",
      months: [
        { month: "2026-04", invoiced },
        { month: "2026-05", invoiced: [] },
      ],
    });
    const search = (items: object[]) => ({
      groups: [
        { type: "client", items },
        { type: "document", items: [] },
      ],
    });
    expect(weight(months([]))).toBe(2);
    expect(weight(months([{ currency: "INR" }]))).toBe(3);
    expect(weight(search([{ id: "a" }, { id: "b" }]))).toBe(weight(search([])) + 2);
    expect([weight({}), weight([]), weight(null), weight("text"), weight(7)]).toEqual([0, 0, 0, 0, 0]);
  });
});

describe("the plan's counts", () => {
  const sum = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

  it("the 51 enquiries and the nine in the client stories make the leads' counts", () => {
    const tally: Record<string, number> = {};
    for (const [, stage] of plan.ENQUIRIES) {
      const key = stage.split(":")[0] as string;
      tally[key] = (tally[key] ?? 0) + 1;
    }
    // seven of the nine were won, one has its proposal, one is new this month
    expect(tally).toEqual({
      ...plan.EXPECTED.leads,
      won: plan.EXPECTED.leads.won - 7,
      proposal_sent: plan.EXPECTED.leads.proposal_sent - 1,
      qualified: plan.EXPECTED.leads.qualified - 1,
    });
  });

  it("12 clients, 60 leads, 25 projects, 80 documents, by type as in the brief", () => {
    const { leads, leadSources, projects, documents } = plan.EXPECTED;
    expect([Object.keys(plan.CLIENTS).length, sum(leads), sum(leadSources), sum(projects)]).toEqual([
      12, 60, 60, 25,
    ]);
    const types = Object.values(documents).map(sum);
    expect(types).toEqual([18, 8, 8, 25, 12, 5, 4]);
    expect(types.reduce((a, b) => a + b)).toBe(80);
  });
});

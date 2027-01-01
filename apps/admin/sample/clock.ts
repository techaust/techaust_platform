// The simulated clock of `pnpm sample:data` (docs/runs/p0c-sample-data.md §1). Two clocks run during a generation: the Worker's `Date`, faked here, and SQLite's
// own (`unixepoch('subsec')` in column defaults), which nothing can move. Each move is journalled as `{real, delta}`, so the export can turn a value written by
// the database clock into the simulated time it was written at.
import { env } from "cloudflare:workers";
import { vi } from "vitest";

/** One clock move: the database clock when it happened, and what to add to a database-clock value from then on. */
export type Move = { real: number; delta: number };
export type Clock = { db: D1Database; moves: Move[] };

const IST_MS = 330 * 60_000;

/** A time of day on `day` of the month `monthsBack` months before the run day's month (IST), so month and FY rules hold on any run day. */
export const monthsBefore =
  (runDay: string) =>
  (monthsBack: number, day: number, time: string): number => {
    const [y, m] = runDay.split("-").map(Number) as [number, number];
    const [h, min] = time.split(":").map(Number) as [number, number];
    return Date.UTC(y, m - 1 - monthsBack, day, h, min) - IST_MS;
  };

/** 18:00 IST on the day before the run: the last simulated moment, always earlier than any database-clock value of the run. */
export const endOf = (runDay: string): number => Date.parse(`${runDay}T18:00:00+05:30`) - 86_400_000;

export const newClock = (db: D1Database = env.DB): Clock => ({ db, moves: [] });

export const dbNow = async (db: D1Database): Promise<number> =>
  (await db.prepare("SELECT CAST(unixepoch('subsec') * 1000 AS INTEGER) AS t").first<number>("t")) as number;

/** Moves the Worker's clock to `at`. Forward only: the journal and the product's own order both depend on it. */
export async function goTo(clock: Clock, at: number): Promise<void> {
  if (clock.moves.length > 0 && at < Date.now())
    throw new Error(
      `the sample clock only moves forward: ${new Date().toISOString()} to ${new Date(at).toISOString()}`,
    );
  const real = await dbNow(clock.db);
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true, now: at });
  clock.moves.push({ real, delta: at - real });
}

/** Catches the faked clock up with the real one (its 20 ms ticks fall behind while the Worker is busy), so both clocks agree within a step. */
export function sync(clock: Clock): void {
  const last = clock.moves.at(-1);
  if (last) vi.setSystemTime(vi.getRealSystemTime() + last.delta);
}

/**
 * The simulated time of a stored value. A value inside the run (from its first move to `until`, the export's start) was written by the database clock and moves by
 * the last journal entry at or before it. Anything earlier is the faked clock's. Anything later is a future time the product set from the faked clock (an expiry).
 */
export function simulated(value: number, moves: readonly Move[], until: number): number {
  const first = moves[0];
  if (!first || value < first.real || value > until) return value;
  let move = first;
  for (const m of moves) {
    if (m.real > value) break;
    move = m;
  }
  return value + move.delta;
}

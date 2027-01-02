// The simulated clock of `pnpm sample:data` (docs/runs/p0c-sample-data.md §1 and "Early check"). Two clocks run during a generation: the Worker's `Date`, faked
// here, and SQLite's own (`unixepoch('subsec')` in column defaults), which nothing can move. Each move is journalled as `{real, delta}`, so the export can turn a
// value written by the database clock into the simulated time it was written at.
import { env } from "cloudflare:workers";
import { vi } from "vitest";

/** One clock move: the database clock when it happened, and what to add to a database-clock value from then on. */
export type Move = { real: number; delta: number };
export type Clock = { moves: Move[] };

const IST_MS = 330 * 60_000;
export const DAY_MS = 86_400_000;

/**
 * A time of day on `day` of the month `monthsBack` months before the run day's month (IST), so the schedule keeps its place in the months
 * and financial years whatever the run day is. A whole run has passed for run days of 2 January, 3 April and 15 November; no other day is proved.
 */
export const monthsBefore =
  (runDay: string) =>
  (monthsBack: number, day: number, time: string): number => {
    const [y, m] = runDay.split("-").map(Number) as [number, number];
    const [h, min] = time.split(":").map(Number) as [number, number];
    return Date.UTC(y, m - 1 - monthsBack, day, h, min) - IST_MS;
  };

/** A time of day `days` days before the run day (IST), for the last weeks. */
export const daysBefore =
  (runDay: string) =>
  (days: number, time: string): number =>
    Date.parse(`${runDay}T${time}:00+05:30`) - days * DAY_MS;

/** 18:00 IST on the day before the run: the last simulated moment, always earlier than any database-clock value of the run. */
export const endOf = (runDay: string): number => daysBefore(runDay)(1, "18:00");

export const newClock = (): Clock => ({ moves: [] });

export const dbNow = async (): Promise<number> =>
  (await env.DB.prepare("SELECT CAST(unixepoch('subsec') * 1000 AS INTEGER) AS t").first<number>(
    "t",
  )) as number;

/**
 * Tables whose times come from the database clock and which the app edits or compares later (Lead, early check): their rows are corrected here, in the
 * generator's own throwaway database, before the clock leaves the step that wrote them. Every other table is corrected only at export.
 */
const EDITED_LATER = ["leads", "clients", "contacts", "catalogue_items"];

/** Moves the Worker's clock to `at`. Forward only: the journal and the product's own order both depend on it. */
export async function goTo(clock: Clock, at: number): Promise<void> {
  const last = clock.moves.at(-1);
  if (last && at < Date.now())
    throw new Error(
      `the sample clock only moves forward: ${new Date().toISOString()} to ${new Date(at).toISOString()}`,
    );
  if (last)
    await env.DB.batch(
      EDITED_LATER.map((table) =>
        env.DB.prepare(
          `UPDATE ${table} SET created_at = created_at + iif(created_at >= ?1, ?2, 0), updated_at = updated_at + iif(updated_at >= ?1, ?2, 0)
           WHERE created_at >= ?1 OR updated_at >= ?1`,
        ).bind(last.real, last.delta),
      ),
    );
  // A row of the old step may carry the very millisecond read here, so the new step starts at the next one.
  const before = await dbNow();
  let real = before;
  while (real <= before) real = await dbNow();
  vi.useFakeTimers({ toFake: ["Date"], shouldAdvanceTime: true, now: at });
  clock.moves.push({ real, delta: at - real });
}

/** Catches the faked clock up with the real one (its 20 ms ticks fall behind while the Worker is busy), so both clocks agree within a step. */
export function sync(clock: Clock): void {
  const last = clock.moves.at(-1);
  if (!last) throw new Error("nothing may happen before the sample clock starts: every story yields first");
  vi.setSystemTime(vi.getRealSystemTime() + last.delta);
}

/**
 * The simulated time of a stored value: one at or after the run's first move was written by the database clock, and moves by the last journal entry at or before
 * it. Anything earlier came from the faked clock, whose last moment is the day before the run.
 */
export function simulated(value: number, moves: readonly Move[]): number {
  const move = moves.findLast((m) => m.real <= value);
  return move ? value + move.delta : value;
}

/** The time inside a UUIDv7, or null for any other id. The Worker makes these ids, so the time is the faked clock's. */
export const idTime = (id: unknown): number | null =>
  typeof id === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-/.test(id)
    ? Number.parseInt(id.slice(0, 8) + id.slice(9, 13), 16)
    : null;

/** Whether a text holds a date and time (`2027-01-01T18:30:00Z`, or with a space) between two moments. */
export const holdsTime = (text: string, from: number, to: number): boolean =>
  [...text.matchAll(/\d{4}-\d\d-\d\d[T ]\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)?/g)].some(
    ([found]) => {
      const t = Date.parse(/(?:Z|[+-]\d\d:\d\d)$/.test(found) ? found : `${found.replace(" ", "T")}Z`);
      return t >= from && t <= to;
    },
  );

/** One thread of the plan: it yields the time of its next step, and runs on once the clock is there. It yields before it does anything. */
export type Story = AsyncGenerator<number, void, void>;

/**
 * Runs the stories side by side: always the one whose next step is the earliest, in list order when two are at the same time. `moveTo` takes the clock there; a
 * time the clock has just passed (the step before took a few seconds) runs at once.
 */
export async function runStories(
  stories: readonly Story[],
  moveTo: (at: number) => Promise<void>,
): Promise<void> {
  const waiting: { story: Story; at: number }[] = [];
  for (const story of stories) {
    const first = await story.next();
    if (!first.done) waiting.push({ story, at: first.value });
  }
  while (waiting.length > 0) {
    const next = waiting.reduce((a, b) => (b.at < a.at ? b : a));
    await moveTo(next.at);
    const step = await next.story.next();
    if (step.done) waiting.splice(waiting.indexOf(next), 1);
    else if (step.value < next.at)
      throw new Error(
        `a story goes back: ${new Date(next.at).toISOString()} to ${new Date(step.value).toISOString()}`,
      );
    else next.at = step.value;
  }
}

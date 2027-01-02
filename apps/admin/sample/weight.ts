/** How much an answer shows: the items of every list in it, at any depth. A fixed list (twelve months, eight search groups) weighs the same when it is empty, so
 * a screen is only proved by weighing more than the same screen with nothing behind it (checks.ts). */
export const weight = (v: unknown): number =>
  v === null || typeof v !== "object"
    ? 0
    : Object.values(v).reduce((sum: number, x) => sum + weight(x), Array.isArray(v) ? v.length : 0);

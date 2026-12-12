// A lead's follow-up date as typed and as stored: their own tiny module (admin-10 b3; lib/leads.ts re-exports them).
import { istDate, istDayEnd, parseIsoDate, toIsoDate } from "@techaust/core/dates";

export function dateToMs(iso: string): number | null {
  const d = parseIsoDate(iso);
  return d ? istDayEnd(d) : null; // core `isIstDayEnd` tells this moment apart, so it prints as a day (FX-3)
}

export const msToDate = (ms: number | null): string => (ms === null ? "" : toIsoDate(istDate(ms)));

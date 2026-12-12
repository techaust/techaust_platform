// A document number or a date in a narrow column (portal-10 P-V2, WCAG 1.4.10 and 1.4.12): a number like TH/PRP/2627/0003 may break only after a "/",
// never inside a part; a date keeps its own spaces and lets only a trailing "(IST)" move to the next line. Wider text spacing or a 320 px screen then
// wraps the fact inside its own column instead of running into the next one.
import { Fragment } from "react";

/** The number with a break opportunity after each "/" (and only there). */
export function DocNumber({ text }: { text: string }) {
  const parts = text.split("/");
  return (
    <>
      {parts.map((p, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the parts of one fixed string, in order
        <Fragment key={i}>
          {i > 0 && (
            <>
              /<wbr />
            </>
          )}
          {p}
        </Fragment>
      ))}
    </>
  );
}

/** A date whose spaces don't break, except the one before a "(" (so "10 Nov 2026" stays whole and "(IST)" may wrap under it). */
export const keepDate = (text: string): string => text.replaceAll(" ", " ").replaceAll(" (", " (");

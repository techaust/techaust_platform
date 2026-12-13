// P-C21: the one way the portal writes an amount: minor units and the document's currency, through core's `formatMoney` (₹23,600.00, $1,200.00). Nothing here
// adds money up; every amount is the server's.
import { formatMoney, money } from "@techaust/core/money";
import type { CSSProperties } from "react";

/** A currency code as core takes it: USD, or rupees for anything else (the portal's documents are INR or USD). */
export const currencyOfCode = (currency: string): "INR" | "USD" => (currency === "USD" ? "USD" : "INR");

/** An amount of a currency, as core formats it. */
export const moneyText = (minor: number, currency: string): string =>
  formatMoney(money(minor, currencyOfCode(currency)));

/**
 * final-sweep-10 W-1: a large money figure never breaks inside the number. Its length in characters goes to CSS as `--chars`, and the figure's rule
 * takes `clamp(var(--text-caption), calc(100cqi / (var(--chars) * 0.66)), <its size>)` inside a size container, never under the caption size: it keeps its full size wherever it fits and steps down only
 * as far as it must (0.66 em a character is the display face's widest figures with WCAG 1.4.12's extra letter spacing).
 */
export const figureFit = (text: string): CSSProperties =>
  ({ "--chars": String([...text].length) }) as CSSProperties;

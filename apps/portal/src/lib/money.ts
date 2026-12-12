// P-C21: the one way the portal writes an amount: minor units and the document's currency, through core's `formatMoney` (₹23,600.00, $1,200.00). Nothing here
// adds money up; every amount is the server's.
import { formatMoney, money } from "@techaust/core/money";

/** A currency code as core takes it: USD, or rupees for anything else (the portal's documents are INR or USD). */
export const currencyOfCode = (currency: string): "INR" | "USD" => (currency === "USD" ? "USD" : "INR");

/** An amount of a currency, as core formats it. */
export const moneyText = (minor: number, currency: string): string =>
  formatMoney(money(minor, currencyOfCode(currency)));

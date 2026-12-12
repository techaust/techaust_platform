// The pieces every PDF layout shares (portal-10 D-C17): the page's content security policy, the logo at the head of the page, an amount with its currency
// sign marked for the visual suite, the symbol for the page footer, and the footer itself in CSS page-margin boxes. One definition each, so the documents
// can't drift apart. No logic beyond formatting; every dynamic string is escaped (`esc`) or written as a CSS string (`cssString`).
import { esc } from "../escape.ts";
import { PDF_LOGOS, PDF_SYMBOL } from "../generated/assets.ts";

/** A CSS string literal: every character that could end the string, the rule or the style element is written as a hex escape. */
export function cssString(s: string): string {
  return `"${s.replace(/[\\"'\n\r\f<>&]/g, (c) => `\\${(c.codePointAt(0) as number).toString(16)} `)}"`;
}

/** The CSP of every document page: nothing external, inline styles and data: fonts and images only. */
export const DOCUMENT_CSP = "default-src 'none'; img-src data:; font-src data:; style-src 'unsafe-inline'";

/** The symbol mark as a data URI for the page footer (the only image a margin box can carry). Built once per isolate. */
export const SYMBOL_URI = `data:image/svg+xml,${encodeURIComponent(PDF_SYMBOL)}`;

/** The frozen logo file; an empty or unknown name falls back to the primary logo. The trade name is never typeset in its place (brand rule). */
export function logoHtml(logo: string): string {
  const logos = PDF_LOGOS as Record<string, string | undefined>;
  return `<div class="masthead__logo">${logos[logo] ?? logos["logo-primary-color.svg"] ?? ""}</div>`;
}

const RUPEE = "₹";

/**
 * A formatted amount with its currency sign in its own span (the visual suite asks the font of that glyph). `testid`: the span's test id; `null` prints
 * the amount with no span; left out, the sign names it ("rupee" for ₹, "currency-symbol" for $).
 */
export function amountHtml(value: string, testid?: string | null): string {
  const sign = value.includes(RUPEE) ? RUPEE : value.includes("$") ? "$" : null;
  if (sign === null || testid === null) return esc(value);
  const id = testid ?? (sign === RUPEE ? "rupee" : "currency-symbol");
  const at = value.indexOf(sign);
  return `${esc(value.slice(0, at))}<span data-testid="${id}">${sign}</span>${esc(value.slice(at + 1))}`;
}

/**
 * The page footer of a document, in CSS page-margin boxes (every page): the symbol and `brand` on the left (none when `brand` is empty); `reference` (the
 * document's number, or none) with "Page X of Y" on the right, in the words of `page`.
 */
export function pageFooterCss(brand: string, reference: string, page: { word: string; of: string }): string {
  const left = brand
    ? `
  @bottom-left {
    content: ${cssString(brand)};
    padding-left: 6mm;
    background: url("${SYMBOL_URI}") no-repeat left center / 3.6mm 3.6mm;
    font-family: var(--font-sans);
    font-size: var(--print-small);
    font-weight: 400;
    line-height: 1;
    color: var(--color-text-muted);
    vertical-align: middle;
    width: 120mm;
  }`
    : "";
  return `@page {${left}
  @bottom-right {
    content: ${cssString(`${reference}${reference ? "   " : ""}${page.word} `)} counter(page) ${cssString(` ${page.of} `)} counter(pages);
    white-space: pre;
    font-family: var(--font-sans);
    font-size: var(--print-small);
    font-weight: 400;
    font-variant-numeric: tabular-nums lining-nums;
    line-height: 1;
    color: var(--color-text-muted);
    text-align: right;
    vertical-align: middle;
  }
}`;
}

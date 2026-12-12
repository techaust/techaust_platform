// Test helpers that read our emails' HTML as words (portal-10 CodeQL): one linear scanner instead of chained regex replaces, so no comment, tag or
// Outlook-only block can be left half-removed, and entities decoded in one pass, so "&amp;lt;" reads "&lt;" (never "<").

const MSO_OPEN = "<!--[if mso]>";
const MSO_CLOSE = "<![endif]-->";

/**
 * The text of a piece of HTML: Outlook-only blocks (`<!--[if mso]>…<![endif]-->`) and comments removed with what they hold, every other tag replaced by
 * `sep` (`<wbr>` by nothing: it sits inside a word). An unclosed block, comment or tag ends the text there.
 */
export function stripMarkup(html: string, sep = " "): string {
  let out = "";
  let at = 0;
  while (at < html.length) {
    const lt = html.indexOf("<", at);
    if (lt === -1) return out + html.slice(at);
    out += html.slice(at, lt);
    const [close, put] = html.startsWith(MSO_OPEN, lt)
      ? [MSO_CLOSE, ""]
      : html.startsWith("<!--", lt)
        ? ["-->", ""]
        : html.startsWith("<wbr>", lt)
          ? [">", ""]
          : [">", sep];
    const from = close === ">" ? lt + 1 : lt + 4;
    const end = html.indexOf(close, from);
    if (end === -1) return out;
    out += put;
    at = end + close.length;
  }
  return out;
}

const ENTITIES: Record<string, string> = { nbsp: " ", "#39": "'", quot: '"', amp: "&", lt: "<", gt: ">" };

/** The entities our emails write, decoded in one pass. */
export const decodeEntities = (text: string): string =>
  text.replace(/&(nbsp|#39|quot|amp|lt|gt);/g, (_m, name: string) => ENTITIES[name] ?? "");

/** `html` without its first element that opens with `open` (attributes to the first ">") and runs to the next `close` (inclusive); unchanged when there is none. */
export function cutFirst(html: string, open: string, close: string): string {
  const start = html.indexOf(open);
  if (start === -1) return html;
  const gt = html.indexOf(">", start + open.length);
  if (gt === -1) return html;
  const end = html.indexOf(close, gt + 1);
  return end === -1 ? html : html.slice(0, start) + html.slice(end + close.length);
}

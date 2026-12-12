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

/** `html` with every element that opens with `open` and runs to the next `close` removed (each with what it holds). */
export function cutAll(html: string, open: string, close: string): string {
  let h = html;
  for (let next = cutFirst(h, open, close); next !== h; next = cutFirst(h, open, close)) h = next;
  return h;
}

/** `html` with every tag whose name starts with one of `prefixes` (e.g. "<strong", "</strong") removed, its content kept, in one scan. */
export function dropTags(html: string, prefixes: readonly string[]): string {
  let out = "";
  let at = 0;
  for (;;) {
    const lt = html.indexOf("<", at);
    if (lt === -1) return out + html.slice(at);
    if (prefixes.some((p) => html.startsWith(p, lt))) {
      const gt = html.indexOf(">", lt + 1);
      if (gt === -1) return out + html.slice(at);
      out += html.slice(at, lt);
      at = gt + 1;
    } else {
      out += html.slice(at, lt + 1);
      at = lt + 1;
    }
  }
}

/** The words of an email's HTML body to compare with its text twin: head blocks and the preheader out, bold kept inline, tags as spaces, entities
 * decoded once, spaces collapsed. */
export const htmlWords = (html: string): string =>
  decodeEntities(
    stripMarkup(
      dropTags(
        cutAll(
          cutAll(cutAll(html, "<style", "</style>"), "<title", "</title>"),
          "<div data-preheader",
          "</div>",
        ),
        ["<strong", "</strong"],
      ),
    ),
  )
    .replace(/\s+/g, " ")
    .trim();

/** A tag strip written as a plain scan, with the same matches as the regex `/<[^>]+>/g` (a "<" whose next ">" is at least one character on), for
 * comparing the package's scanners against. */
export function stripTagsReference(s: string): string {
  let out = "";
  let at = 0;
  for (;;) {
    const lt = s.indexOf("<", at);
    if (lt === -1) return out + s.slice(at);
    const gt = s.indexOf(">", lt + 1);
    out += s.slice(at, lt);
    if (gt > lt + 1) at = gt + 1;
    else {
      out += "<";
      at = lt + 1;
    }
  }
}

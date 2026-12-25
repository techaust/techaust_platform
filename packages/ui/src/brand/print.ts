// Print-ready PDFs (vector, CMYK, trim + bleed boxes, all text outlined): logos, business card, A4 letterhead.
// Node-only (HarfBuzz outlines from the font file). Written by scripts/build-brand.ts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { cmyk, PDFDocument, type PDFPage } from "@cantoo/pdf-lib";
import printCmyk from "../../tokens/print-cmyk.json" with { type: "json" };
import type { Brand } from "./compose.ts";
import { LOCKUP, WORDMARK } from "./geometry.ts";
import { outlineText } from "./outline.ts";

const MM = 72 / 25.4;
const BLEED = 3 * MM;

/**
 * Print CMYK per brand colour, measured with a real ICC profile (scripts/measure-cmyk.py → tokens/print-cmyk.json).
 * Starting values: approve a printed proof against the hex colours before a full run (docs/06 §1.6).
 */
export const PRINT_CMYK = printCmyk.colours as Record<
  string,
  { hex: string; cmyk: number[]; deltaE76: number }
>;
const ink = (key: string) => {
  const c = PRINT_CMYK[key]?.cmyk;
  if (!c) throw new Error(`tokens/print-cmyk.json has no ${key}; rerun scripts/measure-cmyk.py`);
  const [cc = 0, m = 0, y = 0, k = 0] = c.map((v) => v / 100);
  return cmyk(cc, m, y, k);
};

/** PDF Keywords entry holding the hash of everything the print files are built from (see printSourceHash). */
export const PRINT_SOURCE_KEY = "techaust:source-sha256";

const lf = (text: string) => text.replaceAll("\r\n", "\n");
const here = (file: string) => lf(readFileSync(fileURLToPath(new URL(file, import.meta.url)), "utf8"));

/**
 * SHA-256 over the inputs of the print PDFs: the master SVG, the measured print CMYK, the layout code (this file,
 * the geometry, the text outliner and the composer) and the bytes of the font the text is outlined from. Written
 * into each PDF's Keywords so the drift test can prove the committed files match the current sources without
 * re-rendering them. Text sources have their line endings normalised so the hash is the same on Windows and in CI.
 */
export function printSourceHash(packageRoot: string): string {
  const master = lf(readFileSync(join(packageRoot, "brand", "source", "techaust-master.svg"), "utf8"));
  const require = createRequire(join(packageRoot, "package.json"));
  const fontBytes = readFileSync(require.resolve(WORDMARK.font));
  return createHash("sha256")
    .update(
      JSON.stringify([
        master,
        printCmyk,
        here("./print.ts"),
        here("./geometry.ts"),
        here("./outline.ts"),
        here("./compose.ts"),
      ]),
      "utf8",
    )
    .update(fontBytes)
    .digest("hex");
}

/** Business card content (3.5 × 2 in, the common Indian size), with the company phone (owner, 2026-11-01) and the title "Founder and CEO" (owner, 2026-12-12). */
export const CARD = {
  name: "Rupak Sarkar",
  role: "Founder and CEO",
  lines: ["contact@techaust.com", "+91 98830 23931", "techaust.com", "Balurghat, West Bengal, India"],
} as const;

/** Every card by its file. The Head of Jaipur's carries his own phone and the company email (owner, 2026-12-25). */
export const CARDS: Record<string, { name: string; role: string; lines: readonly string[] }> = {
  "business-card.pdf": CARD,
  "business-card-anuj-soni.pdf": {
    name: "Anuj Soni",
    role: "COO and Head of Jaipur",
    lines: ["contact@techaust.com", "+91 91169 78489", "techaust.com", "Jaipur, Rajasthan, India"],
  },
};

/** Letterhead footer (no GSTIN: that appears on tax documents only, owner decision 04 §0). */
export const LETTERHEAD_FOOTER = [
  "TecHaust Technologies",
  "Balurghat, West Bengal, India",
  "contact@techaust.com",
  "+91 98830 23931",
  "techaust.com",
];

type Text = { d: string; width: number };

export async function buildPrintFiles(
  brand: Brand,
  packageRoot: string,
): Promise<Record<string, Uint8Array>> {
  const require = createRequire(join(packageRoot, "package.json"));
  const font = require.resolve(WORDMARK.font);
  const text = async (s: string, wght: number, wdth = 100): Promise<Text> => {
    const d = (await outlineText(font, s, { axes: { wght, wdth }, cap: 100, tracking: 0 })).join("");
    const width = Math.max(...(d.match(/-?\d*\.?\d+/g) ?? []).map(Number).filter((_, i) => i % 2 === 0));
    return { d, width };
  };
  /** Draw outlined text with its cap top at (x, top) in points from the page's top-left. */
  const put = (page: PDFPage, t: Text, x: number, top: number, cap: number, colour: string) =>
    page.drawSvgPath(t.d, {
      x,
      y: page.getHeight() - top,
      scale: cap / 100,
      color: ink(colour),
      borderWidth: 0,
    });

  const [vb0, vb1, vbW, vbH] = brand.viewBox as [number, number, number, number];
  /** The primary lockup `width` pt wide with its top-left at (x, top). */
  const lockup = (page: PDFPage, x: number, top: number, width: number, dark: boolean) => {
    const s = width / vbW;
    const H = page.getHeight();
    const mx = x - vb0 * s;
    const my = top - vb1 * s;
    const mark = (d: string, key: string, dx: number, dy: number, k: number) =>
      page.drawSvgPath(d, { x: dx, y: H - dy, scale: k, color: ink(key), borderWidth: 0 });
    const ms = LOCKUP.markScale * s;
    mark(brand.markPaths.base, dark ? "mist" : "ink-900", mx, my + LOCKUP.markY * s, ms);
    mark(brand.markPaths.accent, dark ? "verdigris-300" : "verdigris-700", mx, my + LOCKUP.markY * s, ms);
    const wx = mx + (100 * LOCKUP.markScale + LOCKUP.gap) * s;
    for (const g of brand.glyphs) mark(g, dark ? "mist" : "ink-900", wx, my, s);
    return (vbH * s) as number;
  };
  const sourceHash = printSourceHash(packageRoot);
  const doc = async () => {
    const d = await PDFDocument.create({ updateMetadata: false });
    d.setTitle("TecHaust Technologies");
    d.setAuthor("TecHaust Technologies");
    d.setKeywords([`${PRINT_SOURCE_KEY}=${sourceHash}`]);
    d.setCreationDate(new Date("2026-10-06T00:00:00Z"));
    d.setModificationDate(new Date("2026-10-06T00:00:00Z"));
    return d;
  };
  const sized = (d: PDFDocument, w: number, h: number) => {
    const p = d.addPage([w + 2 * BLEED, h + 2 * BLEED]);
    p.setBleedBox(0, 0, w + 2 * BLEED, h + 2 * BLEED);
    p.setTrimBox(BLEED, BLEED, w, h);
    return p;
  };
  const out: Record<string, Uint8Array> = {};

  // Logos for print (no bleed; artwork box = the logo + one stroke of clear space).
  for (const [name, dark] of [
    ["logo-primary-cmyk.pdf", false],
    ["logo-primary-cmyk-on-dark.pdf", true],
  ] as const) {
    const d = await doc();
    const w = 100 * MM;
    const pad = (w * (19 * LOCKUP.markScale)) / vbW;
    const p = d.addPage([w + 2 * pad, (vbH * w) / vbW + 2 * pad]);
    if (dark)
      p.drawRectangle({ x: 0, y: 0, width: p.getWidth(), height: p.getHeight(), color: ink("ink-900") });
    lockup(p, pad, pad, w, dark);
    out[name] = await d.save({ useObjectStreams: false });
  }

  // Business cards, 3.5 × 2 in (88.9 × 50.8 mm) + 3 mm bleed. Front: lockup, name, contact. Back: ink with the mark.
  for (const [file, card] of Object.entries(CARDS)) {
    const d = await doc();
    const W = 3.5 * 72;
    const Hh = 2 * 72;
    const m = 6 * MM; // inner margin from trim
    const front = sized(d, W, Hh);
    lockup(front, BLEED + m, BLEED + m, 30 * MM, false);
    const name = await text(card.name, 600);
    const role = await text(card.role, 400);
    put(front, name, BLEED + m, BLEED + Hh - m - 32, 7.6, "ink-900");
    put(front, role, BLEED + m, BLEED + Hh - m - 21.5, 5.4, "ink-400");
    // The contact block, right-aligned, stacked upwards from the role's line, so its last two lines share the name's and
    // the role's lines and the block's foot sits on the role's (four lines since the phone, owner 2026-11-01).
    const lead = 10.5;
    let y = BLEED + Hh - m - 21.5 - (card.lines.length - 1) * lead;
    for (const l of card.lines) {
      const t = await text(l, 400);
      put(front, t, BLEED + W - m - (t.width * 5.4) / 100, y, 5.4, "ink-900");
      y += lead;
    }
    const back = sized(d, W, Hh);
    back.drawRectangle({
      x: 0,
      y: 0,
      width: back.getWidth(),
      height: back.getHeight(),
      color: ink("ink-900"),
    });
    const size = 16 * MM;
    const cx = (back.getWidth() - size) / 2;
    const top = (back.getHeight() - size) / 2;
    back.drawSvgPath(brand.markPaths.base, {
      x: cx,
      y: back.getHeight() - top,
      scale: size / 100,
      color: ink("mist"),
      borderWidth: 0,
    });
    back.drawSvgPath(brand.markPaths.accent, {
      x: cx,
      y: back.getHeight() - top,
      scale: size / 100,
      color: ink("verdigris-300"),
      borderWidth: 0,
    });
    out[file] = await d.save({ useObjectStreams: false });
  }

  // A4 letterhead (no bleed needed: nothing touches the edge). Header lockup 42 mm; verdigris rule; footer.
  {
    const d = await doc();
    const p = d.addPage([210 * MM, 297 * MM]);
    const left = 16 * MM;
    const h = lockup(p, left, 16 * MM, 42 * MM, false);
    p.drawRectangle({
      x: left,
      y: p.getHeight() - (16 * MM + h + 6 * MM),
      width: 178 * MM,
      height: 0.8,
      color: ink("verdigris-700"),
    });
    // The footer items spread across the 178 mm measure with equal gaps between them (space-between), so five items
    // (the phone since 2026-11-01) never run into each other however long each one is.
    const cap = 5.2;
    const items = await Promise.all(LETTERHEAD_FOOTER.map((l, i) => text(l, i === 0 ? 600 : 400)));
    const widths = items.map((t) => (t.width * cap) / 100);
    const gap = (178 * MM - widths.reduce((a, b) => a + b, 0)) / (items.length - 1);
    let x = left;
    for (const [i, t] of items.entries()) {
      put(p, t, x, 297 * MM - 14 * MM, cap, i === 0 ? "ink-900" : "ink-400");
      x += (widths[i] ?? 0) + gap;
    }
    out["letterhead-a4.pdf"] = await d.save({ useObjectStreams: false });
  }
  return out;
}

// Self-hosted web fonts (SIL OFL 1.1). Source files come from the pinned @fontsource packages;
// scripts/build-fonts.ts subsets them into packages/ui/fonts/ and writes generated/fonts.css.

export type Range = readonly [number, number];

/** Latin + Latin-1 + the punctuation we actually typeset. Not in these fonts, so never typeset:
 * → (U+2192: use Lucide arrow icons, docs/06 §4.5), thin and narrow no-break spaces (U+2009, U+202F:
 * the en-IN / en-US number formats we use don't produce them). */
export const MAIN_RANGES: readonly Range[] = [
  [0x20, 0x7e],
  [0xa0, 0xff],
  [0x2013, 0x2014], // – —
  [0x2018, 0x2019], // ‘ ’
  [0x201c, 0x201d], // “ ”
  [0x2022, 0x2022], // •
  [0x2026, 0x2026], // …
  [0x20ac, 0x20ac], // €
  [0x2122, 0x2122], // ™
  [0x2212, 0x2212], // − (minus)
];

/** The rupee sign lives in each family's latin-ext file, so it ships as a tiny second file
 * that the browser loads only on pages that contain ₹ (unicode-range). */
export const RUPEE_RANGES: readonly Range[] = [[0x20b9, 0x20b9]];

export type FaceFile = { suffix: "latin" | "rupee"; source: string; ranges: readonly Range[] };
/**
 * A metric-matched fallback face: a system font resized to the web font's metrics at one instance (no layout shift). `local` is the system font measured
 * (its key in fonts/metrics.json `system`) and the first `local()` source; `aliases` are further `local()` names for the same file (its PostScript name, for
 * browsers that match only that). `weight`, when set, is the face's `font-weight` range, so one family can hold a regular and a bold fallback.
 * `sizeAdjust`, when set, replaces the computed scale with one measured in a browser (a ratio, 1.0345 for 103.45 %); the ascent, descent and line-gap overrides
 * are still computed from the web font's metrics over that scale. Only with a comment citing the measurement.
 */
export type MetricFallback = {
  family: string;
  local: string;
  aliases?: readonly string[];
  weight?: string;
  instance: Record<string, number>;
  sizeAdjust?: number;
};

/** A fallback's key in fonts/metrics.json `web`: the family, plus the weight range when the family has more than one face. */
export const fallbackKey = (fb: MetricFallback): string =>
  fb.weight ? `${fb.family} ${fb.weight}` : fb.family;

/** The system fonts measured by `build:fonts -- --measure-system` (Windows 11's files; CI has none, so the numbers are committed). */
export const SYSTEM_FONTS: Readonly<Record<string, string>> = {
  Arial: "C:/Windows/Fonts/arial.ttf",
  "Arial Bold": "C:/Windows/Fonts/arialbd.ttf",
};

/**
 * System fonts we have no file of, so their metrics come from Capsize's metrics collection (perf-10 finding 5: Android has no Arial and falls back to
 * Roboto; Apple devices have Helvetica Neue). `xWidthAvg` is Capsize's weighted average advance (weightings in `capsize-weightings.ts`), so the generator
 * compares it with the web font measured by the same weightings (`capsizeWidth` in fonts/metrics.json `web`), never with our `LETTER_WEIGHTS` average.
 *
 * Source of every number below: Astro 7.4.7, `dist/assets/fonts/infra/system-fallbacks-provider.js` `SYSTEM_METRICS` ("Extracted from
 * seek-oss/capsize packages/metrics/src/entireMetricsCollection.json"), read 2026-12-13 from node_modules. The same table holds Arial (2048, 1854, -434,
 * 67, xWidthAvg 913) and Arial Bold (983); Capsize's own weightings over the Windows 11 arial.ttf and arialbd.ttf give exactly 913 and 983 (2026-12-13,
 * @capsizecss/unpack 4.0.1 `fromBuffer`), so the table and the weightings agree. The table has no bold instance of either font: only the regular faces
 * are matched (finding 5, designer's report).
 */
export const CAPSIZE_SYSTEM_FONTS: Readonly<
  Record<
    string,
    {
      unitsPerEm: number;
      ascent: number;
      descent: number;
      lineGap: number;
      xWidthAvg: number;
      source: string;
    }
  >
> = {
  // Roboto 2048 / 1900 / -500 / 0: also the hhea and units of Roboto 2.137 (fontverter 2.0.0 testdata/Roboto-400.ttf, a subset without "e", so its
  // advances can't be averaged here); its name table gives the full name "Roboto" and the PostScript name "Roboto-Regular" used as `local()` names.
  // Helvetica Neue: `local("Helvetica Neue")`, the name Astro 7.4.7 writes for this entry (dist/assets/fonts/utils.js); no file here to read more names.
  Roboto: {
    unitsPerEm: 2048,
    ascent: 1900,
    descent: -500,
    lineGap: 0,
    xWidthAvg: 911,
    source: "Capsize metrics collection via Astro 7.4.7 system-fallbacks-provider.js",
  },
  "Helvetica Neue": {
    unitsPerEm: 1000,
    ascent: 952,
    descent: -213,
    lineGap: 28,
    xWidthAvg: 450,
    source: "Capsize metrics collection via Astro 7.4.7 system-fallbacks-provider.js",
  },
};
export type Face = {
  id: string;
  family: string;
  weight: string;
  stretch?: string;
  display: "swap" | "optional";
  axes?: Record<string, number | { min: number; max: number }>;
  files: readonly FaceFile[];
  fallbacks?: readonly MetricFallback[];
};

const fs = (pkg: string, file: string) => `${pkg}/files/${file}`;

export const FACES: readonly Face[] = [
  {
    // One family for everything: Expanded (116 %) for the wordmark and headings, Normal (100 %) for text.
    id: "archivo",
    family: "Archivo",
    weight: "400 600",
    stretch: "100% 116%",
    display: "swap",
    axes: { wght: { min: 400, max: 600 }, wdth: { min: 100, max: 116 } },
    files: [
      {
        suffix: "latin",
        source: fs("@fontsource-variable/archivo", "archivo-latin-wdth-normal.woff2"),
        ranges: MAIN_RANGES,
      },
      {
        suffix: "rupee",
        source: fs("@fontsource-variable/archivo", "archivo-latin-ext-wdth-normal.woff2"),
        ranges: RUPEE_RANGES,
      },
    ],
    fallbacks: [
      { family: "Archivo Fallback", local: "Arial", instance: { wght: 400, wdth: 100 } },
      // project-10 (site-10 designer's measurement, 2026-12-12): bold lead-ins (600, and 700 synthesised from it) matched to Arial Bold at Archivo 600. With
      // the regular face alone the browser emboldens Arial at 98.10 %, about 5 % narrower than Archivo 600, so the text after a bold lead-in moved when
      // the font arrived (/delivery-policy, fonts 1.5 s late: CLS 0.1133 before, 0.0034 after).
      // sizeAdjust: measured, not computed (lead, 2026-12-12, the website review on Windows Chrome, fonts 1.5 s late, 375 px). The advance-width average at
      // Archivo wght 600 gives 94.15 % (ascent 93.25 %, descent 22.30 %): /delivery-policy CLS 0.0386, /refund-policy 0.0049. The designer's 103.45 %
      // (ascent 84.87 %, descent 20.30 %): 0.0035 and 0.0013. The generator already measures the 600 instance the site uses, so the gap is in rendering, not
      // in the weight (not verified why: synthesised bold widening the 700 lead-ins is one guess). Re-measure before changing it.
      {
        family: "Archivo Fallback",
        local: "Arial Bold",
        aliases: ["Arial-BoldMT"],
        weight: "600 700",
        instance: { wght: 600, wdth: 100 },
        sizeAdjust: 1.0345,
      },
      { family: "Archivo Expanded Fallback", local: "Arial", instance: { wght: 560, wdth: 116 } },
      // perf-10 finding 5: the same two instances on the phones' own fonts, each its own family so a phone without Arial skips "Archivo Fallback"
      // and takes the next family in the stack (tokens.json `metricFallback` order: Arial, Roboto, Helvetica Neue). Metrics: `CAPSIZE_SYSTEM_FONTS`.
      {
        family: "Archivo Fallback Roboto",
        local: "Roboto",
        aliases: ["Roboto-Regular"],
        instance: { wght: 400, wdth: 100 },
      },
      {
        family: "Archivo Expanded Fallback Roboto",
        local: "Roboto",
        aliases: ["Roboto-Regular"],
        instance: { wght: 560, wdth: 116 },
      },
      {
        family: "Archivo Fallback Helvetica Neue",
        local: "Helvetica Neue",
        instance: { wght: 400, wdth: 100 },
      },
      {
        family: "Archivo Expanded Fallback Helvetica Neue",
        local: "Helvetica Neue",
        instance: { wght: 560, wdth: 116 },
      },
    ],
  },
  {
    id: "ibm-plex-mono",
    family: "IBM Plex Mono",
    weight: "400",
    display: "swap",
    files: [
      {
        suffix: "latin",
        source: fs("@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-400-normal.woff2"),
        ranges: MAIN_RANGES,
      },
      {
        suffix: "rupee",
        source: fs("@fontsource/ibm-plex-mono", "ibm-plex-mono-latin-ext-400-normal.woff2"),
        ranges: RUPEE_RANGES,
      },
    ],
  },
];

export const fontFileName = (face: Face, file: FaceFile) => `${face.id}-${file.suffix}.woff2`;

/**
 * FX-5 (full audit A4 3, owner-approved 2026-10-29): fonts for the PDFs only, so a name typed in Bengali or Devanagari prints (Archivo has
 * neither script). Never in fonts.css (no web page loads them): packages/pdf inlines them under the "Archivo" family with these unicode
 * ranges, so the browser takes their glyphs for those characters only. The ranges are each script's block, the joiners (U+200C, U+200D) and the
 * dotted circle (U+25CC) the shaper draws for a lone mark; the Vedic and extended blocks a name doesn't use are left out.
 */
export type PdfFallbackFont = { id: string; script: string; source: string; ranges: readonly Range[] };
const JOINERS: readonly Range[] = [
  [0x200c, 0x200d],
  [0x25cc, 0x25cc],
];
export const PDF_FALLBACK_FONTS: readonly PdfFallbackFont[] = [
  {
    id: "noto-sans-bengali",
    script: "Bengali",
    source: fs("@fontsource/noto-sans-bengali", "noto-sans-bengali-bengali-400-normal.woff2"),
    ranges: [[0x0964, 0x0965], [0x0980, 0x09fe], ...JOINERS],
  },
  {
    id: "noto-sans-devanagari",
    script: "Devanagari",
    source: fs("@fontsource/noto-sans-devanagari", "noto-sans-devanagari-devanagari-400-normal.woff2"),
    ranges: [[0x0900, 0x097f], ...JOINERS],
  },
];
export const pdfFallbackFileName = (f: PdfFallbackFont) => `${f.id}-pdf.woff2`;

export const codePoints = (ranges: readonly Range[]) =>
  ranges.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));

export const unicodeRange = (ranges: readonly Range[]) =>
  ranges
    .map(([a, b]) => {
      const h = (n: number) => n.toString(16).toUpperCase().padStart(4, "0");
      return a === b ? `U+${h(a)}` : `U+${h(a)}-${h(b)}`;
    })
    .join(", ");

/** Approximate English character frequencies (%, space included), used to compare the average
 * glyph width of a web font with its fallback (the same idea as Capsize's xWidthAvg). */
export const LETTER_WEIGHTS: Record<string, number> = {
  " ": 18.3,
  e: 10.2,
  t: 7.5,
  a: 6.5,
  o: 6.2,
  i: 5.7,
  n: 5.7,
  s: 5.3,
  h: 5.0,
  r: 5.0,
  d: 3.5,
  l: 3.3,
  c: 2.2,
  u: 2.3,
  m: 2.0,
  w: 1.7,
  f: 1.8,
  g: 1.6,
  y: 1.6,
  p: 1.5,
  b: 1.3,
  v: 0.8,
  k: 0.6,
  j: 0.1,
  x: 0.1,
  q: 0.1,
  z: 0.1,
};

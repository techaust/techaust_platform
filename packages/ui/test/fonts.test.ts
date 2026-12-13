// Glyph coverage (₹ especially, docs/06 §3.1) and the size budget for the committed font files.
import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CAPSIZE_LATIN_WEIGHTS } from "../src/fonts/capsize-weightings.ts";
import {
  CAPSIZE_SYSTEM_FONTS,
  codePoints,
  FACES,
  fontFileName,
  MAIN_RANGES,
  PDF_FALLBACK_FONTS,
  pdfFallbackFileName,
  RUPEE_RANGES,
} from "../src/fonts/config.ts";
import { readMetrics } from "../src/fonts/disk.ts";
import { fallbackFace, parseFont } from "../src/fonts/metrics.ts";
import { fontStack, tokens } from "../src/tokens/model.ts";

const fontsDir = join(import.meta.dirname, "..", "fonts");
const MAX_BYTES = 45 * 1024; // docs/06 §3.1: ≤ 45 KB per file
const hex = (cp: number) => `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`;

describe.each(FACES.map((f) => [f.family, f] as const))("%s", (_family, face) => {
  const files = face.files.map((file) => ({
    file,
    buf: readFileSync(join(fontsDir, fontFileName(face, file))),
  }));

  it("covers every character we typeset, including ₹ (U+20B9)", () => {
    const fonts = files.map(({ buf }) => parseFont(buf));
    const missing = codePoints([...MAIN_RANGES, ...RUPEE_RANGES])
      .filter((cp) => cp !== 0xad) // soft hyphen is never drawn
      .filter((cp) => !fonts.some((f) => f.hasGlyphForCodePoint(cp)))
      .map(hex);
    expect(missing).toEqual([]);
  });

  it("puts ₹ in the small rupee file the browser loads on demand", () => {
    const rupee = files.find((f) => f.file.suffix === "rupee");
    expect(rupee && parseFont(rupee.buf).hasGlyphForCodePoint(0x20b9)).toBe(true);
  });

  it.each(face.files.map((f) => fontFileName(face, f)))("%s is within the 45 KB budget", (name) => {
    expect(statSync(join(fontsDir, name)).size).toBeLessThanOrEqual(MAX_BYTES);
  });
});

describe("container widths are em, never ch (perf-10)", () => {
  // `ch` is the width of "0" in the font in use, so a box sized in ch is about 5 % narrower in the fallback face than in
  // Archivo, and its text re-wraps when Archivo arrives (/404 lede: CLS 0.0188 at 768 px). Each width is the old ch count
  // times Archivo's "0" at the instance that uses it, as Chrome 159 lays it out (100ch at 100 px, 2026-12-13): 0.573 em at
  // wght 400 wdth 100 (body text: prose, lede), 0.688 em at wght 560 wdth 116 (display-1, display-2, h2: heading). So the
  // page with Archivo is unchanged to the pixel.
  it.each([
    ["prose", 68, 0.573],
    ["lede", 60, 0.573],
    ["heading", 22, 0.688],
  ] as const)("%s is %i ch of Archivo", (key, chars, zero) => {
    expect(tokens.container[key]).toBe(`${Math.round(chars * zero * 1000) / 1000}em`);
  });
});

describe("fonts.css", () => {
  const css = readFileSync(join(import.meta.dirname, "..", "generated", "fonts.css"), "utf8");

  it("references only files that exist", () => {
    const urls = [...css.matchAll(/url\("\.\.\/fonts\/([^"]+)"\)/g)].map((m) => m[1] ?? "");
    expect(urls.length).toBe(FACES.reduce((n, f) => n + f.files.length, 0));
    for (const u of urls) expect(existsSync(join(fontsDir, u)), u).toBe(true);
  });

  it("declares a metric-matched fallback for every face the tokens name (no layout shift)", () => {
    for (const f of Object.values(tokens.font)) {
      for (const family of f.metricFallback ?? []) expect(css).toContain(`font-family: "${family}";`);
    }
    expect(css).toMatch(/size-adjust: \d+\.\d+%;/);
  });

  it("each Archivo stack tries Arial, then Roboto (Android), then Helvetica Neue (Apple), each family on its own local font (perf-10 finding 5) [NFR-1]", () => {
    const faceOf = (family: string) =>
      [...css.matchAll(/@font-face \{[^}]*\}/g)]
        .map((m) => m[0])
        .filter((f) => f.includes(`font-family: "${family}";`))
        .find((f) => !f.includes("font-weight")) ?? "";
    for (const key of ["sans", "display"] as const) {
      const names = tokens.font[key].metricFallback ?? [];
      expect(names).toHaveLength(3);
      expect(faceOf(names[0] ?? "")).toContain('src: local("Arial");');
      expect(faceOf(names[1] ?? "")).toContain('src: local("Roboto"), local("Roboto-Regular");');
      expect(faceOf(names[2] ?? "")).toContain('src: local("Helvetica Neue");');
      // the stack lists them in that order, before the plain system names
      expect(fontStack(tokens.font[key])).toBe(
        ["Archivo", ...names, ...tokens.font[key].fallback]
          .map((n) => (n === "sans-serif" ? n : `"${n}"`))
          .join(", "),
      );
    }
  });

  it("a Capsize-sourced system font is compared with the web font by Capsize's weightings, never ours (perf-10 finding 5)", () => {
    const metrics = readMetrics(join(import.meta.dirname, ".."));
    for (const [name, m] of Object.entries(CAPSIZE_SYSTEM_FONTS)) {
      expect(metrics.system[name]).toEqual({
        unitsPerEm: m.unitsPerEm,
        ascent: m.ascent,
        descent: m.descent,
        lineGap: m.lineGap,
        source: m.source,
        avgWidth: m.xWidthAvg,
        weighting: "capsize",
      });
    }
    const web = metrics.web["Archivo Fallback Roboto"];
    const roboto = metrics.system.Roboto;
    if (!web || !roboto) throw new Error("metrics.json lacks Roboto");
    const face = fallbackFace({ family: "x", local: "Roboto" }, web, roboto);
    const scale = (web.capsizeWidth / web.unitsPerEm / (roboto.avgWidth / roboto.unitsPerEm)) * 100;
    expect(face).toContain(`size-adjust: ${scale.toFixed(2)}%;`);
    // the Arial faces keep our own weightings (their numbers are unchanged)
    expect(css).toContain('font-family: "Archivo Fallback";\n  src: local("Arial");\n  size-adjust: 98.10%;');
  });

  it("the Capsize weightings are its latin table unchanged (81 characters, Σ 1.0003)", () => {
    const w = Object.values(CAPSIZE_LATIN_WEIGHTS);
    expect(w).toHaveLength(81);
    expect(w.reduce((a, b) => a + b, 0)).toBeCloseTo(1.0003, 6);
  });

  it("print keeps only the Arial fallback face: printed pages and PDFs have Archivo already (perf-10 finding 5)", () => {
    const print = readFileSync(join(import.meta.dirname, "..", "generated", "print.css"), "utf8");
    expect(print).toContain('--font-sans: "Archivo", "Archivo Fallback", "Arial", "Helvetica", sans-serif;');
    expect(print).toContain(
      '--font-display: "Archivo", "Archivo Expanded Fallback", "Arial", "Helvetica", sans-serif;',
    );
  });

  it("Archivo Fallback has a bold face matched to Arial Bold at Archivo 600, so text after a bold lead-in doesn't move on swap (project-10) [NFR-1]", () => {
    const faces = [...css.matchAll(/@font-face \{[^}]*font-family: "Archivo Fallback";[^}]*\}/g)].map(
      (m) => m[0],
    );
    expect(faces).toHaveLength(2);
    const bold = faces.find((f) => f.includes("font-weight: 600 700;")) ?? "";
    expect(bold).toContain('src: local("Arial Bold"), local("Arial-BoldMT");');
    // the regular face keeps no weight range (it serves 400 and everything below 600)
    expect(faces.find((f) => f !== bold)).not.toContain("font-weight");
    // matched to the bold instance, not the regular one: a different scale
    const scale = (f: string) => Number(/size-adjust: (\d+\.\d+)%/.exec(f)?.[1]);
    expect(scale(bold)).not.toBe(scale(faces.find((f) => f !== bold) ?? ""));
  });

  it("the bold face's scale is the browser-measured 103.45 %; its ascent and descent are still computed from Archivo's metrics over it (lead, 2026-12-12)", () => {
    const bold =
      [...css.matchAll(/@font-face \{[^}]*font-family: "Archivo Fallback";[^}]*\}/g)]
        .map((m) => m[0])
        .find((f) => f.includes("font-weight: 600 700;")) ?? "";
    expect(bold).toContain("size-adjust: 103.45%;");
    expect(bold).toContain("ascent-override: 84.87%;");
    expect(bold).toContain("descent-override: 20.30%;");
    expect(bold).toContain("line-gap-override: 0.00%;");
    // every other fallback keeps its computed scale
    expect(FACES.flatMap((f) => f.fallbacks ?? []).filter((fb) => fb.sizeAdjust !== undefined)).toHaveLength(
      1,
    );
  });

  it("Archivo spans the text and expanded heading widths in one file", () => {
    expect(css).toMatch(/"Archivo";[^}]*font-weight: 400 600;[^}]*font-stretch: 100% 116%;/);
  });

  it("ships the OFL licence text with the fonts", () => {
    const licences = readFileSync(join(fontsDir, "LICENSES.md"), "utf8");
    expect(licences).toContain("SIL Open Font License, Version 1.1");
    expect(licences.match(/^## @fontsource/gm)?.length).toBe(FACES.length + PDF_FALLBACK_FONTS.length);
  });
});

describe("the PDF-only fallbacks (FX-5, full audit A4 3)", () => {
  // A name in each script: Bengali with a conjunct (ক্ষ) and a vowel sign, Devanagari with a conjunct (क्ष) and a matra.
  const SAMPLES: Record<string, string> = { Bengali: "রুপক সরকার ক্ষমা", Devanagari: "रूपक सरकार क्षमा" };

  it.each(PDF_FALLBACK_FONTS.map((f) => [f.script, f] as const))(
    "%s: covers its block, a sample name and the joiners, within 45 KB",
    (_s, f) => {
      const name = pdfFallbackFileName(f);
      const buf = readFileSync(join(fontsDir, name));
      expect(statSync(join(fontsDir, name)).size).toBeLessThanOrEqual(MAX_BYTES);
      const font = parseFont(buf);
      const sample = [...(SAMPLES[f.script] ?? "")]
        .map((c) => c.codePointAt(0) as number)
        .filter((cp) => cp !== 0x20);
      expect(sample.filter((cp) => !font.hasGlyphForCodePoint(cp)).map(hex)).toEqual([]);
      for (const cp of [0x200c, 0x200d, 0x25cc]) expect(font.hasGlyphForCodePoint(cp), hex(cp)).toBe(true);
      // never in the web pages' fonts.css
      const css = readFileSync(join(import.meta.dirname, "..", "generated", "fonts.css"), "utf8");
      expect(css).not.toContain(name);
    },
  );
});

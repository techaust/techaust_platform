// Subsets the pinned @fontsource files into packages/ui/fonts/, measures metrics, writes generated/fonts.css.
// Run: pnpm --filter @techaust/ui build:fonts
//   --measure-system  also re-measure the system fonts (config `SYSTEM_FONTS`: Arial, Arial Bold) from the local Windows
//                     files (CI has no Arial, so their numbers are committed in fonts/metrics.json).
// The system fonts we have no file of (config `CAPSIZE_SYSTEM_FONTS`: Roboto, Helvetica Neue) are written from config on every run.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";
import {
  CAPSIZE_SYSTEM_FONTS,
  codePoints,
  FACES,
  fallbackKey,
  fontFileName,
  MAIN_RANGES,
  PDF_FALLBACK_FONTS,
  pdfFallbackFileName,
  SYSTEM_FONTS,
} from "../src/fonts/config.ts";
import { fontsCssFromDisk } from "../src/fonts/disk.ts";
import {
  capsizeWidth,
  type MetricsFile,
  measure,
  parseFont,
  type SystemMetrics,
  type WebMetrics,
} from "../src/fonts/metrics.ts";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(join(root, "package.json"));
const fontsDir = join(root, "fonts");
mkdirSync(fontsDir, { recursive: true });

const metricsPath = join(fontsDir, "metrics.json");
const previous: MetricsFile = existsSync(metricsPath)
  ? JSON.parse(readFileSync(metricsPath, "utf8"))
  : { web: {}, system: {} };
const web: Record<string, WebMetrics> = {};

for (const face of FACES) {
  for (const file of face.files) {
    const src = readFileSync(require.resolve(file.source));
    const out = await subsetFont(src, String.fromCodePoint(...codePoints(file.ranges)), {
      targetFormat: "woff2",
      ...(face.axes ? { variationAxes: face.axes } : {}),
    });
    writeFileSync(join(fontsDir, fontFileName(face, file)), out);
    console.log(`${fontFileName(face, file)}  ${(out.length / 1024).toFixed(1)} KB`);
  }
  // Each fallback is matched to the web font at one instance (e.g. Archivo body text vs expanded headings).
  const latin = face.files.find((f) => f.suffix === "latin");
  for (const fb of face.fallbacks ?? []) {
    if (!latin) continue;
    const pinned = await subsetFont(
      readFileSync(require.resolve(latin.source)),
      String.fromCodePoint(...codePoints(MAIN_RANGES)),
      { targetFormat: "truetype", variationAxes: fb.instance },
    );
    const font = parseFont(pinned);
    web[fallbackKey(fb)] = { ...measure(font), capsizeWidth: capsizeWidth(font) };
  }
}

// FX-5: the PDF-only fallbacks (Bengali, Devanagari), subset to their ranges with their shaping tables kept.
for (const f of PDF_FALLBACK_FONTS) {
  const out = await subsetFont(
    readFileSync(require.resolve(f.source)),
    String.fromCodePoint(...codePoints(f.ranges)),
    {
      targetFormat: "woff2",
    },
  );
  writeFileSync(join(fontsDir, pdfFallbackFileName(f)), out);
  console.log(`${pdfFallbackFileName(f)}  ${(out.length / 1024).toFixed(1)} KB`);
}

let system: Record<string, SystemMetrics> = Object.fromEntries(
  Object.entries(previous.system).filter(([, m]) => m.weighting !== "capsize"),
);
if (process.argv.includes("--measure-system")) {
  system = {};
  for (const [name, path] of Object.entries(SYSTEM_FONTS)) {
    if (!existsSync(path)) throw new Error(`${path} not found (run on Windows)`);
    system[name] = {
      ...measure(parseFont(readFileSync(path))),
      source: `Windows 11 ${path.split("/").pop()}`,
    };
  }
}
for (const [name, { xWidthAvg, ...m }] of Object.entries(CAPSIZE_SYSTEM_FONTS)) {
  system[name] = { ...m, avgWidth: xWidthAvg, weighting: "capsize" };
}
writeFileSync(metricsPath, `${JSON.stringify({ web, system }, null, 2)}\n`);

// The OFL requires the copyright + licence to travel with the font files.
const pkgs = [
  ...new Set([
    ...FACES.map((f) => f.files[0]?.source.split("/files/")[0] ?? ""),
    ...PDF_FALLBACK_FONTS.map((f) => f.source.split("/files/")[0] ?? ""),
  ]),
];
const licences = pkgs.map((pkg) => {
  const meta = JSON.parse(readFileSync(require.resolve(`${pkg}/package.json`), "utf8")) as {
    version: string;
  };
  return `## ${pkg} ${meta.version}\n\n${readFileSync(require.resolve(`${pkg}/LICENSE`), "utf8").trim()}\n`;
});
writeFileSync(
  join(fontsDir, "LICENSES.md"),
  `# Font licences\n\nSubset by packages/ui/scripts/build-fonts.ts from the packages below. The copyright notices below declare no Reserved Font Name, so the subsets keep the family names.\n\n${licences.join("\n")}`,
);

writeFileSync(join(root, "generated/fonts.css"), fontsCssFromDisk(root));
console.log("wrote fonts/metrics.json, fonts/LICENSES.md, generated/fonts.css");

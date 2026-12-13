export type Forbidden = { name: string; re: RegExp };
export type Budget = {
  file: string;
  maxBytes: number;
  /** A plan line under the ceiling (M6.1 stage A): past it the build prints a note, it does not fail. */
  planBytes?: number;
  maxStartupMs: number;
  forbidden: Forbidden[];
  /** L9: the build's metafile, whose input paths are checked against `forbiddenInputs` (minify drops path comments). */
  metafile?: string;
  forbiddenInputs?: Forbidden[];
  /** NFR-3: the SPA built beside the Worker (admin front, portal), whose initial JavaScript is held to `maxGzipBytes` gzipped. */
  spa?: SpaBudget;
};
/** NFR-3: the SPA's built folder, the limit, the layout chunk every signed-in page loads with import() (null when the layout is in the entry) and the route "/" opens. */
export type SpaBudget = { dir: string; maxGzipBytes: number; layout: string | null; landing: string };
/** NFR-3: 250 KB gzipped, counted as 250,000 bytes. */
export const SPA_INITIAL_GZIP_MAX: number;
export const INVOICE_CODE: Forbidden;
export const BUDGETS: {
  admin: Budget;
  adminApi: Budget;
  adminFinance: Budget;
  adminInvoices: Budget;
  portal: Budget;
  jobs: Budget;
  web: Budget;
};
/** The name of the start-up probe's collector in the sandbox's global scope (CPU warm-up fix round, early check 1a). */
export const STARTUP_PROBE: "__techaustStartupProbe";
/** How long the probe waits for an entry's start-up work to settle before it fails the bundle. */
export const SETTLE_LIMIT_MS: number;
/** `Date` as workerd's start-up sees it: `Date.now()` and `new Date()` read 0, `Date()` is the string of 0, `new Date(x)` unchanged (review findings 5, 6). */
export function startupDate(RealDate: DateConstructor): DateConstructor;
/** Compile + evaluation + the start-up work handed to the probe, under workerd's global-scope rules; the fastest of `runs`. */
export function measureStartup(code: string, runs?: number): Promise<number>;
export function planNote(size: number, budget: Budget): string | null;
export function checkBundle(
  bundle: { size: number; text: string; startupMs: number; inputs?: string[] },
  budget: Budget,
): string[];
/** A built file's site path, or null for a reference off the site (`https://…`, `//…`, `data:`). `from` is the referring file's site path. */
export function sitePathOf(ref: string, from?: string): string | null;
/** index.html's `<script src>` and `<link rel="modulepreload" href>` (attribute names anchored): site paths, and references off the site. */
export function spaEntryRefs(html: string): { paths: string[]; external: string[] };
export type SpaNode = { static: string[]; dynamic: string[] };
/** The module graph reachable from the entry files (static imports and import() chunks); unreadable files are listed, never thrown. */
export function spaGraph(
  entryPaths: string[],
  read: (path: string) => string,
): { graph: Map<string, SpaNode>; missing: string[] };
/** The files `starts` load before they run (static imports only). */
export function staticClosure(starts: string[], graph: Map<string, SpaNode>): Set<string>;
/** A chunk's name without its folder and Vite's 8-character hash. */
export function chunkName(path: string): string;
export type SpaRoute = { file: string; name: string; files: number; routeBytes: number; total: number };
export type SpaFirstVisits = {
  entry: { files: string[]; gzipBytes: number };
  layout: { file: string; files: string[]; gzipBytes: number } | null;
  /** Every route chunk, largest first visit first; `total` = entry + layout + route. */
  routes: SpaRoute[];
  /** import() chunks a route loads later, when its screen asks (not gated). */
  onDemand: { file: string; gzipBytes: number }[];
  landing: SpaRoute | null;
  heaviest: SpaRoute | null;
  external: string[];
  problems: string[];
};
/** NFR-3: what a first visit to each route loads, gzipped. */
export function spaFirstVisits(
  html: string,
  readBytes: (path: string) => Uint8Array,
  spa: Pick<SpaBudget, "layout" | "landing">,
): SpaFirstVisits;
export const SPA_ALLOW_MAX_DAYS: number;
export const SPA_ALLOW_FILE: string;
export type SpaAllowEntry = {
  app: string;
  upTo: number;
  reason: string;
  addedBy: string;
  added: string;
  expires: string;
};
/** Problems with the NFR-3 allow-list's entries themselves. */
export function spaAllowProblems(
  entries: unknown,
  budgets?: Record<string, { spa?: SpaBudget }>,
  today?: string | null,
): string[];
/** NFR-3's verdict: problems fail the build, notes are printed. */
export function checkSpa(
  measured: SpaFirstVisits,
  spa: SpaBudget,
  opts: { app: string; allow?: SpaAllowEntry[]; today: string },
): { problems: string[]; notes: string[] };
/** The lines the build prints for one SPA. */
export function spaReport(app: string, measured: SpaFirstVisits, spa: SpaBudget): string[];

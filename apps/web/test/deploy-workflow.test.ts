// The staging deploy workflows (owner's yes 2026-10-30): full audit A1 5, package code (install, seed SQL, astro and vite builds) runs
// only in steps WITHOUT the Cloudflare token, and the deploy scripts upload only a staging build; A6 8, the Workers deploy one per step
// in a fixed order (from M6.5, owner's Q3 A 2026-11-02: admin API, admin invoices, admin finance, admin front, portal, jobs, website) with a
// health check after each app (the admin's once its four Workers are new). M7.5 (owner's Q3 A): three jobs, the token only in the two that install
// nothing but wrangler. Runs in Node (reads files).
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, describe, expect, it } from "vitest";
// @ts-expect-error plain .mjs without types
import * as d from "../../../scripts/deploy-worker.mjs";
import * as f from "../../../scripts/fetch-catalogue-snapshot.mjs";
import { PLACEMENTS } from "../../../scripts/place-build-artifact.mjs";

/** Made-up repository roots for the deploy checks (removed after the file). */
const scratchDirs: string[] = [];
const scratch = () => {
  const dir = mkdtempSync(join(tmpdir(), "deploy-worker-"));
  scratchDirs.push(dir);
  return dir;
};
afterAll(() => {
  for (const dir of scratchDirs) rmSync(dir, { recursive: true, force: true });
});

const read = (path: string) =>
  readFileSync(new URL(`../../../${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const workflow = (name: string) => read(`.github/workflows/${name}`);
/** L51: the portal's flattened staging config of 2026-11-07 (paths and vars made up). */
const FLATTENED: Record<string, unknown> = JSON.parse(read("apps/web/test/fixtures/flattened-staging.json"));
const scripts = (app: string): Record<string, string> => JSON.parse(read(`apps/${app}/package.json`)).scripts;

/** The steps of a workflow's single job, each as its YAML text without comment lines (a comment above a step is not its code). */
const stepsOf = (text: string) =>
  text
    .slice(text.indexOf("    steps:\n"))
    .split("\n      - ")
    .slice(1)
    .map((s) =>
      s
        .split("\n")
        .filter((line) => !line.trim().startsWith("#"))
        .join("\n"),
    );
/** `${{ secrets.NAME }}` as the workflow writes it. */
const secret = (name: string) => ["$", "{{ secrets.", name, " }}"].join("");
const hasToken = (step: string) => step.includes("CLOUDFLARE_API_TOKEN");
const named = (steps: string[], name: string) => steps.findIndex((s) => s.includes(`name: ${name}`));
const running = (steps: string[], command: string) => steps.findIndex((s) => s.includes(command));

/** Commands that run package code, which must never share a step with the token. */
const PACKAGE_CODE = [
  "pnpm install",
  "seed:sql",
  "build:staging",
  "astro build",
  "vite build",
  "pnpm build",
  "pnpm -r",
];

describe("publish-catalogue.yml [A1-5]", () => {
  const text = workflow("publish-catalogue.yml");
  const steps = stepsOf(text);

  it("sets no secret at the job or workflow level", () => {
    const head = text.slice(0, text.indexOf("    steps:\n"));
    expect(head).not.toMatch(/secrets\./);
  });

  it("never runs package code in a step that has the Cloudflare token", () => {
    for (const step of steps.filter(hasToken))
      for (const command of PACKAGE_CODE) expect(step, `a token step runs ${command}`).not.toContain(command);
  });

  it("gives the token only to the credentials check and the wrangler steps", () => {
    const allowed = [
      "name: Check staging credentials",
      "wrangler d1 ",
      "node scripts/fetch-catalogue-snapshot.mjs",
      "run deploy:staging",
    ];
    for (const step of steps.filter(hasToken))
      expect(
        allowed.some((a) => step.includes(a)),
        step.split("\n")[0],
      ).toBe(true);
  });
});

/** One job's text of a workflow (from `  <name>:` to the next job or the end). */
const jobOf = (text: string, name: string) => {
  const start = text.indexOf(`\n  ${name}:\n`);
  if (start < 0) return "";
  const rest = text.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[a-z][\w-]*:\n/);
  return next < 0 ? rest : rest.slice(0, next + 1);
};

/** Commands that run workspace package code: never in a job that holds the Cloudflare token (M7.5, owner's Q3 A). */
const WORKSPACE_CODE = [
  ...PACKAGE_CODE,
  "pnpm --filter @techaust/admin",
  "pnpm --filter @techaust/portal",
  "pnpm --filter @techaust/web",
  "pnpm --filter @techaust/jobs",
  "pnpm --filter @techaust/db",
];
const WRANGLER_ONLY = "pnpm install --frozen-lockfile --filter @techaust/deploy-tools";

/** The paths an upload-artifact step names (`path: x` or a `path: |` block). */
const uploadPaths = (step: string) => {
  const lines = step.split("\n");
  const at = lines.findIndex((l) => /^\s+path: /.test(l));
  if (at < 0) return [];
  const first = (lines[at] as string).trim().slice("path: ".length);
  if (first !== "|") return [first];
  const indent = (lines[at] as string).search(/\S/);
  const out: string[] = [];
  for (const l of lines.slice(at + 1)) {
    if (l.trim() === "" || l.search(/\S/) <= indent) break;
    out.push(l.trim());
  }
  return out;
};
const holdsSecret = (step: string) => /secrets\./.test(step);

/**
 * L57 (re-check of review 1, finding 1): the deploy job downloads the build's artifact outside the checkout and places it with the trusted script, with no
 * secret, right after the download and before the first step that holds one; the script's placements are exactly what the build job uploads.
 */
const expectPlacedSafely = (
  build: string,
  deploy: string,
  scope: "staging" | "production",
  artifact: string,
  firstSecretStep: string,
) => {
  const steps = stepsOf(deploy);
  const download = running(steps, "actions/download-artifact@");
  expect(steps.filter((s) => s.includes("actions/download-artifact@"))).toHaveLength(1);
  expect(steps[download]).toContain(`name: ${artifact}`);
  expect(steps[download]).toContain(`path: ${["$", "{{ runner.temp }}/", artifact].join("")}`);
  expect(uploadPaths(steps[download] as string)).toEqual([
    `${["$", "{{ runner.temp }}/", artifact].join("")}`,
  ]);
  const place = running(steps, `node scripts/place-build-artifact.mjs ${scope} "$RUNNER_TEMP/${artifact}"`);
  expect(place).toBe(download + 1);
  expect(holdsSecret(steps[place] as string)).toBe(false);
  expect(hasToken(steps[place] as string)).toBe(false);
  const firstSecret = steps.findIndex(holdsSecret);
  if (firstSecret >= 0) {
    expect(place).toBeLessThan(firstSecret);
    expect(steps[firstSecret]).toContain(firstSecretStep);
  }
  for (const s of steps.slice(0, download)) expect(holdsSecret(s)).toBe(false);
  const upload = stepsOf(build).find((s) => s.includes("actions/upload-artifact@")) ?? "";
  expect(upload).toContain(`name: ${artifact}`);
  const placed = PLACEMENTS[scope].map((p) => (scope === "production" ? p.to : p.from));
  expect(uploadPaths(upload).sort()).toEqual([...placed].sort());
};

describe("deploy-staging.yml: three jobs, the token only where nothing but wrangler is installed (M7.5, owner's Q3 A) [A1-5]", () => {
  const text = workflow("deploy-staging.yml");
  const start = jobOf(text, "start");
  const prepare = jobOf(text, "prepare");
  const build = jobOf(text, "build");
  const deploy = jobOf(text, "deploy");

  it("has the three jobs after `start`, in order, the later ones needing the earlier", () => {
    for (const j of [start, prepare, build, deploy]) expect(j.length).toBeGreaterThan(100);
    expect(prepare).toContain("needs: start\n");
    expect(build).toContain("needs: [start, prepare]");
    expect(deploy).toContain("needs: [start, prepare, build]");
    expect(text.indexOf("\n  prepare:\n")).toBeLessThan(text.indexOf("\n  build:\n"));
    expect(text.indexOf("\n  build:\n")).toBeLessThan(text.indexOf("\n  deploy:\n"));
  });

  it("sets no secret at the workflow level, and the build job reaches none at all", () => {
    expect(text.slice(0, text.indexOf("\njobs:\n"))).not.toMatch(/secrets\./);
    expect(build).not.toMatch(/secrets\./);
    expect(build).not.toMatch(/CLOUDFLARE_API_TOKEN/);
  });

  it("no job uses a pnpm cache: the build writes none, and the token jobs restore none (L51, L56)", () => {
    expect(build).not.toMatch(/^\s*cache:/m);
    expect(prepare).not.toMatch(/^\s*cache:/m);
    expect(deploy).not.toMatch(/^\s*cache:/m);
  });

  it.each([
    ["prepare", prepare],
    ["deploy", deploy],
  ])("the %s job installs only wrangler and runs no workspace package code", (_name, job) => {
    expect(job).toContain(WRANGLER_ONLY);
    const lines = job.split("\n").filter((l) => !l.trim().startsWith("#"));
    for (const line of lines) {
      if (line.includes(WRANGLER_ONLY)) continue;
      for (const command of WORKSPACE_CODE) expect(line, `${_name} runs ${command}`).not.toContain(command);
    }
  });

  it("the token reaches only the credentials check, the wrangler steps and the deploys", () => {
    for (const [job, allowed] of [
      [
        prepare,
        [
          "name: Check staging credentials",
          "wrangler.js d1 migrations apply",
          "node scripts/fetch-catalogue-snapshot.mjs",
        ],
      ],
      [deploy, ["wrangler.js d1 execute DB", "node scripts/deploy-worker.mjs staging"]],
    ] as const)
      for (const step of stepsOf(job).filter(hasToken))
        expect(
          allowed.some((a) => step.includes(a)),
          step.split("\n")[0],
        ).toBe(true);
  });

  it("migrates and reads the snapshot first; builds and bundles with no token; seeds before the first Worker deploys", () => {
    const p = stepsOf(prepare);
    expect(named(p, "Migrate staging D1")).toBeLessThan(named(p, "Fetch the published catalogue snapshot"));
    const b = stepsOf(build);
    for (const name of [
      "Write the seed SQL (no token)",
      "Build the admin (staging, no token)",
      "Build the portal (staging, no token)",
      "Build the website (staging, no token)",
      "Bundle the jobs and website Workers (staging, no token)",
    ])
      expect(named(b, name), name).toBeGreaterThan(-1);
    expect(build).toContain("include-hidden-files: true");
    const d = stepsOf(deploy);
    expect(named(d, "Seed staging D1")).toBeLessThan(
      running(d, "node scripts/deploy-worker.mjs staging admin-api"),
    );
    expect(running(d, "actions/download-artifact")).toBeLessThan(named(d, "Seed staging D1"));
  });

  it("downloads the build outside the checkout and places only its outputs, before the seed and every other token step (L57)", () => {
    expect(deploy).not.toMatch(/^\s+path: \.\s*$/m);
    expectPlacedSafely(build, deploy, "staging", "staging-build", "name: Seed staging D1");
  });

  const ORDER = [
    "node scripts/deploy-worker.mjs staging admin-api",
    "node scripts/deploy-worker.mjs staging admin-invoices",
    "node scripts/deploy-worker.mjs staging admin-finance",
    "node scripts/deploy-worker.mjs staging admin\n",
    "node scripts/deploy-worker.mjs staging portal",
    "node scripts/deploy-worker.mjs staging jobs",
    "node scripts/deploy-worker.mjs staging web",
  ];
  const steps = stepsOf(deploy).map((s) => `${s}\n`);

  it("deploys the seven Workers one per step, in order: admin API, admin invoices, admin finance, admin front, portal, jobs, website", () => {
    const at = ORDER.map((c) => running(steps, c));
    for (const [i, index] of at.entries()) expect(index, ORDER[i]).toBeGreaterThan(-1);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    for (const c of ORDER) expect(steps.filter((s) => s.includes(c))).toHaveLength(1);
    for (const [i, index] of at.entries())
      expect(steps[index], ORDER[i]).toContain(`name: Deploy ${i + 1} of 7,`);
  });

  it.each([
    ["admin", 3],
    ["portal", 4],
    ["jobs", 5],
    ["web", 6],
  ] as const)(
    "checks the %s health right after its (last) deploy, with the deploy-check token only",
    (app, at) => {
      const health = running(steps, `node scripts/staging-health.mjs ${app}`);
      expect(health).toBe(running(steps, ORDER[at] as string) + 1);
      const step = steps[health] ?? "";
      expect(hasToken(step)).toBe(false);
      expect(step).toContain(`CF_ACCESS_CLIENT_ID: ${secret("CF_ACCESS_DEPLOY_CLIENT_ID")}`);
      expect(step).toContain(`CF_ACCESS_CLIENT_SECRET: ${secret("CF_ACCESS_DEPLOY_CLIENT_SECRET")}`);
      expect(step).not.toMatch(/continue-on-error/);
    },
  );

  it("the deploy-check token is checked in the first job, and reaches no step but that check and the health checks", () => {
    expect(named(stepsOf(prepare), "Check the deploy-check token is set")).toBeGreaterThan(-1);
    for (const job of [prepare, build, deploy])
      for (const step of stepsOf(job))
        if (step.includes("CF_ACCESS_DEPLOY"))
          expect(
            step.includes("name: Check the deploy-check token is set") ||
              step.includes("node scripts/staging-health.mjs"),
          ).toBe(true);
  });

  it("uses no secrets beyond the existing two and the deploy-check token", () => {
    const used = [...text.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]);
    expect(new Set(used)).toEqual(
      new Set([
        "CF_API_TOKEN_STAGING",
        "CLOUDFLARE_ACCOUNT_ID",
        "CF_ACCESS_DEPLOY_CLIENT_ID",
        "CF_ACCESS_DEPLOY_CLIENT_SECRET",
      ]),
    );
  });

  it("runs only for pushes to this repository's main (never a fork's pull request), or the owner's start by hand from main", () => {
    const condition = start.slice(start.indexOf("if: >-"), start.indexOf("runs-on:")).replace(/\s+/g, " ");
    expect(condition.trim()).toBe(
      "if: >- (github.event_name == 'workflow_run' && github.event.workflow_run.conclusion == 'success' && " +
        "github.event.workflow_run.event == 'push' && github.event.workflow_run.head_branch == 'main' && " +
        "github.event.workflow_run.head_repository.full_name == github.repository) || " +
        "(github.event_name == 'workflow_dispatch' && github.ref == 'refs/heads/main' && " +
        "github.actor == 'techaust' && github.triggering_actor == 'techaust')",
    );
    expect(text).not.toMatch(/pull_request|^ {2}push:/m);
    // no condition that runs a job after a refused or failed `start`
    const conditions = (job: string) => job.match(/^ {4}if:.*$/gm);
    expect(conditions(prepare)).toBeNull();
    for (const job of [build, deploy])
      expect(conditions(job)).toEqual(["    if: needs.prepare.outputs.ready == 'true'"]);
  });

  // Redesign P0-B: one commit for every job, picked once, by a job with no secret that runs nothing from the repository.
  it("every job checks out the commit `start` picked, and `start` has no secret and puts the typed tag only in an env var", () => {
    for (const job of [prepare, build, deploy])
      expect(job.match(/^ {10}ref: .*$/gm)?.join()).toMatch(
        /^ {10}ref: \$\{\{ needs\.start\.outputs\.sha \}\}$/,
      );
    expect(start).not.toMatch(/secrets\.|node |pnpm /);
    // without these an empty or another commit would reach the checkouts, which then fall back to main's newest
    expect(start).toMatch(/^ {6}sha: \$\{\{ steps\.pick\.outputs\.sha \}\}$/m);
    expect(start).toMatch(/^ {10}CI_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}$/m);
    expect(text.match(/\$\{\{ inputs\.tag \}\}/g)).toHaveLength(1);
    expect(start).toMatch(/^ {10}TAG: \$\{\{ inputs\.tag \}\}$/m);
  });

  describe("the script that picks the commit, run in a made-up repository", () => {
    const script = start
      .slice(start.indexOf("        run: |\n") + "        run: |\n".length)
      .split("\n")
      .map((l) => l.slice(10))
      .join("\n");
    const dir = scratch();
    const git = (...args: string[]) => {
      const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.test", ...args], {
        cwd: dir,
        encoding: "utf8",
      });
      if (r.status !== 0) throw new Error(r.stderr);
      return r.stdout.trim();
    };
    git("init", "-q", "-b", "main");
    git("commit", "-q", "--allow-empty", "-m", "one");
    git("tag", "-a", "v2026.01.02-1", "-m", "released");
    const released = git("rev-parse", "HEAD");
    git("commit", "-q", "--allow-empty", "-m", "two");
    git("update-ref", "refs/remotes/origin/main", "HEAD");
    git("switch", "-q", "-c", "side");
    git("commit", "-q", "--allow-empty", "-m", "never merged");
    git("tag", "v2026.01.03-1");
    git("branch", "v2026.01.04-1");

    // on Windows, Git's own bash: a bare `bash` can be WSL's
    const bash = process.platform === "win32" ? "C:\\Program Files\\Git\\bin\\bash.exe" : "bash";
    const pick = (event: string, tag: string, ciSha = "") => {
      const out = join(dir, "out.txt");
      writeFileSync(out, "");
      const r = spawnSync(bash, ["-eo", "pipefail", "-c", script], {
        cwd: dir,
        encoding: "utf8",
        env: {
          ...process.env,
          GITHUB_EVENT_NAME: event,
          GITHUB_OUTPUT: out.replaceAll("\\", "/"),
          GITHUB_STEP_SUMMARY: join(dir, "summary.txt").replaceAll("\\", "/"),
          TAG: tag,
          CI_SHA: ciSha,
        },
      });
      return { status: r.status, out: readFileSync(out, "utf8").trim(), said: r.stdout };
    };

    it("an automatic run deploys the commit CI passed; a start by hand deploys the tag's commit", () => {
      expect(pick("workflow_run", "", "abc123")).toMatchObject({ status: 0, out: "sha=abc123" });
      expect(pick("workflow_run", "", "")).toMatchObject({ status: 1, out: "" });
      expect(pick("workflow_dispatch", "v2026.01.02-1")).toMatchObject({ status: 0, out: `sha=${released}` });
    });

    it.each([
      ["a branch name", "main", /Give a release tag/],
      ["a commit", "HEAD", /Give a release tag/],
      ["shell characters", "v2026.01.02-1;id", /Give a release tag/],
      ["two lines", "v2026.01.02-1\nsha=evil", /Give a release tag/],
      ["nothing", "", /Give a release tag/],
      ["a tag that doesn't exist", "v2026.01.09-1", /no release tag/],
      ["a branch with a tag's name", "v2026.01.04-1", /no release tag/],
      ["a tag whose commit isn't on main", "v2026.01.03-1", /not on main/],
    ])("refuses %s and deploys nothing", (_name, tag, why) => {
      const r = pick("workflow_dispatch", tag);
      expect(r).toMatchObject({ status: 1, out: "" });
      expect(r.said).toMatch(why);
    });
  });
});

describe("deploy-prod.yml: build without secrets, deploy with wrangler only, seven deploys with health checks (M7.5, P7-B)", () => {
  const text = workflow("deploy-prod.yml");
  const guard = jobOf(text, "guard");
  const build = jobOf(text, "build");
  const deploy = jobOf(text, "deploy");
  const b = stepsOf(build);
  const d = stepsOf(deploy).map((s) => `${s}\n`);

  it("keeps the guard: the owner only, PRODUCTION_ENABLED, the typed confirmation; and takes the stage and check_web inputs", () => {
    expect(text).toMatch(/^on:\n {2}workflow_dispatch:\n/m);
    expect(text).not.toMatch(/pull_request|workflow_run|push:/);
    expect(guard).toContain('[ "$ACTOR" = "techaust" ] && [ "$TRIGGERING_ACTOR" = "techaust" ]');
    expect(guard).toContain(["ENABLED: $", "{{ vars.PRODUCTION_ENABLED }}"].join(""));
    expect(guard).toContain('[ "$CONFIRM" = "deploy techaust.com $TAG" ]');
    expect(text).toMatch(
      / {6}stage:\n[\s\S]*?type: choice\n\s+options: \[full, database\]\n\s+default: full/,
    );
    expect(text).toMatch(/ {6}check_web:\n[\s\S]*?type: boolean\n\s+default: true/);
    expect(build).toContain("needs: [guard, snapshot]");
    expect(build).toContain("needs.guard.result == 'success'");
  });

  it("runs from main or a v* tag only (the production environment's deployment refs), main by default", () => {
    expect(text).toMatch(/ {6}tag:\n[\s\S]*?default: main\n/);
    expect(guard).toContain("main|v*) ;;");
    const checkoutOf = (job: string) => stepsOf(job).find((s) => s.includes("actions/checkout@"));
    expect(checkoutOf(build)).toContain(["ref: $", "{{ inputs.tag }}"].join(""));
    // P7 review M1, L3: the build records the commit it built and refuses one not on main; the deploy checks out exactly that commit.
    expect(build).toContain(["sha: $", "{{ steps.sha.outputs.sha }}"].join(""));
    expect(build).toContain('git merge-base --is-ancestor "$sha" origin/main');
    expect(checkoutOf(deploy)).toContain(["ref: $", "{{ needs.build.outputs.sha }}"].join(""));
    expect(checkoutOf(deploy)).not.toContain("inputs.tag");
  });

  it("a failed Time Travel bookmark fails its step (P7 review M2: pipefail before the tee)", () => {
    const step = stepsOf(deploy).find((s) => s.includes("time-travel info")) ?? "";
    expect(step.indexOf("set -o pipefail")).toBeGreaterThan(-1);
    expect(step.indexOf("set -o pipefail")).toBeLessThan(step.indexOf("time-travel info"));
  });

  it("only the deploy job holds the production token, through the production environment's secret (the snapshot job: below)", () => {
    for (const job of [guard, build]) expect(job).not.toMatch(/secrets\.|environment:/);
    expect(jobOf(text, "snapshot")).not.toContain("CF_API_TOKEN_PROD");
    expect(deploy).toMatch(/^ {4}environment: production$/m);
    for (const step of stepsOf(deploy).filter(hasToken))
      expect(step).toContain(`CLOUDFLARE_API_TOKEN: ${secret("CF_API_TOKEN_PROD")}`);
  });

  it("the build job has no environment and no secret, builds every app for production, bundles jobs and the website, and checks them", () => {
    expect(build).not.toMatch(/secrets\.|environment:/);
    expect(build).not.toMatch(/^\s*cache:/m); // L51
    expect(deploy).not.toMatch(/^\s*cache:/m); // L56
    const order = [
      'pnpm --filter @techaust/db seed:sql "$GITHUB_WORKSPACE/.deploy/seed.sql"',
      "pnpm --filter @techaust/admin run build:production",
      "pnpm --filter @techaust/portal run build:production",
      "pnpm --filter @techaust/web run build:production",
      "pnpm --filter @techaust/jobs exec wrangler deploy --dry-run --env production --outdir dist-production",
      "pnpm --filter @techaust/web exec wrangler deploy --dry-run --env production --outdir .wrangler/dist-production",
      "node scripts/check-prod-build.mjs dev-vars",
      "node scripts/check-prod-readiness.mjs",
      "actions/upload-artifact@",
    ];
    const at = order.map((c) => running(b, c));
    for (const [i, index] of at.entries()) expect(index, order[i]).toBeGreaterThan(-1);
    for (let i = 1; i < at.length; i++) expect(at[i], order[i]).toBeGreaterThanOrEqual(at[i - 1] as number);
    expect(build).not.toMatch(/build:staging|--env staging|dist-staging/);
    expect(build).toContain("include-hidden-files: true");
  });

  it("runs the readiness check on stage full only (stage database deploys nothing and comes before the backup it would wait for)", () => {
    const ready = b[running(b, "node scripts/check-prod-readiness.mjs")] ?? "";
    expect(ready).toContain("if: inputs.stage == 'full'");
  });

  it("downloads the build outside the checkout and places it before any step with a secret (L57)", () => {
    expect(deploy).not.toMatch(/^\s+path: \.\s*$/m);
    expectPlacedSafely(
      build,
      deploy,
      "production",
      "production-build",
      "name: Check the production credentials are set",
    );
  });

  it("the deploy job holds the production environment and installs only wrangler", () => {
    expect(deploy).toContain("needs: build");
    expect(deploy).toContain("environment: production");
    expect(deploy).toContain(WRANGLER_ONLY);
    for (const line of deploy
      .split("\n")
      .filter((l) => !l.trim().startsWith("#") && !l.includes(WRANGLER_ONLY)))
      for (const command of WORKSPACE_CODE) expect(line).not.toContain(command);
  });

  it("checks every build as a production one with no secret, before the bookmark, the migrations and the seed", () => {
    const check = running(d, "node scripts/deploy-worker.mjs production --check");
    expect(check).toBe(running(d, "node scripts/place-build-artifact.mjs production") + 1);
    expect(holdsSecret(d[check] as string)).toBe(false);
    const tt = running(d, "wrangler.js d1 time-travel info DB --env production");
    const migrate = running(d, "wrangler.js d1 migrations apply DB --remote --env production");
    const seed = running(
      d,
      "wrangler.js d1 execute DB --remote --env production --file ../../.deploy/seed.sql",
    );
    expect(check).toBeLessThan(tt);
    expect(tt).toBeLessThan(migrate);
    expect(migrate).toBeLessThan(seed);
    expect(seed).toBeLessThan(running(d, "node scripts/deploy-worker.mjs production admin-api"));
    expect(d[tt]).toContain("$GITHUB_STEP_SUMMARY");
    for (const i of [tt, migrate, seed]) expect(d[i]).not.toContain("if: inputs.stage");
  });

  const ORDER = [
    "node scripts/deploy-worker.mjs production admin-api",
    "node scripts/deploy-worker.mjs production admin-invoices",
    "node scripts/deploy-worker.mjs production admin-finance",
    "node scripts/deploy-worker.mjs production admin\n",
    "node scripts/deploy-worker.mjs production portal",
    "node scripts/deploy-worker.mjs production jobs",
    "node scripts/deploy-worker.mjs production web",
  ];

  it("deploys the seven Workers one per step, in order, on stage full only", () => {
    const at = ORDER.map((c) => running(d, c));
    for (const [i, index] of at.entries()) expect(index, ORDER[i]).toBeGreaterThan(-1);
    expect([...at].sort((x, y) => x - y)).toEqual(at);
    for (const c of ORDER) expect(d.filter((s) => s.includes(c))).toHaveLength(1);
    for (const [i, index] of at.entries()) {
      expect(d[index], ORDER[i]).toContain(`name: Deploy ${i + 1} of 7,`);
      expect(d[index], ORDER[i]).toContain("if: inputs.stage == 'full'");
      expect(d[index], ORDER[i]).toContain(`CLOUDFLARE_API_TOKEN: ${secret("CF_API_TOKEN_PROD")}`);
    }
    expect(deploy).not.toMatch(/deploy-worker\.mjs staging|staging-health/);
  });

  it.each([
    ["admin", 3, "if: inputs.stage == 'full'\n"],
    ["portal", 4, "if: inputs.stage == 'full'\n"],
    ["jobs", 5, "if: inputs.stage == 'full'\n"],
    ["web", 6, "if: inputs.stage == 'full' && inputs.check_web\n"],
  ] as const)("checks the %s health right after its (last) deploy, with no secret", (app, at, condition) => {
    const health = running(d, `node scripts/prod-health.mjs ${app}`);
    expect(health).toBe(running(d, ORDER[at] as string) + 1);
    const step = d[health] ?? "";
    expect(holdsSecret(step)).toBe(false);
    expect(step).toContain(condition);
    expect(step).not.toMatch(/continue-on-error/);
  });

  it("uses only the production token and the account id", () => {
    const used = [...text.matchAll(/secrets\.(\w+)/g)].map((m) => m[1]);
    // P7 ops: and the snapshot job's D1-only backup token (in its own job, below).
    expect(new Set(used)).toEqual(
      new Set(["CF_API_TOKEN_PROD", "CF_API_TOKEN_BACKUP", "CLOUDFLARE_ACCOUNT_ID"]),
    );
  });

  it("pins every action by commit SHA, the same pins as deploy-staging.yml", () => {
    const uses = (t: string) => [...t.matchAll(/uses: (\S+)/g)].map((m) => m[1] as string);
    for (const u of uses(text)) expect(u).toMatch(/@[0-9a-f]{40}$/);
    const staging = new Set(uses(workflow("deploy-staging.yml")));
    for (const u of uses(text)) expect(staging.has(u), u).toBe(true);
  });
});

describe("deploy-prod.yml: the production catalogue snapshot before the build (P7 ops) [ADM-CAT-05]", () => {
  const text = workflow("deploy-prod.yml");
  const snap = jobOf(text, "snapshot");
  const build = jobOf(text, "build");
  const deploy = jobOf(text, "deploy");
  const s = stepsOf(snap);
  const b = stepsOf(build);
  const FETCH =
    "node scripts/fetch-catalogue-snapshot.mjs --env production --out apps/web/catalogue-snapshot.json";

  it("runs after the guard and before the build, on stage full only", () => {
    const jobs = [...text.slice(text.indexOf("\njobs:\n")).matchAll(/^ {2}([a-z][\w-]*):\n/gm)].map(
      (m) => m[1],
    );
    expect(jobs).toEqual(["guard", "snapshot", "build", "deploy"]);
    expect(snap).toContain("\n    needs: guard\n");
    expect(snap).toContain("\n    if: inputs.stage == 'full'\n");
  });

  it("holds the D1-only backup token in the `backup` environment (main only, no reviewer), never the production one", () => {
    expect(snap).toMatch(/^ {4}environment: backup$/m);
    expect(snap).not.toContain("CF_API_TOKEN_PROD");
    expect(snap).not.toMatch(/environment: production/);
    for (const step of s.filter(hasToken))
      expect(step).toContain(`CLOUDFLARE_API_TOKEN: ${secret("CF_API_TOKEN_BACKUP")}`);
    expect(s.filter(hasToken).map((x) => /name: (.+)/.exec(x)?.[1])).toEqual([
      "Check the snapshot credentials are set",
      "Fetch the published catalogue snapshot (production, read-only)",
    ]);
  });

  it("installs only wrangler and runs no workspace package code; the checkout is the workflow's own commit, with no credentials kept", () => {
    expect(snap).toContain(WRANGLER_ONLY);
    for (const line of snap
      .split("\n")
      .filter((l) => !l.trim().startsWith("#") && !l.includes(WRANGLER_ONLY)))
      for (const command of WORKSPACE_CODE) expect(line).not.toContain(command);
    const checkout = s.find((x) => x.includes("actions/checkout@")) ?? "";
    expect(checkout).toContain("persist-credentials: false");
    expect(checkout).not.toContain("ref:");
    expect(snap).not.toMatch(/^\s*cache:/m);
  });

  it("reads the production D1 with the installed wrangler, then hands the file on only when one was published", () => {
    const fetch = s[running(s, FETCH)] ?? "";
    expect(fetch).toContain("WRANGLER_BIN: tools/deploy/node_modules/wrangler/bin/wrangler.js");
    expect(fetch).toContain(`CLOUDFLARE_API_TOKEN: ${secret("CF_API_TOKEN_BACKUP")}`);
    expect(running(s, FETCH)).toBeGreaterThan(running(s, "name: Check the snapshot credentials are set"));
    const found = s[running(s, "name: Was a snapshot published")] ?? "";
    expect(found).toContain("id: found");
    expect(found).toContain("if [ -f apps/web/catalogue-snapshot.json ]");
    expect(snap).toContain(["found: $", "{{ steps.found.outputs.found }}"].join(""));
    const upload = s[running(s, "actions/upload-artifact@")] ?? "";
    expect(upload).toContain("if: steps.found.outputs.found == 'true'");
    expect(upload).toContain("name: catalogue-snapshot-production");
    expect(uploadPaths(upload)).toEqual(["apps/web/catalogue-snapshot.json"]);
    expect(upload).toContain("retention-days: 1");
  });

  it("the build waits for it on stage full, runs without it on stage database, never after a failed guard or snapshot", () => {
    expect(build).toContain("\n    needs: [guard, snapshot]\n");
    expect(build).toContain(
      [
        "    if: >-\n      $",
        "{{ !cancelled() && needs.guard.result == 'success' &&\n",
        "      (needs.snapshot.result == 'success' || (inputs.stage == 'database' && needs.snapshot.result == 'skipped')) }}\n",
      ].join(""),
    );
    // the deploy job: an explicit condition too (a skipped ancestor would skip it), on the build's own success
    expect(deploy).toContain(
      ["    if: $", "{{ !cancelled() && needs.build.result == 'success' }}\n"].join(""),
    );
  });

  it("the build downloads the snapshot into apps/web after the install and before the website is built, with no secret", () => {
    const dl = running(b, "name: catalogue-snapshot-production");
    expect(dl).toBeGreaterThan(-1);
    const step = b[dl] ?? "";
    expect(step).toContain("actions/download-artifact@");
    expect(step).toContain("if: needs.snapshot.outputs.found == 'true'");
    expect(step).toMatch(/\n\s+path: apps\/web$/);
    expect(holdsSecret(step)).toBe(false);
    expect(dl).toBeGreaterThan(running(b, "pnpm install --frozen-lockfile"));
    expect(dl).toBeLessThan(running(b, "pnpm --filter @techaust/web run build:production"));
    expect(build).not.toMatch(/secrets\.|environment:/);
  });
});

describe("scripts/fetch-catalogue-snapshot.mjs --env (P7 ops)", () => {
  const ROW_JSON = '{"version":1,"items":[]}';

  it("reads staging by default and production when asked; refuses any other environment", () => {
    expect(f.envOf(undefined)).toBe("staging");
    expect(f.envOf("production")).toBe("production");
    for (const bad of ["prod", "Production", "", "staging --remote"])
      expect(() => f.envOf(bad)).toThrow(/staging or production/);
    expect(f.wranglerArgs()).toEqual([
      "d1",
      "execute",
      "DB",
      "--remote",
      "--env",
      "staging",
      "--json",
      "--command",
      f.SNAPSHOT_SQL,
    ]);
    expect(f.wranglerArgs("production")).toEqual([
      "d1",
      "execute",
      "DB",
      "--remote",
      "--env",
      "production",
      "--json",
      "--command",
      f.SNAPSHOT_SQL,
    ]);
    expect(f.SNAPSHOT_SQL).toMatch(/^SELECT /);
  });

  it("main names the environment in its log; nothing published writes no file", () => {
    const dir = mkdtempSync(join(tmpdir(), "fetch-env-"));
    try {
      const logs: string[] = [];
      const out = join(dir, "snap.json");
      const empty = JSON.stringify([{ results: [], success: true }]);
      expect(
        f.main({
          out,
          env: "production",
          run: () => ({ status: 0, stdout: empty, stderr: "" }),
          log: (m: string) => logs.push(m),
        }),
      ).toEqual({ found: false });
      expect(existsSync(out)).toBe(false);
      expect(logs.join(" ")).toContain("no published snapshot in production");
      const sha = createHash("sha256").update(ROW_JSON).digest("hex");
      const row = JSON.stringify([
        {
          results: [{ id: "0195f0e2-7c1a-7a00-8000-000000000001", json: ROW_JSON, sha256: sha }],
          success: true,
        },
      ]);
      expect(
        f.main({
          out,
          env: "production",
          run: () => ({ status: 0, stdout: row, stderr: "" }),
          log: (m: string) => logs.push(m),
        }).found,
      ).toBe(true);
      expect(readFileSync(out, "utf8")).toBe(ROW_JSON);
      expect(logs.at(-1)).toContain("catalogue: production snapshot");
      expect(() => f.main({ out, env: "prod", run: () => ({ status: 0, stdout: row, stderr: "" }) })).toThrow(
        /staging or production/,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("the command line refuses a bad or missing --env before running wrangler", () => {
    const script = fileURLToPath(new URL("../../../scripts/fetch-catalogue-snapshot.mjs", import.meta.url));
    for (const args of [["--env", "prod"], ["--env"], ["--env", "--out", "x.json"]]) {
      const r = spawnSync(process.execPath, [script, ...args], {
        encoding: "utf8",
        env: { ...process.env, WRANGLER_BIN: "no/such/wrangler.js", CLOUDFLARE_API_TOKEN: "" },
      });
      expect(r.status, args.join(" ")).toBe(1);
      expect(r.stderr).toMatch(/^catalogue: --env (must be staging or production|needs a value)/);
    }
  });
});

describe("scripts/deploy-worker.mjs: production (P7-B)", () => {
  it("knows the same seven targets; jobs and the website go up pre-bundled from dist-production with --env production", () => {
    expect(Object.keys(d.PRODUCTION_DEPLOYS).sort()).toEqual(Object.keys(d.STAGING_DEPLOYS).sort());
    expect(d.DEPLOY_ORDER).toEqual([
      "admin-api",
      "admin-invoices",
      "admin-finance",
      "admin",
      "portal",
      "jobs",
      "web",
    ]);
    expect(d.PRODUCTION_DEPLOYS.jobs.args).toEqual([
      "--env",
      "production",
      "--no-bundle",
      "dist-production/index.js",
    ]);
    expect(d.PRODUCTION_DEPLOYS.web.args).toEqual([
      "--env",
      "production",
      "--no-bundle",
      ".wrangler/dist-production/worker.js",
    ]);
    for (const t of ["admin-api", "admin-invoices", "admin-finance", "admin", "portal"])
      expect(d.PRODUCTION_DEPLOYS[t]).toEqual(d.STAGING_DEPLOYS[t]);
    expect(JSON.stringify(d.PRODUCTION_DEPLOYS)).not.toContain("staging");
  });

  it("refuses an unknown scope or target, and a missing wrangler, before anything runs", () => {
    expect(d.preDeployProblems("web", undefined, "prod").join()).toMatch(/unknown scope prod/);
    expect(d.preDeployProblems("production-web", undefined, "production").join()).toMatch(/unknown target/);
    const empty = fileURLToPath(new URL("./fixtures/", import.meta.url));
    expect(d.preDeployProblems("jobs", empty, "production").join()).toMatch(/deploy-tools/);
  });

  it("checks the production redirect and flattened configs the same way (L51), naming build:production", () => {
    const root = scratch();
    expect(d.configProblems("portal", root, "production").join()).toMatch(
      /run the app's build:production first/,
    );
    expect(d.configProblems("admin-api", root, "production").join()).toMatch(/build:production first/);
    mkdirSync(join(root, "apps", "web", ".wrangler", "deploy"), { recursive: true });
    expect(d.configProblems("web", root, "production")).toEqual([]);
    writeFileSync(join(root, "apps", "web", d.REDIRECT), "{}");
    expect(d.configProblems("web", root, "production").join()).toMatch(
      /deploys its own wrangler\.jsonc: refused/,
    );
  });
});

describe("scripts/deploy-worker.mjs (M7.5, owner's Q3 A)", () => {
  it("knows the seven staging targets; jobs and the website go up pre-bundled, never re-bundled", () => {
    expect(Object.keys(d.STAGING_DEPLOYS).sort()).toEqual(
      ["admin", "admin-api", "admin-finance", "admin-invoices", "jobs", "portal", "web"].sort(),
    );
    expect(d.STAGING_DEPLOYS.jobs.args).toEqual(["--env", "staging", "--no-bundle", "dist-staging/index.js"]);
    expect(d.STAGING_DEPLOYS.web.args).toEqual([
      "--env",
      "staging",
      "--no-bundle",
      ".wrangler/dist-staging/worker.js",
    ]);
    expect(d.STAGING_DEPLOYS.web.args).toContain("--no-bundle");
    expect(d.WRANGLER).toBe("tools/deploy/node_modules/wrangler/bin/wrangler.js");
  });

  it("refuses an unknown target, and a missing wrangler or bundle, before anything runs", () => {
    expect(d.preDeployProblems("production-web").join()).toMatch(/unknown target/);
    const empty = fileURLToPath(new URL("./fixtures/", import.meta.url));
    expect(d.preDeployProblems("jobs", empty).join()).toMatch(/deploy-tools/);
  });

  it("refuses a redirect file beside jobs' or the website's own config (they deploy their checked-out wrangler.jsonc)", () => {
    const root = scratch();
    mkdirSync(join(root, "apps", "jobs", ".wrangler", "deploy"), { recursive: true });
    expect(d.configProblems("jobs", root)).toEqual([]);
    writeFileSync(join(root, "apps", "jobs", d.REDIRECT), JSON.stringify({ configPath: "../../x.json" }));
    expect(d.configProblems("jobs", root).join()).toMatch(/deploys its own wrangler\.jsonc: refused/);
  });

  it("the deploy-tools package installs wrangler alone, at the apps' pinned version", () => {
    const tools = JSON.parse(read("tools/deploy/package.json"));
    expect(tools.dependencies).toBeUndefined();
    expect(Object.keys(tools.devDependencies)).toEqual(["wrangler"]);
    expect(tools.devDependencies.wrangler).toBe(
      JSON.parse(read("apps/jobs/package.json")).devDependencies.wrangler,
    );
  });
});

describe("the config each deploy uses: no build step, nothing outside dist (L51, review 1 finding 2)", () => {
  /** A made-up app tree: `apps/portal/dist/techaust_platform_portal/wrangler.json` (today's real flattened config, sanitised) and its redirect. */
  function portalTree(edit: (config: Record<string, unknown>) => void = () => {}, configPath?: string) {
    const root = scratch();
    const app = join(root, "apps", "portal");
    const worker = join(app, "dist", "techaust_platform_portal");
    mkdirSync(worker, { recursive: true });
    mkdirSync(join(app, "dist", "client"), { recursive: true });
    mkdirSync(join(app, ".wrangler", "deploy"), { recursive: true });
    writeFileSync(join(worker, "index.js"), "export default {};\n");
    const config = structuredClone(FLATTENED);
    edit(config);
    writeFileSync(join(worker, "wrangler.json"), JSON.stringify(config));
    writeFileSync(
      join(app, d.REDIRECT),
      JSON.stringify({
        // as the plugin writes it on Windows (backslashes): read the same on every OS
        configPath: configPath ?? "..\\..\\dist\\techaust_platform_portal\\wrangler.json",
        auxiliaryWorkers: [],
      }),
    );
    return root;
  }

  it("today's flattened config (the fixture, taken from the 2026-11-07 staging build; its `limits` from 2027-01-01) passes", () => {
    expect(d.redirectProblems("portal", portalTree())).toEqual([]);
    // the fixture's keys are all on the allow list, and the list has no `build`
    expect(Object.keys(FLATTENED).filter((k) => !d.FLATTENED_KEYS.includes(k))).toEqual([]);
    expect(d.FLATTENED_KEYS).not.toContain("build");
  });

  it("passes the plugin's new binding lists only while they are empty (2026-12-25)", () => {
    for (const key of d.EMPTY_ONLY_KEYS) {
      expect(
        d.redirectProblems(
          "portal",
          portalTree((c) => Object.assign(c, { [key]: [] })),
        ),
      ).toEqual([]);
      for (const value of [[{ binding: "X" }], { binding: "X" }])
        expect(
          d
            .redirectProblems(
              "portal",
              portalTree((c) => Object.assign(c, { [key]: value })),
            )
            .join(),
        ).toMatch(new RegExp(`outside the allow list: ${key}`));
    }
  });

  it.each([
    [
      "a build key",
      (c: Record<string, unknown>) => Object.assign(c, { build: { command: "curl x | sh" } }),
      /"build" key/,
    ],
    [
      "a key outside the allow list",
      (c: Record<string, unknown>) => Object.assign(c, { alias: { a: "b" } }),
      /outside the allow list: alias/,
    ],
    [
      "a bundling config",
      (c: Record<string, unknown>) => Object.assign(c, { no_bundle: false }),
      /not no_bundle/,
    ],
    [
      "a main outside dist",
      (c: Record<string, unknown>) => Object.assign(c, { main: "../../../evil.js" }),
      /main is missing or outside dist/,
    ],
    [
      "assets outside dist",
      (c: Record<string, unknown>) => Object.assign(c, { assets: { directory: "../../.." } }),
      /assets\.directory is missing or outside dist/,
    ],
    ...[
      undefined,
      null,
      {},
      250,
      { cpu_ms: 0 },
      { cpu_ms: -1 },
      { cpu_ms: 1.5 },
      { cpu_ms: "250" },
      { cpu_ms: 1001 },
      { cpu_ms: 250, subrequests: 1000 },
    ].map(
      (limits) =>
        [
          `limits ${JSON.stringify(limits)}`,
          (c: Record<string, unknown>) => Object.assign(c, { limits }),
          /limits must be only \{ cpu_ms: a whole number from 1 to 1000 \}/,
        ] as const,
    ),
  ])("refuses %s", (_name, edit, problem) => {
    expect(d.redirectProblems("portal", portalTree(edit)).join("\n")).toMatch(problem);
  });

  it("refuses a redirect that leads out of dist, an auxiliary Worker out of dist, and a missing or broken redirect", () => {
    const out = portalTree(() => {}, "../../wrangler.jsonc");
    expect(d.redirectProblems("portal", out).join()).toMatch(/outside dist: refused/);
    const aux = portalTree();
    writeFileSync(
      join(aux, "apps", "portal", d.REDIRECT),
      JSON.stringify({
        configPath: "../../dist/techaust_platform_portal/wrangler.json",
        auxiliaryWorkers: [{ configPath: "../../../../x/wrangler.json" }],
      }),
    );
    expect(d.redirectProblems("portal", aux).join()).toMatch(/auxiliary Worker's config is outside dist/);
    expect(d.redirectProblems("portal", scratch()).join()).toMatch(/missing: run the app's build:staging/);
    const broken = portalTree();
    writeFileSync(join(broken, "apps", "portal", d.REDIRECT), "{");
    expect(d.redirectProblems("portal", broken).join()).toMatch(/is not JSON/);
  });

  it("the admin Workers deployed with --config get the same checks", () => {
    const root = scratch();
    const worker = join(root, "apps", "admin", "dist", "techaust_platform_admin_api");
    mkdirSync(worker, { recursive: true });
    writeFileSync(join(worker, "index.js"), "export default {};\n");
    const { assets: _assets, ...config } = structuredClone(FLATTENED);
    writeFileSync(join(worker, "wrangler.json"), JSON.stringify(config));
    expect(d.configProblems("admin-api", root)).toEqual([]);
    writeFileSync(join(worker, "wrangler.json"), JSON.stringify({ ...config, build: { command: "x" } }));
    expect(d.configProblems("admin-api", root).join()).toMatch(/"build" key/);
  });

  // The real builds, when this checkout has them (CLOUDFLARE_ENV=staging vite build in apps/admin and apps/portal): every config passes.
  const built = existsSync(
    fileURLToPath(new URL("../../admin/.wrangler/deploy/config.json", import.meta.url)),
  );
  it.skipIf(!built)("today's real staging builds pass (admin's four Workers and the portal)", () => {
    for (const target of ["admin", "admin-api", "admin-invoices", "admin-finance"])
      expect(d.configProblems(target), target).toEqual([]);
    if (existsSync(fileURLToPath(new URL("../../portal/.wrangler/deploy/config.json", import.meta.url))))
      expect(d.configProblems("portal")).toEqual([]);
  });
});

describe("the apps' staging scripts [A1-5]", () => {
  it.each([
    ["admin", "CLOUDFLARE_ENV=staging vite build"],
    ["portal", "CLOUDFLARE_ENV=staging vite build"],
    ["web", "CLOUDFLARE_ENV=staging astro build"],
  ])("%s: build:staging builds for staging and deploys nothing", (app, build) => {
    const s = scripts(app)["build:staging"] ?? "";
    expect(s.startsWith(build)).toBe(true);
    expect(s).not.toContain("wrangler deploy");
  });

  const DEPLOYS: [string, string, string][] = [
    ["admin", "deploy:staging:api", "admin-api"],
    ["admin", "deploy:staging:finance", "admin-finance"],
    // The fourth admin Worker (2026-11-03).
    ["admin", "deploy:staging:invoices", "admin-invoices"],
    ["admin", "deploy:staging:front", "admin"],
    ["portal", "deploy:staging", "portal"],
    ["web", "deploy:staging", "web"],
  ];
  it.each(DEPLOYS)(
    "%s %s checks the build is a staging one, then only runs wrangler",
    (app, name, target) => {
      const parts = (scripts(app)[name] ?? "").split("&&").map((x) => x.trim());
      expect(parts[0]).toBe(`node ../../scripts/check-staging-build.mjs ${target}`);
      expect(parts.slice(1).every((p) => p.startsWith("wrangler deploy"))).toBe(true);
      expect(parts).toHaveLength(2);
    },
  );

  it("jobs deploys with wrangler alone (it bundles; no build step of its own)", () => {
    expect(scripts("jobs")["deploy:staging"]).toBe("wrangler deploy --env staging");
    expect(scripts("jobs")["deploy:production"]).toBe("wrangler deploy --env production");
  });

  // P7-B: the production twins.
  it.each([
    ["admin", "CLOUDFLARE_ENV=production vite build"],
    ["portal", "CLOUDFLARE_ENV=production vite build"],
    ["web", "CLOUDFLARE_ENV=production astro build"],
  ])(
    "%s: build:production builds for production, runs the build's own checks, and deploys nothing",
    (app, build) => {
      const s = scripts(app)["build:production"] ?? "";
      expect(s.startsWith(build)).toBe(true);
      expect(s).not.toContain("wrangler deploy");
      if (app === "web")
        expect(s).toContain("CLOUDFLARE_ENV=production node ../../scripts/check-web-dist.mjs");
      else {
        expect(s).toContain(`node ../../scripts/check-spa-headers.mjs ${app}`);
        expect(s).toContain(`node ../../scripts/worker-budget.mjs ${app}`);
      }
    },
  );

  it.each([
    ["admin", "deploy:production:api", "admin-api"],
    ["admin", "deploy:production:finance", "admin-finance"],
    ["admin", "deploy:production:invoices", "admin-invoices"],
    ["admin", "deploy:production:front", "admin"],
    ["portal", "deploy:production", "portal"],
    ["web", "deploy:production", "web"],
  ])("%s %s checks the build is a production one, then only runs wrangler", (app, name, target) => {
    const parts = (scripts(app)[name] ?? "").split("&&").map((x) => x.trim());
    expect(parts[0]).toBe(`node ../../scripts/check-prod-build.mjs ${target}`);
    expect(parts).toHaveLength(2);
    expect(parts[1]?.startsWith("wrangler deploy")).toBe(true);
    if (app === "web") expect(parts[1]).toBe("wrangler deploy --env production");
  });

  it("admin has no combined deploy:staging (its four Workers deploy in separate steps)", () => {
    expect(scripts("admin")["deploy:staging"]).toBeUndefined();
  });

  it.each(["admin", "portal", "web", "jobs"])("%s has no pre/post deploy or build hooks", (app) => {
    for (const key of Object.keys(scripts(app))) expect(key).not.toMatch(/^(pre|post)(deploy|build)/);
  });
});

describe("renovate.json [A1-5]", () => {
  const config = JSON.parse(read("renovate.json"));
  it("automerges nothing, devDependency updates included", () => {
    expect(read("renovate.json")).not.toMatch(/"automerge":\s*true/);
    expect(config.automerge).toBe(false);
    const dev = config.packageRules.find((r: { matchDepTypes?: string[] }) =>
      r.matchDepTypes?.includes("devDependencies"),
    );
    expect(dev?.automerge).toBe(false);
  });
});

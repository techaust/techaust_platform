// Fills the LOCAL database and file stores with an invented business, to judge the admin, the portal and the PDFs against (docs/runs/p0c-sample-data.md).
//   pnpm sample:data          # build it and put it in place; your own local data is kept in .wrangler/state-own
//   pnpm sample:data --back   # put your own local data back; the sample is kept in .wrangler/state-sample
// There is no staging, production or remote mode, and no other option. The data is made by the product's own routes (apps/admin/sample/generate.ts), loaded and
// checked by scripts/drill-verify.mjs, and only then swapped in by renaming folders: a failure anywhere before that leaves the current data as it was.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { refuseProductionArgs } from "./cli-target.mjs";
import { devPort, isPortFree, portOffset } from "./dev-ports.mjs";

const ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const TOOL = "pnpm sample:data";
/** In a state folder: this data is a sample, so it may be replaced. */
const MARKER = "SAMPLE.json";

/** Why these arguments are refused, or "". */
export function refusedArgs(argv) {
  const production = refuseProductionArgs(argv, TOOL);
  if (production) return production;
  if (argv.some((a) => /^--staging(=|$)/i.test(a)))
    return `${TOOL} only fills this computer's local database: the sample reaches staging later, as its own task. Nothing was changed.`;
  if (argv.length > 1 || (argv.length === 1 && argv[0] !== "--back"))
    return `${TOOL} takes no option but --back. Nothing was changed.`;
  return "";
}

const places = (dir) => ({
  state: join(dir, "state"),
  own: join(dir, "state-own"),
  sample: join(dir, "state-sample"),
  build: join(dir, "sample-build"),
  // Not inside `build`: in an agent's worktree that path passes Windows' 260 characters and workerd can't open the database.
  next: join(dir, "state-new"),
});
const isSample = (state) => existsSync(join(state, MARKER));

/** Why the sample can't take the place of the current data, or "". */
export function swapRefusal(dir) {
  const p = places(dir);
  return existsSync(p.state) && !isSample(p.state) && existsSync(p.own)
    ? `Both ${p.state} and ${p.own} hold data of your own, and ${TOOL} never deletes either. Move one of them away, then run it again. Nothing was changed.`
    : "";
}

/** Two renames that count as one: when the second fails, the first is undone. Windows refuses to rename a folder with an open file. */
function replace(current, parked, next, rename) {
  const moved = existsSync(current);
  try {
    if (moved) rename(current, parked);
    try {
      rename(next, current);
    } catch (e) {
      if (moved) rename(parked, current);
      throw e;
    }
  } catch (e) {
    throw new Error(
      `The data folder could not be moved (${e.code ?? e.message}). Close anything that uses ${current}, then run it again. Your data is as it was.`,
    );
  }
}

/** Puts the built sample in place. The developer's own data is parked in `state-own`; an earlier sample is replaced. */
export function swapIn(dir, rename = renameSync) {
  const refusal = swapRefusal(dir);
  if (refusal) throw new Error(refusal);
  const p = places(dir);
  if (!isSample(p.next)) throw new Error(`No finished sample in ${p.next}. Nothing was changed.`);
  const old = join(p.build, "old-sample");
  replace(p.state, isSample(p.state) ? old : p.own, p.next, rename);
  rmSync(old, { recursive: true, force: true });
}

/** Puts the developer's own data back; the sample is parked in `state-sample`, replacing an older one. */
export function swapBack(dir, rename = renameSync) {
  const p = places(dir);
  if (!isSample(p.state))
    throw new Error(
      "The current local data is not the sample, so there is nothing to put back. Nothing was changed.",
    );
  if (!existsSync(p.own))
    throw new Error(`There is no data of your own in ${p.own} to put back. Nothing was changed.`);
  rmSync(p.sample, { recursive: true, force: true });
  replace(p.state, p.sample, p.own, rename);
}

/** Writes the exported R2 objects into the new state, as the dev servers' local buckets. */
async function putObjects(build, state, objects) {
  const wrangler = join(ROOT, "apps/jobs/node_modules/wrangler/wrangler-dist/cli.js");
  const { getPlatformProxy } = await import(pathToFileURL(wrangler).href);
  const configPath = join(build, "wrangler.json");
  writeFileSync(
    configPath,
    JSON.stringify({
      name: "sample-data",
      compatibility_date: "2026-10-01",
      r2_buckets: [
        { binding: "DOCS", bucket_name: "techaust-local-docs" },
        { binding: "FILES", bucket_name: "techaust-local-files" },
      ],
    }),
  );
  const { env, dispose } = await getPlatformProxy({
    configPath,
    persist: { path: join(state, "v3") },
    remoteBindings: false,
  });
  try {
    for (const { bucket, key, contentType, file } of objects)
      await env[bucket].put(key, readFileSync(join(build, file)), { httpMetadata: { contentType } });
  } finally {
    await dispose();
  }
}

async function main(argv) {
  const refused = refusedArgs(argv);
  if (refused) throw new Error(refused);
  for (const server of ["admin", "portal", "jobs"]) {
    const port = devPort(server, portOffset());
    if (!(await isPortFree(port)))
      throw new Error(
        `Something is running on port ${port} (the ${server} dev server?). Stop it, then run ${TOOL} again. Nothing was changed.`,
      );
  }
  const dir = join(ROOT, ".wrangler");
  if (argv[0] === "--back") {
    swapBack(dir);
    console.log(`Your own local data is back. The sample is in ${places(dir).sample}.`);
    return;
  }
  const refusal = swapRefusal(dir);
  if (refusal) throw new Error(refusal);

  const { build, next: state } = places(dir);
  for (const old of [build, state]) rmSync(old, { recursive: true, force: true });
  mkdirSync(build, { recursive: true });
  const node = (args, cwd) => execFileSync(process.execPath, args, { cwd, stdio: "inherit" });
  const admin = join(ROOT, "apps/admin");
  node([join(admin, "node_modules/vitest/vitest.mjs"), "run", "--config", "vitest.sample.config.ts"], admin);
  const manifest = JSON.parse(readFileSync(join(build, "manifest.json"), "utf8"));
  node(
    [join(ROOT, "scripts/drill-verify.mjs"), "--import", join(build, "export.sql"), "--persist-to", state],
    ROOT,
  );
  await putObjects(build, state, manifest.objects);
  const { runDay, documents, portal } = manifest;
  writeFileSync(join(state, MARKER), `${JSON.stringify({ runDay, documents }, null, 2)}\n`);
  swapIn(dir);

  console.log(`
The sample is in the local database, as of ${runDay}. Start the apps with: pnpm dev
  Admin: pnpm invite --email you@example.test --role owner
  Portal: ${portal.map((p) => `pnpm portal:link --email ${p.email} --client ${p.client}`).join("\n          ")}
Your own local data: pnpm sample:data --back`);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url)
  await main(process.argv.slice(2)).catch((e) => {
    console.error(e.message);
    process.exit(1);
  });

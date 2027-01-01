// `pnpm sample:data` (docs/runs/p0c-sample-data.md §7): its guard, as a child process, and its folder swap, on temporary folders. What a run generates is
// checked inside the run itself (apps/admin/sample/generate.ts) and by scripts/drill-verify.mjs.
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { swapBack, swapIn } from "../../../scripts/sample-data.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const script = join(root, "scripts/sample-data.mjs");

describe("the guard", () => {
  const listing = () =>
    existsSync(join(root, ".wrangler")) ? readdirSync(join(root, ".wrangler")).sort() : null;

  it.each([
    [["--staging"], /only fills this computer's local database/],
    [["--production"], /only fills this computer's local database/],
    [["--remote"], /only fills this computer's local database/],
    [["--env", "production"], /only fills this computer's local database/],
    [["--env", "staging"], /takes no option but --back/],
    [["--back", "--staging"], /only fills this computer's local database/],
    [["fill"], /takes no option but --back/],
  ])("%j exits 1 and writes nothing", (args, why) => {
    const before = listing();
    const r = spawnSync(process.execPath, [script, ...args], {
      cwd: root,
      encoding: "utf8",
      timeout: 20_000,
    });
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(why);
    expect(r.stdout).toBe("");
    expect(listing()).toEqual(before);
  });

  it("has no remote mode in its source", () => {
    expect(readFileSync(script, "utf8")).not.toMatch(/["'`]--(remote|env)\b/);
  });
});

describe("the swap", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "sample-data-"));
  });
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  const put = (folder: string, text: string, sample: boolean) => {
    mkdirSync(join(dir, folder, "v3"), { recursive: true });
    writeFileSync(join(dir, folder, "v3/db"), text);
    if (sample) writeFileSync(join(dir, folder, "SAMPLE.json"), "{}");
  };
  const own = (folder = "state") => put(folder, "my own data", false);
  const built = (text: string) => {
    mkdirSync(join(dir, "sample-build"), { recursive: true });
    put("state-new", text, true);
  };
  const held = (folder: string) =>
    existsSync(join(dir, folder)) ? readFileSync(join(dir, folder, "v3/db"), "utf8") : null;
  /** A rename that fails on its nth call, as Windows does while a file in the folder is open. */
  const failing = (nth: number) => {
    let n = 0;
    return (from: string, to: string) => {
      if (++n === nth) throw Object.assign(new Error("busy"), { code: "EPERM" });
      renameSync(from, to);
    };
  };

  it("parks the developer's own data, keeps it over a second run, and puts it back", () => {
    own();
    built("sample 1");
    swapIn(dir);
    expect([held("state"), held("state-own")]).toEqual(["sample 1", "my own data"]);
    built("sample 2");
    swapIn(dir);
    expect([held("state"), held("state-own")]).toEqual(["sample 2", "my own data"]);
    expect(existsSync(join(dir, "sample-build/old-sample"))).toBe(false);
    put("state-sample", "an older sample", true);
    swapBack(dir);
    expect([held("state"), held("state-own"), held("state-sample")]).toEqual([
      "my own data",
      null,
      "sample 2",
    ]);
  });

  it("works in a fresh worktree, where there is no data to park or to put back", () => {
    built("sample");
    swapIn(dir);
    expect([held("state"), held("state-own")]).toEqual(["sample", null]);
    expect(() => swapBack(dir)).toThrow(/no data of your own/);
    expect(held("state")).toBe("sample");
  });

  it("refuses when both the current and the parked data are the developer's own", () => {
    own();
    put("state-own", "older own data", false);
    built("sample");
    expect(() => swapIn(dir)).toThrow(/never deletes either/);
    expect([held("state"), held("state-own")]).toEqual(["my own data", "older own data"]);
  });

  it("a load that never finished changes nothing", () => {
    own();
    put("state-new", "half a sample", false);
    expect(() => swapIn(dir)).toThrow(/No finished sample/);
    expect([held("state"), held("state-own")]).toEqual(["my own data", null]);
  });

  it.each([1, 2])("a rename that fails (call %i) leaves the current data in place, both ways", (nth) => {
    own();
    built("sample");
    expect(() => swapIn(dir, failing(nth))).toThrow(/Your data is as it was/);
    expect([held("state"), held("state-own")]).toEqual(["my own data", null]);
    swapIn(dir);
    built("sample 2");
    expect(() => swapIn(dir, failing(nth))).toThrow(/Your data is as it was/);
    expect([held("state"), held("state-own")]).toEqual(["sample", "my own data"]);
    expect(() => swapBack(dir, failing(nth))).toThrow(/Your data is as it was/);
    expect([held("state"), held("state-own")]).toEqual(["sample", "my own data"]);
  });

  it("goes back only from a sample", () => {
    own();
    own("state-own");
    expect(() => swapBack(dir)).toThrow(/not the sample/);
    expect([held("state"), held("state-own")]).toEqual(["my own data", "my own data"]);
  });
});

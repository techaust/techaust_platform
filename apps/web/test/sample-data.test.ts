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
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { localEnv, swapBack, swapIn } from "../../../scripts/sample-data.mjs";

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

  it("one run at a time: a second one stops before it touches anything", async () => {
    const before = listing();
    const held = createServer();
    await new Promise<void>((done) =>
      held.listen({ port: 47_611, host: "127.0.0.1", exclusive: true }, done),
    );
    try {
      const r = spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8", timeout: 20_000 });
      expect([r.status, r.stderr]).toEqual([1, expect.stringMatching(/already running/)]);
      expect(listing()).toEqual(before);
    } finally {
      held.close();
    }
  });

  it("passes on no Cloudflare variable: a shell left on staging changes nothing", () => {
    const env = {
      PATH: "p",
      CLOUDFLARE_ENV: "staging",
      cloudflare_env: "staging",
      CLOUDFLARE_API_TOKEN: "t",
    };
    expect(localEnv(env)).toEqual({ PATH: "p" });
    const source = readFileSync(script, "utf8");
    expect(source).toMatch(/const env = localEnv\(process\.env\);/);
    expect(source).toMatch(/execFileSync\(process\.execPath, args, \{ cwd, env,/);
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
    expect(() => swapIn(dir)).toThrow(/never deletes either[\s\S]*move the second out/);
    expect(() => swapBack(dir)).toThrow(/To get the second back, move the first out/);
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
    expect(() => swapBack(dir)).toThrow(/not the sample/);
    expect(held("state")).toBe("my own data");
  });

  it("after a run that stopped between its two renames, the own data comes back and the parked sample stays", () => {
    own("state-own");
    put("state-sample", "an older sample", true);
    swapBack(dir);
    expect([held("state"), held("state-own"), held("state-sample")]).toEqual([
      "my own data",
      null,
      "an older sample",
    ]);
  });

  it("when the undo fails too, it says where the data is", () => {
    own();
    built("sample");
    let n = 0;
    const stuck = (from: string, to: string) => {
      if (++n > 1) throw Object.assign(new Error("busy"), { code: "EPERM" });
      renameSync(from, to);
    };
    expect(() => swapIn(dir, stuck)).toThrow(/Nothing is lost: what was in .*state is now in .*state-own/);
    expect([held("state"), held("state-own")]).toEqual([null, "my own data"]);
    swapBack(dir);
    expect(held("state")).toBe("my own data");
  });
});

// `pnpm sample:data`, the generation (docs/runs/p0c-sample-data.md): runs the plan through the real routes, queue consumers and RPC entrypoints of the admin,
// portal and jobs Workers, in one workerd with `Date` faked, checks it, then exports the database and both buckets to .wrangler/sample-build. Started only by
// scripts/sample-data.mjs through vitest.sample.config.ts. A refused step, a retried message or a failed check fails the run, and a failed run writes no manifest.
import { applyD1Migrations } from "cloudflare:test";
import { env } from "cloudflare:workers";
import { it, vi } from "vitest";
import { checkSample } from "./checks.ts";
import { bramholt, larkspindle, osterwyn, zahrivane } from "./clients-abroad.ts";
import { kolmira, ornavella, vastrelle } from "./clients-india.ts";
import { nodirpaar, pellucine, quenlora, tarkapore, tervanta } from "./clients-india-small.ts";
import { runStories } from "./clock.ts";
import { exportAll, finish } from "./export.ts";
import { enquiries } from "./leads.ts";
import { openOffice, readBells } from "./office.ts";
import { recordUsage, work } from "./work.ts";
import { at, crons, END, moveTo } from "./world.ts";

it("generates the sample data", async () => {
  const outside = await fetch("https://example.com/");
  if (outside.status !== 470) throw new Error("the sample could reach the internet: nothing was made");
  await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
  await moveTo(at(18, 1, "10:00"));
  const people = await openOffice();
  // At the same time, the one listed first goes first. Clients become clients in this order too, so their codes are C0001 to C0012.
  await runStories(
    [
      crons(at(18, 2, "00:00")),
      kolmira(people),
      vastrelle(people),
      ornavella(people),
      tarkapore(people),
      nodirpaar(people),
      quenlora(people),
      tervanta(people),
      bramholt(people),
      larkspindle(people),
      osterwyn(people),
      zahrivane(people),
      pellucine(people),
      ...enquiries(people),
      ...work(people),
      readBells(people),
    ],
    moveTo,
  );
  await moveTo(END);
  await recordUsage();
  await checkSample(await exportAll());
  await finish();
  vi.useRealTimers();
});

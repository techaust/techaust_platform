// The office side of the sample: the company's own settings, and what the staff do for no client in particular (docs/runs/p0c-sample-data.md §4 and §5).
import { env } from "cloudflare:workers";
import { POSTAL_ADDRESS } from "@techaust/core/company";
import { issueFyOf } from "@techaust/core/invoices";
import { seedStatements } from "@techaust/db";
import { drawSampleSignature } from "../e2e/sample-signature.ts";
import { DAY_MS, type Story } from "./clock.ts";
import { BANK_INR, BANK_USD, COMPANY, lutArn } from "./plan.ts";
import { hire, type People } from "./steps.ts";
import { ago, at, END, staff } from "./world.ts";

const { deflateSync } = (await import("node:zlib" as string)) as {
  deflateSync: (raw: Uint8Array) => Uint8Array;
};

/** The price list, the staff, and Settings: the company, its signature, both bank accounts, and a LUT for every financial year of the sample. */
export async function openOffice(): Promise<People> {
  await env.DB.batch(seedStatements().map((s) => env.DB.prepare(s)));
  const people = await hire();
  const put = (path: string, body: unknown) => staff(people.owner, path, { method: "PUT", body });
  const change = async (group: string, value: Record<string, unknown>) => {
    const now = await staff(people.owner, `/settings/groups/${group}`);
    await put(`/settings/groups/${group}`, { version: now.version, value: { ...now.value, ...value } });
  };
  await change("company", { ...COMPANY, address: POSTAL_ADDRESS, principalPlace: POSTAL_ADDRESS });
  await staff(people.owner, "/settings/signature", { method: "PUT", raw: drawSampleSignature(deflateSync) });
  for (const [kind, bank] of [
    ["INR", BANK_INR],
    ["USD_SWIFT", BANK_USD],
  ] as const)
    await put(`/settings/bank/${kind}`, { ...bank, accountNoAgain: bank.accountNo });
  const years = new Set<string>();
  for (let day = Date.now(); day < END; day += 28 * DAY_MS) years.add(issueFyOf(day));
  years.add(issueFyOf(END));
  await change("tax", { luts: [...years].map((fy) => ({ fy, arn: lutArn(fy), filedOn: null })) });
  return people;
}

/** Everyone reads their bells once a week, the last time two days before the end, so a handful are unread. */
export async function* readBells(p: People): Story {
  const readAll = async () => {
    for (const member of Object.values(p)) await staff(member, "/notifications/read-all", { body: {} });
  };
  for (let t = at(18, 8, "18:45"); t < ago(6, "00:00"); t += 7 * DAY_MS) {
    yield t;
    await readAll();
  }
  yield ago(3, "18:45");
  await readAll();
}

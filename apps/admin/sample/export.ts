// The export of a generation (docs/runs/p0c-sample-data.md §1, §4 and "Early check"): every row as an INSERT with its simulated time, both buckets, and a manifest.
// A value the mapping can't vouch for fails the run.
import { env } from "cloudflare:workers";
import { rows } from "../worker/test-helpers.ts";
import { dbNow, holdsTime, idTime, simulated } from "./clock.ts";
import { PORTAL_SIGN_INS } from "./plan.ts";
import { clock, runDay } from "./world.ts";

/** Never exported: live sign-in state (§4). */
const EMPTIED = new Set([
  "staff_sessions",
  "staff_invites",
  "staff_recovery_codes",
  "staff_known_devices",
  "staff_signin_pending",
  "client_sessions",
  "magic_link_tokens",
  "auth_attempts",
]);
/** Columns the product fills only from the Worker's clock with a time that may be after the run (an expiry, a deadline, a planned action): never mapped. */
const AHEAD = new Set([
  "expires_at",
  "due_at",
  "ack_due_at",
  "delete_after",
  "next_action_at",
  "realisation_due_at",
]);
/** An id and its row's own time are written in one request, so they can't be a minute apart (a row dated to the wrong step is). */
const ID_TOLERANCE_MS = 60_000;

const save = async (name: string, body: BodyInit) => {
  const res = await env.SINK.fetch(`http://sink/${name}`, { method: "PUT", body });
  if (!res.ok) throw new Error(`could not write ${name}: ${res.status}`);
};

/** Fails on a text that holds the database clock's time, as a number in JSON or written out: inside a seal or a summary, which no mapping may touch. */
function checkText(where: string, text: string, realStart: number, until: number): void {
  if (holdsTime(text, realStart, until)) throw new Error(`${where} holds a date and time of the run itself`);
  if (!/^\s*[[{]/.test(text)) return;
  JSON.parse(text, (key, v) => {
    if (typeof v === "number" && v >= realStart)
      throw new Error(`${where} holds the database clock's time at "${key}"`);
    return v;
  });
}

export async function exportAll(): Promise<void> {
  const until = await dbNow();
  const realStart = clock.moves[0]?.real as number;
  const literal = (where: string, column: string, v: unknown): string => {
    if (v === null) return "NULL";
    if (typeof v === "number") {
      if (AHEAD.has(column)) {
        if (v >= realStart && v <= until)
          throw new Error(
            `${where} can't be told from the database clock's own time: run again in a few minutes`,
          );
        return String(v);
      }
      if (v > until) throw new Error(`${where} holds a time after the run: ${v}`);
      return String(simulated(v, clock.moves));
    }
    if (typeof v !== "string") throw new Error(`${where}: a value the export can't write`);
    if (where !== "d1_migrations.applied_at") checkText(where, v, realStart, until);
    return `'${v.replaceAll("'", "''")}'`;
  };

  const schema = await rows<{ type: string; name: string; sql: string }>(
    "SELECT type, name, sql FROM sqlite_master WHERE sql IS NOT NULL AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '_cf_%' ORDER BY rowid",
  );
  const of = (type: string) => schema.filter((o) => o.type === type);
  const out = of("table").map((o) => `${o.sql};`);
  let largest = 0;
  for (const { name } of of("table")) {
    if (EMPTIED.has(name)) continue;
    for (const row of await rows(`SELECT * FROM "${name}" ORDER BY rowid`)) {
      const columns = Object.keys(row);
      const made = idTime(row.id);
      const stored = row.at ?? row.created_at;
      if (made !== null && typeof stored === "number") {
        const apart = Math.abs(simulated(stored, clock.moves) - made);
        if (apart > ID_TOLERANCE_MS)
          throw new Error(`${name} ${row.id} is dated ${Math.round(apart / 1000)} s away from its own id`);
      }
      const values = columns.map((c) => literal(`${name}.${c}`, c, row[c]));
      const insert = `INSERT INTO "${name}" (${columns.map((c) => `"${c}"`).join(", ")}) VALUES (${values.join(", ")});`;
      largest = Math.max(largest, new TextEncoder().encode(insert).byteLength);
      out.push(insert);
    }
  }
  for (const type of ["index", "view", "trigger"]) out.push(...of(type).map((o) => `${o.sql};`));
  await save("export.sql", `${out.join("\n")}\n`);

  const objects: { bucket: string; key: string; contentType: string; file: string }[] = [];
  for (const [bucket, store] of [
    ["DOCS", env.DOCS],
    ["FILES", env.FILES],
  ] as const) {
    let cursor: string | undefined;
    do {
      const page = await store.list(cursor ? { cursor } : {});
      for (const { key } of page.objects) {
        const object = (await store.get(key)) as R2ObjectBody;
        const contentType = object.httpMetadata?.contentType as string;
        const bytes = await object.arrayBuffer();
        if (contentType.startsWith("application/json"))
          checkText(`${bucket}/${key}`, new TextDecoder().decode(bytes), realStart, until);
        const file = `r2/${objects.length + 1}.bin`;
        await save(file, bytes);
        objects.push({ bucket, key, contentType, file });
      }
      cursor = page.truncated ? page.cursor : undefined;
    } while (cursor);
  }

  const documents = await rows("SELECT type, status, count(*) AS n FROM documents GROUP BY type, status");
  // The manifest is written last: without it scripts/sample-data.mjs takes nothing from the build folder.
  await save(
    "manifest.json",
    JSON.stringify(
      { runDay, documents, portal: PORTAL_SIGN_INS, largestStatement: largest, objects },
      null,
      2,
    ),
  );
}

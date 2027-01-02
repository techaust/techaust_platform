// The work itself (docs/runs/p0c-sample-data.md §5): the projects that came by phone or email, their milestones, time, notes and files, the clients' requests, the
// bank ticks, a gateway settlement, and the usage figures. Everything is invented.
import { env } from "cloudflare:workers";
import { uuidv7 } from "@techaust/core/ids";
import { eventRow } from "../worker/test-gateway.ts";
import { one } from "../worker/test-helpers.ts";
import type { Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  addFile,
  addNote,
  changeAnswers,
  clientOf,
  gatewayEvent,
  logTime,
  type People,
  paidLinks,
  setCare,
  startCare,
} from "./steps.ts";
import { ago, at, BILLING_DAY, hook, isoDay, signedIn, staff } from "./world.ts";

type Work = {
  client: keyof typeof CLIENTS;
  name: string;
  /** Days before the run it was entered, and when it moved on. */
  since: number;
  moves?: [days: number, to: "active" | "on_hold" | "completed" | "cancelled"][];
  /** Title, amount in minor units, due day (days from the run, negative is past), and whether it is ready to bill. */
  milestones: [title: string, amountMinor: number, due: number, ready?: boolean][];
  time?: string[];
};

const WORK: Work[] = [
  {
    client: "kolmira",
    name: "Exhibition stall price cards",
    since: 104,
    moves: [[102, "active"]],
    milestones: [
      ["Cards for the winter fair", 38_000_00, -9, true],
      ["Cards in English and Bengali", 21_000_00, 16],
    ],
    time: [
      "Card layout with weave, count and price",
      "Printer margins sorted out at the stall",
      "Bengali names checked with Anindita",
    ],
  },
  {
    client: "vastrelle",
    name: "Returns register for export cushions",
    since: 82,
    moves: [[79, "active"]],
    milestones: [
      ["Register in use at the packing table", 62_000_00, -6],
      ["Monthly figures by buyer", 30_000_00, 20],
    ],
    time: [
      "Reasons for return agreed: shade, stitch, size",
      "Photo upload from the packing table",
      "Monthly return figures by buyer",
    ],
  },
  {
    client: "nodirpaar",
    name: "Box labels with best-before dates",
    since: 73,
    moves: [[70, "active"]],
    milestones: [
      ["Labels printing at the counter", 24_000_00, -11, true],
      ["Labels for the wedding boxes", 18_000_00, 15],
    ],
    time: [
      "Shelf life set for each sweet",
      "Label tried on the warm-box tape",
      "Counter staff shown how to reprint",
    ],
  },
  {
    client: "ornavella",
    name: "Tool crib issue and return",
    since: 120,
    moves: [[116, "active"]],
    milestones: [
      ["Issue counter live", 4_20_000_00, -12],
      ["Lost tool report", 1_10_000_00, 9],
      ["Calibration reminders", 95_000_00, 40],
    ],
    time: [
      "Crib codes matched with the store's own list",
      "Gauge return screen for the night shift",
      "Two bins with the same code: split and relabelled",
      "Report of tools out for over a week",
      "Crib keeper's questions answered on site",
      "Barcode gun settings written down",
    ],
  },
  {
    client: "tarkapore",
    name: "Treatment plan print-outs",
    since: 95,
    moves: [[92, "active"]],
    milestones: [
      ["First ten plans", 30_000_00, -5, true],
      ["Hindi and Bengali versions", 22_000_00, 12],
    ],
    time: [
      "Tooth chart drawn for print",
      "Plan wording shortened after the first patients",
      "Price table moved to the last page",
    ],
  },
  {
    client: "quenlora",
    name: "Driver settlement sheet",
    since: 88,
    moves: [[84, "active"]],
    milestones: [
      ["Settlement for one depot", 1_60_000_00, -20, true],
      ["All five depots", 1_40_000_00, 6],
      ["Advance against next trip", 70_000_00, 33],
    ],
    time: [
      "Bata rules written out with Deepthi",
      "Toll refunds added to the settlement",
      "Depot codes cleaned before the import",
      "Settlement compared with last month's paper sheets",
      "Rounding to ten rupees, as the drivers expect",
      "Print-out fitted on one page",
    ],
  },
  {
    client: "larkspindle",
    name: "Service bulletin mailer",
    since: 66,
    moves: [[62, "active"]],
    milestones: [
      ["Bulletins by arm model", 6_500_00, 4],
      ["Read receipts for safety bulletins", 3_200_00, 25],
    ],
    time: [
      "Model list taken from the unit register",
      "Bulletin page that prints on letter paper",
      "Engineers who left removed from the list",
      "Safety bulletins kept on top until read",
    ],
  },
  {
    client: "bramholt",
    name: "Pattern store location map",
    since: 58,
    moves: [[55, "active"]],
    milestones: [
      ["Racks A to F", 2_800_00, -3],
      ["Racks G to M", 2_400_00, 18],
    ],
    time: [
      "Rack letters photographed and mapped",
      "Patterns without a number listed for Harriet",
      "Search by customer's part number",
      "Loan-out note for patterns sent to other foundries",
    ],
  },
  {
    client: "zahrivane",
    name: "Batch traceability for saffron",
    since: 40,
    moves: [[37, "active"]],
    milestones: [
      ["Batch card from origin to sale", 5_400_00, 11],
      ["Recall list in one click", 2_100_00, 45],
    ],
    time: [
      "Lab certificate fields agreed",
      "Batch split across two buyers worked through by hand",
      "Arabic and English on the same card",
    ],
  },
  {
    client: "kolmira",
    name: "Festive season stock counter",
    since: 24,
    milestones: [
      ["Counter on the shop floor", 85_000_00, 30],
      ["Daily figure to the directors", 35_000_00, 52],
    ],
  },
  {
    client: "osterwyn",
    name: "Crew certificate reminders",
    since: 19,
    milestones: [
      ["Certificates entered for eleven boats", 1_900_00, 21],
      ["Reminders sixty days ahead", 1_200_00, 48],
    ],
  },
  {
    client: "vastrelle",
    name: "Showroom tablet for curtain sizes",
    since: 12,
    milestones: [
      ["Size guide agreed", 40_000_00, 13],
      ["Tablet in the Jodhpur showroom", 75_000_00, 41],
    ],
  },
  {
    client: "ornavella",
    name: "Visitor and contractor passes",
    since: 8,
    milestones: [["Gate pass with photo", 1_25_000_00, 28]],
  },
  {
    client: "tervanta",
    name: "Nurse roster for five clinics",
    since: 230,
    moves: [
      [226, "active"],
      [140, "on_hold"],
    ],
    milestones: [
      ["Roster for one clinic", 1_10_000_00, -150],
      ["Leave and swaps", 90_000_00, -96],
    ],
    time: [
      "Night duty rules taken from the matron",
      "Shift letters matched to the wage sheet",
      "Roster tried with one ward",
      "Two nurses with the same name told apart",
    ],
  },
  {
    client: "nodirpaar",
    name: "Second shop billing counter",
    since: 180,
    moves: [
      [176, "active"],
      [101, "on_hold"],
    ],
    milestones: [["Billing counter", 48_000_00, -98]],
    time: [
      "Weighing scale reading brought into the bill",
      "Counter tried during the evening rush",
      "Day-end total checked against the cash box",
    ],
  },
  {
    client: "osterwyn",
    name: "Fuel dock meter readings",
    since: 175,
    moves: [
      [170, "active"],
      [77, "on_hold"],
    ],
    milestones: [
      ["Meter photos read nightly", 4_100_00, -80],
      ["Fuel by boat and month", 1_600_00, -50],
    ],
    time: [
      "Meter photos sorted by boat",
      "Misread digits listed for the dock master",
      "Tank levels compared with the tide table",
    ],
  },
  {
    client: "tervanta",
    name: "Feedback tablet at the exit",
    since: 205,
    moves: [
      [200, "active"],
      [166, "cancelled"],
    ],
    milestones: [["Five questions, three languages", 65_000_00, -170]],
  },
  {
    client: "quenlora",
    name: "Tyre change register",
    since: 110,
    moves: [[74, "cancelled"]],
    milestones: [["Register by vehicle", 55_000_00, -60]],
  },
];

const GENERAL = [
  "Weekly call with the client",
  "Review of the week's changes",
  "Test run on a phone and an old laptop",
];

/** One project, from its entry to where it stands today. */
async function* project(p: People, w: Work, index: number): Story {
  yield ago(w.since, `1${index % 6}:${10 + index * 2}`);
  const client = clientOf(CLIENTS[w.client]);
  const currency = CLIENTS[w.client].currency;
  const { id } = await staff(p.staff, "/projects", {
    body: {
      clientId: client.id,
      name: w.name,
      startDate: isoDay(ago(w.since, "12:00")),
      targetDate: isoDay(ago(-(w.milestones.at(-1)?.[2] ?? 0), "12:00")),
      ownerId: index % 3 === 0 ? p.owner.id : p.staff.id,
      budgetMinor: w.milestones.reduce((sum, m) => sum + m[1], 0),
      currency,
    },
  });
  const milestones: [string, boolean][] = [];
  for (const [title, amountMinor, due, ready] of w.milestones) {
    const made = await staff(p.staff, `/projects/${id}/milestones`, {
      body: { title, amountMinor, dueDate: isoDay(ago(-due, "12:00")) },
    });
    milestones.push([made.id, ready === true]);
  }
  for (const [days, to] of w.moves ?? []) {
    yield ago(days, `17:${10 + index}`);
    await staff(p.staff, `/projects/${id}/status`, { body: { to } });
  }
  if (!milestones.some(([, ready]) => ready)) return;
  yield ago(4, `16:${10 + index}`);
  for (const [milestone, ready] of milestones)
    if (ready) await staff(p.staff, `/milestones/${milestone}/status`, { body: { to: "ready_to_bill" } });
}

/** The evening's time entries over six months: each project's own notes once, and plain entries between them. */
async function* hours(p: People): Story {
  const busy = WORK.filter((w) => w.time).map((w) => ({ ...w, notes: [...(w.time as string[])] }));
  const ENTRIES = 104;
  for (let n = 0; n < ENTRIES; n++) {
    const day = 175 - Math.floor((n * 173) / ENTRIES);
    yield ago(day, `18:${String(5 + (n % 50)).padStart(2, "0")}`);
    const open = busy.filter((w) => {
      const from = w.moves?.[0]?.[0] ?? 0;
      const until = w.moves?.[1]?.[0] ?? 0;
      return day < from && day > until;
    });
    const w = open[n % open.length];
    if (!w) continue;
    const row = await one<{ id: string }>("SELECT id FROM projects WHERE name = ?", w.name);
    const note = n % 2 === 0 ? w.notes.shift() : n % 9 === 1 ? GENERAL[n % GENERAL.length] : undefined;
    await logTime(
      n % 4 === 3 ? p.owner : p.staff,
      { projectId: row?.id as string },
      45 + ((n * 7) % 12) * 15,
      note,
      n % 8 !== 5,
    );
  }
}

const projectPath = async (name: string) =>
  `/projects/${(await one<{ id: string }>("SELECT id FROM projects WHERE name = ?", name))?.id}`;
const clientPath = (key: keyof typeof CLIENTS) => `/clients/${clientOf(CLIENTS[key]).id}`;

/** Notes and files, some of them shared with the client. */
async function* papers(p: People): Story {
  const steps: [number, () => Promise<unknown>][] = [
    [
      115,
      async () =>
        addFile(
          p.staff,
          await projectPath("Tool crib issue and return"),
          "Crib code list.pdf",
          ["Codes T-001 to T-412, as agreed with the crib keeper.", "Codes marked X are no longer issued."],
          true,
        ),
    ],
    [
      112,
      async () =>
        addNote(
          p.staff,
          await projectPath("Tool crib issue and return"),
          "Night shift returns tools to an unlocked tray. Bhalchandra will fit a drop box before we go live.",
        ),
    ],
    [
      90,
      async () =>
        addNote(
          p.staff,
          await projectPath("Treatment plan print-outs"),
          "The first ten plans are ready for you to check. Please look at the **price table** first: two treatments had no price in the list you sent.",
          true,
        ),
    ],
    [
      83,
      async () =>
        addFile(p.staff, await projectPath("Driver settlement sheet"), "Bata rules.pdf", [
          "Long route, short route and night halt.",
          "A halt under four hours is not a night halt.",
        ]),
    ],
    [
      76,
      async () =>
        addNote(
          p.owner,
          clientPath("quenlora"),
          "Deepthi checks every bill herself and pays on the 9th. Vinay signs, but she decides.",
        ),
    ],
    [
      60,
      async () =>
        addFile(
          p.staff,
          await projectPath("Service bulletin mailer"),
          "Bulletin sample.pdf",
          ["Gripper pads: change at 400,000 picks.", "Applies to arms built before serial 2200."],
          true,
        ),
    ],
    [
      52,
      async () =>
        addFile(
          p.staff,
          await projectPath("Pattern store location map"),
          "Rack letters.pdf",
          ["A to F: north wall. G to M: mezzanine.", "Rack K has no lighting; take a torch."],
          true,
        ),
    ],
    [
      49,
      async () =>
        addNote(
          p.staff,
          await projectPath("Pattern store location map"),
          "We mapped racks A to F. **Forty-one patterns have no number** on them; the list is in the shared files. Could the pattern shop mark them by Friday?",
          true,
        ),
    ],
    [
      44,
      async () =>
        addFile(p.owner, clientPath("larkspindle"), "Insurance requirements.pdf", [
          "Certificate asked for by their purchasing team.",
          "Renewal is due each spring.",
        ]),
    ],
    [
      35,
      async () =>
        addFile(
          p.staff,
          await projectPath("Batch traceability for saffron"),
          "Batch card draft.pdf",
          ["Origin, harvest week, laboratory, moisture.", "One card travels with each sealed tin."],
          true,
        ),
    ],
    [
      30,
      async () =>
        addNote(
          p.staff,
          await projectPath("Batch traceability for saffron"),
          "Khalid wants the buyer's name off the card. Agreed: the batch number only.",
        ),
    ],
    [
      22,
      async () =>
        addFile(p.staff, await projectPath("Festive season stock counter"), "Shop floor sketch.pdf", [
          "The counter stands between the silk and cotton walls.",
          "One power point, behind the pillar.",
        ]),
    ],
    [
      17,
      async () =>
        addFile(p.staff, await projectPath("Crew certificate reminders"), "Certificate list.pdf", [
          "Skipper, engineer, first aid and radio, for eleven boats.",
          "Two radio certificates run out in the autumn.",
        ]),
    ],
    [
      15,
      async () =>
        addNote(
          p.staff,
          clientPath("pellucine"),
          "Pallavi sells to hotels, not homes. She will send forty product photos after the New Year.",
        ),
    ],
    [
      14,
      async () =>
        addFile(p.staff, clientPath("nodirpaar"), "Menu and prices.pdf", [
          "Sweets by weight, and boxes of six, twelve and twenty-four.",
          "Prices change after the winter jaggery arrives.",
        ]),
    ],
  ];
  for (const [n, [days, write]] of steps.entries()) {
    yield ago(days, `12:${10 + n * 3}`);
    await write();
  }
}

/** What clients ask for in the portal, and how the office answered. */
async function* requests(p: People): Story {
  const ask = async (key: keyof typeof CLIENTS, kind: string, details: string) => {
    const client = clientOf(CLIENTS[key]);
    await (await signedIn(client.id, client.contacts[0] as string))("/requests", { kind, details });
    return (await one<{ id: string }>("SELECT id FROM client_requests ORDER BY created_at DESC LIMIT 1"))?.id;
  };
  yield ago(97, "10:20");
  const title = await ask(
    "bramholt",
    "data_correction",
    "Oliver is our financial controller, not finance manager. Please correct it on his record.",
  );
  yield ago(96, "11:45");
  await staff(p.owner, `/client-requests/${title}/close`, {
    body: { outcome: "done", note: "Title corrected the same day" },
  });
  yield ago(61, "16:05");
  const copies = await ask(
    "ornavella",
    "contact_change",
    "Please send copies of invoices to our plant accountant as well. His details are with Sunita.",
  );
  yield ago(59, "12:25");
  await staff(p.staff, `/client-requests/${copies}/close`, {
    body: { outcome: "done", note: "Added as a billing contact after Sunita confirmed" },
  });
  yield ago(33, "09:50");
  const old = await ask(
    "vastrelle",
    "contact_change",
    "Our old manager still gets your emails. Please take him off.",
  );
  yield ago(32, "10:30");
  await staff(p.staff, `/client-requests/${old}/close`, {
    body: {
      outcome: "declined",
      declineReason: "not_on_record",
      note: "No such contact on our side; told Hemlata whom we write to",
    },
  });
  yield ago(5, "21:15");
  await ask(
    "larkspindle",
    "grievance",
    "Two invoices this quarter went to an address we stopped using in spring. This is the second time I am asking.",
  );
}

/** What Razorpay answers about the money it sent to the bank, by the day it was sent. */
const settlements = new Map<string, { id: string; sentAt: number; lines: Record<string, unknown>[] }>();
changeAnswers((url, body) => {
  if (url.pathname === "/v1/settlements/recon/combined") {
    const part = (name: string) => String(url.searchParams.get(name)).padStart(2, "0");
    const sent = settlements.get(`${part("year")}-${part("month")}-${part("day")}`);
    if (sent) Object.assign(body, { count: sent.lines.length, items: sent.lines });
    return;
  }
  const sent = [...settlements.values()].find((s) => url.pathname === `/v1/settlements/${s.id}`);
  if (!sent) return;
  const sum = (key: string) => sent.lines.reduce((total, l) => total + Number(l[key]), 0);
  Object.assign(body, {
    id: sent.id,
    entity: "settlement",
    amount: sum("credit"),
    fees: sum("fee"),
    tax: sum("tax"),
    utr: `SAMPLEUTR${sent.id.slice(-4)}`,
    status: "processed",
    created_at: sent.sentAt,
  });
});
/** Razorpay sends a client's latest payment to the bank, with any other lines; the next morning's run fetches it. */
async function settle(
  key: keyof typeof CLIENTS,
  id: string,
  others: [id: string, type: string, amount: number][],
) {
  const paid = await one<{ provider_payment_id: string; amount_minor: number }>(
    "SELECT provider_payment_id, amount_minor FROM payments WHERE client_id = ? AND provider = 'razorpay' ORDER BY recorded_at DESC",
    clientOf(CLIENTS[key]).id,
  );
  const sentAt = Math.floor(Date.now() / 1000);
  const line = (entity: string, type: string, amount: number) => {
    const fee = type === "payment" ? Math.round(amount / 50) : 0;
    const tax = Math.round((fee * 18) / 100);
    return {
      entity_id: entity,
      type,
      amount,
      fee: fee + tax,
      tax,
      credit: amount - fee - tax,
      debit: 0,
      currency: "INR",
      settlement_id: id,
      settled_at: sentAt,
    };
  };
  settlements.set(isoDay(Date.now()), {
    id,
    sentAt,
    lines: [
      line(paid?.provider_payment_id as string, "payment", paid?.amount_minor as number),
      ...others.map((o) => line(...o)),
    ],
  });
}

/** The Owner's money desk: settlements, ticks against the bank statement, and what the gateways left to look at. */
async function* moneyDesk(p: People): Story {
  yield at(14, 24, "08:10");
  await settle("kolmira", "setl_SAMPLE0001", []);
  const tick = async (reference: string) => {
    const paid = await one<{ id: string; received_on: string }>(
      "SELECT id, received_on FROM payments WHERE reference_norm = ?",
      reference,
    );
    await staff(p.owner, "/reconciliation/bank-matches", {
      body: {
        id: uuidv7(),
        target: { kind: "payment", id: paid?.id },
        statementOn: paid?.received_on,
        statementRef: "SAMPLE statement, page 2",
      },
    });
  };
  yield at(14, 25, "11:55");
  await tick("SAMPLERTGS0000102");
  await tick("SAMPLERTGS0000201");
  yield at(10, 9, "08:20");
  await settle("tarkapore", "setl_SAMPLE0002", [
    ["pay_SAMPLEUNKNOWN01", "payment", 2_499_00],
    ["adj_SAMPLEUNKNOWN02", "adjustment", 150_00],
  ]);
  yield at(9, 25, "10:05");
  const failed = await one<{ id: string }>(
    "SELECT id FROM review_items WHERE kind = 'refund_failed' AND status = 'open'",
  );
  await staff(p.owner, `/payments/review/${failed?.id}/resolve`, {
    body: { resolution: "dismissed", note: "The second refund went through the same day" },
  });
  // A payment on a link that is not one of ours.
  yield ago(9, "13:40");
  const stranger = "0000000000007000a000000000000001";
  paidLinks.add(`plink_A249900R${stranger}`);
  await gatewayEvent(await eventRow(`plink_A249900R${stranger}`, `pay_A249900R${stranger}`));
}

/** One email that came back (the mail service's own event), and one that could not be handed over at all, which no route can make here: a row. */
async function* mailTrouble(): Story {
  yield ago(96, "20:10");
  const to = "trent.wollandry@example.test";
  const sent = await one<{ ses_message_id: string }>(
    "SELECT ses_message_id FROM email_log WHERE to_email = ? AND status = 'sent'",
    to,
  );
  await hook(
    "/ses",
    { "x-techaust-ses-token": env.SES_EVENTS_TOKEN },
    {
      id: uuidv7(),
      source: "aws.ses",
      "detail-type": "Email Bounced",
      time: new Date().toISOString(),
      detail: {
        eventType: "Bounce",
        mail: { messageId: sent?.ses_message_id, tags: { env: ["local"] } },
        bounce: {
          bounceType: "Permanent",
          bounceSubType: "General",
          bouncedRecipients: [{ emailAddress: to }],
        },
      },
    },
  );
  yield ago(26, "10:15");
  await env.DB.prepare(
    "INSERT INTO email_log (id, to_email, template, status, error, created_at, updated_at) VALUES (?1, 'sunita.kolvarane@example.test', 'reminder.sent', 'failed', 'dead-lettered', ?2, ?2)",
  )
    .bind(uuidv7(), Date.now())
    .run();
}

/** A care plan that was called off before its first bill. */
async function* calledOff(p: People): Story {
  yield ago(10, "15:20");
  const plan = await startCare(p, clientOf(CLIENTS.nodirpaar), {
    tier: "essential",
    priceMinor: 9_999_00,
    includedMinutes: 120,
    overageRateMinor: 1_800_00,
    startDate: isoDay(ago(-9, "12:00")),
    billingDay: BILLING_DAY,
  });
  yield ago(7, "12:05");
  await setCare(p, plan, "cancelled");
}

/** The Cloudflare usage of the last 30 days, which the product reads from an account the local copy doesn't have: made-up figures, straight into the table. */
export async function recordUsage(): Promise<void> {
  const rows: [string, string, string, number][] = [];
  for (let days = 31; days >= 2; days--) {
    const wave = (days * 37) % 11;
    const date = isoDay(ago(days, "12:00"));
    const add = (metric: string, parts: Record<string, number>) => {
      rows.push([date, metric, "", Object.values(parts).reduce((a, b) => a + b, 0)]);
      for (const [dimension, value] of Object.entries(parts)) rows.push([date, metric, dimension, value]);
    };
    add("cf.requests", {
      "techaust-platform-web": 2_100 + wave * 140,
      "techaust-platform-admin": 1_350 + wave * 95,
      "techaust-platform-portal": 420 + wave * 31,
      "techaust-platform-jobs": 610 + wave * 12,
    });
    add("cf.d1.rows_read", { "techaust-prod": 410_000 + wave * 23_500 });
    add("cf.d1.rows_written", { "techaust-prod": 5_200 + wave * 310 });
    add("cf.queue.operations", {
      WriteMessage: 480 + wave * 17,
      ReadMessage: 480 + wave * 17,
      DeleteMessage: 480 + wave * 17,
    });
    add("cf.exceeded_resources", {});
  }
  await env.DB.batch(
    rows.map(([date, metric, dimension, value]) =>
      env.DB.prepare(
        "INSERT INTO stats_daily (date, metric, dimension, value, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
      ).bind(date, metric, dimension, value, Date.now()),
    ),
  );
}

export const work = (p: People): Story[] => [
  ...WORK.map((w, n) => project(p, w, n)),
  hours(p),
  papers(p),
  requests(p),
  moneyDesk(p),
  mailTrouble(),
  calledOff(p),
];

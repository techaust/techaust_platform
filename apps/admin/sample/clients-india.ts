// The stories of the clients in India (docs/runs/p0c-sample-data.md §5). Each yields the time of its next step and runs on when the clock is there. Every
// business, person and figure is invented.
import { uuidv7 } from "@techaust/core/ids";
import { one } from "../worker/test-helpers.ts";
import { DAY_MS, type Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  addClient,
  addFile,
  addNote,
  becomeClient,
  billMilestone,
  careDraft,
  check,
  decide,
  deedOf,
  draftInvoice,
  draftNote,
  draftOffer,
  dueOf,
  editInvoice,
  editOffer,
  email,
  enquire,
  finaliseDeed,
  invoiceAdvance,
  issue,
  issueAndSend,
  linkRanOut,
  logTime,
  type People,
  payOnline,
  readOffer,
  record,
  recordTds,
  refundsFail,
  sayPaid,
  sendOffer,
  setCare,
  signDeed,
  spendCredit,
  stampOf,
  startCare,
  startProject,
} from "./steps.ts";
import { ago, at, BILLING_DAY, billOn, isoDay, longDay, signedIn, staff } from "./world.ts";

/** Client 1, the full happy path: proposal, project, three invoices, a signed deed, then a Growth care plan. */
export async function* kolmira(p: People): Story {
  const { contact } = CLIENTS.kolmira;
  yield at(18, 2, "11:20");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.kolmira.displayName,
    country: "IN",
    service: "S5",
    message:
      "We supply handloom sarees to about 140 dealers. Orders come by phone and get typed into a stock sheet at night. We would like dealers to place and track orders themselves.",
    budget: "3l-7l",
    timeline: "1-3-months",
    tools: ["excel-sheets", "tally"],
  });
  yield at(18, 6, "12:10");
  const client = await becomeClient(p, lead, CLIENTS.kolmira);

  yield at(17, 4, "11:00");
  const { proposal } = client;
  await editOffer(p.staff, proposal, {
    title: "Dealer order portal",
    words: {
      scope:
        "A portal where your dealers sign in, see the cloth on hand, place orders and follow them. The office works from the same list.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Dealers send saree and fabric orders by phone and message, and the office types them into a stock sheet each evening. Orders are missed in the festive season and nobody can see what is left on the loom.\n\n- Dealers place and track their own orders\n- The office sees one order list and one stock figure\n- The monthly dealer statement comes from the same records",
      timeline:
        "- Weeks 1 and 2: order flow and screens agreed\n- Weeks 3 to 7: dealer login, catalogue, orders and stock\n- Weeks 8 and 9: dealer statement, testing with five dealers\n- Week 10: launch and handover",
      team: "- Project lead\n- Designer\n- Developer\n- Tester",
      deliverables:
        "- Dealer login with order history\n- Fabric and saree catalogue with live stock from the office sheet\n- Order list for the office, with printing\n- Monthly dealer statement\n- Source code and a handover session",
      assumptions_exclusions:
        "Assumptions:\n- Kolmira provides product photographs and the dealer list by week 2\n- One language, English\n\nNot included:\n- A mobile app\n- Accounting software changes",
    },
  });
  yield at(17, 5, "10:30");
  await sendOffer(p.owner, proposal, [client.contacts[0] as string]);
  yield at(17, 6, "16:20");
  await readOffer(client, proposal);
  yield at(17, 8, "12:05");
  await (await readOffer(client, proposal)).accept(contact.name);

  // The first instalment is a proforma paid by bank transfer, so the Owner issues the tax invoice for the payment received.
  yield at(17, 9, "10:15");
  const project = await startProject(p, proposal, [
    ["Order flow and screens agreed", isoDay(at(17, 22, "12:00"))],
    ["Dealer orders and stock working", isoDay(at(15, 12, "12:00"))],
    ["Launch and handover", isoDay(at(14, 20, "12:00"))],
  ]);
  await editInvoice(p.staff, project.draftId as string, { words: "Dealer order portal, on acceptance" });
  await issueAndSend(p, client, project.draftId as string);
  yield at(17, 14, "17:40");
  await invoiceAdvance(p, project.draftId as string, { reference: "SAMPLENEFT0000101", mode: "neft" });

  yield at(15, 12, "11:30");
  const midpoint = await billMilestone(p, client, project.milestones[1]?.id, "Dealer order portal, midpoint");
  await issueAndSend(p, client, midpoint);
  yield at(15, 17, "15:10");
  const part = await record(p.staff, client, {
    amountMinor: 50_000_00,
    mode: "rtgs",
    reference: "SAMPLERTGS0000102",
    on: [[midpoint, 50_000_00]],
  });
  yield at(15, 17, "18:30");
  await check(p, part, "confirm");
  yield at(15, 23, "12:20");
  const rest = await dueOf(midpoint);
  await record(p.owner, client, {
    amountMinor: rest,
    mode: "imps",
    reference: "SAMPLEIMPS0000104",
    on: [[midpoint, rest]],
  });

  yield at(14, 20, "12:00");
  const delivery = await billMilestone(
    p,
    client,
    project.milestones[2]?.id,
    "Dealer order portal, on delivery",
  );
  await issueAndSend(p, client, delivery);
  yield at(14, 22, "11:15");
  await payOnline(client, delivery);
  yield at(14, 26, "17:00");
  await staff(p.staff, `/projects/${project.id}/status`, { body: { to: "completed" } });

  const proposals = `/projects/${project.id}`;
  await addNote(
    p.staff,
    proposals,
    "All 140 dealers have a login. Two still phone their orders in and need a call.",
  );
  yield at(13, 3, "11:10");
  const deed = await deedOf(project.id);
  await finaliseDeed(p, deed, {
    deliverables: "Dealer order portal: source code, screen designs and the dealer guide",
    location: "Code repository handed over to Kolmira on the day of launch",
    deliveredDates: longDay(at(14, 20, "12:00")),
    tools: "None",
    thirdParty: "Open-source libraries listed in the repository's licence file",
  });
  yield at(13, 9, "15:25");
  await signDeed(p, deed, "Deed of assignment, dealer order portal");
  await addFile(
    p.staff,
    proposals,
    "Dealer guide.pdf",
    [
      "How a dealer signs in, places an order and checks what is on the loom.",
      "For help, call the Shantipur office between 10 and 6.",
    ],
    true,
  );

  // Two more dealer groups, asked for after the delivery invoice: a debit note, paid by UPI.
  yield at(13, 15, "12:30");
  const extra = await draftNote(p, "debit", delivery, {
    lines: [{ line: 0, taxableMinor: 15_000_00 }],
    reasonCode: "other",
    reasonText: "Two more dealer groups with their own price lists, agreed after the invoice",
  });
  await issueAndSend(p, client, extra);
  yield at(13, 20, "13:05");
  await record(p.owner, client, {
    amountMinor: await dueOf(extra),
    mode: "upi",
    reference: "SAMPLEUPI0000103",
    on: [[extra, await dueOf(extra)]],
  });

  // The Growth care plan: seven bills, the last two not paid yet.
  let second = "";
  yield billOn(6, "10:00") - 2 * DAY_MS;
  const care = await startCare(p, client, {
    tier: "growth",
    priceMinor: 24_999_00,
    includedMinutes: 600,
    overageRateMinor: 2_500_00,
    startDate: isoDay(billOn(6, "12:00")),
    billingDay: BILLING_DAY,
  });
  const visits = [
    "Dealer price lists updated for the wedding season",
    "Slow order page traced to unindexed stock history",
    "Security patches, then a check of every dealer screen",
    "Backup restored to a spare copy and compared",
    "Two dealers merged, their order history kept",
    "Stock figure corrected after the loom count",
  ];
  for (let back = 6; back >= 0; back--) {
    yield billOn(back, "10:40");
    const bill = await careDraft(client);
    await issueAndSend(p, client, bill);
    if (back > 0) {
      yield billOn(back, "16:10") + 2 * DAY_MS;
      await logTime(p.staff, { carePlanId: care }, 150, visits[back - 1]);
    }
    if (back === 1) {
      // Newer than the bill before it, so it is still open today.
      yield ago(8, "12:45");
      second = await draftOffer(p.staff, client, {
        title: "Dealer app for the weavers' villages",
        service: "S7",
        lines: [
          {
            description: "Phone app for weavers: work given, work returned, payment due",
            rateMinor: 4_20_000_00,
          },
        ],
        validityDays: 30,
        words: {
          scope:
            "A phone app for the nine village agents, and a loom list for the office inside the dealer portal.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
          problem_goals:
            "Two hundred weavers work at home. What each one has on the loom is known to the village agent, and the office hears of a delay when the saree doesn't arrive.\n\n- The agent records yarn given and sarees returned\n- The office sees which orders will be late\n- A weaver can check what is owed to her",
          timeline:
            "- Month 1: two villages, paper and phone side by side\n- Month 2: app for the agents, in Bengali\n- Month 3: all nine villages",
          team: "- Project lead\n- Mobile developer\n- Designer\n- Tester who reads Bengali",
          deliverables:
            "- Phone app for agents that works without signal\n- Loom list in the dealer portal\n- Payment slip for each weaver",
          assumptions_exclusions:
            "Assumptions:\n- Agents use their own phones\n\nNot included:\n- Payments to weavers from the app\n- Phones",
        },
      });
      await sendOffer(p.owner, second, client.contacts.slice(0, 1));
    }
    if (back < 2) continue;
    yield billOn(back, "12:15") + (3 + (back % 3)) * DAY_MS;
    if (back === 4) await payOnline(client, bill);
    else if (back === 2) {
      // The client says so first; Staff then records it from the notice.
      const noticeId = await sayPaid(
        client,
        bill,
        "SAMPLENEFT0000110",
        "Paid from our current account this morning.",
      );
      const paid = await dueOf(bill);
      const waiting = await record(p.staff, client, {
        amountMinor: paid,
        reference: "SAMPLENEFT0000110",
        on: [[bill, paid]],
        over: { noticeId },
      });
      yield billOn(back, "17:30") + 6 * DAY_MS;
      await check(p, waiting, "confirm");
    } else {
      // Now and then the bill is paid in two goes.
      const parts = back % 3 === 0 ? [15_000_00, (await dueOf(bill)) - 15_000_00] : [await dueOf(bill)];
      for (const [n, amountMinor] of parts.entries())
        await record(p.owner, client, {
          amountMinor,
          ...(n > 0 ? { mode: "upi" } : {}),
          reference: `SAMPLECARE00001${back}${n}`,
          on: [[bill, amountMinor]],
        });
    }
  }

  const director = await signedIn(client.id, client.contacts[0] as string);
  await director(`/offers/${second}`);
  await director("/requests", {
    kind: "contact_change",
    details: "Please add our new dispatch manager as a contact. He should see projects but not invoices.",
  });
}

/** Client 2: GST to another state, tax deducted by the client, a credit note accepted in IMS, credit held and used, and a care plan put on hold. */
export async function* vastrelle(p: People): Story {
  const { contact } = CLIENTS.vastrelle;
  yield at(18, 8, "12:35");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.vastrelle.displayName,
    country: "IN",
    service: "S14",
    message:
      "Our block printers, washers and stitchers each keep their own register. We lose track of which curtain order is at which step. Can the registers feed one list?",
    budget: "3l-7l",
    timeline: "1-3-months",
    tools: ["zoho", "excel-sheets"],
  });
  yield at(18, 12, "11:50");
  const client = await becomeClient(p, lead, CLIENTS.vastrelle);

  yield at(17, 18, "15:30");
  const { proposal } = client;
  await editOffer(p.sales, proposal, {
    title: "Block-print order tracker",
    lines: [
      {
        description: "Order tracker with print, wash and stitch stages",
        rateMinor: 2_10_000_00,
        unit: "connector",
      },
      {
        description: "Link to the accounts package for finished orders",
        rateMinor: 90_000_00,
        unit: "connector",
      },
    ],
    schedule: [
      ["Tracker in use at the print shed", "milestone", 60],
      ["Accounts link live", "delivery", 40],
    ],
    words: {
      scope:
        "One order list for the print, wash and stitch sheds, and a nightly link that sends finished orders to your accounts package.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "An order passes through three sheds, and each shed writes in its own register. When a shop asks where its curtains are, someone walks the yard to find out.\n\n- One list of orders with the stage each is at\n- Each shed updates its own stage from a shared tablet\n- Finished orders reach the accounts package without retyping",
      timeline:
        "- Week 1: stages and order card agreed\n- Weeks 2 to 5: tracker built and tried in the print shed\n- Weeks 6 and 7: wash and stitch sheds join\n- Week 8: accounts link",
      team: "- Integration lead\n- Developer\n- Trainer for the shed staff",
      deliverables:
        "- Order tracker for three sheds\n- Tablet screen with large buttons, in Hindi and English\n- Nightly link to the accounts package\n- Half-day training at each shed",
      assumptions_exclusions:
        "Assumptions:\n- Each shed has one working tablet and internet\n- Order numbers stay as they are today\n\nNot included:\n- Tablets and covers\n- Design of new order cards",
    },
  });
  yield at(17, 19, "10:50");
  await sendOffer(p.owner, proposal, [client.contacts[0] as string]);
  yield at(17, 25, "19:10");
  await (await readOffer(client, proposal)).accept(contact.name);
  yield at(17, 26, "11:00");
  const project = await startProject(p, proposal, [
    ["Tracker in use at the print shed", isoDay(at(15, 8, "12:00"))],
    ["Accounts link live", isoDay(at(13, 8, "12:00"))],
  ]);

  // Paid less the tax the client deducted; its certificate came two months later.
  yield at(15, 8, "12:20");
  const tracker = await billMilestone(
    p,
    client,
    project.milestones[0]?.id,
    "Block-print order tracker, in use at the print shed",
  );
  await issueAndSend(p, client, tracker);
  yield at(15, 14, "16:45");
  const tds = 18_000_00;
  const half = ((await dueOf(tracker)) - tds) / 2;
  await record(p.owner, client, {
    amountMinor: half,
    mode: "rtgs",
    reference: "SAMPLERTGS0000201",
    on: [[tracker, half]],
  });
  yield at(15, 21, "13:15");
  await record(p.owner, client, {
    amountMinor: half,
    mode: "neft",
    reference: "SAMPLENEFT0000204",
    on: [[tracker, half]],
  });
  const deducted = await recordTds(p.owner, client, tracker, tds);
  yield at(13, 8, "13:10");
  const link = await billMilestone(
    p,
    client,
    project.milestones[1]?.id,
    "Block-print order tracker, accounts link",
  );
  await issueAndSend(p, client, link);
  yield at(13, 24, "14:30");
  await staff(p.owner, `/payments/${deducted}/tds-certificate`, {
    body: { certificateNo: "SAMPLE16A0201", certificateOn: isoDay(at(13, 20, "12:00")) },
  });

  yield at(12, 21, "17:20");
  const short = await draftNote(p, "credit", link, {
    mode: "lines",
    lines: [{ line: 0, taxableMinor: 25_000_00 }],
    reasonCode: "service_deficient",
    reasonText: "The nightly link missed returned goods for three weeks",
  });
  await issueAndSend(p, client, short);
  yield at(12, 26, "11:15");
  await staff(p.owner, `/invoices/${short}/ims-status`, {
    body: { expectedUpdatedAt: await stampOf(short), status: "accepted" },
  });

  yield at(12, 27, "15:00");
  const sizes = await draftNote(p, "debit", tracker, {
    lines: [{ line: 0, taxableMinor: 20_000_00 }],
    reasonCode: "other",
    reasonText: "A fourth stage, packing, added at the client's request",
  });
  await issueAndSend(p, client, sizes);
  yield at(11, 6, "12:25");
  await record(p.owner, client, {
    amountMinor: 11_800_00,
    mode: "imps",
    reference: "SAMPLEIMPS0000202",
    on: [[sizes, 11_800_00]],
  });

  // Two months of an Essential plan, then a pause. The first payment is too much, and part of the rest is used on the second bill.
  const start = at(9, 4, "12:00");
  yield at(9, 2, "10:30");
  const care = await startCare(p, client, {
    tier: "essential",
    priceMinor: 9_999_00,
    includedMinutes: 240,
    overageRateMinor: 2_000_00,
    startDate: isoDay(start),
    billingDay: 4,
  });
  yield at(9, 4, "10:45");
  const firstBill = await careDraft(client);
  await issueAndSend(p, client, firstBill);
  yield at(9, 10, "13:35");
  const careTds = 999_90;
  const net = (await dueOf(firstBill)) - careTds;
  await record(p.owner, client, {
    amountMinor: net + 12_000_00,
    reference: "SAMPLENEFT0000203",
    on: [[firstBill, net]],
  });
  await recordTds(p.owner, client, firstBill, careTds);
  yield at(8, 4, "10:50");
  const secondBill = await careDraft(client);
  await issueAndSend(p, client, secondBill);
  yield at(8, 11, "12:45");
  await spendCredit(p, client, secondBill, 5_000_00);
  yield at(8, 20, "16:15");
  await setCare(p, care, "paused");
  await addNote(
    p.staff,
    `/clients/${client.id}`,
    "Care plan paused until the new tablets arrive. Hemlata will write when the sheds are ready.",
  );

  yield ago(15, "15:20");
  const loom = await draftOffer(p.sales, client, {
    title: "Fabric roll labels and scanning",
    validityDays: 30,
    service: "S14",
    lines: [
      {
        description: "Roll labels, scanner screen and stock count",
        rateMinor: 1_35_000_00,
        unit: "connector",
      },
    ],
    words: {
      scope:
        "Labels for cut rolls, a scanner screen for the cutting table, and a count sheet for the store.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Cut rolls go back on the shelf without a note of what is left. The store buys cloth it already has.\n\n- Every roll has a label with its length\n- A scan after cutting updates the length",
      timeline:
        "- Week 1: label layout and printer test\n- Weeks 2 and 3: scanner screen\n- Week 4: first full count",
      team: "- Integration lead\n- Developer",
      deliverables:
        "- Printable roll labels\n- Scanner screen for the cutting table\n- Stock count sheet by fabric and colour",
      assumptions_exclusions:
        "Assumptions:\n- Vastrelle buys the label printer we agree on\n\nNot included:\n- Counting the first stock",
    },
  });
  yield ago(13, "11:30");
  await sendOffer(p.owner, loom, client.contacts);
}

/** Client 3: a long name, a very large invoice part paid under a long bank reference, a void, and work waiting for approval. */
export async function* ornavella(p: People): Story {
  const { contact } = CLIENTS.ornavella;
  yield at(18, 10, "10:05");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.ornavella.displayName,
    country: "IN",
    service: "S6",
    message:
      "Six machine sheds, 90 machines, three shifts. Job cards are paper and the planner only learns of a breakdown the next morning. We want live job and machine status.",
    budget: "15l-plus",
    timeline: "3-6-months",
    tools: ["tally", "excel-sheets", "other"],
  });
  yield at(18, 18, "14:00");
  const client = await becomeClient(p, lead, CLIENTS.ornavella);
  const { proposal } = client;

  yield at(17, 10, "11:10");
  await editOffer(p.staff, proposal, {
    title: "Job card and machine status platform for six sheds",
    lines: [
      {
        description: "Job card and machine status platform, all six sheds",
        detail: "Planning board, operator screens, downtime log, maintenance calls and the shift report",
        rateMinor: 1_24_70_678_50,
        unit: "fixed",
      },
    ],
    schedule: [["All six sheds live", "delivery", 100]],
    validityDays: 30,
    words: {
      scope:
        "Planning, operator, downtime and maintenance screens for 90 machines in six sheds, with a report at the end of each shift.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Ninety machines run on paper job cards. A breakdown on the night shift reaches the planner at nine the next morning, and by then the next operation is already late.\n\n- The planner sees every job and machine as it is now\n- An operator reports a stop in two taps\n- The shift report writes itself",
      timeline:
        "- Month 1: job card fields agreed with the six shed supervisors\n- Month 2: sheds 1 and 2\n- Month 3: sheds 3 and 4, maintenance calls\n- Month 4: sheds 5 and 6, shift report",
      team: "- Programme lead\n- Two developers\n- Designer for the operator screens\n- Tester on site during each shed's first week",
      deliverables:
        "- Planning board for the whole plant\n- Operator screens that work with gloves on\n- Downtime log with reasons\n- Maintenance call list\n- Shift report by email at 06:15, 14:15 and 22:15",
      assumptions_exclusions:
        "Assumptions:\n- Ornavella provides the wall screens and network points\n- Shed supervisors join a one-hour review each week\n\nNot included:\n- Sensors or wiring on the machines\n- Changes to the drawing office software",
    },
  });
  yield at(17, 11, "10:20");
  await sendOffer(p.owner, proposal, client.contacts);
  yield at(17, 13, "20:30");
  await (await readOffer(client, proposal)).accept(contact.name);
  yield at(17, 14, "10:40");
  const project = await startProject(p, proposal, [["All six sheds live", isoDay(at(16, 9, "12:00"))]]);

  yield at(16, 9, "12:30");
  const sheds = await billMilestone(
    p,
    client,
    project.milestones[0]?.id,
    "Job card and machine status platform, all six sheds live",
  );
  await issueAndSend(p, client, sheds);
  yield at(16, 24, "15:55");
  await record(p.owner, client, {
    amountMinor: 20_00_000_00,
    mode: "rtgs",
    reference: "SAMPLERTGS2025MACHINESHED000000000000000UTRLONGREFERENCE01",
    on: [[sheds, 20_00_000_00]],
  });
  await recordTds(p.owner, client, sheds, 12_47_068_00);
  for (const [n, amountMinor, when] of [
    [2, 15_00_000_00, at(15, 20, "12:15")],
    [3, 15_00_000_00, at(14, 11, "16:35")],
    [4, 10_00_000_00, at(13, 5, "14:25")],
  ] as const) {
    yield when;
    await record(p.owner, client, {
      amountMinor,
      mode: "rtgs",
      reference: `SAMPLERTGS000030${n}`,
      on: [[sheds, amountMinor]],
    });
  }
  await addNote(
    p.owner,
    `/clients/${client.id}`,
    "Balance on the six sheds held until their auditor signs the machine list. Sunita promises a date each month.",
  );

  yield at(11, 16, "12:00");
  const wrong = await draftInvoice(p.staff, client, "S2", [
    { description: "Shop-floor tablet audit", rateMinor: 85_000_00 },
  ]);
  await issue(p, wrong);
  yield at(11, 16, "12:40");
  await staff(p.owner, `/invoices/${wrong}/void`, {
    body: { expectedUpdatedAt: await stampOf(wrong), reason: "Raised on the wrong company of the group" },
  });

  yield at(8, 12, "13:00");
  const gear = await draftInvoice(p.staff, client, "S14", [
    { description: "Gear hobbing line added to the planning board", rateMinor: 3_40_000_00 },
    { description: "Operator training, two shifts", qty: 2, unit: "fixed", rateMinor: 18_000_00 },
  ]);
  await staff(p.staff, `/invoices/${gear}/issue-request`, {
    body: {
      expectedUpdatedAt: await stampOf(gear),
      reason: "Work signed off by the shed supervisor on Monday",
    },
  });
  yield at(8, 12, "16:30");
  await decide(p, gear, "approve");
  await email(p, gear, client.contacts.slice(-1));
  yield at(7, 15, "11:40");
  const misread = await record(p.staff, client, {
    amountMinor: 4_43_680_00,
    mode: "rtgs",
    reference: "SAMPLERTGS0000309",
    on: [[gear, 4_43_680_00]],
  });
  yield at(7, 15, "18:10");
  await check(p, misread, "reject", "This credit is from another company of the group");

  yield at(4, 9, "12:55");
  const fixtures = await draftNote(p, "debit", gear, {
    lines: [{ line: 1, taxableMinor: 9_000_00 }],
    reasonCode: "other",
    reasonText: "A third training session for the night shift",
  });
  await issueAndSend(p, client, fixtures);

  yield ago(6, "15:15");
  await draftInvoice(
    p.staff,
    client,
    "S6",
    [{ description: "Phase two, heat treatment shed: mobilisation", rateMinor: 6_50_000_00 }],
    { kind: "proforma" },
  );
  yield ago(4, "12:20");
  const spares = await draftInvoice(p.staff, client, "S14", [
    { description: "Spare parts store linked to maintenance calls", rateMinor: 2_75_000_00 },
  ]);
  await issueAndSend(p, client, spares);
  yield ago(2, "11:25");
  await record(p.staff, client, {
    amountMinor: 1_50_000_00,
    mode: "rtgs",
    reference: "SAMPLERTGS0000312",
    on: [[gear, 1_50_000_00]],
  });
  const shift = await draftInvoice(p.staff, client, "S13", [
    { description: "Shift report in Marathi, with a voice note for each stop", rateMinor: 1_80_000_00 },
  ]);
  await staff(p.staff, `/invoices/${shift}/issue-request`, {
    body: {
      expectedUpdatedAt: await stampOf(shift),
      reason: "Delivered on Tuesday; they would like the invoice this month",
    },
  });
  await draftNote(p, "credit", gear, {
    mode: "lines",
    lines: [{ line: 0, taxableMinor: 40_000_00 }],
    reasonCode: "price_correction",
    reasonText: "The hobbing line has four machines, not the five in the price",
  });
}

/** Client 4, an individual: small online payments, a credit note with its refund (the first try fails), and "I've paid". */
export async function* tarkapore(p: People): Story {
  yield at(18, 24, "13:20");
  const client = await addClient(p, CLIENTS.tarkapore);

  yield at(10, 5, "12:10");
  const booking = await draftInvoice(p.staff, client, "S15", [
    { description: "Online booking fee page for the clinic", rateMinor: 42_000_00 },
  ]);
  await issueAndSend(p, client, booking);
  yield at(10, 7, "20:45");
  await payOnline(client, booking);
  yield at(9, 20, "11:10");
  const undone = await draftNote(p, "credit", booking, {
    mode: "full",
    reasonCode: "service_not_delivered",
    reasonText: "The clinic moved to its hospital's own booking page before ours went live",
  });
  await issueAndSend(p, client, undone);
  yield at(9, 22, "12:00");
  const paid = await one<{ id: string; amount_minor: number }>(
    "SELECT id, amount_minor FROM payments WHERE client_id = ? AND provider = 'razorpay'",
    client.id,
  );
  const giveBack = async (from: Record<string, unknown>) =>
    staff(p.owner, `/payments/${paid?.id}/refunds`, {
      body: { id: uuidv7(), amountMinor: paid?.amount_minor, reasonCode: "credit_note", ...from },
    });
  refundsFail(true);
  await giveBack({
    from: "document",
    documentId: booking,
    creditNoteId: undone,
    expectedUpdatedAt: await stampOf(booking),
  });
  refundsFail(false);
  // A refund that failed leaves the money with us as the client's credit, so the second try takes it from there.
  yield at(9, 24, "12:30");
  await giveBack({ from: "credit" });

  yield ago(8, "14:15");
  const reminders = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Appointment reminders",
    service: "S11",
    defaultLine: "Setup",
    lines: [{ description: "Reminder the evening before, with a reply to cancel", rateMinor: 60_000_00 }],
  });
  await sendOffer(p.owner, reminders, client.contacts);
  yield ago(7, "11:00");
  const scans = await draftInvoice(
    p.staff,
    client,
    "S8",
    [{ description: "X-ray and consent form archive, set-up", rateMinor: 36_000_00 }],
    { kind: "proforma" },
  );
  await issueAndSend(p, client, scans);
  const made = await staff(p.owner, `/invoices/${scans}/payment-link`, {
    body: { amountMinor: await dueOf(scans), expectedUpdatedAt: await stampOf(scans) },
  });
  yield ago(5, "21:30");
  await readOffer(client, reminders);
  await staff(p.owner, `/invoices/${scans}/payment-link/cancel`, { body: { checkoutId: made.checkoutId } });
  yield ago(3, "20:10");
  const noticeId = await sayPaid(client, scans, "SAMPLEUPI0000402", "Paid by UPI just now, please confirm.");
  yield ago(2, "10:35");
  await record(p.staff, client, {
    amountMinor: await dueOf(scans),
    mode: "upi",
    reference: "SAMPLEUPI0000402",
    on: [[scans, await dueOf(scans)]],
    over: { noticeId },
  });
  await draftInvoice(p.staff, client, "S8", [
    { description: "Waiting-room screen, one page", rateMinor: 9_500_00 },
  ]);
  await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Second clinic in Salt Lake",
    service: "S5",
    lines: [{ description: "Booking and archive for the second clinic", rateMinor: 3_10_000_00 }],
  });
}

/** Client 5: a shop with a Bengali name. Estimates, a certificate signed in Bengali, an order page not paid for, and a payment link that ran out. */
export async function* nodirpaar(p: People): Story {
  const { contact } = CLIENTS.nodirpaar;
  yield at(17, 3, "12:15");
  const client = await addClient(p, CLIENTS.nodirpaar);

  yield ago(80, "12:40");
  const orders = await draftInvoice(p.staff, client, "S15", [
    { description: "Festival box order page, ready for Puja", rateMinor: 58_000_00 },
  ]);
  await issueAndSend(p, client, orders);
  yield ago(70, "16:25");
  const { checkoutId } = await staff(p.owner, `/invoices/${orders}/payment-link`, {
    body: { amountMinor: await dueOf(orders), expectedUpdatedAt: await stampOf(orders) },
  });
  yield ago(63, "16:40");
  await linkRanOut(checkoutId);

  yield ago(44, "11:05");
  const kitchen = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Catering kitchen list",
    service: "S10",
    lines: [
      {
        description: "Kitchen list made from the catering bookings each night",
        rateMinor: 64_000_00,
        unit: "workflow",
      },
    ],
  });
  await sendOffer(p.owner, kitchen, client.contacts);
  yield ago(41, "19:30");
  await (await readOffer(client, kitchen)).accept(contact.name);
  yield ago(38, "12:50");
  const { id: proforma } = await staff(p.staff, `/documents/${kitchen}/convert`, { body: { to: "invoice" } });
  await editInvoice(p.staff, proforma, { words: "Kitchen list from the catering bookings" });
  await issueAndSend(p, client, proforma);

  yield ago(18, "13:00");
  const delivery = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Delivery slots for wedding orders",
    service: "S10",
    lines: [{ description: "Delivery slots with a driver's list", rateMinor: 72_000_00, unit: "workflow" }],
  });
  await sendOffer(p.owner, delivery, client.contacts);
  yield ago(12, "15:45");
  const { id: smaller } = await staff(p.sales, `/documents/${delivery}/revise`, { body: {} });
  await editOffer(p.sales, smaller, {
    validityDays: 30,
    lines: [
      { description: "Delivery slots with a driver's list, one van", rateMinor: 52_000_00, unit: "workflow" },
    ],
  });
  await sendOffer(p.owner, smaller, client.contacts);
}

/** Client 6: a care plan from an accepted estimate, billed and issued by itself, hours near and then over the limit, and a discount waiting for approval. */
export async function* quenlora(p: People): Story {
  const { contact } = CLIENTS.quenlora;
  yield at(17, 10, "10:25");
  const client = await addClient(p, CLIENTS.quenlora);

  yield at(6, 6, "11:00");
  const mistaken = await record(p.owner, client, { amountMinor: 11_800_00, reference: "SAMPLENEFT0000601" });
  yield at(6, 7, "10:10");
  await staff(p.owner, `/payments/${mistaken}/withdraw`, {
    body: { reason: "Entered on the wrong client; the bank shows another sender" },
  });

  yield billOn(2, "12:00") - 12 * DAY_MS;
  const support = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Care plan for the dispatch desk",
    service: "S16",
    defaultLine: "Growth",
  });
  await sendOffer(p.owner, support, client.contacts.slice(0, 1));
  yield billOn(2, "17:00") - 9 * DAY_MS;
  await (await readOffer(client, support)).accept(contact.name);
  yield billOn(2, "11:00") - 5 * DAY_MS;
  // The Owner sets the terms and the switch, or the invoices are never issued by themselves.
  const made = await staff(p.owner, `/documents/${support}/convert`, {
    body: {
      to: "care_plan",
      startDate: isoDay(billOn(2, "12:00")),
      billingDay: BILLING_DAY,
      includedMinutes: 480,
      overageRateMinor: 2_200_00,
    },
  });
  const care = (made.carePlanId ?? made.id) as string;
  const { client: facts } = await staff(p.owner, `/clients/${client.id}`);
  await staff(p.owner, `/clients/${client.id}/billing`, {
    method: "PATCH",
    body: { expectedUpdatedAt: facts.updatedAt, careAutoIssue: true },
  });
  const month = async function* (
    back: number,
    entries: [day: number, minutes: number, note: string][],
  ): Story {
    for (const [day, minutes, note] of entries) {
      yield billOn(back, "17:15") + day * DAY_MS;
      await logTime(p.staff, { carePlanId: care }, minutes, note);
    }
  };
  yield* month(2, [
    [3, 165, "Route sheet printed twice: duplicate vehicle rows removed"],
    [11, 150, "New toll rates loaded, old trips left as they were"],
    [20, 120, "Driver phone screen made readable in sunlight"],
  ]);
  yield* month(1, [
    [2, 210, "Dispatch desk slow at 7 pm: two reports moved to the night"],
    [5, 180, "Fuel card file changed its columns; import fixed and re-run"],
  ]);
  yield billOn(1, "12:30") + 9 * DAY_MS;
  const second = await one<{ id: string }>(
    "SELECT id FROM documents WHERE client_id = ? AND type = 'tax_invoice' ORDER BY number DESC",
    client.id,
  );
  await record(p.owner, client, {
    amountMinor: 12_000_00,
    reference: "SAMPLENEFT0000602",
    on: [[second?.id as string, 12_000_00]],
  });
  yield billOn(1, "12:10") + 12 * DAY_MS;
  await record(p.owner, client, {
    amountMinor: 8_000_00,
    mode: "imps",
    reference: "SAMPLEIMPS0000603",
    on: [[second?.id as string, 8_000_00]],
  });
  yield* month(1, [
    [14, 150, "Weighbridge slip photo attached to each trip"],
    [21, 90, "Access removed for three people who left"],
  ]);
  yield billOn(0, "10:55");
  await issueAndSend(p, client, await careDraft(client));

  yield ago(2, "15:10");
  const missed = await one<{ id: string }>(
    "SELECT id FROM documents WHERE client_id = ? AND type = 'tax_invoice' ORDER BY number",
    client.id,
  );
  await sayPaid(
    client,
    missed?.id as string,
    "SAMPLENEFT0000605",
    "We missed this bill earlier. Sent today with the year-end payments.",
  );
  yield ago(2, "15:30");
  await logTime(p.staff, { carePlanId: care }, 405, "Year-end trip archive checked against the fuel bills");
  const yard = await draftOffer(p.sales, client, {
    title: "Yard gate register",
    service: "S5",
    lines: [
      {
        description: "Gate register with vehicle photos and waiting time",
        rateMinor: 3_00_000_00,
        discount: { kind: "percent", value: 3_500 },
      },
    ],
    words: {
      scope:
        "A gate screen for the guard at one warehouse, photos of each vehicle, and a report of waiting time.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Trucks wait at the gate while the guard writes their details by hand. Nobody knows how long each one waited.\n\n- The guard picks the truck from today's trips\n- Waiting time is measured, not argued about",
      timeline:
        "- Weeks 1 and 2: gate screen\n- Week 3: trial at the Peenya warehouse\n- Week 4: waiting-time report",
      team: "- Project lead\n- Developer",
      deliverables:
        "- Gate screen for a phone or tablet\n- Photo of each vehicle\n- Waiting-time report by day and customer",
      assumptions_exclusions:
        "Assumptions:\n- The gate has mobile signal\n\nNot included:\n- Boom barrier or number-plate cameras",
    },
  });
  const ask = async (reason: string) => {
    const { updatedAt } = await staff(p.sales, `/documents/${yard}`);
    await staff(p.sales, `/documents/${yard}/approval-request`, {
      body: { expectedUpdatedAt: updatedAt, reason },
    });
  };
  await ask("They will sign this month for two lakh");
  await decide(p, yard, "reject", "Too low for a first warehouse. Try 25 percent.");
  yield ago(2, "17:20");
  await editOffer(p.sales, yard, {
    lines: [
      {
        description: "Gate register with vehicle photos and waiting time",
        rateMinor: 3_00_000_00,
        discount: { kind: "percent", value: 2_500 },
      },
    ],
  });
  await ask("Vinay agrees to two and a quarter lakh, and to being shown to other warehouses");
}

/** Client 7: offers only. One ran out, one was declined, one was revised twice. */
export async function* tervanta(p: People): Story {
  const { contact } = CLIENTS.tervanta;
  yield at(17, 12, "18:05");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.tervanta.displayName,
    country: "IN",
    service: "S12",
    message:
      "We run five day-care clinics. Reception staff ring the head office twenty times a day to ask about packages and insurance rules. Could they ask a screen instead?",
    budget: "3l-7l",
    timeline: "exploring",
  });
  yield at(17, 16, "13:15");
  const client = await becomeClient(p, lead, CLIENTS.tervanta);

  const words = {
    scope:
      "A question screen for reception at five clinics, answering from your own policy papers.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
    problem_goals:
      "Reception asks head office the same questions about packages, insurers and refunds. Each call takes both people away from a patient.\n\n- Reception finds the answer with its source page\n- Head office sees which questions have no answer yet",
    timeline:
      "- Weeks 1 and 2: policy papers collected and cleaned\n- Weeks 3 to 5: assistant tried at one clinic\n- Week 6: the other four clinics",
    team: "- Project lead\n- Developer\n- Content editor",
    deliverables:
      "- Question screen for reception\n- Answers that name the page they come from\n- List of questions without an answer",
    assumptions_exclusions:
      "Assumptions:\n- Tervanta keeps the policy papers up to date\n- No patient details are typed into the screen\n\nNot included:\n- Medical advice of any kind",
  };
  yield at(16, 3, "11:45");
  await editOffer(p.sales, client.proposal, {
    title: "Reception answer desk",
    lines: [{ description: "Answer desk for five clinics", rateMinor: 2_90_000_00 }],
    words,
  });
  yield at(16, 4, "10:15");
  await sendOffer(p.owner, client.proposal, client.contacts);

  yield at(13, 4, "12:00");
  const queue = await draftOffer(p.sales, client, {
    title: "Waiting-room queue screen",
    service: "S5",
    lines: [{ description: "Queue screen and token printer link", rateMinor: 3_45_000_00 }],
    words: {
      scope:
        "A token screen for the waiting room and a call button for the doctor, in the clinics you choose.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Patients crowd the desk to ask whose turn it is.\n\n- A screen shows the next five tokens\n- The doctor calls the next patient from the room",
      timeline: "- Weeks 1 and 2: token flow\n- Weeks 3 to 6: screens\n- Week 7: first clinic",
      team: "- Project lead\n- Developer\n- Designer",
      deliverables:
        "- Waiting-room screen\n- Doctor's call button\n- Daily count of patients and waiting time",
      assumptions_exclusions:
        "Assumptions:\n- One television in each waiting room\n\nNot included:\n- Token printers",
    },
  });
  yield at(13, 5, "16:00");
  await sendOffer(p.owner, queue, client.contacts);
  yield at(13, 11, "20:20");
  await (await readOffer(client, queue)).decline("price", "The board approved two lakh for this year.");

  yield at(8, 7, "11:20");
  const forms = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Insurance form filling",
    service: "S9",
    lines: [{ description: "Cashless request forms filled from the admission note", rateMinor: 2_20_000_00 }],
  });
  await sendOffer(p.owner, forms, client.contacts);
  yield at(8, 13, "18:55");
  await (await readOffer(client, forms)).decline("other_option");
  yield at(6, 10, "15:05");
  const consent = await draftOffer(p.sales, client, {
    type: "estimate",
    title: "Consent records review",
    service: "S3",
    lines: [{ description: "Review of consent forms and data kept at five clinics", rateMinor: 95_000_00 }],
  });
  await sendOffer(p.owner, consent, client.contacts);

  yield ago(35, "12:10");
  const first = await draftOffer(p.sales, client, {
    title: "Answer desk, one clinic first",
    service: "S12",
    lines: [{ description: "Answer desk for the Lajpat clinic", rateMinor: 2_60_000_00 }],
    words: {
      ...words,
      scope:
        "The question screen at one clinic for a month, then a review together before any other clinic.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",

      timeline:
        "- Weeks 1 and 2: papers for one clinic\n- Weeks 3 and 4: trial\n- Week 5: review with the doctors",
    },
  });
  await sendOffer(p.owner, first, client.contacts);
  yield ago(22, "14:40");
  const { id: second } = await staff(p.sales, `/documents/${first}/revise`, { body: {} });
  await editOffer(p.sales, second, {
    lines: [
      { description: "Answer desk for the Lajpat clinic", rateMinor: 2_60_000_00 },
      { description: "Answers read aloud in Hindi", rateMinor: 40_000_00 },
    ],
  });
  await sendOffer(p.owner, second, client.contacts);
  yield ago(9, "11:35");
  const { id: third } = await staff(p.sales, `/documents/${second}/revise`, { body: {} });
  await editOffer(p.sales, third, {
    lines: [
      { description: "Answer desk for the Lajpat clinic", rateMinor: 2_55_000_00 },
      { description: "Answers read aloud in Hindi", rateMinor: 35_000_00 },
    ],
  });
  await sendOffer(p.owner, third, client.contacts);
  yield ago(6, "19:45");
  await readOffer(client, third);
}

/** Client 12, new this month: one draft proposal, and screens with nothing else on them yet. */
export async function* pellucine(p: People): Story {
  const { contact } = CLIENTS.pellucine;
  yield ago(20, "17:25");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.pellucine.displayName,
    country: "IN",
    service: "S8",
    message:
      "I design tiles and lampshades in Panaji. My catalogue is a folder of photos. I need something a hotel buyer can browse and mark favourites in.",
    budget: "lt-1l",
    timeline: "1-3-months",
  });
  yield ago(16, "12:30");
  await staff(p.sales, `/leads/${lead}/stage`, { body: { stage: "qualified" } });
  await becomeClient(p, lead, CLIENTS.pellucine);
}

// The stories of the clients in India (docs/runs/p0c-sample-data.md §5). Each yields the time of its next step and runs on when the clock is there. Every
// business, person and figure is invented.
import type { Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  becomeClient,
  billMilestone,
  check,
  dueOf,
  editInvoice,
  editOffer,
  enquire,
  invoiceAdvance,
  issueAndSend,
  type People,
  payOnline,
  readOffer,
  record,
  sendOffer,
  startProject,
} from "./steps.ts";
import { at, isoDay, staff } from "./world.ts";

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
  const amountMinor = await dueOf(midpoint);
  const payment = await record(p.staff, client, {
    amountMinor,
    mode: "rtgs",
    reference: "SAMPLERTGS0000102",
    on: [[midpoint, amountMinor]],
  });
  yield at(15, 17, "18:30");
  await check(p, payment, "confirm");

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
}

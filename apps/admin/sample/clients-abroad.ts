// The stories of the clients abroad, in dollars (docs/runs/p0c-sample-data.md §5). Every business, person, figure and exchange rate is invented.
import { uuidv7 } from "@techaust/core/ids";
import { one, rows } from "../worker/test-helpers.ts";
import { stripeEventRow } from "../worker/test-stripe.ts";
import type { Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  addNote,
  becomeClient,
  billMilestone,
  type Client,
  cancelDeed,
  changeAnswers,
  complete,
  deedOf,
  draftInvoice,
  draftNote,
  draftOffer,
  dueOf,
  editInvoice,
  editOffer,
  enquire,
  fillDeed,
  finaliseDeed,
  fx,
  gatewayEvent,
  invoiceAdvance,
  issue,
  issueAndSend,
  openCheckout,
  type People,
  paper,
  readOffer,
  record,
  sendOffer,
  stampOf,
  startCare,
  startProject,
  upload,
} from "./steps.ts";
import { ago, at, BILLING_DAY, billOn, isoDay, longDay, signedIn, staff } from "./world.ts";

/** The client pays a dollar document by card on Stripe's page: the webhook's event, then the simulator's answer. */
async function payByCard(client: Client, documentId: string): Promise<void> {
  const portal = await signedIn(client.id, client.contacts.at(-1) as string);
  await portal(`/invoices/${documentId}`);
  await portal(`/invoices/${documentId}/pay`, { amountMinor: await dueOf(documentId), provider: "stripe" });
  const { id, provider_link_id } = await openCheckout(documentId);
  await gatewayEvent(await stripeEventRow(provider_link_id, id));
}

/** Client 8: exports under the LUT, two card payments and a wire, a remittance advice, and a deed waiting for its signature. */
export async function* bramholt(p: People): Story {
  const { contact } = CLIENTS.bramholt;
  yield at(17, 20, "15:40");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.bramholt.displayName,
    country: "GB",
    service: "S5",
    message:
      "We are a small iron foundry. Customers email drawings and wait three days for a price. We want them to upload a drawing and see a first estimate the same day.",
    budget: "5k-15k",
    timeline: "3-6-months",
    tools: ["xero", "excel-sheets"],
  });
  yield at(17, 24, "16:30");
  const client = await becomeClient(p, lead, CLIENTS.bramholt);

  yield at(15, 3, "14:10");
  const { proposal } = client;
  await editOffer(p.staff, proposal, {
    title: "Casting quote desk",
    lines: [
      {
        description: "Quote desk: drawing upload, weight and alloy rules, first estimate",
        rateMinor: 12_000_00,
      },
      { description: "Price book import and monthly refresh", rateMinor: 1_800_00, unit: "fixed" },
    ],
    words: {
      scope:
        "A page where your customers upload drawings, a first estimate from weight and alloy, and a queue where the pattern shop approves it.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Each enquiry needs a pattern maker to read the drawing, work out the weight and look up the alloy price. Two people do this, and a busy week means a three-day wait.\n\n- A customer uploads a drawing and gets a first estimate the same day\n- The pattern maker corrects the estimate, not the arithmetic\n- Lost quotes are recorded with a reason",
      timeline:
        "- Weeks 1 to 3: pricing rules written down with the pattern shop\n- Weeks 4 to 8: upload, estimate and approval screens\n- Weeks 9 and 10: trial with ten regular customers\n- Week 11: opened to everyone",
      team: "- Project lead\n- Developer\n- Designer for the customer screens",
      deliverables:
        "- Customer upload page for PDF and DXF drawings\n- Estimate screen with weight, alloy and finishing costs\n- Approval queue for the pattern shop\n- Import of the current price book",
      assumptions_exclusions:
        "Assumptions:\n- The foundry names one person who can settle pricing questions\n- Estimates are a guide until the pattern shop approves them\n\nNot included:\n- Reading hand-drawn sketches\n- Changes to the accounts package",
    },
  });
  yield at(15, 4, "15:00");
  await sendOffer(p.owner, proposal, [client.contacts[0] as string]);
  yield at(15, 9, "18:20");
  await (await readOffer(client, proposal)).accept(contact.name);

  yield at(15, 10, "11:45");
  const project = await startProject(p, proposal, [
    ["Pricing rules agreed", isoDay(at(14, 2, "12:00"))],
    ["Estimates ready for the trial", isoDay(at(13, 10, "12:00"))],
    ["Opened to all customers", isoDay(at(12, 12, "12:00"))],
  ]);
  const first = project.draftId as string;
  await editInvoice(p.staff, first, { words: "Casting quote desk, on acceptance" });
  await issueAndSend(p, client, first);
  yield at(15, 12, "19:05");
  await payByCard(client, first);
  yield at(15, 13, "10:20");
  await confirmCard(p, client, first, "86.5300");

  yield at(13, 11, "12:15");
  const trial = await billMilestone(
    p,
    client,
    project.milestones[1]?.id,
    "Casting quote desk, ready for the trial",
    {
      fx: fx("87.1025"),
    },
  );
  await issueAndSend(p, client, trial);
  yield at(13, 15, "17:30");
  await payByCard(client, trial);

  yield at(12, 14, "12:40");
  const opened = await billMilestone(
    p,
    client,
    project.milestones[2]?.id,
    "Casting quote desk, opened to customers",
    {
      fx: fx("87.4480"),
    },
  );
  await issueAndSend(p, client, opened);
  yield at(12, 20, "16:00");
  const wires: [number, number, string][] = [
    [2_500_00, 2_18_300_00, "SAMPLESWIFT0000801"],
    [(await dueOf(opened)) - 2_500_00, 1_43_200_00, "SAMPLESWIFT0000802"],
  ];
  for (const [amountMinor, inrReceivedMinor, reference] of wires)
    await record(p.owner, client, {
      amountMinor,
      mode: "swift",
      reference,
      on: [[opened, amountMinor]],
      over: { currency: "USD", inrReceivedMinor },
    });
  yield at(12, 22, "12:00");
  await complete(p, project);
  const deed = await deedOf(project.id);

  yield at(11, 5, "11:30");
  const cards = await rows<{ id: string }>(
    "SELECT id FROM payments WHERE client_id = ? AND provider = 'stripe' ORDER BY received_on",
    client.id,
  );
  const advice = await staff(p.owner, "/payments/advices", {
    body: {
      provider: "stripe",
      kind: "settlement_report",
      adviceRef: "SAMPLEADVICE0801",
      issuedOn: isoDay(at(11, 4, "12:00")),
      periodFrom: isoDay(at(15, 12, "12:00")),
      periodTo: isoDay(at(13, 16, "12:00")),
    },
  });
  await upload(
    p.owner,
    "PUT",
    `/payments/advices/${advice.id}/file`,
    "remittance-advice.pdf",
    await paper("Remittance advice", ["Two card settlements for export of services.", "Purpose code P0802."]),
  );
  await staff(p.owner, `/payments/advices/${advice.id}/payments`, {
    body: { paymentIds: cards.map((c) => c.id) },
  });
  yield at(11, 20, "12:10");
  await finaliseDeed(p, deed, {
    deliverables: "Casting quote desk: source code, pricing rules and the approval queue",
    location: "Repository transferred to the foundry's own account",
    deliveredDates: longDay(at(12, 14, "12:00")),
    tools: "Our drawing-weight calculator, licensed and not assigned",
    thirdParty: "Open-source libraries listed in the repository's licence file",
  });
  await addNote(
    p.staff,
    `/projects/${project.id}`,
    "Harriet will sign the deed when their solicitor is back from leave.",
  );

  yield ago(14, "14:30");
  const archive = await draftOffer(p.sales, client, {
    title: "Alloy certificate archive",
    validityDays: 30,
    service: "S9",
    lines: [
      {
        description: "Mill certificates read, named and filed against each heat number",
        rateMinor: 8_600_00,
      },
    ],
    words: {
      scope:
        "Reading, naming and filing mill certificates against heat numbers, and a search page for the sales desk.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Each heat of metal arrives with a certificate on paper. When a customer asks for one from last year, somebody searches four filing cabinets.\n\n- A scanned certificate files itself under its heat number\n- A customer's request is answered from the desk",
      timeline:
        "- Weeks 1 and 2: three hundred old certificates as a trial\n- Weeks 3 to 5: daily scans\n- Week 6: the cabinets, year by year",
      team: "- Automation lead\n- Developer",
      deliverables:
        "- Scan folder that files certificates by heat number\n- Search page with the original scan beside the values\n- List of certificates a person should check",
      assumptions_exclusions:
        "Assumptions:\n- Scans are at least 300 dpi\n\nNot included:\n- Scanning the cabinets",
    },
  });
  yield ago(13, "15:10");
  await sendOffer(p.owner, archive, client.contacts.slice(0, 1));
  yield ago(10, "18:45");
  await readOffer(client, archive);

  // A card issued in India can't be counted as an export receipt, so this payment waits for the Owner.
  yield ago(7, "12:20");
  const refresh = await draftInvoice(
    p.staff,
    client,
    "S5",
    [{ description: "Price book refresh and two new alloys", rateMinor: 2_450_00 }],
    { fields: { fx: fx("89.2160") } },
  );
  await issueAndSend(p, client, refresh);
  yield ago(4, "19:20");
  indianCard(true);
  await payByCard(client, refresh);
  indianCard(false);
}

/** Client 9: large dollars by wire, part paid and past the bank's date, and a care draft waiting for its exchange rate. */
export async function* larkspindle(p: People): Story {
  const { contact } = CLIENTS.larkspindle;
  yield at(17, 27, "20:15");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.larkspindle.displayName,
    country: "US",
    service: "S6",
    message:
      "We build picking arms for warehouses. Our field engineers keep service history in email. We need one place for units, visits and parts, with an API our robots can post to.",
    budget: "40k-plus",
    timeline: "asap",
  });
  yield at(16, 2, "19:00");
  const client = await becomeClient(p, lead, CLIENTS.larkspindle);
  const { proposal } = client;
  yield at(16, 2, "20:10");
  await editOffer(p.staff, proposal, {
    title: "Field service platform for picking arms",
    lines: [
      { description: "Service history, visits and parts for every unit", rateMinor: 112_500_00 },
      { description: "Telemetry intake API with fault alerts", rateMinor: 36_250_00, unit: "fixed" },
    ],
    schedule: [["First fleet live", "delivery", 100]],
    words: {
      scope:
        "A web app with the history of every arm, visits and parts, and an intake API your robots can post to.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "An engineer arriving at a warehouse doesn't know what the last visit changed. The same part is swapped twice, and a fault the robot already reported waits for a phone call.\n\n- One history for each arm, from build to retirement\n- A fault opens a visit with the likely part\n- Customers see their own fleet",
      timeline:
        "- Sprint 1: unit register and import\n- Sprint 2: visits and parts\n- Sprint 3: telemetry intake and alerts\n- Sprint 4: first fleet of 60 arms",
      team: "- Technical lead\n- Two developers\n- Designer\n- Tester",
      deliverables:
        "- Web app for engineers and customers\n- Intake API with a test bench\n- Import of five years of service emails\n- Runbook for the on-call engineer",
      assumptions_exclusions:
        "Assumptions:\n- Larkspindle provides a staging fleet of two arms\n- Payment is by wire in US dollars\n\nNot included:\n- Firmware changes\n- Hardware for the warehouses",
    },
  });
  await sendOffer(p.owner, proposal, client.contacts.slice(0, 1));
  yield at(16, 3, "21:30");
  await (await readOffer(client, proposal)).accept(contact.name);
  yield at(16, 4, "11:20");
  const project = await startProject(p, proposal, [["First fleet live", isoDay(at(14, 28, "12:00"))]]);

  // Billed when the first fleet went live. Its money is due to India within nine months, and the bank gave it longer, which has passed too.
  yield at(14, 28, "13:40");
  const platform = await billMilestone(
    p,
    client,
    project.milestones[0]?.id,
    "Field service platform for picking arms, first fleet",
    {
      fx: fx("88.0525"),
    },
  );
  await issueAndSend(p, client, platform);
  yield at(13, 2, "18:00");
  await complete(p, project);
  for (const [n, amountMinor, inrReceivedMinor, when] of [
    [1, 40_000_00, 35_22_400_00, at(13, 16, "16:20")],
    [2, 30_000_00, 26_51_700_00, at(12, 9, "16:20")],
    [3, 25_000_00, 22_15_900_00, at(11, 12, "16:20")],
  ] as const) {
    yield when;
    await record(p.owner, client, {
      amountMinor,
      mode: "swift",
      reference: `SAMPLESWIFT000090${n}`,
      on: [[platform, amountMinor]],
      over: { currency: "USD", chargesMinor: 35_00, inrReceivedMinor },
    });
  }
  yield at(5, 18, "15:30");
  const extension = await staff(p.owner, `/invoices/${platform}/realisation-extensions`, {
    body: { extendedTo: isoDay(ago(20, "12:00")), bankRef: "SAMPLEBANKEXT0901" },
  });
  await upload(
    p.owner,
    "PUT",
    `/invoices/${platform}/realisation-extensions/${extension.id}/letter`,
    "extension-letter.pdf",
    await paper("Extension of time to realise export proceeds", [
      "Granted on the exporter's request.",
      "Reference SAMPLEBANKEXT0901.",
    ]),
  );

  yield ago(38, "13:15");
  const alerts = await draftInvoice(
    p.staff,
    client,
    "S13",
    [
      { description: "Fault alerts grouped by cause", rateMinor: 9_800_00 },
      { description: "On-call rota screen", rateMinor: 4_200_00 },
    ],
    { fields: { fx: fx("89.0340") } },
  );
  await issueAndSend(p, client, alerts);
  yield ago(21, "17:10");
  await draftNote(p, "debit", alerts, {
    lines: [{ line: 1, taxableMinor: 650_00 }],
    reasonCode: "other",
    reasonText: "Public holidays for three more states on the rota",
  });
  // Its first bill comes as a draft by itself, and waits for the day's exchange rate.
  yield ago(10, "18:30");
  await startCare(p, client, {
    tier: "dev_subscription",
    priceMinor: 4_500_00,
    includedMinutes: 2_400,
    overageRateMinor: 95_00,
    startDate: isoDay(billOn(0, "12:00")),
    billingDay: BILLING_DAY,
  });
  yield ago(6, "18:00");
  const second = await draftOffer(p.sales, client, {
    title: "Customer portal for fleet owners",
    service: "S5",
    lines: [{ description: "Fleet view, visit requests and monthly uptime report", rateMinor: 38_000_00 }],
    words: {
      scope:
        "A portal where each fleet owner sees its own arms, asks for visits and takes its monthly report.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Warehouse owners ask for uptime figures every quarter and get a spreadsheet made by hand.\n\n- Each owner sees uptime for its own arms\n- A visit is requested from the same page",
      timeline:
        "- Sprint 1: fleet view\n- Sprint 2: visit requests\n- Sprint 3: monthly report and two pilot owners",
      team: "- Technical lead\n- Developer\n- Designer",
      deliverables:
        "- Portal for fleet owners\n- Uptime report as a PDF each month\n- Guide for account managers",
      assumptions_exclusions:
        "Assumptions:\n- Uptime is measured the way the service contract says\n\nNot included:\n- Billing of fleet owners",
    },
  });
  yield ago(5, "19:10");
  await sendOffer(p.owner, second, client.contacts.slice(0, 1));
  yield ago(4, "13:30");
  const spares = await draftInvoice(
    p.staff,
    client,
    "S13",
    [{ description: "Spare parts forecast for the winter peak", rateMinor: 12_400_00 }],
    { fields: { fx: fx("89.3015") } },
  );
  await issueAndSend(p, client, spares);
}

/** Client 10: a proforma turned into its export invoice, another one withdrawn, a deed cancelled and drafted again, and a PayPal payment that failed. */
export async function* osterwyn(p: People): Story {
  const { contact } = CLIENTS.osterwyn;
  yield at(11, 3, "09:20");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.osterwyn.displayName,
    country: "AU",
    service: "S9",
    message:
      "Eleven workboats, each with a paper logbook. Our insurer wants engine hours and incidents every month. Photos of the pages are fine as a starting point.",
    budget: "5k-15k",
    timeline: "1-3-months",
  });
  yield at(11, 8, "10:40");
  const client = await becomeClient(p, lead, CLIENTS.osterwyn);
  const { proposal } = client;
  yield at(10, 12, "12:10");
  await editOffer(p.staff, proposal, {
    title: "Logbook reader for eleven workboats",
    lines: [{ description: "Logbook photos read into engine hours and incidents", rateMinor: 8_900_00 }],
    schedule: [["On acceptance", "on_accept", 100]],
    words: {
      scope:
        "Reading photographed logbook pages into engine hours and incidents, a checking screen, and the insurer's monthly form.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "Each skipper fills a paper logbook. At month end someone types eleven of them into a form for the insurer, and the handwriting wins some of the time.\n\n- A photo of the page becomes a row of figures\n- Anything hard to read goes to a person\n- The insurer's form fills itself",
      timeline:
        "- Week 1: forty old pages as a trial\n- Weeks 2 and 3: reading and checking screens\n- Week 4: first month for the insurer",
      team: "- Automation lead\n- Developer",
      deliverables:
        "- Phone page for the skipper's photo\n- Checking screen with the page beside the figures\n- Monthly insurer form as a PDF",
      assumptions_exclusions:
        "Assumptions:\n- Pages are photographed flat and in daylight\n- A person checks every incident entry\n\nNot included:\n- Live engine data",
    },
  });
  yield at(10, 13, "10:30");
  await sendOffer(p.owner, proposal, client.contacts);
  yield at(10, 16, "08:50");
  await (await readOffer(client, proposal)).accept(contact.name);
  yield at(10, 17, "11:15");
  const project = await startProject(p, proposal, []);
  const proforma = project.draftId as string;
  await editInvoice(p.staff, proforma, { words: "Logbook reader for eleven workboats" });
  await issueAndSend(p, client, proforma);
  yield at(10, 24, "14:40");
  await invoiceAdvance(p, proforma, { reference: "SAMPLESWIFT0001001", mode: "swift", fx: fx("87.9050") });
  yield at(9, 18, "16:30");
  await complete(p, project);
  yield at(8, 3, "12:20");
  await cancelDeed(
    p,
    await deedOf(project.id),
    "The insurer's form was listed as ours to assign; it is theirs",
  );
  yield at(8, 5, "11:40");
  await staff(p.owner, `/projects/${project.id}/deed/recheck`, { body: {} });
  await fillDeed(p, await deedOf(project.id), {
    deliverables: "Logbook reader: source code and checking screens, without the insurer's form",
    location: "Repository access given to the fleet office",
    deliveredDates: longDay(at(9, 18, "12:00")),
    tools: "None",
    thirdParty: "",
  });

  yield at(6, 14, "12:30");
  const winter = await draftInvoice(
    p.staff,
    client,
    "S9",
    [{ description: "Winter haul-out checklist for each boat", rateMinor: 3_200_00 }],
    { kind: "proforma" },
  );
  await issueAndSend(p, client, winter);
  yield at(6, 16, "08:10");
  await (await signedIn(client.id, client.contacts[0] as string))(`/invoices/${winter}`);
  yield at(6, 21, "13:20");
  await staff(p.owner, `/invoices/${winter}/withdraw`, {
    body: {
      expectedUpdatedAt: await stampOf(winter),
      reason: "Haul-out moved to next year; they will ask again",
    },
  });

  yield ago(12, "12:45");
  const incidents = await draftInvoice(
    p.staff,
    client,
    "S9",
    [{ description: "Incident photos attached to the insurer's form", rateMinor: 2_750_00 }],
    { fields: { fx: fx("89.1480") } },
  );
  await issueAndSend(p, client, incidents);
  yield ago(8, "09:35");
  await payPalDeclines(client, incidents);
}

/** Client 11: exports with IGST paid, a credit note with its refund by wire and the bank's reduction, and an invoice part credited. */
export async function* zahrivane(p: People): Story {
  const { contact } = CLIENTS.zahrivane;
  yield at(9, 6, "15:10");
  const lead = await enquire({
    ...contact,
    company: CLIENTS.zahrivane.displayName,
    country: "AE",
    service: "S14",
    message:
      "We buy spices in four countries and sell in two. Stock is in one system and sales in another, and the gap between them is found at year end. Please connect them.",
    budget: "15k-40k",
    timeline: "1-3-months",
    tools: ["zoho", "quickbooks"],
  });
  yield at(9, 10, "14:25");
  const client = await becomeClient(p, lead, CLIENTS.zahrivane);
  const { proposal } = client;
  yield at(8, 6, "12:00");
  await editOffer(p.staff, proposal, {
    title: "Stock and sales link for the spice desk",
    lines: [
      { description: "Two-way link for stock, sales and returns", rateMinor: 14_500_00, unit: "connector" },
    ],
    schedule: [["On acceptance", "on_accept", 100]],
    exportMode: "igst_paid",
    words: {
      scope:
        "A two-way link between your stock and sales systems for sales, returns and transfers, with a daily list of mismatches.\n\nThe price covers what is written here. If you want something new, we quote it before doing it, and you decide.",
      problem_goals:
        "A sale leaves the sales system at once and the stock system at the end of the week. In between, the same sacks are sold twice.\n\n- A sale takes its stock within five minutes\n- A mismatch is listed the same day, with both figures",
      timeline:
        "- Week 1: item codes matched\n- Weeks 2 to 4: link built and run beside the old way\n- Week 5: old way stopped",
      team: "- Integration lead\n- Developer",
      deliverables:
        "- Link for sales, returns and transfers\n- Daily list of mismatches\n- Table of matched item codes",
      assumptions_exclusions:
        "Assumptions:\n- Both systems allow access by API\n- One person in Sharjah settles item code questions\n\nNot included:\n- A stock count",
    },
  });
  yield at(8, 7, "13:20");
  await sendOffer(p.owner, proposal, client.contacts.slice(0, 1));
  yield at(8, 12, "17:45");
  await (await readOffer(client, proposal)).accept(contact.name);
  yield at(8, 13, "11:30");
  const project = await startProject(p, proposal, []);
  const proforma = project.draftId as string;
  await editInvoice(p.staff, proforma, { words: "Stock and sales link for the spice desk" });
  await issueAndSend(p, client, proforma);
  yield at(8, 19, "15:50");
  const linked = await invoiceAdvance(p, proforma, {
    reference: "SAMPLESWIFT0001101",
    mode: "swift",
    fx: fx("88.3710"),
    route: "igst",
  });

  // Transfers between warehouses were dropped: a credit note, the money back by wire, and the bank's reduction of the export value.
  yield at(6, 11, "12:15");
  const dropped = await draftNote(p, "credit", linked, {
    mode: "lines",
    lines: [{ line: 0, taxableMinor: 2_500_00 }],
    reasonCode: "service_not_delivered",
    reasonText: "Warehouse transfers left out at the client's request",
  });
  await issueAndSend(p, client, dropped);
  yield at(6, 18, "14:10");
  const wire = await one<{ id: string }>("SELECT id FROM payments WHERE client_id = ?", client.id);
  const refundId = uuidv7();
  const credited = await one<{ total_minor: number }>(
    "SELECT total_minor FROM documents WHERE id = ?",
    dropped,
  );
  await staff(p.owner, `/payments/${wire?.id}/refunds`, {
    body: {
      id: refundId,
      amountMinor: credited?.total_minor,
      from: "document",
      documentId: linked,
      creditNoteId: dropped,
      reasonCode: "credit_note",
      note: "Bank asked first, by email and then by phone",
      manual: {
        mode: "swift",
        reference: "SAMPLESWIFT0001102",
        paidOn: isoDay(Date.now()),
        paidTo: "original",
      },
      confirmExport: true,
      expectedUpdatedAt: await stampOf(linked),
    },
  });
  yield at(6, 22, "11:05");
  await staff(p.owner, `/refunds/${refundId}/inr`, { body: { inrMinor: 2_61_870_00 } });
  const reductionId = uuidv7();
  await staff(p.owner, `/invoices/${linked}/realisation-reductions`, {
    body: {
      id: reductionId,
      amountMinor: credited?.total_minor,
      approvedOn: isoDay(Date.now()),
      bankRef: "SAMPLEBANKRED1101",
      declaration: true,
    },
  });
  await upload(
    p.owner,
    "PUT",
    `/invoices/${linked}/realisation-reductions/${reductionId}/letter`,
    "reduction-letter.pdf",
    await paper("Reduction in the value of an export", [
      "Noted on the exporter's declaration.",
      "Reference SAMPLEBANKRED1101.",
    ]),
  );

  yield at(3, 12, "13:25");
  const returns = await draftInvoice(
    p.staff,
    client,
    "S14",
    [{ description: "Returns desk and damaged sack photos", rateMinor: 6_400_00 }],
    { fields: { exportMode: "igst_paid", fx: fx("88.9265") } },
  );
  await issueAndSend(p, client, returns);
  yield at(2, 9, "16:40");
  const late = await draftNote(p, "credit", returns, {
    mode: "lines",
    lines: [{ line: 0, taxableMinor: 900_00 }],
    reasonCode: "price_correction",
    reasonText: "Photo storage was quoted twice",
  });
  await issue(p, late);
  // Why the link's project is still open.
  await staff(p.staff, `/projects/${project.id}/milestones`, {
    body: {
      title: "Second warehouse on the same link",
      amountMinor: 2_400_00,
      dueDate: isoDay(ago(-25, "12:00")),
    },
  });
}

/** A card payment on a dollar proforma waits for the day's rate: the Owner confirms it by issuing the tax invoice for it. */
async function confirmCard(p: People, client: Client, proformaId: string, rate: string): Promise<void> {
  const waiting = await one<{ id: string; received_on: string; reference_norm: string }>(
    "SELECT id, received_on, reference_norm FROM payments WHERE client_id = ? AND status = 'pending_verification'",
    client.id,
  );
  if (!waiting) throw new Error(`no card payment waits for ${proformaId}`);
  await invoiceAdvance(p, proformaId, {
    paymentId: waiting.id,
    receivedOn: waiting.received_on,
    reference: waiting.reference_norm,
    fx: { ...fx(rate), date: waiting.received_on },
  });
}

// The simulators of Stripe and PayPal, answering two things as the real ones would: a card from India, and a payment the payer's bank refused.
let fromIndia = false;
const indianCard = (yes: boolean): void => {
  fromIndia = yes;
};
let declined = false;
changeAnswers((url, body) => {
  if (fromIndia && url.hostname === "api.stripe.com" && body.payment_intent?.latest_charge)
    body.payment_intent.latest_charge.payment_method_details.card.country = "IN";
  const [capture] = declined ? (body.purchase_units?.[0]?.payments?.captures ?? []) : [];
  if (capture) capture.status = "DECLINED";
});

/** The client chooses PayPal, approves, and comes back; PayPal then can't take the money. */
async function payPalDeclines(client: Client, documentId: string): Promise<void> {
  const portal = await signedIn(client.id, client.contacts.at(-1) as string);
  await portal(`/invoices/${documentId}`);
  await portal(`/invoices/${documentId}/pay`, { amountMinor: await dueOf(documentId), provider: "paypal" });
  const checkout = await openCheckout(documentId);
  declined = true;
  await portal(`/invoices/${documentId}?c=${checkout.id}`);
  declined = false;
}

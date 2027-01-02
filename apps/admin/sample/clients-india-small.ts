// The stories of clients 4 to 7 and 12, in India (docs/runs/p0c-sample-data.md §5): an individual, a shop, a care plan, offers only, and one new this month.
// Each yields the time of its next step and runs on when the clock is there. Every business, person and figure is invented.
import { uuidv7 } from "@techaust/core/ids";
import { one } from "../worker/test-helpers.ts";
import { DAY_MS, type Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  addClient,
  becomeClient,
  careDraft,
  decide,
  draftInvoice,
  draftNote,
  draftOffer,
  dueOf,
  editInvoice,
  editOffer,
  enquire,
  issueAndSend,
  linkRanOut,
  logTime,
  type People,
  payOnline,
  readOffer,
  record,
  refundsFail,
  sayPaid,
  sendOffer,
  stampOf,
} from "./steps.ts";
import { ago, at, BILLING_DAY, billOn, isoDay, staff } from "./world.ts";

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

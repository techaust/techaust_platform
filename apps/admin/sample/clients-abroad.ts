// The stories of the clients abroad, in dollars (docs/runs/p0c-sample-data.md §5). Every business, person, figure and exchange rate is invented.
import { one } from "../worker/test-helpers.ts";
import { stripeEventRow } from "../worker/test-stripe.ts";
import type { Story } from "./clock.ts";
import { CLIENTS } from "./plan.ts";
import {
  becomeClient,
  billMilestone,
  type Client,
  dueOf,
  editInvoice,
  editOffer,
  enquire,
  fx,
  gatewayEvent,
  invoiceAdvance,
  issueAndSend,
  openCheckout,
  type People,
  readOffer,
  record,
  sendOffer,
  startProject,
} from "./steps.ts";
import { at, isoDay, signedIn, staff } from "./world.ts";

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
  const amountMinor = await dueOf(opened);
  await record(p.owner, client, {
    amountMinor,
    mode: "swift",
    reference: "SAMPLESWIFT0000801",
    on: [[opened, amountMinor]],
    over: { currency: "USD", inrReceivedMinor: 3_61_500_00 },
  });
  yield at(12, 22, "12:00");
  await staff(p.staff, `/projects/${project.id}/status`, { body: { to: "completed" } });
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

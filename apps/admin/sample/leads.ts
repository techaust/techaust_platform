// What happens to the enquiries of people who are not the twelve clients, or came back for more (plan.ts `ENQUIRIES`; docs/runs/p0c-sample-data.md §5).
import { DAY_MS, type Story } from "./clock.ts";
import { ENQUIRIES, type EnquiryRow, enquirerEmail } from "./plan.ts";
import { contactUs, enquire, type People } from "./steps.ts";
import { ago, staff } from "./world.ts";

const NEXT = [
  "Call to agree a date for the first meeting",
  "Send two questions about the current sheet",
  "Ask for three sample files",
  "Check the budget with their partner",
];

/** One enquiry, from the form to where it stands today. */
async function* enquiry(
  p: People,
  [days, stage, from, name, company, country, service, budget, timeline, message]: EnquiryRow,
  n: number,
): Story {
  const first = ago(
    days,
    `${String(10 + (n % 9)).padStart(2, "0")}:${String((n * 17) % 60).padStart(2, "0")}`,
  );
  const person = { name, email: enquirerEmail(name, company), country, ...(company ? { company } : {}) };
  yield first;
  const id =
    from === "web"
      ? await enquire({ ...person, service, budget, timeline, message })
      : from === "contact"
        ? await contactUs({ ...person, message })
        : ((
            await staff(p.sales, "/leads", {
              body: {
                ...person,
                serviceCode: service,
                message,
                ownerId: p.sales.id,
                currency: country === "IN" ? "INR" : "USD",
                budgetBand: budget,
                timeline,
              },
            })
          ).id as string);
  if (stage === "new") return;
  yield first + DAY_MS + 3_600_000;
  const member = n % 3 === 0 ? p.staff : p.sales;
  if (from !== "phone") {
    const { lead } = await staff(p.sales, `/leads/${id}`);
    await staff(p.sales, `/leads/${id}`, {
      method: "PATCH",
      body: {
        expectedUpdatedAt: lead.updatedAt,
        // some are still nobody's
        ...(n % 4 === 1 ? {} : { ownerId: member.id }),
        ...(stage === "qualified"
          ? { nextActionAt: ago((n % 7) - 4, "11:00"), nextActionNote: NEXT[n % NEXT.length] }
          : {}),
      },
    });
  }
  const move = (to: string, lostReason?: string) =>
    staff(member, `/leads/${id}/stage`, { body: { stage: to, ...(lostReason ? { lostReason } : {}) } });
  await move("qualified");
  if (stage === "qualified") return;
  yield Math.min(first + 9 * DAY_MS, ago(2, "16:00"));
  const [outcome, reason] = stage.split(":") as [string, string | undefined];
  await move(outcome === "lost" ? "lost" : "proposal_sent", reason);
  if (outcome !== "won") return;
  yield first + 15 * DAY_MS;
  await move("won");
}
export const enquiries = (p: People): Story[] => ENQUIRIES.map((row, n) => enquiry(p, row, n));

// The enquiries of people who are not the twelve clients, or came back for more (docs/runs/p0c-sample-data.md §5). With the nine in the client stories they are 60.
// Everyone here is invented; each message is the visitor's own words.
import { DAY_MS, type Story } from "./clock.ts";
import { contactUs, enquire, type People } from "./steps.ts";
import { ago, staff } from "./world.ts";

type Row = [
  days: number,
  stage: "new" | "qualified" | "proposal_sent" | "won" | string,
  from: "web" | "contact" | "phone",
  name: string,
  company: string,
  country: string,
  service: string,
  budget: string,
  timeline: string,
  message: string,
];

/** A `lost:<reason>` stage carries its reason. `contact` is the website's short form, `phone` one a member typed in. */
// biome-ignore format: one enquiry a line
const ROWS: Row[] = [
  [330, "lost:price", "web", "Tanmay Gorvekar", "Gorvekar Cold Storage", "IN", "S5", "1l-3l", "3-6-months", "Potato farmers book space in our cold store over the phone. We need a booking page with bags and chamber numbers."],
  [318, "lost:no_response", "web", "Isolde Marchetane", "Marchetane Interiors", "GB", "S8", "5k-15k", "exploring", "Our brochure site looks tired beside our showroom. We would like a design review first, then a rebuild."],
  [305, "won", "phone", "Ishanvi Tarkapore", "", "IN", "S15", "lt-1l", "asap", "Patients forget to pay the booking fee. Wants a payment page that works on a phone."],
  [297, "lost:timing", "web", "Devkant Sohanral", "Sohanral Seeds", "IN", "S10", "1l-3l", "1-3-months", "We print 900 seed labels a day from a sheet someone edits by hand. Wrong labels cost us a season once."],
  [284, "lost:competitor", "web", "Annika Strandholde", "Strandholde Kayaks", "CA", "S7", "15k-40k", "3-6-months", "A phone app for guided kayak trips: tides, launch points and a safety check-in when the group returns."],
  [271, "won", "phone", "Harriet Fenwolde", "Bramholt and Fenwicke", "GB", "S5", "5k-15k", "1-3-months", "Two new alloys and a yearly refresh of the price book, after the quote desk went live."],
  [259, "lost:scope_fit", "web", "Ruchika Palvender", "Palvender Coaching", "IN", "S6", "3l-7l", "asap", "I want a full learning app with live classes, tests and a parents' app in four weeks."],
  [246, "lost:price", "phone", "Omprakash Lohkariya", "Lohkariya Transport", "IN", "S14", "1l-3l", "1-3-months", "Fuel cards, toll tags and trip sheets in three places. Asked for one monthly statement per truck."],
  [233, "lost:other", "web", "Celestin Aubrevoie", "Aubrevoie Wines", "FR", "S9", "5k-15k", "1-3-months", "Delivery notes from forty growers arrive as photos. We retype vintages and lot numbers every evening."],
  [220, "lost:no_response", "contact", "Meenal Tribhovan", "", "IN", "", "", "", "Do you also take over a half-finished website? The earlier developer has stopped answering my calls."],
  [208, "won", "web", "মৌসুমী পালধিয়া", "নদীরপাড় মিষ্টান্ন", "IN", "S15", "lt-1l", "asap", "Puja season is our biggest month. I want people to order sweet boxes online and pay before pickup."],
  [196, "lost:scope_fit", "web", "Gregor Halvenstad", "Halvenstad Timber", "NO", "S13", "15k-40k", "exploring", "Can your software look at a photo of a log and grade it? Our graders retire in two years."],
  [183, "lost:timing", "phone", "Shalini Keshavpure", "Keshavpure Opticals", "IN", "S11", "lt-1l", "1-3-months", "Eye test reminders by phone message for four shops. Will decide after the financial year closes."],
  [171, "proposal_sent", "web", "Rafaela Quintanore", "Quintanore Ceramics", "PT", "S5", "15k-40k", "3-6-months", "Hotels order plates from us with small changes each time. We need a configurator that shows the plate and the price."],
  [158, "lost:competitor", "phone", "Jignesh Vadhavria", "Vadhavria Textiles", "IN", "S9", "3l-7l", "1-3-months", "Two hundred purchase orders a week by email, each in its own format, all typed into our accounts package."],
  [144, "won", "phone", "Vinay Hosmerra", "Quenlora Logistics", "IN", "S16", "1l-3l", "asap", "The dispatch desk software has no one looking after it. Wants a monthly plan with a named person."],
  [131, "proposal_sent", "web", "Siobhan Carrowmoyle", "Carrowmoyle Stables", "IE", "S10", "2k-5k", "1-3-months", "Livery bills take me two days a month. Feed, farrier and vet costs sit in three notebooks."],
  [120, "lost:price", "phone", "Parminder Dhalivaan", "Dhalivaan Agro Spares", "IN", "S5", "3l-7l", "asap", "Tractor parts catalogue, eleven thousand items, dealers should see their own price."],
  [108, "proposal_sent", "phone", "Lakshmi Vennamudi", "Vennamudi Coir Exports", "IN", "S14", "3l-7l", "1-3-months", "Shipping documents are typed four times from the same order. Met at the coir exporters' meeting."],
  [97, "lost:no_response", "web", "Trent Wollandry", "Wollandry Plumbing Supplies", "AU", "S12", "5k-15k", "exploring", "Our counter staff ask the same five old hands which fitting goes with which pipe. Could they ask a screen?"],
  [88, "qualified", "web", "Farzana Choudhurel", "Choudhurel Diagnostics", "IN", "S9", "3l-7l", "1-3-months", "Lab reports come out of three machines on paper. We scan and email them one at a time until midnight."],
  [79, "proposal_sent", "web", "Emeka Obadinru", "Obadinru Solar", "NG", "S6", "15k-40k", "3-6-months", "We rent solar kits to shops and collect weekly. We need to see who paid, and to switch a kit off politely."],
  [71, "lost:other", "phone", "Girija Nambirose", "Nambirose Classical Dance School", "IN", "S8", "lt-1l", "exploring", "Asked for help choosing between two website designs she already has. No project in it for now."],
  [64, "qualified", "web", "Wendeline Achterburg", "Achterburg Bikes", "NL", "S7", "40k-plus", "3-6-months", "Cargo bike subscriptions. Members should book a service, swap a battery and report a theft from their phone."],
  [58, "proposal_sent", "web", "Sudarshan Mukkadekar", "Mukkadekar Pumps", "IN", "S13", "3l-7l", "1-3-months", "Our service app has five years of repair notes. Can it suggest the likely fault when a technician opens a job?"],
  [52, "qualified", "phone", "Pratibha Solankure", "Solankure School Uniforms", "IN", "S5", "1l-3l", "1-3-months", "Parents of 22 schools order by size chart on paper. Wants orders by school and class before April."],
  [47, "qualified", "web", "Leopold Ferensdal", "Ferensdal Pianos", "AT", "S12", "5k-15k", "exploring", "Sixty years of workshop notes on old pianos. The next generation should be able to ask them questions."],
  [43, "proposal_sent", "web", "Zubin Daruwalesh", "Daruwalesh Bakeries", "IN", "S10", "1l-3l", "asap", "Nine shops send tomorrow's order by nine at night. Two always forget and the ovens wait for them."],
  [39, "qualified", "contact", "Hannah Prestwicken", "Prestwicken Archives", "GB", "", "", "", "We hold parish records and get forty copy requests a month. Is that the sort of thing you automate?"],
  [36, "proposal_sent", "phone", "Balwinder Khoslaan", "Khoslaan Cold Chain", "IN", "S14", "7l-15l", "1-3-months", "Temperature loggers in 60 vans, each with its own website. Wants one alarm list for the night desk."],
  [34, "qualified", "web", "Mireille Fontagnard", "Fontagnard Cheese", "CH", "S9", "5k-15k", "1-3-months", "Milk quality slips come with every collection. We need the figures, and the slip itself, for the inspector."],
  [33, "lost:timing", "web", "Aarav Phulkarani", "Phulkarani Weddings", "IN", "S6", "3l-7l", "asap", "A wedding guest app for forty families a season, ready before the December dates."],
  [32, "qualified", "phone", "Chitra Ponnambalur", "Ponnambalur Granites", "IN", "S5", "3l-7l", "3-6-months", "Slab photos go to buyers by message and the same slab is promised twice. Wants a live slab list."],
  [31, "qualified", "web", "Dorothea Klinkenfuss", "Klinkenfuss Clocks", "DE", "S8", "2k-5k", "exploring", "Our repair form has thirty questions and people give up at the tenth. Please make it kinder."],
  [42, "qualified", "web", "Nitin Barmanwal", "Barmanwal Plywood", "IN", "S14", "1l-3l", "asap", "Cash memo book, credit register and stock book to be joined before the new year."],
  [41, "qualified", "web", "Rosalind Thackerfield", "Thackerfield Nurseries", "GB", "S10", "2k-5k", "1-3-months", "We print 300 plant labels every Friday from an order sheet. The Latin names go wrong."],
  [40, "qualified", "phone", "Sekhar Mallapudi", "Mallapudi Prawn Farms", "IN", "S13", "3l-7l", "3-6-months", "Pond readings twice a day in a notebook. Wants a warning when oxygen is heading the wrong way."],
  [38, "qualified", "web", "Yasmin Al Harouni", "Harouni Perfumes", "OM", "S5", "15k-40k", "1-3-months", "Distributors in six countries order by email. They should see stock, minimums and the next shipping date."],
  [22, "qualified", "web", "Gaurang Trivedhan", "Trivedhan Kitchens", "IN", "S8", "lt-1l", "1-3-months", "A page where a customer picks a modular kitchen's colours and sees them on a real photo."],
  [19, "new", "web", "Farzana Choudhurel", "Choudhurel Diagnostics", "IN", "S9", "3l-7l", "asap", "Writing again: a fourth machine arrives in February and its reports are in yet another layout."],
  [17, "new", "web", "Bjarke Solvendal", "Solvendal Ferries", "DK", "S5", "15k-40k", "3-6-months", "Freight customers on our small ferries book deck space by phone. We need metres, weight and a cut-off time."],
  [15, "new", "contact", "Urmila Ghatpandel", "Ghatpandel Spices", "IN", "", "", "", "Can you help us answer a data protection questionnaire from a large buyer? We have ten days."],
  [13, "new", "web", "Santhosh Kurivilakkal", "Kurivilakkal Houseboats", "IN", "S15", "1l-3l", "asap", "Guests pay an advance by bank transfer and send a screenshot. I match forty screenshots a week."],
  [11, "new", "web", "Genevieve Oakhollow", "Oakhollow Montessori", "US", "S12", "2k-5k", "exploring", "Teachers ask about allergies and pick-up rules all day. The answers are in a binder nobody can find."],
  [9, "new", "phone", "Ramesh Bhandarkolu", "Bhandarkolu Fisheries", "IN", "S10", "1l-3l", "1-3-months", "Auction slips at the harbour, then the same figures for the bank. Son will call back on Monday."],
  [8, "new", "web", "Bjarke Solvendal", "Solvendal Ferries", "DK", "S5", "15k-40k", "1-3-months", "A correction to my note: the cut-off is two hours, not four, and we would like to start in March."],
  [7, "new", "web", "Priyamvada Joshirao", "Joshirao Eye Bank", "IN", "S5", "1l-3l", "3-6-months", "We keep donor pledges in registers from four cities. We need one list, with who may see it kept strict."],
  [5, "new", "web", "Callum Strathbogle", "Strathbogle Smokehouse", "GB", "S10", "2k-5k", "asap", "Every parcel needs a smokehouse batch number on the label and in our records. Today we write it twice."],
  [4, "new", "phone", "Sneha Ambekarne", "Ambekarne Ceramics", "IN", "S8", "lt-1l", "1-3-months", "Saw the quote page but preferred to talk. Needs a small catalogue for an exhibition in February."],
  [3, "new", "web", "Genevieve Oakhollow", "Oakhollow Montessori", "US", "S12", "5k-15k", "1-3-months", "I asked about the binder last week. Our second school would like to join, so the budget has gone up."],
  [2, "new", "web", "Iqbal Rezwanpur", "Rezwanpur Jute Works", "IN", "S9", "3l-7l", "1-3-months", "Bale weights are called out and written on a slate. We lose about one bale in every lorry load."],
];
export const ENQUIRIES = ROWS.length;

const emailOf = (name: string, company: string) =>
  /^[\x20-\x7e]+$/.test(name)
    ? `${name.toLowerCase().replaceAll(" ", ".")}@example.test`
    : company && "mousumi.paldhiya@example.test";

const NEXT = [
  "Call to agree a date for the first meeting",
  "Send two questions about the current sheet",
  "Ask for three sample files",
  "Check the budget with their partner",
];

/** One enquiry, from the form to where it stands today. */
async function* enquiry(
  p: People,
  [days, stage, from, name, company, country, service, budget, timeline, message]: Row,
  n: number,
): Story {
  const first = ago(
    days,
    `${String(10 + (n % 9)).padStart(2, "0")}:${String((n * 17) % 60).padStart(2, "0")}`,
  );
  const person = { name, email: emailOf(name, company), country, ...(company ? { company } : {}) };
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
export const enquiries = (p: People): Story[] => ROWS.map((row, n) => enquiry(p, row, n));

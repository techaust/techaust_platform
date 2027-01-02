// The invented business of `pnpm sample:data` (docs/runs/p0c-sample-data.md §5 and §6): who is in it, and the counts a run is checked against. Pure data: every
// name, number and address here is made up. The repository is public, so identities follow §6: a PAN that is never issued (`TESX?0000?`), `example.test`
// addresses, `+91 00000 000NN`, the numbers other countries keep for fiction, and "SAMPLE BANK". The stories are in clients-*.ts and office.ts.

export const COMPANY = {
  legalName: "Sample Proprietor",
  gstin: "19TESXT0000T1ZT",
  documentsEmail: "accounts@example.test",
  documentsPhone: "+91 00000 00001",
};

export const BANK_INR = {
  accountName: "TecHaust Technologies",
  accountNo: "SAMPLE0000000001",
  ifsc: "SAMP0000001",
  bankName: "SAMPLE BANK",
  branch: "Balurghat Sample Road",
};
export const BANK_USD = {
  accountName: "TecHaust Technologies",
  accountNo: "SAMPLE0000000002",
  swift: "SAMPINBBXXX",
  bankName: "SAMPLE BANK",
  branch: "Kolkata Sample Road",
  bankAddress: "1 Strand Sample Road, Kolkata 700001",
  purposeCode: "P0802",
};
/** One LUT a financial year; `0000` stands where the month and year of a real reference are. */
export const lutArn = (fy: string) => `AD190000${fy}001`;

export const STAFF = {
  owner: { name: "Nayan Ostrevar", email: "nayan.ostrevar@example.test" },
  staff: { name: "Meera Talviken", email: "meera.talviken@example.test" },
  accountant: { name: "Farhan Quindale", email: "farhan.quindale@example.test" },
  sales: { name: "Leena Morvick", email: "leena.morvick@example.test" },
} as const;

type Person = { name: string; email: string; title: string; phone?: string };
export type ClientPlan = {
  legalName: string;
  displayName: string;
  type: "business" | "individual";
  country: string;
  gstStatus: "registered" | "unregistered" | "overseas";
  gstin?: string;
  stateCode?: string;
  currency: "INR" | "USD";
  billingAddress: Record<string, string>;
  contact: Person;
  accounts?: Person;
};
export type Enquiry = {
  name: string;
  email: string;
  phone?: string;
  company?: string;
  country: string;
  service: string;
  message: string;
  budget: string;
  timeline: string;
  tools?: string[];
};
export type OfferPlan = {
  type?: "proposal" | "estimate";
  title: string;
  service: string;
  /** A named line of the catalogue entry (a care tier). */
  defaultLine?: string;
  lines?: {
    description: string;
    detail?: string;
    qty?: number;
    unit?: string;
    rateMinor: number;
    discount?: { kind: "percent" | "fixed"; value: number };
  }[];
  /** The sections a person writes; the rest come from the template and the catalogue. */
  words?: {
    problem_goals?: string;
    scope?: string;
    timeline?: string;
    team?: string;
    deliverables?: string;
    assumptions_exclusions?: string;
  };
  schedule?: [label: string, trigger: string, percent: number, detail?: string][];
  validityDays?: number;
  /** An export with IGST paid, instead of under the LUT. */
  exportMode?: "igst_paid";
};

const INDIA = { country: "IN", currency: "INR", type: "business" } as const;
const ABROAD = { currency: "USD", type: "business", gstStatus: "overseas" } as const;
const mail = (who: string) => `${who}@example.test`;
const phone = (n: number) => `+91 00000 000${n}`;

/** In the order they become clients: C0001 to C0012. */
export const CLIENTS = {
  kolmira: {
    ...INDIA,
    legalName: "Kolmira Handlooms Private Limited",
    displayName: "Kolmira Handlooms",
    gstStatus: "registered",
    gstin: "19TESXK0000A1Z5",
    stateCode: "19",
    billingAddress: {
      line1: "14 Weavers Sample Road",
      city: "Shantipur",
      state: "West Bengal",
      stateCode: "19",
      postalCode: "741404",
      country: "IN",
    },
    contact: {
      name: "Anindita Barovelle",
      email: mail("anindita.barovelle"),
      title: "Director",
      phone: phone(11),
    },
    accounts: {
      name: "Subhankar Tironde",
      email: mail("subhankar.tironde"),
      title: "Accounts manager",
      phone: phone(12),
    },
  },
  vastrelle: {
    ...INDIA,
    legalName: "Vastrelle Home Furnishings LLP",
    displayName: "Vastrelle Home Furnishings",
    gstStatus: "registered",
    gstin: "08TESXV0000B1ZV",
    stateCode: "08",
    billingAddress: {
      line1: "Plot 6, Block Print Sample Road",
      city: "Jodhpur",
      state: "Rajasthan",
      stateCode: "08",
      postalCode: "342003",
      country: "IN",
    },
    contact: {
      name: "Hemlata Rajvanor",
      email: mail("hemlata.rajvanor"),
      title: "Partner",
      phone: phone(21),
    },
    accounts: {
      name: "Kishan Bhorelli",
      email: mail("kishan.bhorelli"),
      title: "Finance manager",
      phone: phone(22),
    },
  },
  ornavella: {
    ...INDIA,
    legalName: "Shri Jagdambika Ornavella Precision Engineering and Allied Fabrication Works Private Limited",
    displayName:
      "Shri Jagdambika Ornavella Precision Engineering and Allied Fabrication Works Private Limited",
    gstStatus: "registered",
    gstin: "27TESXJ0000C1Z5",
    stateCode: "27",
    billingAddress: {
      line1: "Gat No. 118, Machine Shop Sample Road",
      line2: "Industrial Area, Phase II, behind the weighbridge",
      city: "Pune",
      state: "Maharashtra",
      stateCode: "27",
      postalCode: "411026",
      country: "IN",
    },
    contact: {
      name: "Bhalchandra Wadrekkar",
      email: mail("bhalchandra.wadrekkar"),
      title: "Head of operations and plant engineering",
      phone: phone(31),
    },
    accounts: {
      name: "Sunita Kolvarane",
      email: mail("sunita.kolvarane"),
      title: "Accounts payable",
      phone: phone(32),
    },
  },
  tarkapore: {
    ...INDIA,
    type: "individual",
    legalName: "Dr Ishanvi Tarkapore",
    displayName: "Dr Ishanvi Tarkapore",
    gstStatus: "unregistered",
    stateCode: "19",
    billingAddress: {
      line1: "Flat 3B, 52 Lake Sample Road",
      city: "Kolkata",
      state: "West Bengal",
      stateCode: "19",
      postalCode: "700029",
      country: "IN",
    },
    contact: {
      name: "Ishanvi Tarkapore",
      email: mail("ishanvi.tarkapore"),
      title: "Dentist",
      phone: phone(41),
    },
  },
  nodirpaar: {
    ...INDIA,
    legalName: "Nodirpaar Sweets and Catering",
    displayName: "নদীরপাড় মিষ্টান্ন",
    gstStatus: "unregistered",
    stateCode: "19",
    billingAddress: {
      line1: "8 Ghat Sample Road",
      city: "Krishnanagar",
      state: "West Bengal",
      stateCode: "19",
      postalCode: "741101",
      country: "IN",
    },
    contact: { name: "মৌসুমী পালধিয়া", email: mail("mousumi.paldhiya"), title: "Owner", phone: phone(51) },
  },
  quenlora: {
    ...INDIA,
    legalName: "Quenlora Logistics Private Limited",
    displayName: "Quenlora Logistics",
    gstStatus: "registered",
    gstin: "29TESXQ0000D1ZS",
    stateCode: "29",
    billingAddress: {
      line1: "Warehouse 4, Ring Sample Road",
      city: "Bengaluru",
      state: "Karnataka",
      stateCode: "29",
      postalCode: "560058",
      country: "IN",
    },
    contact: {
      name: "Vinay Hosmerra",
      email: mail("vinay.hosmerra"),
      title: "Operations head",
      phone: phone(61),
    },
    accounts: {
      name: "Deepthi Kalmadura",
      email: mail("deepthi.kalmadura"),
      title: "Accountant",
      phone: phone(62),
    },
  },
  tervanta: {
    ...INDIA,
    legalName: "Tervanta Clinics Private Limited",
    displayName: "Tervanta Clinics",
    gstStatus: "registered",
    gstin: "07TESXT0000E1ZT",
    stateCode: "07",
    billingAddress: {
      line1: "2nd Floor, 19 Clinic Sample Road",
      city: "New Delhi",
      state: "Delhi",
      stateCode: "07",
      postalCode: "110024",
      country: "IN",
    },
    contact: {
      name: "Nikhil Sabrandal",
      email: mail("nikhil.sabrandal"),
      title: "Chief executive",
      phone: phone(71),
    },
  },
  bramholt: {
    ...ABROAD,
    country: "GB",
    legalName: "Bramholt and Fenwicke Ltd",
    displayName: "Bramholt and Fenwicke",
    billingAddress: { line1: "27 Foundry Sample Road", city: "Leeds", postalCode: "LS10 1ZZ", country: "GB" },
    contact: {
      name: "Harriet Fenwolde",
      email: mail("harriet.fenwolde"),
      title: "Managing director",
      phone: "+44 1632 960181",
    },
    accounts: {
      name: "Oliver Brambeck",
      email: mail("oliver.brambeck"),
      title: "Financial controller",
      phone: "+44 1632 960182",
    },
  },
  larkspindle: {
    ...ABROAD,
    country: "US",
    legalName: "Larkspindle Robotics Inc.",
    displayName: "Larkspindle Robotics",
    billingAddress: {
      line1: "4100 Assembly Sample Road, Suite 210",
      city: "Austin",
      state: "Texas",
      postalCode: "78758",
      country: "US",
    },
    contact: {
      name: "Marcus Ellindorf",
      email: mail("marcus.ellindorf"),
      title: "VP Engineering",
      phone: "+1 512 555-0141",
    },
    accounts: {
      name: "Priscilla Vanterhoof",
      email: mail("priscilla.vanterhoof"),
      title: "Accounts payable lead",
      phone: "+1 512 555-0142",
    },
  },
  osterwyn: {
    ...ABROAD,
    country: "AU",
    legalName: "Osterwyn Maritime Pty Ltd",
    displayName: "Osterwyn Maritime",
    billingAddress: {
      line1: "Berth 3, 11 Slipway Sample Road",
      city: "Fremantle",
      state: "Western Australia",
      postalCode: "6160",
      country: "AU",
    },
    contact: { name: "Bronwyn Osterlane", email: mail("bronwyn.osterlane"), title: "Fleet manager" },
  },
  zahrivane: {
    ...ABROAD,
    country: "AE",
    legalName: "Zahrivane Trading FZE",
    displayName: "Zahrivane Trading",
    billingAddress: { line1: "Office 712, Free Zone Sample Road", city: "Sharjah", country: "AE" },
    contact: { name: "Khalid Zahrimane", email: mail("khalid.zahrimane"), title: "General manager" },
    accounts: { name: "Fatima Dersouqan", email: mail("fatima.dersouqan"), title: "Finance" },
  },
  pellucine: {
    ...INDIA,
    legalName: "Pellucine Studio",
    displayName: "Pellucine Studio",
    gstStatus: "unregistered",
    stateCode: "30",
    billingAddress: {
      line1: "5 Azulejo Sample Road",
      city: "Panaji",
      state: "Goa",
      stateCode: "30",
      postalCode: "403001",
      country: "IN",
    },
    contact: {
      name: "Pallavi Naikodern",
      email: mail("pallavi.naikodern"),
      title: "Founder",
      phone: phone(91),
    },
  },
} as const satisfies Record<string, ClientPlan>;

/** The contacts the command suggests for a portal sign-in: a full account, dollars, and a nearly empty one. */
export const PORTAL_SIGN_INS = [
  { email: CLIENTS.kolmira.contact.email, client: "C0001" },
  { email: CLIENTS.larkspindle.accounts.email, client: "C0009" },
  { email: CLIENTS.pellucine.contact.email, client: "C0012" },
];

export type EnquiryRow = [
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

/**
 * The enquiries outside the client stories: with the nine in those they are 60. Everyone is invented, and each message is the visitor's own words.
 * A `lost:<reason>` stage carries its reason. `contact` is the website's short form, `phone` one a member typed in.
 */
// biome-ignore format: one enquiry a line
export const ENQUIRIES: EnquiryRow[] = [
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
  [40, "qualified", "phone", "Sekhar Pondrivalu", "Pondrivalu Prawn Farms", "IN", "S13", "3l-7l", "3-6-months", "Pond readings twice a day in a notebook. Wants a warning when oxygen is heading the wrong way."],
  [38, "qualified", "web", "Yasmin Qaribelle", "Qaribelle Perfumes", "OM", "S5", "15k-40k", "1-3-months", "Distributors in six countries order by email. They should see stock, minimums and the next shipping date."],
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

export const enquirerEmail = (name: string, company: string) =>
  /^[\x20-\x7e]+$/.test(name)
    ? `${name.toLowerCase().replaceAll(" ", ".")}@example.test`
    : company && "mousumi.paldhiya@example.test";

/** What a run must come out with (§5): the contract the generator checks itself against. */
export const EXPECTED = {
  files: 10,
  leads: { new: 12, qualified: 14, proposal_sent: 8, won: 11, lost: 15 },
  leadSources: { web: 45, manual: 15 },
  projects: { planned: 4, active: 10, on_hold: 3, completed: 6, cancelled: 2 },
  documents: {
    proposal: { draft: 2, sent: 2, viewed: 3, accepted: 7, rejected: 1, expired: 1, revised: 2 },
    estimate: { draft: 1, sent: 1, viewed: 1, accepted: 2, rejected: 1, expired: 1, revised: 1 },
    proforma: { draft: 1, issued: 2, converted: 4, void: 1 },
    tax_invoice: {
      draft: 2,
      issued: 7,
      partially_paid: 3,
      paid: 10,
      partially_credited: 1,
      credited: 1,
      void: 1,
    },
    export_invoice: { draft: 1, issued: 4, partially_paid: 1, paid: 5, partially_credited: 1 },
    credit_note: { draft: 1, issued: 4 },
    debit_note: { draft: 1, issued: 1, partially_paid: 1, paid: 1 },
  },
  deeds: { draft: 1, final: 1, signed: 1, cancelled: 1 },
  refunds: { succeeded: 2, failed: 1 },
  notices: { recorded: 2, open: 1 },
  requests: { open: 2, closed: 3 },
  review: { open: 3, resolved: 2 },
  emails: { bounced: 1, failed: 1 },
} as const;

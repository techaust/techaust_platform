// The invented business of `pnpm sample:data` (docs/runs/p0c-sample-data.md §5 and §6). Pure data: every name, number and address here is made up. The
// repository is public, so identities follow §6: a PAN that is never issued (`TESX?0000?`), `example.test` addresses, `+91 00000 000NN`, "SAMPLE BANK".

export const COMPANY = {
  legalName: "Sample Proprietor trading as TecHaust Technologies",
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

export const STAFF = {
  owner: { name: "Nayan Ostrevar", email: "nayan.ostrevar@example.test" },
  staff: { name: "Meera Talviken", email: "meera.talviken@example.test" },
} as const;

export const KOLMIRA = {
  client: {
    legalName: "Kolmira Handlooms Private Limited",
    displayName: "Kolmira Handlooms",
    type: "business",
    country: "IN",
    gstStatus: "registered",
    gstin: "19TESXK0000A1Z5",
    stateCode: "19",
    currency: "INR",
    contact: {
      name: "Anindita Barovelle",
      email: "anindita.barovelle@example.test",
      phone: "+91 00000 00011",
      title: "Director",
      isPrimary: true,
      portalAccess: true,
      canSeeFinance: true,
    },
  },
  accounts: {
    name: "Subhankar Tironde",
    email: "subhankar.tironde@example.test",
    phone: "+91 00000 00012",
    title: "Accounts manager",
    isBilling: true,
    portalAccess: true,
    canSeeFinance: true,
  },
  billingAddress: {
    line1: "14 Weavers Sample Road",
    city: "Shantipur",
    state: "West Bengal",
    stateCode: "19",
    postalCode: "741404",
    country: "IN",
  },
  proposal: {
    title: "Dealer order portal",
    service: "S5",
    /** The sections a person writes (the rest come from the template and the catalogue). */
    written: {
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
  },
} as const;

/** The contacts the command suggests for a portal sign-in. */
export const PORTAL_SIGN_INS = [{ email: KOLMIRA.client.contact.email, client: "C0001" }];

// Demo data. Every person, company and dollar amount here is made up.

/** A reason not to take the call. Each one is a fact the lead can look up, not an opinion. */
export type DealBreaker = {
  /** Vendors that ask about the same fact share its id, so one intake answer covers them all. */
  id: string;
  /** Finishes the sentence "Don't take this call if..." */
  dontTakeIf: string;
  /** Where the lead can check it. */
  howToCheck: string;
  /** The same fact in the lead's words, for when it's why they pass. */
  passReason: string;
  /** What the lead confirms when they say yes. The vendor sees this text. */
  confirms: string;
};

/** An event a lead can wait for. */
export type Trigger = {
  id: string;
  label: string;
  /** The event has a known date, so ask for it and hold until just after it. */
  hasDate?: boolean;
};

/** What a vendor sells and what a lead can say they need. */
export const needs = {
  payroll: "payroll",
  bookkeeping: "bookkeeping",
  security: "a security report for customers",
  insurance: "business insurance",
  support: "a customer support inbox",
};
export type Need = keyof typeof needs;

export type Vendor = {
  id: string;
  name: string;
  covers: Need;
  /** What they sell, in one plain sentence. */
  oneLiner: string;
  whatYouGet: string[];
  price: string;
  callMinutes: number;
  reward: number;
  dealBreakers: DealBreaker[];
  triggers: Trigger[];
};

export type Lead = {
  id: string;
  name: string;
  company: string;
  /** All the vendor sees before a yes, so nothing in here should identify them. */
  about: string;
  /** What they told Atrios when they signed up. */
  intake: {
    /** Most urgent first. */
    needs: Need[];
    /** Deal breaker id: true if it applies to them, false if it doesn't. Missing means we don't know. */
    applies: Record<string, boolean>;
  };
  /** Shown on the demo home page only. */
  demo: { title: string; tryThis: string };
};

export type Intro = {
  id: string;
  leadId: string;
  vendorId: string;
  tastemaker: string;
  /** Why the tastemaker made this intro. */
  note: string;
  /** Set when this intro is a swap: the vendor they passed on. */
  swappedFrom?: string;
};

// Facts that more than one vendor asks about.
const notUs: DealBreaker = {
  id: "not-us",
  dontTakeIf: "Your company isn't registered in the US",
  howToCheck: "Check your certificate of incorporation",
  passReason: "We aren't registered in the US",
  confirms: "The company is registered in the US",
};
const cannotSign: DealBreaker = {
  id: "cannot-sign",
  dontTakeIf: "Nobody who can sign contracts will be on the call",
  howToCheck: "Check who's joining. Founders and officers can usually sign",
  passReason: "Nobody who can sign contracts would be on the call",
  confirms: "Someone who can sign contracts will be on the call",
};
const funding: Trigger = { id: "funding", label: "We close our next funding round" };

export const vendors: Vendor[] = [
  {
    id: "marlow",
    name: "Marlow Payroll",
    covers: "payroll",
    oneLiner: "Marlow pays your US employees and files the payroll taxes that come with them.",
    whatYouGet: [
      "Runs payroll twice a month and pays people by direct deposit",
      "Files federal and state payroll taxes for you",
      "Registers you with a new state when you hire there",
    ],
    price: "$45 a month, plus $8 per person",
    callMinutes: 30,
    reward: 200,
    dealBreakers: [
      notUs,
      {
        id: "no-employees",
        dontTakeIf: "You have no US employees and no signed offer letter",
        howToCheck: "Check your payroll. Contractors don't count",
        passReason: "We have no US employees and no signed offer letter",
        confirms: "There is at least one US employee or signed offer letter",
      },
      {
        id: "payroll-contract",
        dontTakeIf: "You're in a payroll contract you can't leave in the next 6 months",
        howToCheck: "Check the end date and notice period in your contract",
        passReason: "We're in a payroll contract we can't leave in the next 6 months",
        confirms: "No payroll contract blocks a switch in the next 6 months",
      },
      cannotSign,
    ],
    triggers: [
      { id: "renewal", label: "Our current payroll contract comes up for renewal", hasDate: true },
      { id: "first-hire", label: "Our first US employee signs an offer" },
      funding,
    ],
  },
  {
    id: "tallybird",
    name: "Tallybird Books",
    covers: "bookkeeping",
    oneLiner: "Tallybird sorts your company's spending and sends you finished books every month.",
    whatYouGet: [
      "Sorts every bank and card transaction",
      "Sends a profit and loss statement and a balance sheet by the 10th",
      "Hands your accountant what they need at tax time",
    ],
    price: "$190 a month",
    callMinutes: 30,
    reward: 150,
    dealBreakers: [
      notUs,
      {
        id: "few-transactions",
        dontTakeIf: "Your company has fewer than 25 transactions a month",
        howToCheck: "Count the lines on last month's bank and card statements",
        passReason: "We have fewer than 25 transactions a month",
        confirms: "The company has at least 25 transactions a month",
      },
      {
        id: "has-bookkeeper",
        dontTakeIf: "Someone outside the company already does your books every month",
        howToCheck: "Check whether you got finished books last month",
        passReason: "Someone outside the company already does our books every month",
        confirms: "Nobody outside the company does the books every month",
      },
      cannotSign,
    ],
    triggers: [
      { id: "tax-year", label: "Our tax year ends", hasDate: true },
      { id: "bookkeeper-leaves", label: "Our current bookkeeper stops working with us" },
      funding,
    ],
  },
  {
    id: "palisade",
    name: "Palisade Security",
    covers: "security",
    oneLiner: "Palisade gets you ready for a SOC 2 audit, the security report bigger customers often ask for.",
    whatYouGet: [
      "Lists what you need to fix before the audit",
      "Collects the evidence the auditor asks for",
      "Books an outside auditor for you",
    ],
    price: "$6,000 a year, plus the audit",
    callMinutes: 30,
    reward: 175,
    dealBreakers: [
      {
        id: "nobody-asked-soc2",
        dontTakeIf: "No customer has asked you for a SOC 2 report in writing",
        howToCheck: "Search your email and sales contracts for \"SOC 2\"",
        passReason: "No customer has asked us for a SOC 2 report in writing",
        confirms: "A customer has asked for a SOC 2 report in writing",
      },
      {
        id: "has-soc2",
        dontTakeIf: "You have a SOC 2 report from the last 12 months",
        howToCheck: "Check the date on your latest report",
        passReason: "We have a SOC 2 report from the last 12 months",
        confirms: "There is no SOC 2 report from the last 12 months",
      },
      cannotSign,
    ],
    triggers: [
      { id: "customer-asks", label: "A customer asks us for a SOC 2 report" },
      { id: "report-expires", label: "Our current SOC 2 report runs out", hasDate: true },
      funding,
    ],
  },
  {
    id: "orrin",
    name: "Orrin Insurance",
    covers: "insurance",
    oneLiner: "Orrin finds and manages the insurance your leases, customers and investors require.",
    whatYouGet: [
      "Compares quotes from several insurers",
      "Sends proof of insurance to landlords and customers",
      "Reviews your coverage once a year",
    ],
    price: "Free to you. Insurers pay Orrin a commission",
    callMinutes: 20,
    reward: 100,
    dealBreakers: [
      notUs,
      {
        id: "no-insurance-rule",
        dontTakeIf: "No lease, contract or investor requires you to have insurance",
        howToCheck: "Search your lease, customer contracts and investment documents for \"insurance\"",
        passReason: "No lease, contract or investor requires us to have insurance",
        confirms: "A lease, contract or investor requires the company to have insurance",
      },
      cannotSign,
    ],
    triggers: [
      { id: "policy-renewal", label: "Our current policy comes up for renewal", hasDate: true },
      { id: "new-lease", label: "We sign an office lease" },
      funding,
    ],
  },
  {
    id: "cedarline",
    name: "Cedarline Support",
    covers: "support",
    oneLiner: "Cedarline puts customer emails and chats in one shared inbox, so nobody answers twice.",
    whatYouGet: [
      "One inbox for email and website chat",
      "Shows who is answering each customer",
      "Reports how long customers wait for a reply",
    ],
    price: "$25 a month per person",
    callMinutes: 30,
    reward: 250,
    dealBreakers: [
      {
        id: "few-tickets",
        dontTakeIf: "You get fewer than 50 customer messages a week",
        howToCheck: "Count last week's messages in your support inbox",
        passReason: "We get fewer than 50 customer messages a week",
        confirms: "The company gets at least 50 customer messages a week",
      },
      {
        id: "support-contract",
        dontTakeIf: "You're in a support software contract you can't leave in the next 6 months",
        howToCheck: "Check the end date and notice period in your contract",
        passReason: "We're in a support software contract we can't leave in the next 6 months",
        confirms: "No support software contract blocks a switch in the next 6 months",
      },
      cannotSign,
    ],
    triggers: [
      { id: "support-renewal", label: "Our current support contract comes up for renewal", hasDate: true },
      { id: "support-hire", label: "Our first support hire starts" },
      funding,
    ],
  },
];

export const leads: Lead[] = [
  {
    id: "dana",
    name: "Dana Whitlock",
    company: "Fernlight",
    about: "Founder, 4 people",
    intake: {
      needs: ["payroll"],
      applies: { "not-us": false, "no-employees": false, "payroll-contract": false, "cannot-sign": false },
    },
    demo: {
      title: "A real fit",
      tryThis: "Say yes. Every line is true for Dana, and it all matches what they said at sign-up.",
    },
  },
  {
    id: "theo",
    name: "Theo Marsh",
    company: "Kilnworks",
    about: "Co-founder, 12 people",
    intake: {
      needs: ["support", "security", "bookkeeping"],
      applies: {
        "not-us": false,
        "cannot-sign": false,
        "few-tickets": false,
        "support-contract": false,
        "nobody-asked-soc2": false,
        "has-soc2": false,
        "few-transactions": false,
        "has-bookkeeper": false,
      },
    },
    demo: {
      title: "Passes, and gets a good swap",
      tryThis:
        "Choose Not for me, then \"We already use something we're happy with\". Or say yes: payroll isn't on Theo's list of needs, so we ask what it's for and Marlow can decline.",
    },
  },
  {
    id: "priya",
    name: "Priya Raman",
    company: "Oatfield Labs",
    about: "Founder, working alone",
    intake: {
      needs: ["payroll", "bookkeeping", "insurance"],
      // Nothing about insurance, so we don't know if that line applies.
      applies: {
        "not-us": false,
        "cannot-sign": false,
        "no-employees": true,
        "payroll-contract": false,
        "few-transactions": true,
        "has-bookkeeper": false,
      },
    },
    demo: {
      title: "Passes, and nothing fits",
      tryThis:
        "Choose Not for me, then \"We have no US employees and no signed offer letter\". Or say yes anyway: it doesn't match sign-up, so we ask what changed and Marlow can decline.",
    },
  },
  {
    id: "marcus",
    name: "Marcus Bell",
    company: "Tidewater Goods",
    about: "Head of operations, 30 people",
    intake: {
      needs: ["payroll", "insurance"],
      applies: {
        "not-us": false,
        "cannot-sign": false,
        "no-employees": false,
        "payroll-contract": true,
        "no-insurance-rule": false,
      },
    },
    demo: {
      title: "Payroll contract renews in about 14 months",
      tryThis:
        "Choose Not now, pick the renewal and enter a date 14 months from today. It's too far away to hold. Or say yes: the contract doesn't match sign-up, so we ask what changed and Marlow can decline.",
    },
  },
  {
    id: "jules",
    name: "Jules Carver",
    company: "Paperlane",
    about: "Chief of staff, 8 people",
    intake: {
      needs: [],
      applies: { "not-us": false, "no-employees": false, "payroll-contract": false, "cannot-sign": false },
    },
    demo: {
      title: "Only here for the money, and says yes anyway",
      tryThis:
        "Say yes. Every line is true, but Jules listed no needs at sign-up, so we ask what they'd use it for. Marlow sees the answer, but not who it is, and can decline.",
    },
  },
];

export const intros: Intro[] = [
  {
    id: "dana-marlow",
    leadId: "dana",
    vendorId: "marlow",
    tastemaker: "Sam Ortega",
    note: "Dana mentioned running payroll by hand. Marlow fixed that for me.",
  },
  {
    id: "theo-marlow",
    leadId: "theo",
    vendorId: "marlow",
    tastemaker: "Renee Castillo",
    note: "Theo's team has doubled this year, so I figured payroll was getting harder.",
  },
  {
    id: "priya-marlow",
    leadId: "priya",
    vendorId: "marlow",
    tastemaker: "Sam Ortega",
    note: "Priya is about to start building a team and will need payroll.",
  },
  {
    id: "marcus-marlow",
    leadId: "marcus",
    vendorId: "marlow",
    tastemaker: "Ines Duarte",
    note: "Marcus told me their payroll provider keeps getting state taxes wrong.",
  },
  {
    id: "jules-marlow",
    leadId: "jules",
    vendorId: "marlow",
    tastemaker: "Renee Castillo",
    note: "Jules handles operations at Paperlane and said they were open to a call.",
  },
];

/** Reasons to pass that aren't deal breakers. */
export const otherReasons = [
  { id: "happy", label: "We already use something we're happy with" },
  { id: "no-need", label: "This isn't a problem we have" },
];

export function getIntro(id: string) {
  const intro = intros.find((i) => i.id === id);
  const lead = leads.find((l) => l.id === intro?.leadId);
  const vendor = vendors.find((v) => v.id === intro?.vendorId);
  return intro && lead && vendor ? { intro, lead, vendor } : null;
}

/** Everything a lead can pick as the reason they're passing. */
export function passReasons(vendor: Vendor) {
  return [...vendor.dealBreakers.map((d) => ({ id: d.id, label: d.passReason })), ...otherReasons];
}

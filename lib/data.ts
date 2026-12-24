// Demo data. Every person, company and dollar amount here is made up.

/** A reason not to take the call. Each one is a fact the lead can look up, not an opinion. */
export type DealBreaker = {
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

export type Vendor = {
  id: string;
  name: string;
  /** What they sell, in one plain sentence. */
  oneLiner: string;
  whatYouGet: string[];
  price: string;
  callMinutes: number;
  reward: number;
  dealBreakers: DealBreaker[];
  triggers: Trigger[];
};

export type Lead = { id: string; name: string; company: string; about: string };

export type Intro = {
  id: string;
  leadId: string;
  vendorId: string;
  tastemaker: string;
  /** Why the tastemaker made this intro. */
  note: string;
};

export const vendors: Vendor[] = [
  {
    id: "marlow",
    name: "Marlow Payroll",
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
      {
        id: "not-us",
        dontTakeIf: "Your company isn't registered in the US",
        howToCheck: "Check your certificate of incorporation",
        passReason: "We aren't registered in the US",
        confirms: "The company is registered in the US",
      },
      {
        id: "no-employees",
        dontTakeIf: "You have no US employees and no signed offer letter",
        howToCheck: "Check your payroll. Contractors don't count",
        passReason: "We have no US employees and no signed offer letter",
        confirms: "There is at least one US employee or signed offer letter",
      },
      {
        id: "locked-in",
        dontTakeIf: "You're in a payroll contract you can't leave in the next 6 months",
        howToCheck: "Check the end date and notice period in your contract",
        passReason: "We're in a payroll contract we can't leave in the next 6 months",
        confirms: "No payroll contract blocks a switch in the next 6 months",
      },
      {
        id: "cannot-sign",
        dontTakeIf: "Nobody who can sign contracts will be on the call",
        howToCheck: "Check who's joining. Founders and officers can usually sign",
        passReason: "Nobody who can sign contracts would be on the call",
        confirms: "Someone who can sign contracts will be on the call",
      },
    ],
    triggers: [
      { id: "renewal", label: "Our current payroll contract comes up for renewal", hasDate: true },
      { id: "first-hire", label: "Our first US employee signs an offer" },
      { id: "funding", label: "We close our next funding round" },
    ],
  },
];

export const leads: Lead[] = [
  { id: "dana", name: "Dana Whitlock", company: "Fernlight", about: "Founder, 4 people" },
];

export const intros: Intro[] = [
  {
    id: "dana-marlow",
    leadId: "dana",
    vendorId: "marlow",
    tastemaker: "Sam Ortega",
    note: "Dana mentioned running payroll by hand. Marlow fixed that for me.",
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

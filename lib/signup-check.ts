// Compares a yes with what the lead said when they signed up.
// A mismatch doesn't stop the yes. The lead has to explain it, and the vendor sees both.

import { needs, type Lead, type Vendor } from "./data.ts";

export type Question = {
  id: string;
  /** What the lead told us at sign-up, in their words. */
  said: string;
  /** What they're confirming now, if it's the opposite. */
  now?: string;
  ask: string;
};

/** The id of the question for a vendor that isn't on the lead's list of needs. */
export const USE = "use";

export function questionsFor(lead: Lead, vendor: Vendor): Question[] {
  // A yes confirms every line, so any line that applied at sign-up is now a mismatch.
  const questions: Question[] = vendor.dealBreakers
    .filter((d) => lead.intake.applies[d.id] === true)
    .map((d) => ({ id: d.id, said: d.passReason, now: d.confirms, ask: "What changed?" }));

  if (!lead.intake.needs.includes(vendor.covers)) {
    questions.push({
      id: USE,
      said: lead.intake.needs.length
        ? `We need ${lead.intake.needs.map((n) => needs[n]).join(", ")}`
        : "No needs listed",
      ask: `You didn't list ${needs[vendor.covers]}. What would you use ${vendor.name} for?`,
    });
  }
  return questions;
}

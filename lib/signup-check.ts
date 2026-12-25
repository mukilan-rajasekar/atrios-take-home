// Compares a yes with what the lead said before: when they signed up, and before a hold.
// A mismatch doesn't stop the yes. The lead has to explain it, and the vendor sees both.

import { needs, type Lead, type Vendor } from "./data.ts";

/** What the lead picked for each question. The key is the deal breaker's id. */
export type Answers = Record<string, string>;

export type Question = {
  id: string;
  /** Set if it's from their answers before a hold. Otherwise it's from sign-up. */
  beforeHold?: true;
  /** What the lead told us then, in their words. */
  said: string;
  /** What they're confirming now, if it's the opposite. */
  now?: string;
  ask: string;
};

/** The id of the question for a vendor that isn't on the lead's list of needs. */
export const USE = "use";

/** Which facts rule this lead out, going by their answers. */
export function ruledOut(vendor: Vendor, answers: Answers = {}) {
  return vendor.dealBreakers.filter((d) => d.ruledOutBy.includes(answers[d.id]));
}

export function questionsFor(lead: Lead, vendor: Vendor, beforeHold?: Answers): Question[] {
  // Nothing rules out someone who can say yes, so anything that did at sign-up is now a mismatch.
  const changed = ruledOut(vendor, beforeHold);
  const questions = vendor.dealBreakers.flatMap((d): Question[] => {
    const question = { id: d.id, said: d.passReason, now: d.confirms, ask: "What changed?" };
    if (lead.intake.applies[d.id] === true) return [question];
    // Otherwise a hold would be a way to try the questions again until they pass.
    return changed.includes(d) ? [{ ...question, beforeHold: true }] : [];
  });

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

// The swap: after a pass, offer at most one better-fit vendor, or nothing.
// The whole rule is in vendorsThatFit, so this is the only place to change it.

import { getIntro, intros, vendors as allVendors, type Intro, type Lead, type Vendor } from "./data.ts";
import type { Saved } from "./rules.ts";
import type { Answers } from "./signup-check.ts";

/** Reasons that mean the lead doesn't want another product of the same kind. */
const skipSameNeed = ["happy", "no-need"];

/**
 * Every vendor that fits, best first. All of these have to be true:
 * 1. The lead listed the need it covers.
 * 2. Nothing we know rules them out. If we don't know, it isn't a fit.
 * 3. Its reward is no higher than the original.
 * 4. It isn't the vendor they passed on, or another of a kind they said they don't want.
 */
export function vendorsThatFit(
  lead: Lead,
  passedOn: Vendor,
  reasonId: string,
  vendors = allVendors,
  answers: Answers = {},
): Vendor[] {
  // A new answer can fill a gap or rule them out, but it can't clear something they told us at sign-up.
  const applies: Record<string, boolean> = { ...lead.intake.applies };
  for (const d of passedOn.dealBreakers) if (answers[d.id]) applies[d.id] ||= d.ruledOutBy.includes(answers[d.id]);
  applies[reasonId] = true;
  const urgency = (v: Vendor) => lead.intake.needs.indexOf(v.covers);

  return vendors
    .filter(
      (v) =>
        v.id !== passedOn.id &&
        urgency(v) !== -1 &&
        !(v.covers === passedOn.covers && skipSameNeed.includes(reasonId)) &&
        v.reward <= passedOn.reward &&
        v.dealBreakers.every((d) => applies[d.id] === false),
    )
    .sort((a, b) => urgency(a) - urgency(b) || a.reward - b.reward); // Same need: take the lower reward.
}

/** The vendor to offer, or null if the lead hasn't passed, already swapped, or nothing fits. */
export function findSwap(intro: Intro, lead: Lead, vendor: Vendor, saved: Saved, vendors = allVendors): Vendor | null {
  if (saved.answer?.kind !== "not_for_me") return null;
  if (intro.swappedFrom) return null; // One swap only.
  const answers = saved.answers ?? saved.beforeHold;
  return vendorsThatFit(lead, vendor, saved.answer.reasonId, vendors, answers)[0] ?? null;
}

export const swapId = (introId: string) => `${introId}-swap`;

/** Finds an intro, including one made by a swap. The swap keeps the original tastemaker. */
export function findIntro(id: string, answers: Record<string, Saved>) {
  const found = getIntro(id);
  if (found) return found;

  const original = intros.find((i) => swapId(i.id) === id);
  if (!original) return null;
  const { intro, lead, vendor } = getIntro(original.id)!;
  const swap = findSwap(intro, lead, vendor, answers[original.id] ?? {});
  return swap && { intro: { ...intro, id, vendorId: swap.id, swappedFrom: vendor.name }, lead, vendor: swap };
}

/** Every intro there is right now, including swaps. */
export function allIntros(answers: Record<string, Saved>) {
  return intros.flatMap((i) => [findIntro(i.id, answers), findIntro(swapId(i.id), answers)]).filter((i) => i !== null);
}

/** "first", "second"... for where a need is on the lead's list. */
export function rankOf(lead: Lead, vendor: Vendor) {
  return ["first", "second", "third", "fourth", "fifth"][lead.intake.needs.indexOf(vendor.covers)];
}

// The swap: after a pass, offer at most one better-fit vendor, or nothing.
// The whole rule is in checkVendors, so this is the only place to change it.

import { getIntro, intros, needs, vendors as allVendors, type Intro, type Lead, type Vendor } from "./data.ts";
import type { Saved } from "./rules.ts";

/** One vendor we looked at, and whether it fits. */
export type Check = { vendor: Vendor; fits: boolean; why: string };

/** Reasons that mean the lead doesn't want another product of the same kind. */
const skipSameNeed = ["happy", "no-need"];

/**
 * A vendor fits only if all of these are true:
 * 1. The lead listed the need it covers.
 * 2. None of its "don't take this call if" lines apply. If we don't know, it isn't a fit.
 * 3. Its reward is no higher than the original.
 * 4. It isn't the vendor they passed on, or another of a kind they said they don't want.
 *
 * Fits come first, most urgent need first, so the first one is the swap.
 */
export function checkVendors(lead: Lead, passedOn: Vendor, reasonId: string, vendors = allVendors): Check[] {
  // They just told us this line applies, so it beats what they said at intake.
  const applies = { ...lead.intake.applies, [reasonId]: true };
  const urgency = (v: Vendor) => lead.intake.needs.indexOf(v.covers);

  const check = (vendor: Vendor): Check => {
    const not = (why: string) => ({ vendor, fits: false, why });
    if (urgency(vendor) === -1) return not(`${capital(needs[vendor.covers])} isn't on your list of needs.`);
    if (vendor.covers === passedOn.covers && skipSameNeed.includes(reasonId)) {
      return not(`You just told us you don't need this kind of product.`);
    }
    if (vendor.reward > passedOn.reward) {
      return not(`Its reward is $${vendor.reward}. A swap can't pay more than your original $${passedOn.reward}.`);
    }
    const blocker = vendor.dealBreakers.find((d) => applies[d.id] === true);
    if (blocker) return not(`This line applies to you: "${blocker.dontTakeIf}."`);
    const unknown = vendor.dealBreakers.find((d) => applies[d.id] === undefined);
    if (unknown) return not(`We don't know if this line applies to you: "${unknown.dontTakeIf}."`);
    return { vendor, fits: true, why: `You need ${needs[vendor.covers]}, and none of its lines apply to you.` };
  };

  return vendors
    .filter((v) => v.id !== passedOn.id)
    .map(check)
    .sort(
      (a, b) =>
        Number(b.fits) - Number(a.fits) ||
        urgency(a.vendor) - urgency(b.vendor) ||
        a.vendor.reward - b.vendor.reward, // Same need: take the lower reward.
    );
}

/** The vendor to offer, or null if the lead hasn't passed, already swapped, or nothing fits. */
export function findSwap(intro: Intro, lead: Lead, vendor: Vendor, saved: Saved, vendors = allVendors): Vendor | null {
  if (saved.answer?.kind !== "not_for_me") return null;
  if (intro.swappedFrom) return null; // One swap only.
  const [best] = checkVendors(lead, vendor, saved.answer.reasonId, vendors);
  return best?.fits ? best.vendor : null;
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

function capital(text: string) {
  return text[0].toUpperCase() + text.slice(1);
}

// The rules for the three answers. No saving, no screens and no clock in here,
// so each rule can be tested by passing in a date.

import { passReasons, type Vendor } from "./data";

export const HOLD_MONTHS = 6;

/** What we save for one intro. Dates are ISO strings. */
export type Saved = {
  /** Set the first time the lead says "not now", and kept if they answer later. */
  hold?: { trigger: string; since: string; until: string };
  /** The final answer. */
  answer?:
    | { kind: "yes"; confirmed: string[]; at: string }
    | { kind: "not_for_me"; reason: string; at: string };
};

export type Status = "open" | "held" | "expired" | "yes" | "not_for_me";

export type Choice =
  | { kind: "yes"; confirmedIds: string[] }
  | { kind: "not_now"; triggerId: string }
  | { kind: "not_for_me"; reasonId: string };

export type Result = { ok: true; saved: Saved } | { ok: false; error: string };

export function statusOf(saved: Saved, now: Date): Status {
  if (saved.answer) return saved.answer.kind;
  if (!saved.hold) return "open";
  return now < new Date(saved.hold.until) ? "held" : "expired";
}

/** Same day of the month, or the last day if that month is shorter (Aug 31 becomes Feb 28). */
export function addMonths(date: Date, months: number): Date {
  const result = new Date(date);
  const day = result.getDate();
  result.setMonth(result.getMonth() + months);
  if (result.getDate() !== day) result.setDate(0);
  return result;
}

/** Applies the lead's choice, or explains why it isn't allowed. */
export function choose(vendor: Vendor, saved: Saved, choice: Choice, now: Date): Result {
  const status = statusOf(saved, now);
  if (status === "expired") return no("This hold has expired, so the offer is closed.");
  if (status === "yes" || status === "not_for_me") return no("You already answered this intro.");

  const at = now.toISOString();

  if (choice.kind === "yes") {
    // A yes only counts if every fact is confirmed.
    if (!vendor.dealBreakers.every((d) => choice.confirmedIds.includes(d.id))) {
      return no("Confirm every line to take the call. If one isn't true, pick another answer.");
    }
    // Save the wording itself, so the vendor always sees exactly what the lead agreed to.
    const confirmed = vendor.dealBreakers.map((d) => d.confirms);
    return { ok: true, saved: { ...saved, answer: { kind: "yes", confirmed, at } } };
  }

  if (choice.kind === "not_now") {
    // One hold per intro. Otherwise a lead could renew it forever.
    if (saved.hold) return no("You can only hold an intro once.");
    const trigger = vendor.triggers.find((t) => t.id === choice.triggerId);
    if (!trigger) return no("Pick what you're waiting for.");
    const until = addMonths(now, HOLD_MONTHS).toISOString();
    return { ok: true, saved: { hold: { trigger: trigger.label, since: at, until } } };
  }

  const reason = passReasons(vendor).find((r) => r.id === choice.reasonId);
  if (!reason) return no("Pick a reason.");
  return { ok: true, saved: { ...saved, answer: { kind: "not_for_me", reason: reason.label, at } } };
}

function no(error: string): Result {
  return { ok: false, error };
}

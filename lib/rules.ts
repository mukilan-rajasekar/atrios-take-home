// The rules for the three answers. No saving, no screens and no clock in here,
// so each rule can be tested by passing in a date.

import { passReasons, type Intro, type Lead, type Vendor } from "./data.ts";
import { questionsFor, type Question } from "./signup-check.ts";

/** How long a hold lasts when the event has no known date. */
export const HOLD_MONTHS = 6;
/** When it does have a date, the hold ends this many days after it... */
export const DAYS_AFTER_DATE = 30;
/** ...but never later than this. */
export const MAX_HOLD_MONTHS = 12;

/** What we save for one intro. Dates are ISO strings. */
export type Saved = {
  /** Set when the lead says "not now", and kept if they answer later. "date" is a day, like 2027-09-23. */
  hold?: { trigger: string; date?: string; since: string; until: string };
  /** Yes or not for me. A yes can still change before the call. */
  answer?:
    | { kind: "yes"; confirmed: string[]; explained?: Explained[]; check?: Check; at: string }
    | { kind: "not_for_me"; reasonId: string; reason: string; at: string };
  /** The lead took back a yes, so the vendor may already have seen their name. */
  nameWasShown?: true;
};

/** Something in a yes that didn't match sign-up, with the lead's explanation. */
export type Explained = { id: string; said: string; now?: string; why: string };
/**
 * A yes that doesn't match sign-up waits here until the vendor accepts or declines it.
 * The ref is random, so the vendor's page can point to it without giving away who it is.
 */
export type Check = { ref: string; decision?: "accepted" | "declined" };
/** Long enough to explain, short enough for a vendor to read. */
export const MAX_EXPLANATION = 300;

/** "checking" is a yes the vendor hasn't accepted yet. "yes" means the call is on. */
export type Status = "open" | "held" | "expired" | "checking" | "yes" | "declined" | "not_for_me";

export type Choice =
  | { kind: "yes"; confirmedIds: string[]; explanations?: Record<string, string> }
  | { kind: "not_now"; triggerId: string; date?: string }
  | { kind: "not_for_me"; reasonId: string };

export type Result = { ok: true; saved: Saved } | { ok: false; error: string; questions?: Question[] };

export function statusOf(saved: Saved, now: Date): Status {
  if (saved.answer?.kind === "yes" && saved.answer.check) {
    const { decision } = saved.answer.check;
    return decision === "accepted" ? "yes" : (decision ?? "checking");
  }
  if (saved.answer) return saved.answer.kind;
  if (!saved.hold) return "open";
  return now < new Date(saved.hold.until) ? "held" : "expired";
}

/** What the lead can pick right now. */
export function optionsFor(saved: Saved, now: Date): Choice["kind"][] {
  switch (statusOf(saved, now)) {
    case "open":
      return ["yes", "not_now", "not_for_me"];
    case "held":
      return ["yes", "not_for_me"];
    case "checking":
    case "yes":
      // Until the call happens they can back out, but each intro only gets one hold.
      return saved.hold ? ["not_for_me"] : ["not_now", "not_for_me"];
    default:
      return [];
  }
}

/** What gets paid once the call happens. No call, no pay, including when the vendor declines. */
export function payout(intro: Intro, vendor: Vendor, saved: Saved, now: Date) {
  return statusOf(saved, now) === "yes" ? { leadGets: vendor.reward, paidForIntro: intro.tastemaker } : null;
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
export function choose(lead: Lead, vendor: Vendor, saved: Saved, choice: Choice, now: Date): Result {
  const status = statusOf(saved, now);
  if (status === "expired") return no("This hold has expired, so the offer is closed.");
  if (status === "not_for_me") return no("You already passed on this intro.");
  if (status === "declined") return no("The vendor turned this call down, so the offer is closed.");
  if (!optionsFor(saved, now).includes(choice.kind)) {
    return no(choice.kind === "not_now" ? "You can only hold an intro once." : "You already said yes.");
  }

  const at = now.toISOString();
  const nameWasShown = saved.nameWasShown || status === "yes" ? { nameWasShown: true as const } : {};

  if (choice.kind === "yes") {
    // A yes only counts if every fact is confirmed.
    if (!vendor.dealBreakers.every((d) => choice.confirmedIds.includes(d.id))) {
      return no("Confirm every line to take the call. If one isn't true, pick another answer.");
    }
    // If it doesn't match what they said at sign-up, they have to say why.
    const questions = questionsFor(lead, vendor);
    const explained = questions.map(({ id, said, now }) => ({
      id,
      said,
      now,
      why: (choice.explanations?.[id] ?? "").trim().slice(0, MAX_EXPLANATION),
    }));
    if (explained.some((e) => !e.why)) {
      return { ...no("This doesn't match what you told us when you signed up. Answer below to continue."), questions };
    }
    const check = explained.length ? { ref: crypto.randomUUID() } : undefined;
    // Save the wording itself, so the vendor always sees exactly what the lead agreed to.
    const confirmed = vendor.dealBreakers.map((d) => d.confirms);
    return { ok: true, saved: { ...saved, answer: { kind: "yes", confirmed, explained, check, at } } };
  }

  if (choice.kind === "not_now") {
    const trigger = vendor.triggers.find((t) => t.id === choice.triggerId);
    if (!trigger) return no("Pick what you're waiting for.");
    const hold = { trigger: trigger.label, since: at };
    // Saving only the hold drops an earlier yes, along with the facts it confirmed.
    if (!trigger.hasDate) {
      const until = endOfDay(addMonths(now, HOLD_MONTHS)).toISOString();
      return { ok: true, saved: { hold: { ...hold, until }, ...nameWasShown } };
    }

    const date = parseDay(choice.date);
    const latest = endOfDay(addMonths(now, MAX_HOLD_MONTHS));
    if (!date) return no("Enter the date.");
    if (endOfDay(date) < now) return no("That date has passed. Pick a date from today on.");
    if (date > latest) return no(`That's more than ${MAX_HOLD_MONTHS} months away, which is the longest we can hold. Choose "Not for me" instead.`);

    const after = new Date(date);
    after.setDate(after.getDate() + DAYS_AFTER_DATE);
    const until = endOfDay(after) < latest ? endOfDay(after) : latest;
    return { ok: true, saved: { hold: { ...hold, date: choice.date, until: until.toISOString() }, ...nameWasShown } };
  }

  const reason = passReasons(vendor).find((r) => r.id === choice.reasonId);
  if (!reason) return no("Pick a reason.");
  return { ok: true, saved: { ...saved, ...nameWasShown, answer: { kind: "not_for_me", reasonId: reason.id, reason: reason.label, at } } };
}

/** The vendor accepts or declines a yes that doesn't match sign-up. They can't decline any other yes. */
export function decide(saved: Saved, decision: "accepted" | "declined", now: Date): Result {
  if (statusOf(saved, now) !== "checking" || saved.answer?.kind !== "yes") {
    return no("This one isn't waiting for an answer from you.");
  }
  return { ok: true, saved: { ...saved, answer: { ...saved.answer, check: { ...saved.answer.check!, decision } } } };
}

/** Reads a day like 2027-09-23, or returns null if it isn't a real one. */
export function parseDay(text = ""): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (!match) return null;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getMonth() === month - 1 && date.getDate() === day ? date : null;
}

/** So "until June 23" includes all of June 23. */
function endOfDay(date: Date): Date {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end;
}

function no(error: string) {
  return { ok: false as const, error };
}

// Plays one lead through one set of rules. Leads always pick what's worth the most to them.
// Under the new rules, the app's own code decides what's allowed, who gets a swap and who is paid.
// This is the first version of the new rules, with cash rewards and a list to confirm. See sim/ideas for the second.

import { answersThatFit } from "../lib/answers-that-fit.ts";
import type { Intro, Vendor } from "../lib/data.ts";
import { choose, decide, payout, statusOf, type Choice, type Saved } from "../lib/rules.ts";
import { questionsFor } from "../lib/signup-check.ts";
import { findSwap } from "../lib/swap.ts";
import type { Values } from "./assumptions.ts";
import type { Person } from "./people.ts";

export type Rules = "today" | "new" | "listOnly";

export type Outcome = {
  /** One entry for each call that happened. */
  calls: { good: boolean; reward: number; vendorPays: number; how: "yes" | "hold" | "swap" }[];
  held: boolean;
  offeredSwap: boolean;
  declined: boolean;
};

const intro: Intro = { id: "x", leadId: "x", vendorId: "x", tastemaker: "x", note: "x" };
const NOW = new Date(2026, 11, 23, 12);
const BACK = new Date(2027, 2, 23, 12); // Before any hold ends.

export function play(p: Person, rules: Rules, v: Values, vendors: Vendor[]): Outcome {
  const { vendor, lead } = p;
  const out: Outcome = { calls: [], held: false, offeredSwap: false, declined: false };
  const callCost = (v.callMinutes / 60) * p.hourly;

  // Only the new rules and the list show these lines, and only to people who read the page.
  const lines = vendor.dealBreakers.filter((d) => p.linesThatApply.has(d.id)).map((d) => d.id);
  let knownLine: string | undefined = rules !== "today" && p.reads ? lines[0] : undefined;

  const mismatches = questionsFor(lead, vendor);
  const mightDecline = mismatches.length ? v.declines : 0;
  const explainCost = rules === "new" ? mismatches.length * (v.explainMinutes / 60) * p.hourly : 0;

  /** How likely a call is to be good for someone like this. */
  const goodChance = (blocked: boolean, eventHappened: boolean) => {
    if (blocked) return v.goodWrong;
    if (p.kind === "now" || (p.kind === "later" && eventHappened)) return v.goodRight;
    return p.kind === "later" ? v.goodEarly : v.goodWrong;
  };

  /** Did they say something false that this call depends on? */
  const lied = (target: Vendor, saidNoLine: boolean) => {
    const blocked = target.dealBreakers.some((d) => p.linesThatApply.has(d.id));
    const falseNeed = !p.needsNow.has(target.covers) && !(p.kind === "later" && target.covers === vendor.covers);
    return (p.liar && (blocked || falseNeed)) || (blocked && saidNoLine);
  };
  const lying = () => lied(vendor, rules === "new" && knownLine !== undefined);
  const keepsReward = () => (lying() ? 1 - v.lieCaught : 1);

  /** What saying yes is worth to them, going by what they know. */
  const worthOfYes = (eventHappened: boolean) =>
    (1 - mightDecline) *
      (vendor.reward * keepsReward() - callCost + goodChance(knownLine !== undefined, eventHappened) * v.usefulValue) -
    explainCost;

  /** What passing is worth: nothing, plus the hope of a swap if they've been told about one. */
  const listsAnother = lead.intake.needs.some((n) => n !== vendor.covers);
  const reallyNeedsAnother = [...p.needsNow].some((n) => n !== vendor.covers);
  const worthOfPass =
    rules === "new" && p.reads && listsAnother
      ? v.swapHope *
        Math.max(0, vendor.reward - callCost + (reallyNeedsAnother ? v.goodRight : v.goodWrong) * v.usefulValue)
      : 0;

  const worthOfHold = () => {
    const chance = p.kind === "later" ? v.eventHappens : 0;
    const back = (happened: boolean) => Math.max(worthOfPass, worthOfYes(happened));
    return v.comesBack * v.laterWorth * (chance * back(true) + (1 - chance) * back(false));
  };

  const takeCall = (target: Vendor, reward: number, how: "yes" | "hold" | "swap", chance: number, falsely: boolean) =>
    out.calls.push({
      good: (how === "swap" ? p.luck.swapCall : p.luck.call) < chance,
      reward: falsely && p.luck.caught < v.lieCaught ? 0 : reward,
      vendorPays: target.reward * v.bounty,
      how,
    });
  const reallyBlocked = lines.length > 0;
  const vendorDeclines = p.luck.decline < mightDecline;

  if (rules !== "new") {
    if (worthOfYes(false) <= 0) return out;
    if (vendorDeclines) out.declined = true;
    else takeCall(vendor, vendor.reward, "yes", goodChance(reallyBlocked, false), lying());
    return out;
  }

  // New rules: every step goes through the app's own code.
  let saved: Saved = {};
  const pick = (choice: Choice, at: Date, target = vendor, from = saved) => {
    const result = choose(lead, target, from, choice, at);
    if (!result.ok) throw new Error(result.error);
    return result.saved;
  };

  const sayYes = (at: Date, eventHappened: boolean) => {
    const explanations = Object.fromEntries(mismatches.map((q) => [q.id, "x"]));
    // Saying yes meant confirming that nothing ruled you out, true or not.
    saved = pick({ kind: "yes", explanations }, at, vendor, { ...saved, answers: answersThatFit(vendor) });
    if (statusOf(saved, at) === "checking") {
      const result = decide(saved, vendorDeclines ? "declined" : "accepted", at);
      if (!result.ok) throw new Error(result.error);
      saved = result.saved;
    }
    const paid = payout(intro, vendor, saved, at);
    if (paid) {
      takeCall(vendor, vendor.reward, saved.hold ? "hold" : "yes", goodChance(reallyBlocked, eventHappened), lying());
    } else out.declined = true;
  };

  const passOn = (at: Date) => {
    const reasonId = knownLine ?? (p.kind === "now" || p.kind === "later" ? "happy" : "no-need");
    saved = pick({ kind: "not_for_me", reasonId }, at);
    const swap = findSwap(intro, lead, vendor, saved, vendors);
    if (!swap) return;
    out.offeredSwap = true;
    if (!p.reads) return; // They leave, as they would today.
    const blocked = swap.dealBreakers.some((d) => p.linesThatApply.has(d.id));
    const chance = !blocked && p.needsNow.has(swap.covers) ? v.goodRight : v.goodWrong;
    const falsely = lied(swap, true);
    const reward = swap.reward * (falsely ? 1 - v.lieCaught : 1);
    if (reward - callCost + chance * v.usefulValue <= 0) return;
    const yes = pick({ kind: "yes" }, at, swap, { answers: answersThatFit(swap) });
    if (payout(intro, swap, yes, at)) takeCall(swap, swap.reward, "swap", chance, falsely);
  };

  if (!p.reads) {
    // Acts as they would today, until the sign-up check points out a line.
    const asToday = worthOfYes(false) + explainCost > 0;
    if (asToday) knownLine = mismatches.find((q) => lines.includes(q.id))?.id;
    if (asToday && worthOfYes(false) > 0) sayYes(NOW, false);
    else passOn(NOW);
    return out;
  }

  const yes = worthOfYes(false);
  const hold = worthOfHold();
  if (yes > 0 && yes >= hold && yes >= worthOfPass) {
    sayYes(NOW, false);
  } else if (hold > 0 && hold > worthOfPass) {
    out.held = true;
    const trigger = vendor.triggers.find((t) => !t.hasDate)!;
    saved = pick({ kind: "not_now", triggerId: trigger.id }, NOW);
    if (!p.comesBack) return out;
    const happened = p.kind === "later" && p.eventHappens;
    const now = worthOfYes(happened);
    if (now > 0 && now >= worthOfPass) sayYes(BACK, happened);
    else passOn(BACK);
  } else {
    passOn(NOW);
  }
  return out;
}

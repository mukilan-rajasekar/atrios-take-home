// Plays one lead through a set of rules plus any ideas being tested. The second round: see DECISIONS.md, entry 16.
// It's a separate copy, so the first round's code and results stay as they were. With no ideas switched on it
// has to give the same calls as sim/play.ts, and a test checks that it does.

import type { Intro, Vendor } from "../../lib/data.ts";
import { questionsFor } from "../../lib/signup-check.ts";
import { findSwap } from "../../lib/swap.ts";
import type { Values } from "../assumptions.ts";
import type { Person } from "../people.ts";

/** How a lead is paid for a call. */
export type Pay = "cash" | "credit" | "choice" | "choiceSeen" | "split" | "flat" | "passPay" | "hidden" | "wallet" | "gladCash";
export type Idea = {
  /** "fairToday" is today plus one second chance for a lead who had no call. "new" is the first version of the app. */
  base: "today" | "fairToday" | "listOnly" | "new";
  pay?: Pay;
  /** Cash as a share of the usual reward. */
  cash?: number;
  /** Either side can end the call after 5 minutes. */
  exit5?: boolean;
  /** Leads show a bill or contract before a yes. */
  bill?: boolean;
  /** Neutral questions instead of a list. */
  questions?: boolean;
  /** A hold only opens once the event has happened. */
  wake?: boolean;
  /** Leads can list two needs at most. */
  two?: boolean;
  /** A made-up product on the sign-up list. */
  decoy?: boolean;
  /** Tastemakers are paid only when both sides were glad, so they hold some friends back. */
  keeper?: boolean;
  /** A small payment for any answer, on top of the credit. */
  flatToo?: boolean;
};
/** New guesses these ideas need, with the range we test. All made up. */
export const guesses = {
  creditSize: { label: "Credit, compared with the cash reward", value: 2, low: 1, high: 4 },
  buysIfGood: { label: "Good calls where the lead then buys", value: 0.5, low: 0.2, high: 0.8 },
  creditResale: { label: "What credit is worth to someone who won't buy", value: 0.05, low: 0, high: 0.5 },
  creditFelt: { label: "How much of a credit's value leads count", value: 1, low: 0.28, high: 1 },
  walletUse: { label: "Leads with a need who'd spend credit good at any vendor", value: 0.7, low: 0.3, high: 0.95 },
  smallCash: { label: "A small payment, as a share of the reward", value: 0.25, low: 0.1, high: 0.5 },
  halfCash: { label: "Cash when they could pick credit instead", value: 0.5, low: 0.25, high: 0.75 },
  vendorMissesGood: { label: "Good calls the vendor doesn't rate as good", value: 0.1, low: 0, high: 0.4 },
  bluff: { label: "Bad calls a lead can pass off as good", value: 0.3, low: 0, high: 0.9 },
  cutBad: { label: "Bad calls ended early", value: 0.7, low: 0.3, high: 1 },
  cutGood: { label: "Good calls ended early by mistake", value: 0.05, low: 0, high: 0.2 },
  billNow: { label: "Leads with a need who have a bill to show", value: 0.7, low: 0.4, high: 0.95 },
  billNoNeed: { label: "Leads without a need who do", value: 0.4, low: 0.1, high: 0.8 },
  billFaker: { label: "Reward-only leads who do, or fake one", value: 0.3, low: 0.05, high: 0.9 },
  skippersAnswer: { label: "People who'd skip a page but answer questions", value: 0.8, low: 0, high: 1 },
  guessRight: { label: "Lies that happen to pick the right answer", value: 0.5, low: 0.2, high: 1 },
  falseEvent: { label: "Leads who claim an event that didn't happen", value: 0.1, low: 0, high: 0.5 },
  decoyCatch: { label: "Liars who tick a made-up product", value: 0.6, low: 0.1, high: 1 },
  keeperStopsFaker: { label: "Reward-only friends a tastemaker holds back", value: 0.5, low: 0, high: 0.9 },
  keeperStopsOther: { label: "Other friends they hold back", value: 0.05, low: 0, high: 0.2 },
};
export type G = Record<keyof typeof guesses, number>;
export const g0 = Object.fromEntries(Object.entries(guesses).map(([k, a]) => [k, a.value])) as G;

/** More dice, drawn once per lead like the ones in people.ts. */
export type Extra = { answers: number; guess: number; bill: number; bill2: number; claim: number; decoy: number; keep: number;
  seen: number; bluff: number; buys: number; cut: number; seen2: number; buys2: number; cut2: number; bluff2: number };
export const drawExtra = (r: () => number): Extra => ({ answers: r(), guess: r(), bill: r(), bill2: r(), claim: r(), decoy: r(), keep: r(),
  seen: r(), bluff: r(), buys: r(), cut: r(), seen2: r(), buys2: r(), cut2: r(), bluff2: r() });

type How = "yes" | "hold" | "swap" | "second";
export type Out = { calls: { good: boolean; reward: number; vendorPays: number; minutes: number; how: How }[];
  other: number; // paid without a call
  held: boolean; declined: boolean; tookCredit: boolean };
const intro: Intro = { id: "x", leadId: "x", vendorId: "x", tastemaker: "x", note: "x" };

export function playIdea(p0: Person, x: Extra, idea: Idea, v: Values, g: G, vendors: Vendor[], meanReward: number): Out {
  const out: Out = { calls: [], other: 0, held: false, declined: false, tookCredit: false };
  let p = p0;
  const isNew = idea.base === "new";
  if (idea.two) p = { ...p, lead: { ...p.lead, intake: { ...p.lead.intake, needs: p.lead.intake.needs.slice(0, 2) } } };
  if (idea.keeper && x.keep < (p.kind === "rewardOnly" ? g.keeperStopsFaker : g.keeperStopsOther)) return out;
  const { vendor, lead } = p;
  const pay: Pay = idea.pay ?? "cash";
  const cashScale = idea.cash ?? 1;
  const hour = p.hourly;
  const callCost = (v.callMinutes / 60) * hour;
  const reads = p.reads || (!!idea.questions && x.answers < g.skippersAnswer);
  const lines = vendor.dealBreakers.filter((d) => p.linesThatApply.has(d.id)).map((d) => d.id);
  let knownLine: string | undefined = idea.base !== "today" && idea.base !== "fairToday" && reads ? lines[0] : undefined;

  const mismatches = questionsFor(lead, vendor);
  const flagged = !!idea.decoy && p.liar && x.decoy < g.decoyCatch;
  const n = mismatches.length + (flagged ? 1 : 0);
  const mightDecline = n ? v.declines : 0;
  const effort = ((isNew ? n * v.explainMinutes : 0) + (idea.bill ? 5 : 0)) / 60 * hour;
  // Everyone who answers the questions spends the time whatever they pick, so it doesn't change the choice.

  const goodChance = (blocked: boolean, happened: boolean) => {
    if (blocked) return v.goodWrong;
    if (p.kind === "now" || (p.kind === "later" && happened)) return v.goodRight;
    return p.kind === "later" ? v.goodEarly : v.goodWrong;
  };

  const walletOdds = p.needsNow.size || p.kind === "later" ? g.walletUse : g.creditResale;
  /** Lead's best way to be paid for a call with this chance of being good: expected dollars. */
  const offer = (R: number, good: number) => {
    const credit = g.creditFelt * g.creditSize * R * Math.max(good * g.buysIfGood, g.creditResale);
    const half = g.halfCash * R;
    switch (pay) {
      case "cash": case "passPay": return { worth: R * cashScale, as: "cash" as const };
      case "hidden": return { worth: meanReward, as: "cash" as const };
      case "flat": return { worth: 0, as: "none" as const };
      case "credit": return { worth: credit, as: "credit" as const };
      case "wallet": return { worth: g.creditFelt * g.creditSize * R * walletOdds, as: "wallet" as const };
      case "gladCash": return { worth: credit + g.halfCash * R * (good * (1 - g.buysIfGood) * (1 - g.vendorMissesGood) + (1 - good) * g.bluff), as: "gladCash" as const };
      case "split": return { worth: g.smallCash * R + (1 - g.smallCash) * R * (good * (1 - g.vendorMissesGood) + (1 - good) * g.bluff), as: "split" as const };
      case "choice": return credit > half ? { worth: credit, as: "credit" as const } : { worth: half, as: "half" as const };
      case "choiceSeen": {
        return { worth: 0, as: "seen" as const };
      }
    }
  };
  /** Worth of turning up, after any exit rule, before declines. */
  const turnUp = (R: number, good: number, decline: number) => {
    const cut = idea.exit5 ? good * g.cutGood + (1 - good) * g.cutBad : 0;
    const share = 1 - cut * 0.75;
    const time = callCost * (1 - cut * (1 - 5 / v.callMinutes));
    const value = good * v.usefulValue * (idea.exit5 ? 1 - g.cutGood : 1);
    if (pay === "choiceSeen") {
      const credit = (1 - decline) * (g.creditFelt * g.creditSize * R * Math.max(good * g.buysIfGood, g.creditResale) * share - time + value);
      const half = (1 - Math.max(decline, v.declines)) * (g.halfCash * R * share - time + value);
      return credit >= half ? { net: credit, as: "credit" as const } : { net: half, as: "half" as const };
    }
    const o = offer(R, good);
    // Same order of sums as sim/play.ts, so rounding can't differ.
    return { net: (1 - decline) * (o.worth * share - time + value), as: o.as };
  };

  const hasBill = x.bill < (p.kind === "now" || p.kind === "later" ? g.billNow : p.kind === "noNeed" ? g.billNoNeed : g.billFaker);
  const canGuess = idea.questions ? g.guessRight : 1;
  const worthOfYes = (happened: boolean) => {
    if (idea.bill && !hasBill) return -1;
    const net = turnUp(vendor.reward, goodChance(knownLine !== undefined, happened), mightDecline).net;
    return (knownLine ? canGuess : 1) * (net) - effort;
  };

  const passFee = pay === "passPay" ? g.smallCash * vendor.reward : 0;
  const listsAnother = lead.intake.needs.some((k) => k !== vendor.covers);
  const reallyNeedsAnother = [...p.needsNow].some((k) => k !== vendor.covers);
  const worthOfPass = passFee + (isNew && reads && listsAnother
    ? v.swapHope * Math.max(0, turnUp(vendor.reward, reallyNeedsAnother ? v.goodRight : v.goodWrong, 0).net) : 0);
  const worthOfHold = () => {
    const chance = p.kind === "later" ? v.eventHappens : 0;
    const back = (h: boolean) => Math.max(worthOfPass, worthOfYes(h));
    const none = idea.wake ? g.falseEvent * back(false) + (1 - g.falseEvent) * worthOfPass : back(false);
    return v.comesBack * v.laterWorth * (chance * back(true) + (1 - chance) * none);
  };

  const takeCall = (target: Vendor, how: How, chance: number, believed: number, decline: number) => {
    const second = how === "swap" || how === "second";
    const as = turnUp(target.reward, believed, decline).as;
    let good = (second ? p.luck.swapCall : p.luck.call) < chance;
    const R = target.reward;
    let share = 1, minutes = v.callMinutes;
    if (idea.exit5 && (second ? x.cut2 : x.cut) < (good ? g.cutGood : g.cutBad)) { good = false; share = 0.25; minutes = 5; }
    const fee = R * (v.bounty - 1); // Atrios and the tastemaker keep this either way.
    let cash = 0;
    if (as === "cash") cash = R * cashScale;
    else if (as === "half") cash = R * g.halfCash;
    else if (as === "credit") { out.tookCredit = true;
      if (good && (second ? x.buys2 : x.buys) < g.buysIfGood) cash = g.creditSize * R;
      else cash = g.creditResale * g.creditSize * R; }
    else if (as === "wallet") cash = g.creditSize * R * ((second ? x.buys2 : x.buys) < walletOdds ? 1 : 0);
    else if (as === "gladCash") {
      const seen = second ? x.seen2 : x.seen, bl = second ? x.bluff2 : x.bluff;
      if (good && (second ? x.buys2 : x.buys) < g.buysIfGood) cash = g.creditSize * R;
      else cash = (good ? seen >= g.vendorMissesGood : bl < g.bluff) ? g.halfCash * R : g.creditResale * g.creditSize * R;
    }
    else if (as === "split") {
      const seen = second ? x.seen2 : x.seen, bl = second ? x.bluff2 : x.bluff;
      cash = g.smallCash * R + ((good ? seen >= g.vendorMissesGood : bl < g.bluff) ? (1 - g.smallCash) * R : 0);
    }
    cash *= share;
    out.calls.push({ good, reward: cash, vendorPays: fee * share + cash, minutes, how });
  };
  const declines = (as: string) => p.luck.decline < (as === "half" && pay === "choiceSeen" ? Math.max(mightDecline, v.declines) : mightDecline);

  const reallyBlocked = lines.length > 0;
  if (pay === "flat" || idea.flatToo) out.other += g.smallCash * vendor.reward;
  const swapBill = () => !idea.bill || x.bill2 < (p.kind === "rewardOnly" ? g.billFaker : g.billNow);
  const trySwap = (how: "swap" | "second", reasonId: string) => {
    const saved = { answer: { kind: "not_for_me" as const, reasonId, reason: "x", at: "x" } };
    const swap = findSwap(intro, lead, vendor, saved, vendors);
    if (!swap) return false;
    if (how === "swap" && !reads) return false;
    if (!swapBill()) return false;
    const blocked = swap.dealBreakers.some((d) => p.linesThatApply.has(d.id));
    const chance = !blocked && p.needsNow.has(swap.covers) ? v.goodRight : v.goodWrong;
    if (turnUp(swap.reward, chance, 0).net <= 0) return false;
    takeCall(swap, how, chance, chance, 0);
    return true;
  };

  if (!isNew) {
    const w = worthOfYes(false);
    if (w > 0) {
      if (p.luck.decline < mightDecline) out.declined = true;
      else { takeCall(vendor, "yes", goodChance(reallyBlocked, false), goodChance(knownLine !== undefined, false), mightDecline); return out; }
    }
    if (idea.base !== "fairToday") return out;
    // Fair today: no call yet, so they get one more shot.
    if (!out.declined && p.kind === "later" && p.comesBack && p.eventHappens && worthOfYes(true) > 0) {
      if (!(p.luck.decline < mightDecline)) takeCall(vendor, "second", goodChance(reallyBlocked, true), goodChance(false, true), mightDecline);
      return out;
    }
    trySwap("second", p.kind === "now" || p.kind === "later" ? "happy" : "no-need");
    return out;
  }

  const passOn = () => {
    const reasonId = knownLine ?? (p.kind === "now" || p.kind === "later" ? "happy" : "no-need");
    if (!trySwap("swap", reasonId) && reads) out.other += passFee;
  };
  const sayYes = (how: "yes" | "hold", happened: boolean) => {
    if (idea.questions && knownLine && x.guess >= g.guessRight) return passOn(); // Their answer ruled them out.
    const believed = goodChance(knownLine !== undefined, happened);
    const as = turnUp(vendor.reward, believed, mightDecline).as;
    if (declines(as)) { out.declined = true; return; }
    takeCall(vendor, how, goodChance(reallyBlocked, happened), believed, mightDecline);
  };

  if (!reads) {
    const asToday = worthOfYes(false) + (isNew ? n * (v.explainMinutes / 60) * hour : 0) > 0;
    if (asToday) knownLine = mismatches.find((q) => lines.includes(q.id))?.id;
    if (asToday && worthOfYes(false) > 0) sayYes("yes", false);
    else passOn();
    return out;
  }
  const yes = worthOfYes(false), hold = worthOfHold();
  if (yes > 0 && yes >= hold && yes >= worthOfPass) sayYes("yes", false);
  else if (hold > 0 && hold > worthOfPass) {
    out.held = true;
    if (!p.comesBack) return out;
    const happened = p.kind === "later" && p.eventHappens;
    if (idea.wake && !happened && x.claim >= g.falseEvent) { passOn(); return out; }
    const now = worthOfYes(happened);
    if (now > 0 && now >= worthOfPass) sayYes("hold", happened);
    else passOn();
  } else passOn();
  return out;
}

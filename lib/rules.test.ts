// Holds, rewards and changing your mind. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { answersThatFit } from "./answers-that-fit.ts";
import { getIntro, vendors } from "./data.ts";
import { answerQuestions, choose, optionsFor, payout, statusOf, type Choice, type Saved } from "./rules.ts";

const { intro, lead, vendor } = getIntro("dana-marlow")!;
const now = new Date(2026, 11, 23, 12);
const sayYes: Choice = { kind: "yes" };
const fits = answersThatFit(vendor);
const ruledOut = { ...fits, "no-employees": "None" };
const pass: Choice = { kind: "not_for_me", reasonId: "happy" };
const waitForFunding: Choice = { kind: "not_now", triggerId: "funding" };
const waitForRenewal = (date?: string): Choice => ({ kind: "not_now", triggerId: "renewal", date });

/** Answers the questions if they haven't been answered. */
function answer(saved: Saved, answers = fits, at = now): Saved {
  const result = answerQuestions(vendor, saved, answers, at);
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.saved;
}
/** Makes a choice that should be allowed. */
function pick(saved: Saved, choice: Choice, at = now): Saved {
  if (choice.kind === "yes" && !saved.answers) saved = answer(saved, fits, at);
  const result = choose(lead, vendor, saved, choice, at);
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.saved;
}
function assertRefused(saved: Saved, choice: Choice, message: RegExp, at = now) {
  const result = choose(lead, vendor, saved, choice, at);
  assert.ok(!result.ok, "should have been refused");
  assert.match(result.error, message);
}
/** The day a hold ends, in local time. */
function lastDay(saved: Saved) {
  const until = new Date(saved.hold!.until);
  return [until.getFullYear(), until.getMonth() + 1, until.getDate()].join("-");
}

test("yes needs every question answered", () => {
  assert.deepEqual(optionsFor(vendor, {}, now), ["not_now", "not_for_me"]);
  assertRefused({}, sayYes, /Answer the questions/);
  const { "cannot-sign": _, ...missing } = fits;
  assert.ok(!answerQuestions(vendor, {}, missing, now).ok);
  assert.ok(!answerQuestions(vendor, {}, { ...fits, "cannot-sign": "Made up" }, now).ok);
  assert.equal(statusOf(pick({}, sayYes), now), "yes");
});

test("an answer that rules them out closes yes, and can't be changed", () => {
  const out = answer({}, ruledOut);
  assert.deepEqual(optionsFor(vendor, out, now), ["not_now", "not_for_me"]);
  assertRefused(out, sayYes, /rule this call out/);
  assert.ok(!answerQuestions(vendor, out, fits, now).ok);
});

test("no question gives away which answer rules them out", () => {
  for (const v of vendors) {
    for (const d of v.dealBreakers) {
      assert.ok(d.ruledOutBy.length > 0 && d.ruledOutBy.length < d.options.length, d.id);
      assert.ok(d.ruledOutBy.every((o) => d.options.includes(o)), d.id);
    }
  }
  // It isn't always in the same place, or you could learn to avoid it.
  const places = new Set(vendors.flatMap((v) => v.dealBreakers.map((d) => d.options.indexOf(d.ruledOutBy[0]))));
  assert.ok(places.size > 1);
});

test("when an answer rules them out, that's the reason, whatever they pick", () => {
  const passed = pick(answer({}, ruledOut), pass);
  assert.ok(passed.answer?.kind === "not_for_me");
  assert.equal(passed.answer.reasonId, "no-employees");
});

test("coming back from a hold means answering again, and a changed answer needs explaining", () => {
  const held = pick(answer({}, ruledOut), waitForFunding);
  assert.equal(held.answers, undefined);
  assertRefused(held, sayYes, /Answer the questions/);
  const changed = answer(held);
  const result = choose(lead, vendor, changed, sayYes, now);
  assert.ok(!result.ok);
  assert.deepEqual(result.questions?.map((q) => [q.id, q.beforeHold]), [["no-employees", true]]);
  const explained = choose(lead, vendor, changed, { kind: "yes", explanations: { "no-employees": "Hired" } }, now);
  assert.ok(explained.ok);
  assert.equal(statusOf(explained.saved, now), "checking"); // The vendor decides.
});

test("a hold with no date lasts 6 months, including the last day", () => {
  const held = pick({}, waitForFunding);
  assert.equal(lastDay(held), "2027-6-23");
  assert.equal(statusOf(held, new Date(2027, 5, 23, 23, 0)), "held");
  assert.equal(statusOf(held, new Date(2027, 5, 24, 0, 0)), "expired");
});

test("a 6-month hold from August 31 ends on the last day of February", () => {
  assert.equal(lastDay(pick({}, waitForFunding, new Date(2026, 7, 31, 12))), "2027-2-28");
});

test("a renewal is held until 30 days after its date", () => {
  assert.equal(lastDay(pick({}, waitForRenewal("2027-09-23"))), "2027-10-23");
});

test("no hold lasts more than 12 months", () => {
  assert.equal(lastDay(pick({}, waitForRenewal("2027-12-10"))), "2027-12-23");
});

test("a renewal 14 months away can't be held", () => {
  assertRefused({}, waitForRenewal("2028-02-23"), /more than 12 months away/);
});

test("a renewal needs a real date that hasn't passed", () => {
  assertRefused({}, waitForRenewal(""), /Enter the date/);
  assertRefused({}, waitForRenewal("2027-02-30"), /Enter the date/);
  assertRefused({}, waitForRenewal("2026-12-22"), /has passed/);
});

test("an intro can only be held once, even after a yes", () => {
  const held = pick({}, waitForFunding);
  assertRefused(held, waitForFunding, /once/);
  assertRefused(pick(held, sayYes), waitForFunding, /once/);
});

test("nothing can be chosen after a hold expires", () => {
  const held = pick({}, waitForFunding);
  const later = new Date(2027, 6, 1);
  assert.deepEqual(optionsFor(vendor, held, later), []);
  assertRefused(held, sayYes, /expired/, later);
});

test("a yes can change to not now or not for me", () => {
  const yes = pick({}, sayYes);
  assert.deepEqual(optionsFor(vendor, yes, now), ["not_now", "not_for_me"]);
  assert.equal(statusOf(pick(yes, waitForFunding), now), "held");
  assert.equal(statusOf(pick(yes, pass), now), "not_for_me");
});

test("a pass is final", () => {
  const passed = pick({}, pass);
  assert.deepEqual(optionsFor(vendor, passed, now), []);
  assertRefused(passed, sayYes, /already passed/);
});

test("only a yes leads to a payment", () => {
  const held = pick({}, waitForFunding);
  assert.equal(payout(intro, vendor, {}, now), null);
  assert.equal(payout(intro, vendor, held, now), null);
  assert.equal(payout(intro, vendor, held, new Date(2027, 6, 1)), null);
  assert.equal(payout(intro, vendor, pick({}, pass), now), null);
  assert.deepEqual(payout(intro, vendor, pick({}, sayYes), now), { leadGets: 400, paidForIntro: "Sam Ortega" });
});

test("waiting pays the same credit, to the same tastemaker", () => {
  const later = new Date(2027, 3, 1);
  const yes = pick(pick({}, waitForFunding), sayYes, later);
  assert.deepEqual(payout(intro, vendor, yes, later), { leadGets: 400, paidForIntro: "Sam Ortega" });
});

test("taking back a yes takes back the payment", () => {
  assert.equal(payout(intro, vendor, pick(pick({}, sayYes), pass), now), null);
});

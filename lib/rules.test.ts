// Holds, rewards and changing your mind. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { getIntro } from "./data.ts";
import { choose, optionsFor, payout, statusOf, type Choice, type Saved } from "./rules.ts";

const { intro, lead, vendor } = getIntro("dana-marlow")!;
const now = new Date(2026, 11, 23, 12);
const sayYes: Choice = { kind: "yes", confirmedIds: vendor.dealBreakers.map((d) => d.id) };
const pass: Choice = { kind: "not_for_me", reasonId: "happy" };
const waitForFunding: Choice = { kind: "not_now", triggerId: "funding" };
const waitForRenewal = (date?: string): Choice => ({ kind: "not_now", triggerId: "renewal", date });

/** Makes a choice that should be allowed. */
function pick(saved: Saved, choice: Choice, at = now): Saved {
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

test("yes needs every fact confirmed", () => {
  assertRefused({}, { kind: "yes", confirmedIds: sayYes.confirmedIds.slice(1) }, /Confirm every line/);
  assert.equal(statusOf(pick({}, sayYes), now), "yes");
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
  assert.deepEqual(optionsFor(held, later), []);
  assertRefused(held, sayYes, /expired/, later);
});

test("a yes can change to not now or not for me", () => {
  const yes = pick({}, sayYes);
  assert.deepEqual(optionsFor(yes, now), ["not_now", "not_for_me"]);
  assert.equal(statusOf(pick(yes, waitForFunding), now), "held");
  assert.equal(statusOf(pick(yes, pass), now), "not_for_me");
});

test("a pass is final", () => {
  const passed = pick({}, pass);
  assert.deepEqual(optionsFor(passed, now), []);
  assertRefused(passed, sayYes, /already passed/);
});

test("only a yes leads to a payment", () => {
  const held = pick({}, waitForFunding);
  assert.equal(payout(intro, vendor, {}, now), null);
  assert.equal(payout(intro, vendor, held, now), null);
  assert.equal(payout(intro, vendor, held, new Date(2027, 6, 1)), null);
  assert.equal(payout(intro, vendor, pick({}, pass), now), null);
  assert.deepEqual(payout(intro, vendor, pick({}, sayYes), now), { leadGets: 200, paidForIntro: "Sam Ortega" });
});

test("waiting pays the same reward, to the same tastemaker", () => {
  const later = new Date(2027, 3, 1);
  const yes = pick(pick({}, waitForFunding), sayYes, later);
  assert.deepEqual(payout(intro, vendor, yes, later), { leadGets: 200, paidForIntro: "Sam Ortega" });
});

test("taking back a yes takes back the payment", () => {
  assert.equal(payout(intro, vendor, pick(pick({}, sayYes), pass), now), null);
});

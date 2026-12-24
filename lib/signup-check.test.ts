// A yes that doesn't match what the lead said at sign-up. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { getIntro } from "./data.ts";
import { choose, payout, type Choice, type Saved } from "./rules.ts";
import { questionsFor } from "./signup-check.ts";
import { findIntro } from "./swap.ts";
import { vendorView } from "./vendor-view.ts";

const now = new Date(2026, 11, 23, 12);
type Found = NonNullable<ReturnType<typeof getIntro>>;

/** Checks every box, like someone gaming it would. */
function sayYes({ lead, vendor }: Found, explanations?: Record<string, string>, saved: Saved = {}) {
  const confirmedIds = vendor.dealBreakers.map((d) => d.id);
  return choose(lead, vendor, saved, { kind: "yes", confirmedIds, explanations }, now);
}
function assertAsked(found: Found, ids: string[]) {
  const result = sayYes(found);
  assert.ok(!result.ok, "a yes with no explanation should be refused");
  assert.deepEqual(result.questions?.map((q) => q.id), ids);
  return result.questions!;
}
function vendorSees(found: Found, saved: Saved) {
  return vendorView([{ ...found, saved }], now).calls[0];
}
function saved(result: ReturnType<typeof sayYes>) {
  assert.ok(result.ok);
  return result.saved;
}

test("Dana's yes matches sign-up, so nothing is asked", () => {
  const dana = getIntro("dana-marlow")!;
  assert.deepEqual(vendorSees(dana, saved(sayYes(dana))).explained, []);
});

test("Priya said no US employees, so a yes asks what changed", () => {
  const priya = getIntro("priya-marlow")!;
  const [question] = assertAsked(priya, ["no-employees"]);
  assert.equal(question.said, "We have no US employees and no signed offer letter");

  const yes = saved(sayYes(priya, { "no-employees": "My first engineer signed on Monday" }));
  assert.deepEqual(vendorSees(priya, yes).explained, [
    {
      id: "no-employees",
      said: "We have no US employees and no signed offer letter",
      now: "There is at least one US employee or signed offer letter",
      why: "My first engineer signed on Monday",
    },
  ]);
});

test("Marcus said they're locked into payroll, so a yes asks what changed", () => {
  const marcus = getIntro("marcus-marlow")!;
  assertAsked(marcus, ["payroll-contract"]);
  const yes = saved(sayYes(marcus, { "payroll-contract": "They let us out early" }));
  assert.equal(vendorSees(marcus, yes).explained[0].why, "They let us out early");
});

test("Theo didn't list payroll, so a yes asks what it's for", () => {
  const theo = getIntro("theo-marlow")!;
  const [question] = assertAsked(theo, ["use"]);
  assert.match(question.said, /customer support inbox/);
  const yes = saved(sayYes(theo, { use: "Our provider is shutting down" }));
  assert.equal(vendorSees(theo, yes).explained[0].why, "Our provider is shutting down");
});

test("Jules listed no needs, so a yes asks what it's for", () => {
  const jules = getIntro("jules-marlow")!;
  const [question] = assertAsked(jules, ["use"]);
  assert.equal(question.said, "No needs listed");
  const yes = saved(sayYes(jules, { use: "Just looking" }));
  assert.equal(vendorSees(jules, yes).explained[0].why, "Just looking");
});

test("a blank explanation doesn't count, and a long one is cut", () => {
  const priya = getIntro("priya-marlow")!;
  assert.ok(!sayYes(priya, { "no-employees": "   " }).ok);
  assert.ok(!sayYes(priya, { use: "wrong question" }).ok);
  assert.equal(vendorSees(priya, saved(sayYes(priya, { "no-employees": "x".repeat(999) }))).explained[0].why.length, 300);
});

test("two mismatches need two answers", () => {
  const priya = getIntro("priya-marlow")!;
  const both = { ...priya, lead: { ...priya.lead, intake: { ...priya.lead.intake, needs: [] } } };
  assertAsked(both, ["no-employees", "use"]);
  assert.ok(!sayYes(both, { "no-employees": "Hired someone" }).ok);
  assert.ok(sayYes(both, { "no-employees": "Hired someone", use: "Paying them" }).ok);
});

test("coming back from a hold is checked too", () => {
  const priya = getIntro("priya-marlow")!;
  const wait: Choice = { kind: "not_now", triggerId: "first-hire" };
  const held = saved(choose(priya.lead, priya.vendor, {}, wait, now));
  assert.ok(!sayYes(priya, {}, held).ok);
});

test("taking back a yes takes back the explanation", () => {
  const priya = getIntro("priya-marlow")!;
  const yes = saved(sayYes(priya, { "no-employees": "Secret detail" }));
  const pass: Choice = { kind: "not_for_me", reasonId: "no-employees" };
  const passed = saved(choose(priya.lead, priya.vendor, yes, pass, now));
  assert.ok(!JSON.stringify(vendorView([{ ...priya, saved: passed }], now)).includes("Secret detail"));
});

test("a swap always matches sign-up", () => {
  const theo = getIntro("theo-marlow")!;
  const passed = saved(choose(theo.lead, theo.vendor, {}, { kind: "not_for_me", reasonId: "happy" }, now));
  const swap = findIntro("theo-marlow-swap", { "theo-marlow": passed })!;
  assert.deepEqual(questionsFor(swap.lead, swap.vendor), []);
});

test("known gap: a made-up explanation still gets paid", () => {
  // The vendor sees the mismatch, but nothing here stops the call or the payment.
  const priya = getIntro("priya-marlow")!;
  const yes = saved(sayYes(priya, { "no-employees": "Not true" }));
  assert.equal(payout(priya.intro, priya.vendor, yes, now)?.leadGets, 200);
});

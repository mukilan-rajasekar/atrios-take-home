// A yes that doesn't match what the lead said at sign-up. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { answersThatFit } from "./answers-that-fit.ts";
import { getIntro } from "./data.ts";
import { choose, decide, optionsFor, payout, statusOf, type Choice, type Saved } from "./rules.ts";
import { questionsFor } from "./signup-check.ts";
import { findIntro } from "./swap.ts";
import { vendorView } from "./vendor-view.ts";

const now = new Date(2026, 11, 23, 12);
type Found = NonNullable<ReturnType<typeof getIntro>>;

/** Gives the answers that work, like someone gaming it would. */
function sayYes({ lead, vendor }: Found, explanations?: Record<string, string>, saved: Saved = {}) {
  return choose(lead, vendor, { ...saved, answers: answersThatFit(vendor) }, { kind: "yes", explanations }, now);
}
function assertAsked(found: Found, ids: string[]) {
  const result = sayYes(found);
  assert.ok(!result.ok, "a yes with no explanation should be refused");
  assert.deepEqual(result.questions?.map((q) => q.id), ids);
  return result.questions!;
}
const see = (found: Found, saved: Saved) => vendorView([{ ...found, saved }], now);
/** The mismatch the vendor has to accept or decline. */
const vendorSees = (found: Found, saved: Saved) => see(found, saved).toCheck[0];
function assertHidden(found: Found, saved: Saved) {
  const everything = JSON.stringify(see(found, saved));
  const { lead, intro } = found;
  for (const secret of [lead.name, lead.company, lead.id, intro.id, intro.tastemaker]) {
    assert.ok(!everything.includes(secret), `vendor can see "${secret}"`);
  }
}
function saved(result: ReturnType<typeof choose>) {
  assert.ok(result.ok);
  return result.saved;
}

test("Dana's yes matches sign-up, so nothing is asked", () => {
  const dana = getIntro("dana-marlow")!;
  const yes = saved(sayYes(dana));
  assert.equal(statusOf(yes, now), "yes");
  assert.deepEqual(see(dana, yes).calls[0].explained, []);
  assert.equal(see(dana, yes).toCheck.length, 0);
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

const demoLeads = { priya: "no-employees", marcus: "payroll-contract", theo: "use", jules: "use" };

test("the vendor sees the mismatch and the reason, but not who it is", () => {
  for (const [name, question] of Object.entries(demoLeads)) {
    const found = getIntro(`${name}-marlow`)!;
    const yes = saved(sayYes(found, { [question]: "Made up" }));
    assert.equal(statusOf(yes, now), "checking");
    assertHidden(found, yes);
    assert.equal(see(found, yes).calls.length, 0);
    assert.deepEqual(Object.keys(vendorSees(found, yes)), ["ref", "about", "explained"]);
    assert.equal(payout(found.intro, found.vendor, yes, now), null);
  }
});

test("accepting shows who it is, and the call gets paid", () => {
  const priya = getIntro("priya-marlow")!;
  const accepted = saved(decide(saved(sayYes(priya, { "no-employees": "Hired" })), "accepted", now));
  const [call] = see(priya, accepted).calls;
  assert.equal(call.name, "Priya Raman");
  assert.equal(call.explained[0].why, "Hired");
  assert.equal(payout(priya.intro, priya.vendor, accepted, now)?.leadGets, 200);
});

test("declining pays nobody, never shows who it was, and is final", () => {
  const priya = getIntro("priya-marlow")!;
  const declined = saved(decide(saved(sayYes(priya, { "no-employees": "Hired" })), "declined", now));
  assertHidden(priya, declined);
  assert.equal(see(priya, declined).declined, 1);
  assert.equal(payout(priya.intro, priya.vendor, declined, now), null);
  assert.deepEqual(optionsFor(priya.vendor, declined, now), []);
  assert.ok(!decide(declined, "accepted", now).ok);
});

test("a vendor can only decide on a yes that doesn't match", () => {
  const dana = getIntro("dana-marlow")!;
  assert.ok(!decide(saved(sayYes(dana)), "declined", now).ok);
  assert.ok(!decide({}, "accepted", now).ok);
});

test("a lead can back out while the vendor decides, and was never shown", () => {
  const priya = getIntro("priya-marlow")!;
  const yes = saved(sayYes(priya, { "no-employees": "Hired" }));
  const passed = saved(choose(priya.lead, priya.vendor, yes, { kind: "not_for_me", reasonId: "no-need" }, now));
  assert.equal(passed.nameWasShown, undefined);
  assertHidden(priya, passed);
});

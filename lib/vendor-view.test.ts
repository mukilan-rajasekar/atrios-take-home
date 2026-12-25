// What a vendor can and can't see before a yes. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { answersThatFit } from "./answers-that-fit.ts";
import { getIntro } from "./data.ts";
import { choose, type Choice, type Saved } from "./rules.ts";
import { vendorView } from "./vendor-view.ts";

const { intro, lead, vendor } = getIntro("dana-marlow")!;
const now = new Date(2026, 11, 23, 12);
const sayYes: Choice = { kind: "yes" };
const wait: Choice = { kind: "not_now", triggerId: "renewal", date: "2027-06-01" };
const pass: Choice = { kind: "not_for_me", reasonId: "happy" };

function after(...choices: Choice[]): Saved {
  return choices.reduce<Saved>((saved, choice) => {
    if (choice.kind === "yes") saved = { ...saved, answers: answersThatFit(vendor) };
    const result = choose(lead, vendor, saved, choice, now);
    assert.ok(result.ok);
    return result.saved;
  }, {});
}
const see = (saved: Saved, at = now) => vendorView([{ intro, lead, saved }], at);

function assertHidden(view: ReturnType<typeof see>) {
  const everything = JSON.stringify(view);
  // The intro id counts too, because it has the lead's first name in it.
  for (const secret of [lead.name, lead.company, intro.tastemaker, intro.id, lead.id]) {
    assert.ok(!everything.includes(secret), `vendor can see "${secret}"`);
  }
}

test("a yes shows the name, company, tastemaker and answers", () => {
  const [call] = see(after(sayYes)).calls;
  assert.equal(call.name, "Dana Whitlock");
  assert.equal(call.company, "Fernlight");
  assert.equal(call.tastemaker, "Sam Ortega");
  assert.equal(call.confirmed.length, vendor.dealBreakers.length);
  assert.equal(call.confirmed[1], "How many US employees do you have? 1 to 10");
});

test("a hold shows what they're waiting for, not who they are", () => {
  const view = see(after(wait));
  assertHidden(view);
  assert.equal(view.parked[0].about, "Founder, 4 people");
  assert.equal(view.parked[0].trigger, "Our current payroll contract comes up for renewal");
});

test("a pass shows the reason, not who they are", () => {
  const view = see(after(pass));
  assertHidden(view);
  assert.deepEqual(view.passed, [{ about: "Founder, 4 people", reason: "We already use something we're happy with" }]);
});

test("no answer and an expired hold only show up as counts", () => {
  assertHidden(see({}));
  assert.equal(see({}).deciding, 1);
  const expired = see(after(wait), new Date(2027, 11, 1));
  assertHidden(expired);
  assert.equal(expired.expired, 1);
});

test("taking back a yes hides the name again, and remembers it was shown", () => {
  for (const saved of [after(sayYes, wait), after(sayYes, pass), after(sayYes, wait, pass)]) {
    assertHidden(see(saved));
    assert.equal(saved.nameWasShown, true);
  }
  assert.equal(after(wait, pass).nameWasShown, undefined);
});

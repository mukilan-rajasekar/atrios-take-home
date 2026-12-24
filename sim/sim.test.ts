// Checks single leads against answers worked out by hand. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { vendors, type Need } from "../lib/data.ts";
import { assumptions, defaults, withValue, type Values } from "./assumptions.ts";
import { average, byKind, manyRuns, measure, oneRun } from "./measure.ts";
import { makePerson, randomFrom, type Kind, type Person } from "./people.ts";
import { play } from "./play.ts";
import saved from "./results.json" with { type: "json" };

const marlow = vendors.find((v) => v.id === "marlow")!; // Pays $200.
const allFalse = Object.fromEntries(vendors.flatMap((v) => v.dealBreakers.map((d) => [d.id, false])));

function person(kind: Kind, hourly: number, more: Partial<Person> & { listed?: Need[] } = {}): Person {
  const { listed = kind === "now" || kind === "later" ? ["payroll"] : [], ...rest } = more;
  return {
    kind,
    vendor: marlow,
    lead: { id: "x", name: "x", company: "x", about: "x", demo: { title: "", tryThis: "" }, intake: { needs: listed, applies: allFalse } },
    needsNow: new Set<Need>(kind === "now" ? ["payroll"] : []),
    linesThatApply: new Set(),
    liar: false,
    hourly,
    reads: true,
    eventHappens: true,
    comesBack: true,
    luck: { call: 0.5, swapCall: 0.5, decline: 0.9, caught: 0.5 },
    ...rest,
  };
}
const run = (p: Person, rules: "today" | "new" | "listOnly", v: Values = defaults) => play(p, rules, v, vendors);

test("the four kinds of lead add up to 100%, even when one changes", () => {
  for (const v of [defaults, withValue("shareRewardOnly", 0.5)]) {
    assert.ok(Math.abs(v.shareNow + v.shareLater + v.shareNoNeed + v.shareRewardOnly - 1) < 1e-9);
  }
  for (const a of Object.values(assumptions)) assert.ok(a.low <= a.value && a.value <= a.high);
});

test("a buyer with a real need takes the call under every set of rules", () => {
  // 200 - 45 minutes at $100 (75) + 70% of 300 (210) = 335.
  for (const rules of ["today", "new", "listOnly"] as const) {
    assert.deepEqual(run(person("now", 100), rules).calls, [{ good: true, reward: 200, vendorPays: 500, how: "yes" }]);
  }
});

test("a lead with no need and cheap time still takes a bad call", () => {
  // 200 - 75 + 5% of 300 (15) = 140. Passing is worth 0, because nothing else is on their list.
  // It isn't on their list of needs, so the vendor may decline. This one doesn't.
  assert.deepEqual(run(person("noNeed", 100), "new").calls, [{ good: false, reward: 200, vendorPays: 500, how: "yes" }]);
});

test("a lead with no need and expensive time passes", () => {
  // 200 - 300 + 15 is less than 0.
  for (const rules of ["today", "new"] as const) assert.equal(run(person("noNeed", 400), rules).calls.length, 0);
});

test("the vendor declines the same mismatched lead under every set of rules", () => {
  const p = person("rewardOnly", 50, { luck: { call: 0.5, swapCall: 0.5, decline: 0.4, caught: 0.5 } });
  for (const rules of ["today", "new", "listOnly"] as const) {
    assert.ok(run(p, rules).declined);
    assert.equal(run(p, rules).calls.length, 0);
  }
  // Lying at sign-up hides the mismatch.
  const liar = { ...p, liar: true, lead: { ...p.lead, intake: { needs: ["payroll" as Need], applies: allFalse } } };
  assert.equal(run(liar, "new").calls.length, 1);
});

test("a buyer who's early waits only if waiting is worth more", () => {
  // At $200 an hour: now is 200 - 150 + 30 = 80.
  // Later is 0.7 x 0.9 x (half of 200 - 150 + 210 = 260, half of 80) = 107. So they wait.
  const waits = run(person("later", 200), "new");
  assert.ok(waits.held);
  assert.deepEqual(waits.calls, [{ good: true, reward: 200, vendorPays: 500, how: "hold" }]);
  // At $50 an hour: now is 192.50, later is 0.63 x (372.50 + 192.50) / 2 = 178. So they take the money now.
  const now = run(person("later", 50), "new");
  assert.ok(!now.held);
  assert.deepEqual(now.calls, [{ good: false, reward: 200, vendorPays: 500, how: "yes" }]);
});

test("someone who waited can still take the call when nothing happened", () => {
  const p = run(person("later", 200, { eventHappens: false }), "new");
  assert.deepEqual(p.calls, [{ good: false, reward: 200, vendorPays: 500, how: "hold" }]);
  assert.equal(run(person("later", 200, { comesBack: false }), "new").calls.length, 0);
});

test("reading about a line that applies can stop a call", () => {
  // They think it's worth 200 - 262.50 + 210 = 147.50. With the line it's 200 - 262.50 + 15, so they pass.
  const p = person("now", 350, { linesThatApply: new Set(["no-employees"]) });
  assert.equal(run(p, "today").calls.length, 1);
  assert.equal(run(p, "listOnly").calls.length, 0);
  assert.equal(run(p, "new").calls.length, 0);
  assert.equal(run({ ...p, reads: false }, "listOnly").calls.length, 1);
});

test("a lead who needs something else can swap", () => {
  // Insurance pays $100. 100 - 262.50 + 210 = 47.50, so they take it.
  const p = person("noNeed", 350, { listed: ["insurance"], needsNow: new Set<Need>(["insurance"]) });
  assert.deepEqual(run(p, "new").calls, [{ good: true, reward: 100, vendorPays: 250, how: "swap" }]);
  assert.equal(run(p, "today").calls.length, 0);
});

test("the hope of a swap can beat a bad call", () => {
  // At $230 an hour: the call is 0.5 x (200 - 172.50 + 15) - 11.50 = 9.75.
  // The hope of a swap is 0.3 x (200 - 172.50 + 210) = 71.25. So they pass.
  const p = person("noNeed", 230, { listed: ["insurance"], needsNow: new Set<Need>(["insurance"]) });
  assert.equal(run(p, "today").calls[0].how, "yes");
  assert.equal(run(p, "new").calls[0].how, "swap");
});

test("the same seed gives the same result, and every call is good or wasted", () => {
  const a = oneRun(7, defaults, "random", 200);
  assert.deepEqual(a, oneRun(7, defaults, "random", 200));
  for (const t of Object.values(a)) assert.equal(t.good + t.wasted, t.calls);
});

test("changing the share of liars doesn't change who the leads are", () => {
  const make = (liars: number) => {
    const random = randomFrom(3);
    return Array.from({ length: 300 }, () => makePerson(random, withValue("liars", liars), vendors, "random"));
  };
  const honest = make(0);
  const lying = make(1);
  assert.ok(honest.every((p) => !p.liar) && lying.every((p) => p.liar));
  honest.forEach((p, i) => {
    assert.equal(p.kind, lying[i].kind);
    assert.deepEqual(p.linesThatApply, lying[i].linesThatApply);
    assert.equal(p.hourly, lying[i].hourly);
  });
});

test("the saved results are what this code gives", () => {
  // If this fails, the rules changed. Run: npm run simulate
  assert.deepEqual(measure(average(manyRuns(defaults))), saved.headline.main);
});

test("the split by kind of lead adds up to the totals", () => {
  const split = Object.values(byKind(defaults, 5));
  const totals = average(manyRuns(defaults, "random", 5));
  for (const rules of ["today", "new"] as const) {
    for (const key of ["good", "wasted"] as const) {
      const sum = split.reduce((s, k) => s + k[rules][key], 0);
      assert.ok(Math.abs(sum - totals[rules][key]) < 1e-6);
    }
  }
});

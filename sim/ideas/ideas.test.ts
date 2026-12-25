// Checks the second round of the simulation. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { vendors } from "../../lib/data.ts";
import { defaults, withValue } from "../assumptions.ts";
import { makePerson, randomFrom, type Person } from "../people.ts";
import { play } from "../play.ts";
import { CHOSEN, find, ideas, NEXT } from "./list.ts";
import { drawExtra, g0, playIdea, type Extra, type Idea } from "./play.ts";
import saved from "./results.json" with { type: "json" };
import { runIdea } from "./run.ts";

/** Every lead in a run, with their dice. */
function people(count: number, v = defaults): [Person, Extra][] {
  const random = randomFrom(7);
  const more = randomFrom(8);
  return Array.from({ length: count }, () => [makePerson(random, v, vendors, "random"), drawExtra(more)]);
}

test("with no ideas switched on, every lead gets the same calls as in the first round", () => {
  for (const v of [defaults, withValue("liars", 1), withValue("reads", 0.5), withValue("declines", 1)]) {
    for (const base of ["today", "new", "listOnly"] as const) {
      for (const [p, x] of people(2000, v)) {
        const before = play(p, base, v, vendors).calls.map((c) => [c.good, c.reward, c.vendorPays, c.how]);
        const now = playIdea(p, x, { base }, v, g0, vendors, 0).calls.map((c) => [c.good, c.reward, c.vendorPays, c.how]);
        assert.deepEqual(now, before);
      }
    }
  }
});

test("a reward-only lead comes for cash, but not for credit they can't use", () => {
  const [found, x] = people(5000).find(([p]) => p.kind === "rewardOnly" && p.liar && p.vendor.id === "marlow" && p.hourly > 60)!;
  const p = { ...found, linesThatApply: new Set<string>() };
  const calls = (idea: Idea) => playIdea(p, x, idea, defaults, g0, vendors, 0).calls.length;
  assert.equal(calls({ base: "new" }), 1);
  // 5% of $400 is $20, plus 5% of $300. Their time is worth at least $45.
  assert.equal(calls({ base: "new", pay: "credit" }), 0);
});

test("credit costs the vendor its full value only if the lead buys", () => {
  const paid = new Set<number>();
  for (const [p, x] of people(5000)) {
    if (p.vendor.id !== "marlow") continue;
    for (const c of playIdea(p, x, { base: "today", pay: "credit" }, defaults, g0, vendors, 0).calls) paid.add(c.reward);
  }
  assert.deepEqual([...paid].sort((a, b) => a - b), [20, 400]);
});

test("the saved results are what this code gives", () => {
  // If this fails, the rules changed. Run: npm run simulate:ideas
  assert.deepEqual(saved.ideas.map((i) => i.name), ideas.map((i) => i.name));
  for (const name of [CHOSEN, NEXT]) assert.deepEqual(runIdea(name), saved.ideas.find((i) => i.name === name));
});

test("the app's version pays cash, and misses only the mark about reward-only leads", () => {
  assert.equal(find(CHOSEN).pay, undefined);
  assert.deepEqual(saved.ideas.find((i) => i.name === CHOSEN)!.missed, [6]);
});

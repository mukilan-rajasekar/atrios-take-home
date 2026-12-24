// Adds up what happened and checks it against the five cutoffs in DECISIONS.md, entry 5.

import { vendors as appVendors } from "../lib/data.ts";
import { withValue, defaults, type Values } from "./assumptions.ts";
import { makePerson, randomFrom, type Kind, type LiarOrder } from "./people.ts";
import { play, type Rules } from "./play.ts";

export const LEADS = 1000;
export const RUNS = 200;

export type Totals = {
  calls: number;
  good: number;
  wasted: number;
  /** What vendors pay for calls. */
  bounties: number;
  /** Bounties plus the vendor's own time. */
  cost: number;
  rewards: number;
  rewardOnlyLeads: number;
  rewardOnlyRewards: number;
  held: number;
  callsAfterHold: number;
  goodAfterHold: number;
  offeredSwap: number;
  callsAfterSwap: number;
  goodAfterSwap: number;
  declined: number;
};
export type Result = Record<Rules, Totals>;

const empty = (): Totals => ({
  calls: 0, good: 0, wasted: 0, bounties: 0, cost: 0, rewards: 0, rewardOnlyLeads: 0, rewardOnlyRewards: 0,
  held: 0, callsAfterHold: 0, goodAfterHold: 0, offeredSwap: 0, callsAfterSwap: 0, goodAfterSwap: 0, declined: 0,
}); // prettier-ignore

const allRules: Rules[] = ["today", "new", "listOnly"];

/** One run: the same leads through each set of rules. */
export function oneRun(seed: number, v: Values, order: LiarOrder = "random", leads = LEADS): Result {
  const vendors = appVendors.map((x) => ({ ...x, reward: x.reward * v.reward }));
  const result: Result = { today: empty(), new: empty(), listOnly: empty() };
  const random = randomFrom(seed);
  for (let i = 0; i < leads; i++) {
    const person = makePerson(random, v, vendors, order);
    for (const rules of allRules) {
      const t = result[rules];
      const o = play(person, rules, v, vendors);
      const reward = o.calls.reduce((sum, c) => sum + c.reward, 0);
      t.rewards += reward;
      if (person.kind === "rewardOnly") {
        t.rewardOnlyLeads++;
        t.rewardOnlyRewards += reward;
      }
      if (o.held) t.held++;
      if (o.offeredSwap) t.offeredSwap++;
      if (o.declined) t.declined++;
      for (const c of o.calls) {
        t.calls++;
        if (c.good) t.good++;
        else t.wasted++;
        t.bounties += c.vendorPays;
        t.cost += c.vendorPays + v.vendorTime;
        if (c.how === "hold") {
          t.callsAfterHold++;
          if (c.good) t.goodAfterHold++;
        }
        if (c.how === "swap") {
          t.callsAfterSwap++;
          if (c.good) t.goodAfterSwap++;
        }
      }
    }
  }
  return result;
}

const kinds: Kind[] = ["now", "later", "noNeed", "rewardOnly"];

/** The same runs, split by kind of lead. Averages per run. */
export function byKind(v: Values, runs = RUNS, leads = LEADS) {
  const vendors = appVendors.map((x) => ({ ...x, reward: x.reward * v.reward }));
  const none = () => ({ good: 0, wasted: 0, goodFirstTry: 0, goodAfterHold: 0, goodAfterSwap: 0, rewards: 0 });
  const result = Object.fromEntries(kinds.map((k) => [k, { leads: 0, today: none(), new: none() }])) as Record<
    Kind,
    { leads: number; today: ReturnType<typeof none>; new: ReturnType<typeof none> }
  >;
  for (let seed = 1; seed <= runs; seed++) {
    const random = randomFrom(seed);
    for (let i = 0; i < leads; i++) {
      const person = makePerson(random, v, vendors, "random");
      const row = result[person.kind];
      row.leads += 1 / runs;
      for (const rules of ["today", "new"] as const) {
        for (const c of play(person, rules, v, vendors).calls) {
          const t = row[rules];
          t.rewards += c.reward / runs;
          if (!c.good) t.wasted += 1 / runs;
          else {
            t.good += 1 / runs;
            t[({ yes: "goodFirstTry", hold: "goodAfterHold", swap: "goodAfterSwap" } as const)[c.how]] += 1 / runs;
          }
        }
      }
    }
  }
  return result;
}

export function manyRuns(v: Values, order: LiarOrder = "random", runs = RUNS): Result[] {
  return Array.from({ length: runs }, (_, i) => oneRun(i + 1, v, order));
}

/** Averages the runs. */
export function average(results: Result[]): Result {
  const mean = (rules: Rules) =>
    Object.fromEntries(
      Object.keys(empty()).map((k) => [k, results.reduce((s, r) => s + r[rules][k as keyof Totals], 0) / results.length]),
    ) as Totals;
  return { today: mean("today"), new: mean("new"), listOnly: mean("listOnly") };
}

/** The numbers the cutoffs are about. Changes are shares: -0.25 is a 25% fall. */
export function measure(r: Result) {
  const change = (a: number, b: number) => (a === 0 ? 0 : b / a - 1);
  const perGood = (t: Totals) => (t.good === 0 ? Infinity : t.cost / t.good);
  const drop = perGood(r.today) - perGood(r.new);
  const listDrop = perGood(r.today) - perGood(r.listOnly);
  return {
    wastedChange: change(r.today.wasted, r.new.wasted),
    goodChange: change(r.today.good, r.new.good),
    rewardOnlyToday: r.today.rewardOnlyRewards / Math.max(1e-9, r.today.rewardOnlyLeads),
    rewardOnlyNew: r.new.rewardOnlyRewards / Math.max(1e-9, r.new.rewardOnlyLeads),
    costPerGood: { today: perGood(r.today), new: perGood(r.new), listOnly: perGood(r.listOnly) },
    bountiesChange: change(r.today.bounties, r.new.bounties),
    /** How much of the drop in cost per good call the list gets on its own. Null if there's no drop. */
    listShare: drop > 0 ? listDrop / drop : null,
  };
}
export type Measures = ReturnType<typeof measure>;

/** true means missed. */
export type Missed = [boolean, boolean, boolean, boolean, boolean];

const missesWasted = (m: Measures) => m.wastedChange > -0.25;
const missesGood = (m: Measures) => m.goodChange < -0.05;

/** Runs the main case plus the two weaker cases that cutoff 4 needs. */
export function check(v: Values, order: LiarOrder = "random", runs = RUNS) {
  const results = manyRuns(v, order, runs);
  const main = measure(average(results));
  const halfRead = measure(average(manyRuns(withValue("reads", 0.5, v), order, runs)));
  const fewEvents = measure(average(manyRuns(withValue("eventHappens", 0.33, v), order, runs)));
  const missed: Missed = [
    missesWasted(main),
    missesGood(main),
    main.rewardOnlyNew > main.rewardOnlyToday + 1e-9,
    [halfRead, fewEvents].some((m) => missesWasted(m) || missesGood(m)),
    main.listShare === null || main.listShare >= 0.8,
  ];
  return { results, main, halfRead, fewEvents, missed };
}

export { defaults };

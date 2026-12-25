// Runs ideas on the same leads and checks each one against the pass marks in DECISIONS.md, entry 16.

import { vendors as appVendors } from "../../lib/data.ts";
import { withValue, type Values } from "../assumptions.ts";
import { makePerson, randomFrom, type Kind, type LiarOrder } from "../people.ts";
import { drawExtra, playIdea, type G, type Idea } from "./play.ts";

const kinds: Kind[] = ["now", "later", "noNeed", "rewardOnly"];
const tally = () => ({ leads: 0, calls: 0, good: 0, first: 0, wasted: 0, rewards: 0, cost: 0, bounties: 0, wastedHours: 0, takers: 0 });
type T = ReturnType<typeof tally>;
export type Sum = T & { by: Record<Kind, T> };

/** Per run of 1,000 leads. */
export function runIdeas(ideas: Idea[], v: Values, g: G, order: LiarOrder, from: number, runs: number, leads = 1000): Sum[] {
  const vendors = appVendors.map((y) => ({ ...y, reward: y.reward * v.reward }));
  const mean = vendors.reduce((s, y) => s + y.reward, 0) / vendors.length;
  const sums = ideas.map(() => ({ ...tally(), by: Object.fromEntries(kinds.map((k) => [k, tally()])) as Record<Kind, T> }));
  for (let seed = from; seed < from + runs; seed++) {
    const r = randomFrom(seed), r2 = randomFrom(seed + 5_000_000);
    for (let i = 0; i < leads; i++) {
      const p = makePerson(r, v, vendors, order), x = drawExtra(r2);
      ideas.forEach((idea, j) => {
        const o = playIdea(p, x, idea, v, g, vendors, mean);
        for (const t of [sums[j], sums[j].by[p.kind]]) {
          t.leads += 1 / runs;
          if (o.calls.length) t.takers += 1 / runs;
          t.rewards += o.other / runs; t.cost += o.other / runs; t.bounties += o.other / runs;
          for (const c of o.calls) {
            t.calls += 1 / runs; t.rewards += c.reward / runs; t.bounties += c.vendorPays / runs;
            t.cost += (c.vendorPays + v.vendorTime * (c.minutes / v.callMinutes)) / runs;
            if (c.good) { t.good += 1 / runs; if (c.how === "yes") t.first += 1 / runs; }
            else { t.wasted += 1 / runs; t.wastedHours += c.minutes / 60 / runs; }
          }
        }
      });
    }
  }
  return sums;
}

const TODAY: Idea = { base: "today" }, FAIR: Idea = { base: "fairToday" }, LIST: Idea = { base: "listOnly" };
const ch = (a: number, b: number) => (a ? b / a - 1 : 0);
const cpg = (t: T) => t.cost / t.good;

/** Every idea against today and fair today, with all eight pass marks. true means passed. */
export function judge(ideas: Idea[], v: Values, g: G, o: { from: number; runs: number; order?: LiarOrder; quick?: boolean }) {
  const all = [TODAY, FAIR, LIST, ...ideas];
  const order = o.order ?? "random";
  const go = (vv: Values, ord: LiarOrder = order) => runIdeas(all, vv, g, ord, o.from, o.runs);
  const main = go(v);
  const half = o.quick ? null : go(withValue("reads", 0.5, v));
  const few = o.quick ? null : go(withValue("eventHappens", 0.33, v));
  const liar = o.quick ? null : go(v, "rewardOnlyFirst");
  const both = (s: Sum[], i: number, b: number) => ({ w: ch(s[b].wasted, s[i].wasted), good: ch(s[b].good, s[i].good) });
  const ok = (m: { w: number; good: number }) => m.w <= -0.25 && m.good >= -0.05;
  return { today: main[0], fair: main[1], ideas: ideas.map((idea, k) => {
    const i = k + 3, s = main[i];
    const against = (b: number) => {
      const m = both(main, i, b);
      const drop = cpg(main[b]) - cpg(s);
      const marks: (boolean | null)[] = [
        m.w <= -0.25, m.good >= -0.05,
        s.by.rewardOnly.rewards <= main[0].by.rewardOnly.rewards + 1e-9,
        half && few ? ok(both(half, i, b)) && ok(both(few, i, b)) : null,
        drop > 0 && (cpg(main[b]) - cpg(main[2])) / drop < 0.8,
        s.by.rewardOnly.wasted <= 0.5 * main[b].by.rewardOnly.wasted,
        s.by.now.good >= 0.95 * main[b].by.now.good,
        liar ? ok(both(liar, i, b)) : null,
      ];
      return { ...m, half: half && both(half, i, b), few: few && both(few, i, b), liar: liar && both(liar, i, b), marks };
    };
    return { idea, sum: s, cpg: cpg(s), vsToday: against(0), vsFair: against(1) };
  }) };
}

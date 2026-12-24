// Runs the simulation and saves the numbers the results page shows. Run with: npm run simulate
// The same code always gives the same numbers.

import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { assumptions, defaults, withValue, type Key, type Values } from "./assumptions.ts";
import { average, byKind, check, LEADS, measure, RUNS, type Missed } from "./measure.ts";
import type { LiarOrder } from "./people.ts";

type Job = { v: Values; order: LiarOrder; spread?: boolean };

function work({ v, order, spread }: Job) {
  const { results, main, halfRead, fewEvents, missed } = check(v, order);
  return {
    main,
    halfRead,
    fewEvents,
    missed,
    totals: average(results),
    // The middle 90% of the runs.
    spread: spread ? middle(results.map(measure)) : undefined,
  };
}

function middle(runs: ReturnType<typeof measure>[]) {
  const range = (pick: (m: ReturnType<typeof measure>) => number) => {
    const sorted = runs.map(pick).sort((a, b) => a - b);
    return [sorted[Math.floor(sorted.length * 0.05)], sorted[Math.ceil(sorted.length * 0.95) - 1]];
  };
  return {
    wastedChange: range((m) => m.wastedChange),
    goodChange: range((m) => m.goodChange),
    costToday: range((m) => m.costPerGood.today),
    costNew: range((m) => m.costPerGood.new),
    bountiesChange: range((m) => m.bountiesChange),
  };
}
type Done = ReturnType<typeof work>;

/** Shares the jobs between workers and keeps the answers in order. */
async function runAll(jobs: Job[]): Promise<Done[]> {
  const done: Done[] = [];
  let next = 0;
  const lane = () =>
    new Promise<void>((resolve, reject) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: "worker" });
      const send = () => {
        if (next >= jobs.length) return void worker.terminate().then(() => resolve());
        const id = next++;
        worker.once("message", (result: Done) => {
          done[id] = result;
          send();
        });
        worker.postMessage(jobs[id]);
      };
      worker.on("error", reject);
      send();
    });
  await Promise.all(Array.from({ length: Math.min(8, os.availableParallelism()) }, lane));
  return done;
}

async function main() {
  const shares = Array.from({ length: 21 }, (_, i) => i * 0.05);
  const orders: LiarOrder[] = ["random", "rewardOnlyFirst"];
  const keys = Object.keys(assumptions) as Key[];

  const jobs: Job[] = [
    { v: defaults, order: "random", spread: true },
    ...orders.flatMap((order) => shares.map((s) => ({ v: withValue("liars", s), order }))),
    ...keys.flatMap((k) =>
      [assumptions[k].low, assumptions[k].high].map((x) => ({ v: withValue(k, x), order: "random" as const })),
    ),
  ];
  const done = await runAll(jobs);
  const [headline] = done;

  const sweep = (start: number) =>
    shares.map((share, i) => {
      const { main, missed } = done[start + i];
      return { share, missed, wastedChange: main.wastedChange, goodChange: main.goodChange, costPerGood: main.costPerGood };
    });
  const liars = { random: sweep(1), rewardOnlyFirst: sweep(1 + shares.length) };
  /** The smallest share of liars where each cutoff is missed, or null if it never is. */
  const firstMiss = (points: { share: number; missed: Missed }[]) => ({
    any: points.find((p) => p.missed.some(Boolean))?.share ?? null,
    each: [0, 1, 2, 3, 4].map((c) => points.find((p) => p.missed[c])?.share ?? null),
  });

  const start = 1 + 2 * shares.length;
  const sensitivity = keys
    .map((key, i) => {
      const [low, high] = [done[start + 2 * i], done[start + 2 * i + 1]].map(({ main, missed }) => ({
        wastedChange: main.wastedChange,
        costNew: main.costPerGood.new,
        costChange: main.costPerGood.new / main.costPerGood.today - 1,
        missed,
      }));
      const flips = [0, 1, 2, 3, 4].filter(
        (c) => low.missed[c] !== headline.missed[c] || high.missed[c] !== headline.missed[c],
      );
      return { key, low, high, flips };
    })
    .sort((a, b) => swing(b) - swing(a));

  const output = {
    leads: LEADS,
    runs: RUNS,
    headline,
    kinds: byKind(defaults),
    liars: { ...liars, breaksAt: { random: firstMiss(liars.random), rewardOnlyFirst: firstMiss(liars.rewardOnlyFirst) } },
    sensitivity,
  };
  fs.writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(output, null, 1) + "\n");
  console.log("Saved sim/results.json");
}

/** How far wasted calls move between the low and high end. */
const swing = (s: { low: { wastedChange: number }; high: { wastedChange: number } }) =>
  Math.abs(s.high.wastedChange - s.low.wastedChange);

if (isMainThread) await main();
else if (workerData === "worker") parentPort!.on("message", (job: Job) => parentPort!.postMessage(work(job)));

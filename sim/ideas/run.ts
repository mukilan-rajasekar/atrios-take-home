// Runs the second round and saves what the results page shows. Run with: npm run simulate:ideas
// Takes about 4 minutes on 4 cores. The same code always gives the same numbers.

import fs from "node:fs";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import { assumptions, defaults, withValue, type Key, type Values } from "../assumptions.ts";
import { randomFrom } from "../people.ts";
import { CHOSEN, find, ideas, NEXT } from "./list.ts";
import { judge } from "./measure.ts";
import { g0, guesses, type G } from "./play.ts";

/** Fresh leads. The ideas were first compared on seeds 1 to 200, so a lucky one would show up here. */
export const FIRST_SEED = 100001;
export const RUNS = 200;
const WORLDS = 400;
const ANY_VENDOR = "Credit for any vendor + neutral questions";
const inWorlds = ["First version of the app", CHOSEN, "Questions + event holds + less cash", NEXT, ANY_VENDOR];

type Job =
  | { kind: "idea"; name: string }
  | { kind: "break"; guess: "creditFelt" | "creditResale"; at: number }
  | { kind: "single"; guess: string; at: number; v: Values; g: G }
  | { kind: "worlds"; from: number; to: number };

/** The numbers of the marks an idea missed, against today with a second chance. */
const missed = (marks: (boolean | null)[]) => marks.flatMap((ok, i) => (ok ? [] : [i + 1]));

export function runIdea(name: string) {
  const r = judge([find(name)], defaults, g0, { from: FIRST_SEED, runs: RUNS });
  const [{ sum, vsFair }] = r.ideas;
  return { name, later: !!find(name).later, ...short(sum), missed: missed(vsFair.marks) };
}
type Sum = ReturnType<typeof judge>["fair"];
const short = (s: Sum) => ({
  good: s.good,
  wasted: s.wasted,
  rewardOnlyWasted: s.by.rewardOnly.wasted,
  costPerGood: s.cost / s.good,
  /** What Atrios and tastemakers earn. */
  income: s.bounties - s.rewards,
});

/** One world: every guess drawn from its range at the same time. */
function world(w: number) {
  const random = randomFrom(900000 + w);
  const between = (a: { low: number; high: number }) => a.low + random() * (a.high - a.low);
  const v: Values = { ...defaults };
  for (const k of Object.keys(assumptions) as Key[]) if (k !== "lieCaught") v[k] = between(assumptions[k]);
  const kinds = ["shareNow", "shareLater", "shareNoNeed", "shareRewardOnly"] as const;
  const total = kinds.reduce((sum, k) => sum + v[k], 0);
  for (const k of kinds) v[k] /= total;
  const g: G = { ...g0 };
  for (const k of Object.keys(guesses) as (keyof G)[]) g[k] = between(guesses[k]);
  const r = judge(inWorlds.map(find), v, g, { from: 200001 + w * 20, runs: 20 });
  const fair = r.fair.cost / r.fair.good;
  return r.ideas.map((x) => ({ marks: x.vsFair.marks.map(Boolean), cheaper: x.cpg < fair }));
}

function work(job: Job) {
  if (job.kind === "idea") return runIdea(job.name);
  if (job.kind === "worlds") return Array.from({ length: job.to - job.from }, (_, i) => world(job.from + i));
  if (job.kind === "single") {
    const [idea] = judge([find(CHOSEN)], job.v, job.g, { from: FIRST_SEED, runs: 60 }).ideas;
    return { guess: job.guess, at: job.at, wastedChange: idea.vsFair.w, missed: missed(idea.vsFair.marks) };
  }
  const r = judge([find(NEXT)], defaults, { ...g0, [job.guess]: job.at }, { from: FIRST_SEED, runs: 60 });
  return { guess: job.guess, at: job.at, missed: missed(r.ideas[0].vsFair.marks) };
}

async function runAll(jobs: Job[]) {
  const done: any[] = [];
  let next = 0;
  const lane = () =>
    new Promise<void>((resolve, reject) => {
      const worker = new Worker(fileURLToPath(import.meta.url), { workerData: "worker" });
      const send = () => {
        if (next >= jobs.length) return void worker.terminate().then(() => resolve());
        const id = next++;
        worker.once("message", (result) => {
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
  const steps = { creditFelt: [0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1], creditResale: [0.05, 0.1, 0.15, 0.2, 0.3, 0.5] };
  // Each guess the app depends on, at each end of its range, one at a time.
  const ends = ["low", "high"] as const;
  const singles: Job[] = [
    ...(Object.keys(assumptions) as Key[]).flatMap((k) =>
      ends.map((e) => ({ kind: "single" as const, guess: k, at: assumptions[k][e], v: withValue(k, assumptions[k][e]), g: g0 })),
    ),
    ...(["skippersAnswer", "guessRight"] as const).flatMap((k) =>
      ends.map((e) => ({ kind: "single" as const, guess: k, at: guesses[k][e], v: defaults, g: { ...g0, [k]: guesses[k][e] } })),
    ),
  ];
  const jobs: Job[] = [
    ...ideas.map((i) => ({ kind: "idea" as const, name: i.name })),
    ...(["creditFelt", "creditResale"] as const).flatMap((guess) =>
      steps[guess].map((at) => ({ kind: "break" as const, guess, at })),
    ),
    ...singles,
    ...Array.from({ length: WORLDS / 10 }, (_, i) => ({ kind: "worlds" as const, from: i * 10, to: i * 10 + 10 })),
  ];
  const done = await runAll(jobs);
  const pick = (kind: Job["kind"]) => done.filter((_, i) => jobs[i].kind === kind);
  const worlds = pick("worlds").flat() as ReturnType<typeof world>[];
  const share = (i: number, test: (x: ReturnType<typeof world>[number]) => boolean) =>
    worlds.filter((w) => test(w[i])).length / worlds.length;

  const { today, fair } = judge([], defaults, g0, { from: FIRST_SEED, runs: RUNS, quick: true });
  const output = {
    chosen: CHOSEN,
    next: NEXT,
    runs: RUNS,
    today: short(today),
    fairToday: short(fair),
    ideas: pick("idea"),
    /** How wrong a guess about credit can be before it misses a mark. */
    breaks: pick("break"),
    singles: pick("single"),
    worlds: {
      count: WORLDS,
      ideas: inWorlds.map((name, i) => ({
        name,
        wasted: share(i, (x) => x.marks[0]),
        good: share(i, (x) => x.marks[1]),
        five: share(i, (x) => x.marks.slice(0, 5).every(Boolean)),
        cheaper: share(i, (x) => x.cheaper),
        all: share(i, (x) => x.marks.every(Boolean)),
      })),
    },
  };
  fs.writeFileSync(new URL("./results.json", import.meta.url), JSON.stringify(output, null, 1) + "\n");
  console.log("Saved sim/ideas/results.json");
}

if (isMainThread) {
  if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
} else if (workerData === "worker") parentPort!.on("message", (job: Job) => parentPort!.postMessage(work(job)));

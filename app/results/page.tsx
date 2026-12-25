import type { Metadata } from "next";
import Link from "next/link";
import { assumptions, type Key } from "@/sim/assumptions";
import saved from "@/sim/results.json";
import { LiarChart } from "./liar-chart";
import { SecondRound } from "./second-round";

export const metadata: Metadata = { title: "Simulation results" };

const { headline, kinds, liars, sensitivity, leads, runs } = saved;
const { main, halfRead, fewEvents, missed, totals, spread } = headline;
const { random: breaks, rewardOnlyFirst: breaksFirst } = liars.breaksAt;

const percent = (x: number, digits = 1) => `${(Math.abs(x) * 100).toFixed(digits)}%`;
const change = (x: number) => (Math.abs(x) < 0.0005 ? "No change" : `${x < 0 ? "Down" : "Up"} ${percent(x)}`);
const dollars = (x: number) => `$${Math.round(x).toLocaleString("en-US")}`;
const count = (x: number) => Math.round(x).toLocaleString("en-US");
/** 0 to 100 as a share of liars, or never. */
const share = (x: number | null) => (x === null ? "Never" : `${Math.round(x * 100)}%`);

const kindNames = [
  ["later", "Would buy later"],
  ["now", "Buying now"],
  ["noNeed", "No need for this one"],
  ["rewardOnly", "Only here for the reward"],
] as const;
const all = Object.values(kinds);
const total = (pick: (k: (typeof all)[number]) => number) => all.reduce((sum, k) => sum + pick(k), 0);
const fewerWasted = total((k) => k.today.wasted - k.new.wasted);
const moreGood = total((k) => k.new.good - k.today.good);
const secondTry = total((k) => k.new.goodAfterHold + k.new.goodAfterSwap);

const cutoffs = [
  {
    name: "Wasted calls fall by at least 25%",
    result: change(main.wastedChange),
  },
  {
    name: "Good calls don't fall by more than 5%",
    result: change(main.goodChange),
  },
  {
    name: "Reward-only leads don't earn more than today",
    result: `${dollars(main.rewardOnlyNew)} each, ${dollars(main.rewardOnlyToday)} today`,
  },
  {
    name: "It still works when fewer people read, or fewer events happen",
    result: `Wasted calls down only ${percent(halfRead.wastedChange)} if half read, and ${percent(fewEvents.wastedChange)} if a third of events happen. Both need 25%`,
  },
  {
    name: "The list alone gets less than 80% of the benefit",
    result: main.listShare === null ? "There was no benefit to compare" : `It gets ${percent(main.listShare, 0)}`,
  },
];
const missedOnes = cutoffs.map((c, i) => ({ ...c, number: i + 1 })).filter((_, i) => missed[i]);
const flipsWasted = sensitivity.filter((s) => s.flips.includes(0)).length;
const missesFour = sensitivity.filter((s) => s.low.missed[3] && s.high.missed[3]).length;
const byCost = [...sensitivity].sort(
  (a, b) => Math.abs(b.high.costChange - b.low.costChange) - Math.abs(a.high.costChange - a.low.costChange),
);

export default function ResultsPage() {
  const worked = missedOnes.length === 0;
  return (
    <main className="wide">
      <header>
        <h1>Did it work?</h1>
        <p className="lead">
          <strong>The first version: {worked ? "yes, by the test we set before running it." : "no, not by the test we set before running it."}</strong>{" "}
          Wasted calls fell {percent(main.wastedChange)} and good calls rose {percent(main.goodChange)}
          {missed[3] && ", but that depends on enough people reading the page and enough events happening"}. So we changed it, and
          tested again.
        </p>
      </header>

      <SecondRound />

      <section>
        <h2>The first version, in full</h2>
        <p>
          It paid cash and showed a list of reasons not to take the call. These are the original results, from before any of the
          changes above. &quot;New rules&quot; here means that first version.
        </p>
      </section>

      <section className="answers">
        <article className="result">
          <h2>Cutoffs we missed: {missedOnes.length} of 5</h2>
          {missedOnes.map((c) => (
            <p key={c.number}>
              <strong>
                {c.number}. {c.name}.
              </strong>{" "}
              {c.result}.
            </p>
          ))}
        </article>
        <article className="result">
          <h2>Liars it takes to break it: {breaks.any === 0 ? "none" : share(breaks.any)}</h2>
          {breaks.any === 0 && (
            <p>
              Cutoff {breaks.each.indexOf(0) + 1} is missed even when nobody lies at sign-up. Setting that one aside, the next
              to go is the 25% fall in wasted calls. It&apos;s missed once {share(breaks.each[0])} of leads lie, or{" "}
              {share(breaksFirst.each[0])} if reward-only leads are the first to lie.
            </p>
          )}
        </article>
      </section>

      <section>
        <h2>Who it helps</h2>
        <p className="lead">
          <strong>
            Mostly people who would buy later. The new rules do nothing about people who are only here for the reward.
          </strong>
        </p>
        <p>
          Leads who would buy later account for{" "}
          {percent((kinds.later.today.wasted - kinds.later.new.wasted) / fewerWasted, 0)} of the drop in wasted calls and{" "}
          {percent((kinds.later.new.good - kinds.later.today.good) / moreGood, 0)} of the extra good calls. Reward-only leads
          take the same calls as before.
        </p>
        <table className="numbers">
          <thead>
            <tr>
              <th>For every {leads.toLocaleString("en-US")} leads</th>
              <th>Wasted calls, today to new</th>
              <th>Good calls, today to new</th>
            </tr>
          </thead>
          <tbody>
            {kindNames.map(([key, name]) => (
              <tr key={key}>
                <td>
                  {name}
                  <span className="muted">{count(kinds[key].leads)} leads</span>
                </td>
                <td>
                  {count(kinds[key].today.wasted)} to {count(kinds[key].new.wasted)}
                </td>
                <td>
                  {count(kinds[key].today.good)} to {count(kinds[key].new.good)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          <strong>The comparison isn&apos;t quite even.</strong> Our version of today&apos;s rules never gives anyone a second
          intro. The new rules give people another shot through holds and swaps, and {count(secondTry)} good calls came that
          way. Good calls on the first try went from {count(total((k) => k.today.goodFirstTry))} to{" "}
          {count(total((k) => k.new.goodFirstTry))}, so the whole rise comes from those second chances.
        </p>
      </section>

      <p>
        This is {leads.toLocaleString("en-US")} made-up leads, run {runs} times. Almost every number behind it is a guess, so it
        shows how the rules behave under our assumptions, not what would happen at Atrios.
      </p>

      <section>
        <h2>The five cutoffs</h2>
        <table>
          <thead>
            <tr>
              <th>Set before running</th>
              <th>What happened</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {cutoffs.map((c, i) => (
              <tr key={c.name}>
                <td>
                  {i + 1}. {c.name}
                </td>
                <td>{c.result}</td>
                <td className={missed[i] ? "bad" : "ok"}>{missed[i] ? "✕ Missed" : "✓ Met"}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Cutoff 3 is met only because nothing changed. The new rules don&apos;t stop reward-only leads. They take the same calls
          and earn the same money.
        </p>
        {spread && (
          <p>
            Cutoff 1 was close. In the middle 90% of runs, wasted calls fell between {percent(spread.wastedChange[1], 0)} and{" "}
            {percent(spread.wastedChange[0], 0)}, so some runs missed it.
          </p>
        )}
      </section>

      <section>
        <h2>Cost and calls</h2>
        <p>
          A good call costs vendors {dollars(main.costPerGood.new)}, down from {dollars(main.costPerGood.today)}. That counts
          what they pay and their own time. It also means vendors pay {percent(main.bountiesChange, 0)} less in bounties
          overall, which is money Atrios and tastemakers earn from.
        </p>
        <table className="numbers">
          <thead>
            <tr>
              <th>For every {leads.toLocaleString("en-US")} leads</th>
              <th>Today</th>
              <th>New rules</th>
              <th>List only</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ["Calls", (t) => count(t.calls)],
                ["Good calls", (t) => count(t.good)],
                ["Wasted calls", (t) => count(t.wasted)],
                ["Turned down by the vendor", (t) => count(t.declined)],
                ["Bounties vendors pay", (t) => dollars(t.bounties)],
                ["Rewards leads get", (t) => dollars(t.rewards)],
                ["Cost per good call", (t) => dollars(t.cost / t.good)],
              ] as [string, (t: typeof totals.today) => string][]
            ).map(([name, value]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{value(totals.today)}</td>
                <td>{value(totals.new)}</td>
                <td>{value(totals.listOnly)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p>
          Under the new rules, {count(totals.new.callsAfterHold)} calls came after a hold and{" "}
          {count(totals.new.goodAfterHold)} of them were good. Another {count(totals.new.callsAfterSwap)} came from swaps, and{" "}
          {count(totals.new.goodAfterSwap)} of those were good.
        </p>
      </section>

      <section>
        <h2>What happens as more people lie at sign-up</h2>
        <LiarChart random={liars.random} rewardOnlyFirst={liars.rewardOnlyFirst} />
        <details>
          <summary>See when each cutoff is missed</summary>
          <table className="numbers">
            <thead>
              <tr>
                <th>Smallest share of liars that misses it</th>
                <th>Anyone lies</th>
                <th>Reward-only first</th>
              </tr>
            </thead>
            <tbody>
              {cutoffs.map((c, i) => (
                <tr key={c.name}>
                  <td>
                    {i + 1}. {c.name}
                  </td>
                  <td>{share(breaks.each[i])}</td>
                  <td>{share(breaksFirst.each[i])}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <details>
          <summary>See every point</summary>
          <table className="numbers">
            <thead>
              <tr>
                <th>Liars</th>
                <th>Wasted calls, anyone lies</th>
                <th>Wasted calls, reward-only first</th>
              </tr>
            </thead>
            <tbody>
              {liars.random.map((p, i) => (
                <tr key={i}>
                  <td>{share(p.share)}</td>
                  <td>{change(p.wastedChange)}</td>
                  <td>{change(liars.rewardOnlyFirst[i].wastedChange)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section>
        <h2>Which guesses matter most</h2>
        <p>
          We moved each guess to the low and high end of its range, one at a time. Because cutoff 1 was so close,{" "}
          {flipsWasted} of the {sensitivity.length} are enough to make us miss it. Cutoff 4 is
          missed at both ends of {missesFour === sensitivity.length ? "every range" : `${missesFour} of them`}. The ones that move cost per good call most are:{" "}
          {byCost
            .slice(0, 3)
            .map((s) => assumptions[s.key as Key].label.toLowerCase())
            .join("; ")}
          .
        </p>
        <Guesses rows={sensitivity.slice(0, 8)} />
        <details>
          <summary>See the other {sensitivity.length - 8}</summary>
          <Guesses rows={sensitivity.slice(8)} />
        </details>
      </section>

      <footer className="demo">
        <p>
          The cutoffs and every assumption were written down before the simulation was run. They&apos;re in DECISIONS.md, entries
          5 and 12. To run it again, use <code>npm run simulate</code>.
        </p>
        <Link href="/" className="link">
          Back to the demo
        </Link>
      </footer>
    </main>
  );
}

function Guesses({ rows }: { rows: typeof sensitivity }) {
  return (
    <table className="numbers">
      <thead>
        <tr>
          <th>Guess, and the range we tried</th>
          <th>Wasted calls, low to high</th>
          <th>Cost per good call, low to high</th>
          <th>Cutoffs that change</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => {
          const a = assumptions[s.key as Key];
          return (
            <tr key={s.key}>
              <td>
                {a.label}
                <span className="muted">
                  {show(a.low, a.unit)} to {show(a.high, a.unit)}, we used {show(a.value, a.unit)}
                </span>
              </td>
              <td>
                {signed(s.low.wastedChange)} to {signed(s.high.wastedChange)}
              </td>
              <td>
                {signed(s.low.costChange)} to {signed(s.high.costChange)}
              </td>
              <td>{s.flips.length ? s.flips.map((c) => c + 1).join(", ") : "None"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

const signed = (x: number) => `${x < 0 ? "−" : "+"}${percent(x, 0)}`;

function show(value: number, unit: string) {
  if (unit === "%") return `${Math.round(value * 100)}%`;
  if (unit === "$") return dollars(value);
  return `${value}${unit}`;
}

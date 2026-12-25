import saved from "@/sim/ideas/results.json";

const { chosen, next, today, fairToday, ideas, breaks, singles, worlds, runs } = saved;
const find = (name: string) => ideas.find((i) => i.name === name)!;
const now = find(chosen);
const credit = find(next);
const first = find("First version of the app");
const alone = find("Today's rules + credit, without our app");

const count = (x: number) => Math.round(x).toLocaleString("en-US");
const dollars = (x: number) => `$${count(x)}`;
const percent = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
const against = (key: "wasted" | "good" | "income" | "rewardOnlyWasted", i: typeof now) => i[key] / fairToday[key] - 1;

const marks = [
  "Wasted calls fall by at least 25%",
  "Good calls don't fall by more than 5%",
  "Reward-only leads don't earn more than today",
  "Marks 1 and 2 hold when half read, or a third of events happen",
  "The list alone gets less than 80% of the benefit",
  "Wasted calls from reward-only leads fall by at least half",
  "Good calls from people buying now don't fall by more than 5%",
  "Marks 1 and 2 hold when every reward-only lead lies at sign-up",
];
/** Guesses that make the app miss one of the five original cutoffs when only that guess is wrong. */
const breaksFive = singles.filter((x) => x.missed.some((m) => m <= 5)).length;
/** With credit, buyers leave below this much of its face value, and reward-only leads come back above that much. */
const feltTooLow = Math.max(...breaks.filter((b) => b.guess === "creditFelt" && b.missed.length).map((b) => b.at));
const resaleTooHigh = Math.min(...breaks.filter((b) => b.guess === "creditResale" && b.missed.length).map((b) => b.at));
const nowWorlds = worlds.ideas.find((i) => i.name === chosen)!;

export function SecondRound() {
  const rows: [string, (i: Omit<typeof now, "name" | "later" | "missed">) => string][] = [
    ["Good calls", (i) => count(i.good)],
    ["Wasted calls", (i) => count(i.wasted)],
    ["Wasted by reward-only leads", (i) => count(i.rewardOnlyWasted)],
    ["Vendors' cost per good call", (i) => dollars(i.costPerGood)],
    ["What Atrios and tastemakers earn", (i) => dollars(i.income)],
  ];
  return (
    <>
      <section>
        <h2>What we changed after that</h2>
        <p className="lead">
          <strong>We ask neutral questions instead of showing a list people can skip.</strong> In the simulation, that now passes
          all five original cutoffs. The reward is still cash.
        </p>
        <p className="lead">
          <strong>It still barely stops people who only want the reward.</strong> Their wasted calls go from{" "}
          {count(fairToday.rewardOnlyWasted)} to {count(now.rewardOnlyWasted)}.
        </p>
        <p>
          We tried {ideas.length} versions on the same leads, then ran them all again on fresh ones. This time today&apos;s
          rules get a second intro too, so the comparison is fairer.
        </p>
        <table className="numbers">
          <thead>
            <tr>
              <th>For every 1,000 leads</th>
              <th>Today, with a second intro</th>
              <th>First version</th>
              <th>The app now</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([name, value]) => (
              <tr key={name}>
                <td>{name}</td>
                <td>{value(fairToday)}</td>
                <td>{value(first)}</td>
                <td>{value(now)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>What could be wrong with it</h3>
        <ul>
          <li>
            <strong>It misses the mark we added for reward-only leads.</strong> We wanted their wasted calls cut in half. They
            fell {percent(against("rewardOnlyWasted", now))}.
          </li>
          <li>
            <strong>Atrios and tastemakers still earn {percent(against("income", now))} less</strong> at today&apos;s fees,
            because there are fewer calls.
          </li>
          <li>
            <strong>Several wrong guesses at once can break it.</strong>{" "}
            {breaksFive === 0 ? "No single guess" : `${breaksFive} of the ${singles.length} single changes`} we tried made it
            miss an original cutoff. But in {worlds.count} random versions of all our guesses together, all five held in only{" "}
            {percent(nowWorlds.five)}.
          </li>
          <li>
            <strong>We chose it after seeing the results.</strong> It was on the list before we ran anything, but nobody has
            tested it on real people.
          </li>
        </ul>
      </section>

      <section>
        <h2>What we&apos;d test next with real leads: credit instead of cash</h2>
        <p>
          The strongest version in the simulation paid leads in credit with that vendor, on top of the same questions. It cut
          reward-only waste from {count(fairToday.rewardOnlyWasted)} to {count(credit.rewardOnlyWasted)}, and all wasted calls by{" "}
          {percent(against("wasted", credit))}. We built it, then went back to cash:
        </p>
        <ul>
          <li>
            <strong>Credit does most of the work, not our app.</strong> On today&apos;s rules, credit alone cuts wasted calls{" "}
            {percent(against("wasted", alone))}.
          </li>
          <li>
            <strong>Atrios and tastemakers would earn {percent(against("income", credit))} less</strong> at today&apos;s fees.
          </li>
          <li>
            <strong>It&apos;s close to what Atrios already does.</strong> Leads who sign up with a vendor through{" "}
            <a href="https://www.atrios.com">Atrios</a> already get perks like credits, cash bonuses and months free.
          </li>
          <li>
            <strong>It depends on what credit is worth to people.</strong> We lose too many real buyers if they count it at{" "}
            {percent(feltTooLow)} of its value or less. Reward-only leads come back if they can get {percent(resaleTooHigh)} of
            its value.
          </li>
        </ul>
        <p>Only real leads can answer that last one, so a small test of cash against credit comes first.</p>
      </section>

      <details>
        <summary>See all {ideas.length} versions</summary>
        <table className="numbers">
          <thead>
            <tr>
              <th>Version</th>
              <th>Good</th>
              <th>Wasted</th>
              <th>Cost per good call</th>
              <th>Marks missed</th>
            </tr>
          </thead>
          <tbody>
            {[...ideas]
              .sort((a, b) => a.missed.length - b.missed.length || a.costPerGood - b.costPerGood)
              .map((i) => (
                <tr key={i.name}>
                  <td>
                    {i.name}
                    {i.name === chosen && <span className="muted">In the app now</span>}
                    {i.name === next && <span className="muted">What we&apos;d test next</span>}
                    {i.later && <span className="muted">Added after the first results</span>}
                  </td>
                  <td>{count(i.good)}</td>
                  <td>{count(i.wasted)}</td>
                  <td>{dollars(i.costPerGood)}</td>
                  <td>{i.missed.length ? i.missed.join(", ") : "None"}</td>
                </tr>
              ))}
          </tbody>
        </table>
        <p>The pass marks. The first five are the original cutoffs, and we added three:</p>
        <ol>
          {marks.map((m) => (
            <li key={m}>{m}</li>
          ))}
        </ol>
        <p>
          Averages of {runs} runs. Today&apos;s rules without a second intro give {count(today.good)} good and{" "}
          {count(today.wasted)} wasted calls. The ideas and new guesses are in DECISIONS.md, entry 16. Why we
          went back to cash is in entry 18.
        </p>
      </details>
    </>
  );
}

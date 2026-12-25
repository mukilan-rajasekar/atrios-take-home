import saved from "@/sim/ideas/results.json";

const { chosen, today, fairToday, ideas, breaks, worlds, runs } = saved;
const find = (name: string) => ideas.find((i) => i.name === name)!;
const now = find(chosen);
const first = find("First version of the app");
const alone = find("Today's rules + credit, without our app");

const count = (x: number) => Math.round(x).toLocaleString("en-US");
const dollars = (x: number) => `$${count(x)}`;
const percent = (x: number) => `${Math.round(Math.abs(x) * 100)}%`;
const against = (key: "wasted" | "good" | "income", i: typeof now) => i[key] / fairToday[key] - 1;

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
/** Buyers leave below this much of the credit's face value, and reward-only leads come back above that much. */
const feltTooLow = Math.max(...breaks.filter((b) => b.guess === "creditFelt" && b.missed.length).map((b) => b.at));
const resaleTooHigh = Math.min(...breaks.filter((b) => b.guess === "creditResale" && b.missed.length).map((b) => b.at));
const chosenWorlds = worlds.ideas.find((i) => i.name === chosen)!;

export function SecondRound() {
  const rows: [string, (i: Omit<typeof now, "name" | "later" | "missed">) => string][] = [
    ["Good calls", (i) => count(i.good)],
    ["Wasted calls", (i) => count(i.wasted)],
    ["Wasted by reward-only leads", (i) => count(i.rewardOnlyWasted)],
    ["Vendors' cost per good call", (i) => dollars(i.costPerGood)],
  ];
  return (
    <section>
      <h2>What we changed after that</h2>
      <p className="lead">
        <strong>We now pay leads in credit with the vendor, not cash, and ask neutral questions instead of showing a list.</strong>{" "}
        In the simulation that fixes both problems. It also leans on guesses nobody has tested.
      </p>
      <p>
        We tried {ideas.length} versions on the same leads, then ran them all again on fresh ones. This time today&apos;s rules
        get a second intro too, so the comparison is fairer.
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
          <strong>Credit does most of the work, not our app.</strong> Credit alone, on today&apos;s rules, cuts wasted calls{" "}
          {percent(against("wasted", alone))}. With the app it&apos;s {percent(against("wasted", now))}.
        </li>
        <li>
          <strong>Real buyers may not want credit.</strong> We lose too many of them if they count it at{" "}
          {percent(feltTooLow)} of its value or less.
        </li>
        <li>
          <strong>Credit may be worth something to everyone.</strong> Reward-only leads come back if they can get{" "}
          {percent(resaleTooHigh)} of its value.
        </li>
        <li>
          <strong>Atrios and tastemakers earn {percent(against("income", now))} less</strong> at today&apos;s fees, because there
          are far fewer calls.
        </li>
        <li>
          <strong>It rarely survives every guess being wrong at once.</strong> In {worlds.count} random versions of our guesses,
          wasted calls still fell enough in {percent(chosenWorlds.wasted)}, but all eight marks held in only{" "}
          {percent(chosenWorlds.all)}.
        </li>
      </ul>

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
                    {i.later && i.name !== chosen && <span className="muted">Added after the first results</span>}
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
          {count(today.wasted)} wasted calls. The ideas and new guesses are in DECISIONS.md, entry 16.
        </p>
      </details>
    </section>
  );
}

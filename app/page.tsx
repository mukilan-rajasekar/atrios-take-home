import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { creditFor, intros, vendors } from "@/lib/data";
import { statusOf, type Status } from "@/lib/rules";
import { loadAll } from "@/lib/store";
import { findIntro, swapId } from "@/lib/swap";
import { resetAll } from "./actions";

export const metadata: Metadata = { title: "Pick a lead" };

const statusText: Record<Status, string> = {
  open: "No answer yet",
  checking: "Said yes, waiting for the vendor",
  yes: "Said yes",
  declined: "Said yes, vendor declined",
  held: "On hold",
  expired: "Hold expired",
  not_for_me: "Passed",
};

/** For the demo only. In real life each lead would get a link to their own page. */
export default async function Home() {
  await connection();
  const now = new Date();
  const answers = loadAll();
  const statusFor = (id: string) => statusText[statusOf(answers[id] ?? {}, now)];
  const rows = intros.map((i) => ({ ...findIntro(i.id, answers)!, swap: findIntro(swapId(i.id), answers) }));

  return (
    <main>
      <header>
        <h1>Pick a lead</h1>
        <p>
          Each person got a warm intro to a vendor. Open their page and answer as them, then check what the vendor sees.
        </p>
      </header>

      <section>
        <h2>Leads</h2>
        {rows.map(({ intro, lead, vendor, swap }) => (
          <article key={intro.id} className="result">
            <h3>{lead.demo.title}</h3>
            <p className="muted">
              {lead.name}, {lead.company}. Introduced to {vendor.name}. {statusFor(intro.id)}.
            </p>
            <p>{lead.demo.tryThis}</p>
            <Link href={`/intro/${intro.id}`} className="link">
              Open {lead.name}&apos;s page
            </Link>
            {swap && (
              <p>
                <Link href={`/intro/${swap.intro.id}`}>Swap to {swap.vendor.name}</Link>. {statusFor(swap.intro.id)}.
              </p>
            )}
          </article>
        ))}
      </section>

      <section>
        <h2>What each vendor sees</h2>
        <ul>
          {vendors.map((v) => (
            <li key={v.id}>
              <Link href={`/vendor/${v.id}`}>{v.name}</Link>, ${creditFor(v)} in credit for a call
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Does it work?</h2>
        <p>
          We ran made-up leads through today&apos;s rules, our first version and this one. <Link href="/results">See the results</Link>
        </p>
      </section>

      <footer className="demo">
        <p>Demo with made-up people, companies and amounts.</p>
        <form action={resetAll}>
          <button className="link">Clear every answer</button>
        </form>
      </footer>
    </main>
  );
}

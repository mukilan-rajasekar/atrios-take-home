import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { creditFor, vendors } from "@/lib/data";
import { decideYes } from "@/app/actions";
import { Mismatches } from "@/app/mismatches";
import { formatDate } from "@/lib/format";
import { loadAll } from "@/lib/store";
import { allIntros } from "@/lib/swap";
import { vendorView } from "@/lib/vendor-view";

export const metadata: Metadata = { title: "Your intros" };

export default async function VendorPage({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // Always read the latest saved answers.
  const { id } = await params;
  const vendor = vendors.find((v) => v.id === id);
  if (!vendor) notFound();

  const answers = loadAll();
  const rows = allIntros(answers)
    .filter((i) => i.vendor.id === id)
    .map((i) => ({ ...i, saved: answers[i.intro.id] ?? {} }));
  const { calls, toCheck, parked, passed, deciding, expired, declined } = vendorView(rows, new Date());

  // Lists use the position as the key. An intro id has the lead's name in it, and keys are sent to the browser.
  return (
    <main>
      <header>
        <p className="muted">Intros for</p>
        <h1>{vendor.name}</h1>
        <p>You see a lead&apos;s name, company and who introduced them once a call is on.</p>
        <p>
          Each lead who takes a call gets ${creditFor(vendor)} in credit {vendor.creditToward}. The credit costs you
          nothing unless they buy.
        </p>
      </header>

      <section>
        <h2>Calls to take now ({calls.length})</h2>
        {calls.length === 0 && <p className="muted">Nobody has said yes yet.</p>}
        {calls.map((call, i) => (
          <article key={i} className="result yes">
            <h3>
              {call.name}, {call.company}
            </h3>
            <p className="muted">
              {call.about}. Introduced by {call.tastemaker}.
            </p>
            {call.waitedFor && <p>Came back after waiting for: &quot;{call.waitedFor}&quot;</p>}
            <p>{call.name} answered:</p>
            <ul className="checks">
              {call.confirmed.map((fact) => (
                <li key={fact}>{fact}</li>
              ))}
            </ul>
            <Mismatches explained={call.explained} />
          </article>
        ))}
      </section>

      {toCheck.length > 0 && (
        <section>
          <h2>Yes, but it doesn&apos;t match what they said before ({toCheck.length})</h2>
          <p>Accept to see who it is and take the call. If you decline, nobody is paid.</p>
          {toCheck.map((lead) => (
            <article key={lead.ref} className="result held">
              <h3>{lead.about}</h3>
              <Mismatches explained={lead.explained} />
              <form action={decideYes.bind(null, vendor.id)} className="decide">
                <input type="hidden" name="ref" value={lead.ref} />
                <button name="decision" value="accepted" className="submit">
                  Accept the call
                </button>
                <button name="decision" value="declined" className="submit second">
                  Decline
                </button>
              </form>
            </article>
          ))}
        </section>
      )}

      <section>
        <h2>Parked ({parked.length})</h2>
        {parked.length === 0 && <p className="muted">Nobody is waiting for a better time.</p>}
        {parked.map((lead, i) => (
          <article key={i} className="result held">
            <h3>{lead.about}</h3>
            <dl>
              <dt>Waiting for</dt>
              <dd>{lead.trigger}</dd>
              <dt>Date</dt>
              <dd>{lead.date ? formatDate(lead.date) : "Not known yet"}</dd>
              <dt>Hold ends</dt>
              <dd>{formatDate(lead.until)}</dd>
            </dl>
          </article>
        ))}
      </section>

      <section>
        <h2>Why people passed ({passed.length})</h2>
        {passed.length === 0 && <p className="muted">Nobody has passed.</p>}
        {passed.map((lead, i) => (
          <article key={i} className="result">
            <h3>{lead.about}</h3>
            <p>&quot;{lead.reason}&quot;</p>
          </article>
        ))}
      </section>

      <footer className="demo">
        <p>
          Not listed: {deciding} still deciding, {expired} with an expired hold, {declined} you
          declined.
        </p>
        <p>Demo with made-up people, companies and amounts.</p>
        <Link href="/" className="link">
          Pick a lead
        </Link>
      </footer>
    </main>
  );
}

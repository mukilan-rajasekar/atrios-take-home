import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getIntro, intros, vendors, type Lead } from "@/lib/data";
import { formatDate } from "@/lib/format";
import { statusOf } from "@/lib/rules";
import { load } from "@/lib/store";

export const metadata: Metadata = { title: "Your intros" };

export default async function VendorPage({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // Always read the latest saved answers.
  const { id } = await params;
  const vendor = vendors.find((v) => v.id === id);
  if (!vendor) notFound();

  // The same saved answers and the same rules as the lead page, so the two can't disagree.
  const now = new Date();
  const rows = intros
    .filter((i) => i.vendorId === id)
    .map((i) => {
      const saved = load(i.id);
      return { ...getIntro(i.id)!, saved, status: statusOf(saved, now) };
    });

  const calls = rows.filter((r) => r.status === "yes");
  const parked = rows.filter((r) => r.status === "held");
  const passed = rows.filter((r) => r.status === "not_for_me");
  const waiting = rows.filter((r) => r.status === "open").length;
  const expired = rows.filter((r) => r.status === "expired").length;

  return (
    <main>
      <header>
        <p className="muted">Intros for</p>
        <h1>{vendor.name}</h1>
      </header>

      <section>
        <h2>Calls to take now ({calls.length})</h2>
        {calls.length === 0 && <p className="muted">Nobody has said yes yet.</p>}
        {calls.map(({ intro, lead, saved }) => (
          <article key={intro.id} className="result yes">
            <Who lead={lead} tastemaker={intro.tastemaker} />
            {saved.hold && <p>Came back after waiting for: &quot;{saved.hold.trigger}&quot;</p>}
            <p>{lead.name} confirmed:</p>
            <ul className="checks">
              {saved.answer?.kind === "yes" && saved.answer.confirmed.map((fact) => <li key={fact}>{fact}</li>)}
            </ul>
          </article>
        ))}
      </section>

      <section>
        <h2>Parked ({parked.length})</h2>
        {parked.length === 0 && <p className="muted">Nobody is waiting for a better time.</p>}
        {parked.map(({ intro, lead, saved }) => (
          <article key={intro.id} className="result held">
            <Who lead={lead} tastemaker={intro.tastemaker} />
            <dl>
              <dt>Waiting for</dt>
              <dd>{saved.hold!.trigger}</dd>
              <dt>Date</dt>
              <dd>{saved.hold!.date ? formatDate(saved.hold!.date) : "Not known yet"}</dd>
              <dt>Hold ends</dt>
              <dd>{formatDate(saved.hold!.until)}</dd>
            </dl>
          </article>
        ))}
      </section>

      <section>
        <h2>Why people passed ({passed.length})</h2>
        {passed.length === 0 && <p className="muted">Nobody has passed.</p>}
        {passed.map(({ intro, lead, saved }) => (
          <article key={intro.id} className="result">
            <Who lead={lead} tastemaker={intro.tastemaker} />
            <p>&quot;{saved.answer?.kind === "not_for_me" && saved.answer.reason}&quot;</p>
          </article>
        ))}
      </section>

      <footer className="demo">
        <p>
          Not listed: {waiting} still deciding, {expired} with an expired hold.
        </p>
        <p>Demo with made-up people, companies and amounts.</p>
        <nav>
          {rows.map(({ intro, lead }) => (
            <Link key={intro.id} href={`/intro/${intro.id}`} className="link">
              See {lead.name}&apos;s page
            </Link>
          ))}
        </nav>
      </footer>
    </main>
  );
}

function Who({ lead, tastemaker }: { lead: Lead; tastemaker: string }) {
  return (
    <>
      <h3>
        {lead.name}, {lead.company}
      </h3>
      <p className="muted">
        {lead.about}. Introduced by {tastemaker}.
      </p>
    </>
  );
}

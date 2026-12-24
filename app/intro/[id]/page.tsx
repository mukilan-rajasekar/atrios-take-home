import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getIntro, passReasons } from "@/lib/data";
import { HOLD_MONTHS, statusOf } from "@/lib/rules";
import { load } from "@/lib/store";
import { resetIntro } from "@/app/actions";
import { Choices } from "./choices";

export default async function IntroPage({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // Always read the latest saved answer.
  const { id } = await params;
  const found = getIntro(id);
  if (!found) notFound();

  const { intro, lead, vendor } = found;
  const saved = load(id);
  const status = statusOf(saved, new Date());
  const canAnswer = status === "open" || status === "held";
  const reward = `$${vendor.reward}`;

  return (
    <main>
      <header>
        <p className="muted">
          For {lead.name}, {lead.company}
        </p>
        <h1>{vendor.name}</h1>
        <p className="lead">{vendor.oneLiner}</p>
      </header>

      {saved.answer?.kind === "yes" && (
        <section id="answer" className="result yes" role="status">
          <h2>You&apos;re taking the call</h2>
          <p>
            You get {reward} after the call. {intro.tastemaker} gets credit for the intro.
          </p>
          <h3>What {vendor.name} sees</h3>
          <p>{lead.name} confirmed:</p>
          <ul className="checks">
            {saved.answer.confirmed.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
        </section>
      )}

      {saved.hold && status === "held" && (
        <section id="answer" className="result held" role="status">
          <h2>On hold until {formatDate(saved.hold.until)}</h2>
          <p>You&apos;re waiting for: {lowerFirst(saved.hold.trigger)}.</p>
          <ul>
            <li>Your {reward} is held. You get it after the call, not before.</li>
            <li>{intro.tastemaker} keeps credit for the intro while you wait.</li>
            <li>
              If you don&apos;t come back by {formatDate(saved.hold.until)}, the offer and the credit both end.
            </li>
          </ul>
        </section>
      )}

      {saved.hold && status === "expired" && (
        <section id="answer" className="result" role="status">
          <h2>This hold expired on {formatDate(saved.hold.until)}</h2>
          <p>
            Holds last {HOLD_MONTHS} months. The {reward} is no longer available, and {intro.tastemaker}&apos;s credit
            has ended.
          </p>
        </section>
      )}

      {saved.answer?.kind === "not_for_me" && (
        <section id="answer" className="result" role="status">
          <h2>You passed on this one</h2>
          <p>Your reason: {lowerFirst(saved.answer.reason)}.</p>
          <p>
            There&apos;s no better-fit vendor to offer you, so this intro ends here. Nobody is paid, because there was
            no call.
          </p>
        </section>
      )}

      <section>
        <h2>What you&apos;d get</h2>
        <ul>
          {vendor.whatYouGet.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <p>{vendor.price}</p>
      </section>

      {canAnswer && (
        <section>
          <h2>Don&apos;t take this call if...</h2>
          <ul className="crosses">
            {vendor.dealBreakers.map((d) => (
              <li key={d.id}>
                {d.dontTakeIf}
                <span className="muted">{d.howToCheck}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>Why you got this intro</h2>
        <blockquote>
          <p>{intro.note}</p>
          <footer className="muted">{intro.tastemaker}, who introduced you</footer>
        </blockquote>
        {status === "open" && (
          <p>{intro.tastemaker} keeps credit if you wait or swap, so you won&apos;t cost them anything by doing that.</p>
        )}
      </section>

      {canAnswer && (
        <section>
          <h2>{status === "held" ? "Ready to decide?" : "Your answer"}</h2>
          <p>
            {reward} for a {vendor.callMinutes}-minute call, paid after it happens.
          </p>
          <Choices
            introId={id}
            held={status === "held"}
            facts={vendor.dealBreakers.map((d) => ({ id: d.id, label: d.confirms }))}
            triggers={vendor.triggers}
            reasons={passReasons(vendor)}
            holdMonths={HOLD_MONTHS}
            vendorName={vendor.name}
          />
        </section>
      )}

      <footer className="demo">
        <p>Demo with made-up people, companies and amounts.</p>
        {status !== "open" && (
          <form action={resetIntro.bind(null, id)}>
            <button className="link">Start over and try another answer</button>
          </form>
        )}
      </footer>
    </main>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

function lowerFirst(text: string) {
  return text[0].toLowerCase() + text.slice(1);
}

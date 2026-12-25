import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { needs, otherReasons, type Lead, type Vendor } from "@/lib/data";
import { DAYS_AFTER_DATE, HOLD_MONTHS, MAX_HOLD_MONTHS, optionsFor, payout, statusOf } from "@/lib/rules";
import { formatDate, lowerFirst } from "@/lib/format";
import { ruledOut } from "@/lib/signup-check";
import { loadAll } from "@/lib/store";
import { findIntro, findSwap, rankOf, swapId } from "@/lib/swap";
import { Mismatches } from "@/app/mismatches";
import { resetIntro } from "@/app/actions";
import { Choices } from "./choices";
import { Questions } from "./questions";

export default async function IntroPage({ params }: { params: Promise<{ id: string }> }) {
  await connection(); // Always read the latest saved answer.
  const { id } = await params;
  const answers = loadAll();
  const found = findIntro(id, answers);
  if (!found) notFound();

  const { intro, lead, vendor } = found;
  const saved = answers[id] ?? {};
  const now = new Date();
  const status = statusOf(saved, now);
  const options = optionsFor(vendor, saved, now);
  const waiting = status === "open" || status === "held";
  const needsAnswers = waiting && !saved.answers;
  const blocked = ruledOut(vendor, saved.answers).length > 0;
  const reward = `$${vendor.reward}`;
  const paid = payout(intro, vendor, saved, now);
  const swap = findSwap(intro, lead, vendor, saved);
  // Don't claim a vendor never saw a name that was shown during an earlier yes.
  const hidden = saved.nameWasShown
    ? `${vendor.name} may have seen your name when you said yes. It's hidden from them again now.`
    : `They can't see your name, company or who introduced you.`;

  return (
    <main>
      <header>
        <p className="muted">
          For {lead.name}, {lead.company}
        </p>
        <h1>{vendor.name}</h1>
        <p className="lead">{vendor.oneLiner}</p>
        <p>
          Atrios sets up calls between companies and vendors through people who know both. Vendors pay to meet companies
          that might need them, so you get {reward} for your time, whether or not you buy.
        </p>
        <p>
          {intro.swappedFrom
            ? `This is your swap for ${intro.swappedFrom}. ${intro.tastemaker} introduced you to them, so they still get paid if this call happens.`
            : `${intro.tastemaker} introduced you, and gets paid if the call happens.`}
        </p>
      </header>

      {saved.answer?.kind === "yes" && status === "checking" && (
        <section id="answer" className="result held" role="status">
          <h2>Waiting for {vendor.name} to accept</h2>
          <p>
            Your yes doesn&apos;t match what you told us before, so they decide whether to take the call. They see
            &quot;{lead.about}&quot; and this:
          </p>
          <Mismatches explained={saved.answer.explained} />
          <p>
            {hidden} {saved.nameWasShown ? "They'll see it again" : "They'll see that"} only if they accept.
          </p>
          <p>
            If they accept and the call happens, you get {reward} and {intro.tastemaker} gets paid. If they decline, nobody
            is paid. You can change your answer any time before the call.
          </p>
        </section>
      )}

      {status === "declined" && (
        <section id="answer" className="result" role="status">
          <h2>{vendor.name} turned this call down</h2>
          <p>Your yes didn&apos;t match what you told us before. Nobody is paid, because there&apos;s no call.</p>
          <p>{hidden}</p>
        </section>
      )}

      {saved.answer?.kind === "yes" && paid && (
        <section id="answer" className="result yes" role="status">
          <h2>You&apos;re taking the call</h2>
          <p>
            After the call, you get ${paid.leadGets} and {paid.paidForIntro} gets paid for the intro. You can change your answer any
            time before then.
          </p>
          <h3>What {vendor.name} sees</h3>
          <p>
            Your name, your company, that {intro.tastemaker} introduced you, and your answers:
          </p>
          <ul className="checks">
            {saved.answer.confirmed.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          <Mismatches explained={saved.answer.explained} />
        </section>
      )}

      {saved.hold && status === "held" && (
        <section id="answer" className="result held" role="status">
          <h2>On hold until {formatDate(saved.hold.until)}</h2>
          <p>
            You&apos;re waiting for: {lowerFirst(saved.hold.trigger)}
            {saved.hold.date && ` on ${formatDate(saved.hold.date)}`}.
          </p>
          <ul>
            <li>
              {vendor.name} sees &quot;{lead.about}&quot; and what you&apos;re waiting for. {hidden}
            </li>
            <li>Your {reward} is held. You get it after the call, not before.</li>
            <li>{intro.tastemaker} still gets paid for the intro if you take the call later.</li>
            <li>
              If you don&apos;t come back by {formatDate(saved.hold.until)}, the offer ends and neither of you gets paid.
            </li>
          </ul>
        </section>
      )}

      {saved.hold && status === "expired" && (
        <section id="answer" className="result" role="status">
          <h2>This hold expired on {formatDate(saved.hold.until)}</h2>
          <p>
            The offer has ended, so you won&apos;t get the {reward}, and {intro.tastemaker} won&apos;t get paid for the intro.
          </p>
        </section>
      )}

      {saved.answer?.kind === "not_for_me" && (
        <section id="answer" className="result" role="status">
          <h2>You passed on this one</h2>
          <p>{blocked ? "One of your answers ruled this out." : `Your reason: ${lowerFirst(saved.answer.reason)}.`}</p>
          <p>
            {vendor.name} sees &quot;{lead.about}&quot; and {blocked ? "that answer" : "that reason"}. {hidden}
          </p>
          <p>
            Nobody is paid, because there was no call.
            {!swap &&
              (intro.swappedFrom
                ? " This was your one swap, so there won't be another offer."
                : " None of the other vendors fit you, so there's no swap.")}
          </p>
        </section>
      )}

      {swap && (
        <section className="result yes">
          <h2>A better fit: {swap.name}</h2>
          <p>{swap.oneLiner}</p>
          <h3>Why we picked it</h3>
          <Why lead={lead} vendor={swap} original={vendor} />
          <p>
            You get ${swap.reward} only if you take their call, and {intro.tastemaker} still gets paid for it. You get one
            swap.
          </p>
          <Link href={`/intro/${swapId(id)}`} className="submit">
            See the {swap.name} offer
          </Link>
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

      <section>
        <h2>{intro.swappedFrom ? "Why we picked this one" : "Why you got this intro"}</h2>
        {intro.swappedFrom ? (
          <Why lead={lead} vendor={vendor} />
        ) : (
          <blockquote>
            <p>{intro.note}</p>
            <footer className="muted">{intro.tastemaker}, who introduced you</footer>
          </blockquote>
        )}
        {status === "open" && !intro.swappedFrom && (
          <p>If you wait or swap, {intro.tastemaker} still gets paid for the intro when that later call happens.</p>
        )}
      </section>

      {needsAnswers && (
        <section>
          <h2>{status === "held" ? "Ready to take the call?" : "First, a few questions"}</h2>
          <p>
            {status === "held"
              ? "Things may have changed while you waited, so answer these again to say yes."
              : `They check that this call is worth your time. To take it, answer them first.`}
          </p>
          <Questions
            introId={id}
            vendorName={vendor.name}
            questions={vendor.dealBreakers.map(({ id, ask, hint, options }) => ({ id, ask, hint, options }))}
          />
        </section>
      )}

      {options.length > 0 && (
        <section id="choose" className="target">
          {waiting && blocked && (
            <div className="result held" role="status">
              <h2>This call isn&apos;t a fit right now</h2>
              <p>
                Something in your answers rules it out, so you can&apos;t say yes. {status === "open" && "You can hold it if that's going to change. "}
                We don&apos;t say which answer it was, so nobody can work out what to say.
              </p>
            </div>
          )}
          <h2>{needsAnswers ? "Already know it's not right?" : status === "open" ? "Your answer" : status === "held" ? "Ready to decide?" : "Need to change your answer?"}</h2>
          {waiting && !needsAnswers && !blocked && (
            <p>
              {reward} for a {vendor.callMinutes}-minute call, paid after it happens.
            </p>
          )}
          <p>
            {status === "yes"
              ? `${vendor.name} can see your name now. If you change your answer we'll hide it again, but they may have already seen it.`
              : `${vendor.name} sees your name, company and who introduced you only once a call is on. Until then they see "${lead.about}".`}
          </p>
          <Choices
            key={`${status}${needsAnswers}`} // Close any open form once an answer is saved.
            introId={id}
            held={status === "held"}
            triggers={vendor.triggers}
            reasons={otherReasons}
            ruledOut={blocked}
            options={options}
            holdRules={{ months: HOLD_MONTHS, daysAfter: DAYS_AFTER_DATE, maxMonths: MAX_HOLD_MONTHS }}
            vendorName={vendor.name}
            canSwap={!intro.swappedFrom}
            privacy={
              status === "yes" || saved.nameWasShown
                ? `${vendor.name} will see this. They may already know who you are from your yes.`
                : `${vendor.name} will see this, but not who you are, so you can be honest.`
            }
          />
        </section>
      )}

      <footer className="demo">
        <p>Demo with made-up people, companies and amounts.</p>
        <Link href="/" className="link">
          Pick another lead
        </Link>
        <Link href={`/vendor/${vendor.id}`} className="link">
          See what {vendor.name} sees
        </Link>
        {status !== "open" && (
          <form action={resetIntro.bind(null, id)}>
            <button className="link">Start over and try another answer</button>
          </form>
        )}
      </footer>
    </main>
  );
}

/** Why this vendor was picked as the swap. */
function Why({ lead, vendor, original }: { lead: Lead; vendor: Vendor; original?: Vendor }) {
  return (
    <ul className="checks">
      <li>
        You told us you need {needs[vendor.covers]}. It&apos;s {rankOf(lead, vendor)} on your list
        {rankOf(lead, vendor) !== "first" && ", and we couldn't offer anything above it"}.
      </li>
      <li>Nothing you&apos;ve told us so far rules it out.</li>
      {original && (
        <li>
          Its reward is ${vendor.reward}. A swap never pays more than the original, which was ${original.reward}.
        </li>
      )}
    </ul>
  );
}

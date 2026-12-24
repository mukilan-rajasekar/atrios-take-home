"use client";

import { startTransition, useActionState, useState } from "react";
import { answerIntro } from "@/app/actions";
import type { Trigger } from "@/lib/data";
import { MAX_EXPLANATION, type Choice } from "@/lib/rules";

type Kind = Choice["kind"];
type Option = { id: string; label: string };

type Props = {
  introId: string;
  held: boolean;
  options: Kind[];
  facts: Option[];
  triggers: Trigger[];
  reasons: Option[];
  holdRules: { months: number; daysAfter: number; maxMonths: number };
  vendorName: string;
  /** They haven't used their one swap yet. */
  canSwap: boolean;
  /** Who sees what if they hold or pass. */
  privacy: string;
};

export function Choices(props: Props) {
  const [picked, setPicked] = useState<Kind | null>(null);

  const text: Record<Kind, { title: string; detail: string }> = {
    yes: {
      title: props.held ? "I'm ready, take the call" : "Yes, take the call",
      detail: "Confirm a few facts first",
    },
    not_now: { title: "Not now", detail: "Hold the same reward until the time is right" },
    not_for_me: {
      title: "Not for me", detail: props.canSwap
        ? "Say why. Passing isn't paid, but you might get another offer if a different vendor fits"
        : "Say why. Passing isn't paid",
    },
  };

  return (
    <div className="choices">
      {props.options.map((kind) => (
        <div key={kind} className="choice">
          <button
            type="button"
            className="choice-button"
            aria-expanded={picked === kind}
            onClick={() => setPicked(picked === kind ? null : kind)}
          >
            <strong>{text[kind].title}</strong>
            <span className="muted">{text[kind].detail}</span>
          </button>
          {picked === kind && <ChoiceForm kind={kind} {...props} />}
        </div>
      ))}
    </div>
  );
}

/** Each answer has its own form, so an error goes away when the lead opens a different one. */
function ChoiceForm({ kind, ...props }: Props & { kind: Kind }) {
  const [state, send, pending] = useActionState(answerIntro.bind(null, props.introId), {});
  const [triggerId, setTriggerId] = useState("");
  const { months, daysAfter, maxMonths } = props.holdRules;
  const needsDate = props.triggers.find((t) => t.id === triggerId)?.hasDate;

  // Sending it ourselves keeps what the lead filled in if there's an error.
  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    startTransition(() => send(form));
  }

  return (
    <form onSubmit={submit}>
      <input type="hidden" name="choice" value={kind} />

      {kind === "yes" && (
        <fieldset>
          <legend>Check each line that&apos;s true. {props.vendorName} will see these, plus your
            name, company and who introduced you.</legend>
          {props.facts.map((fact) => (
            <label key={fact.id}>
              <input type="checkbox" name="confirmed" value={fact.id} required />
              {fact.label}
            </label>
          ))}
          <p className="muted">
            If one isn&apos;t true, pick another answer. You can lose the reward for confirming something false.
          </p>
        </fieldset>
      )}

      {kind === "not_now" && (
        <fieldset>
          <legend>What are you waiting for? {props.privacy}</legend>
          {props.triggers.map((trigger) => (
            <div key={trigger.id}>
              <label>
                <input
                  type="radio"
                  name="trigger"
                  value={trigger.id}
                  required
                  onChange={() => setTriggerId(trigger.id)}
                />
                {trigger.label}
              </label>
              {trigger.hasDate && triggerId === trigger.id && (
                <label className="stacked">
                  When?
                  <input type="date" name="date" required />
                </label>
              )}
            </div>
          ))}
          <p className="muted">
            {needsDate
              ? `We'll hold this until ${daysAfter} days after that date, up to ${maxMonths} months from today.`
              : `We'll hold this for ${months} months${props.triggers.some((t) => t.hasDate) ? ", or longer for a later renewal" : ""}.`}{" "}
            Come back here when it happens. You can hold an intro once.
          </p>
        </fieldset>
      )}

      {kind === "not_for_me" && (
        <fieldset>
          <legend>What&apos;s the main reason? {props.privacy}</legend>
          {props.reasons.map((reason) => (
            <label key={reason.id}>
              <input type="radio" name="reason" value={reason.id} required />
              {reason.label}
            </label>
          ))}
          {props.canSwap && (
            <p className="muted">
              We&apos;ll check if another vendor fits you better. If one does, you get one new offer, for the same reward or
              less. There might not be one.
            </p>
          )}
        </fieldset>
      )}

      {/* Only asked after a yes that doesn't match sign-up. */}
      {state.questions?.map((q) => (
        <div key={q.id} className="question">
          <p>
            <span className="muted">At sign-up you said:</span> &quot;{q.said}&quot;
          </p>
          {q.now && (
            <p>
              <span className="muted">Now you&apos;re confirming:</span> &quot;{q.now}&quot;
            </p>
          )}
          <label className="stacked">
            {q.ask}
            <textarea name={`why-${q.id}`} required maxLength={MAX_EXPLANATION} rows={3} />
          </label>
        </div>
      ))}
      {state.questions && (
        <p className="muted">
          Because this doesn&apos;t match, {props.vendorName} decides whether to take the call. They&apos;ll see what you
          said at sign-up and your answer here, but not who you are unless they accept. So leave your name and company out
          of it. If they decline, nobody is paid. If what you said at sign-up is still true, pick another answer instead.
        </p>
      )}

      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button className="submit" disabled={pending}>
        {pending
          ? "Saving..."
          : { yes: "Confirm and take the call", not_now: "Hold this intro", not_for_me: "Pass on this intro" }[kind]}
      </button>
    </form>
  );
}

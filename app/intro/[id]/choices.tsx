"use client";

import { useActionState, useState } from "react";
import { answerIntro } from "@/app/actions";

type Option = { id: string; label: string };
type Kind = "yes" | "not_now" | "not_for_me";

export function Choices(props: {
  introId: string;
  held: boolean;
  facts: Option[];
  triggers: Option[];
  reasons: Option[];
  holdMonths: number;
  vendorName: string;
}) {
  const [picked, setPicked] = useState<Kind | null>(null);
  const [state, action, pending] = useActionState(answerIntro.bind(null, props.introId), {});

  const choices: { kind: Kind; title: string; detail: string }[] = [
    { kind: "yes", title: props.held ? "It happened, take the call" : "Yes, take the call", detail: "Confirm a few facts first" },
    // A hold can only be used once, so it isn't offered again.
    ...(props.held
      ? []
      : [{ kind: "not_now" as const, title: "Not now", detail: `Hold the same reward for up to ${props.holdMonths} months` }]),
    { kind: "not_for_me", title: "Not for me", detail: "Say why. Passing isn't paid" },
  ];

  return (
    <div className="choices">
      {choices.map(({ kind, title, detail }) => (
        <div key={kind} className="choice">
          <button
            type="button"
            className="choice-button"
            aria-expanded={picked === kind}
            onClick={() => setPicked(picked === kind ? null : kind)}
          >
            <strong>{title}</strong>
            <span className="muted">{detail}</span>
          </button>

          {picked === kind && (
            <form action={action}>
              <input type="hidden" name="choice" value={kind} />

              {kind === "yes" && (
                <fieldset>
                  <legend>Check each line that&apos;s true. {props.vendorName} will see these.</legend>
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
                  <legend>What are you waiting for? {props.vendorName} will see this.</legend>
                  {props.triggers.map((trigger) => (
                    <label key={trigger.id}>
                      <input type="radio" name="trigger" value={trigger.id} required />
                      {trigger.label}
                    </label>
                  ))}
                  <p className="muted">Come back here when it happens. You can hold an intro once.</p>
                </fieldset>
              )}

              {kind === "not_for_me" && (
                <fieldset>
                  <legend>What&apos;s the main reason? {props.vendorName} will see this.</legend>
                  {props.reasons.map((reason) => (
                    <label key={reason.id}>
                      <input type="radio" name="reason" value={reason.id} required />
                      {reason.label}
                    </label>
                  ))}
                </fieldset>
              )}

              {state.error && <p role="alert" className="error">{state.error}</p>}
              <button className="submit" disabled={pending}>
                {pending ? "Saving..." : { yes: "Confirm and take the call", not_now: "Hold this intro", not_for_me: "Pass on this intro" }[kind]}
              </button>
            </form>
          )}
        </div>
      ))}
    </div>
  );
}

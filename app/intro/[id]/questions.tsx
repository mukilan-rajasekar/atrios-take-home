"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { sendAnswers } from "@/app/actions";

/** What the lead gets to see. Which answers rule them out stays on the server. */
export type AskedQuestion = { id: string; ask: string; hint?: string; options: string[] };

/** One question at a time, so there's no list to skip or to read ahead for the right answers. */
export function Questions({ introId, questions, vendorName }: { introId: string; questions: AskedQuestion[]; vendorName: string }) {
  const [state, send, pending] = useActionState(sendAnswers.bind(null, introId), {});
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [step, setStep] = useState(0);
  const legend = useRef<HTMLLegendElement>(null);
  const question = questions[step];
  const last = step === questions.length - 1;

  // Move to the new question, so a screen reader reads it out.
  useEffect(() => {
    if (step > 0) legend.current?.focus();
  }, [step]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!last) return setStep(step + 1);
    const form = new FormData();
    for (const [id, answer] of Object.entries(answers)) form.set(id, answer);
    startTransition(() => send(form));
  }

  return (
    <form onSubmit={submit} className="card">
      <p className="muted">
        Question {step + 1} of {questions.length}
      </p>
      <fieldset key={question.id}>
        <legend ref={legend} tabIndex={-1}>
          <strong>{question.ask}</strong>
          {question.hint && <span className="muted block">{question.hint}</span>}
        </legend>
        {question.options.map((option) => (
          <label key={option}>
            <input
              type="radio"
              name={question.id}
              value={option}
              required
              checked={answers[question.id] === option}
              onChange={() => setAnswers({ ...answers, [question.id]: option })}
            />
            {option}
          </label>
        ))}
      </fieldset>
      {last && (
        <p className="muted">
          You can&apos;t change these once you send them. {vendorName} sees them if you say yes, and you can lose the credit for
          a false answer.
        </p>
      )}
      {state.error && (
        <p role="alert" className="error">
          {state.error}
        </p>
      )}
      <button className="submit" disabled={pending}>
        {last ? (pending ? "Sending..." : "Send my answers") : "Next"}
      </button>
      {step > 0 && (
        <button type="button" className="link" onClick={() => setStep(step - 1)}>
          Back
        </button>
      )}
    </form>
  );
}

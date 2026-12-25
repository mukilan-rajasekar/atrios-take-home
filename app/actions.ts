"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { answerQuestions, choose, decide, type Choice } from "@/lib/rules";
import type { Question } from "@/lib/signup-check";
import { clear, clearAll, load, loadAll, save } from "@/lib/store";
import { allIntros, findIntro } from "@/lib/swap";

export type FormState = { error?: string; questions?: Question[] };

/** Runs when the lead has answered all of the vendor's questions. */
export async function sendAnswers(introId: string, _: FormState, form: FormData): Promise<FormState> {
  const found = findIntro(introId, loadAll());
  if (!found) return { error: "This intro doesn't exist." };

  const answers = Object.fromEntries([...form].map(([id, answer]) => [id, String(answer)]));
  const result = answerQuestions(found.vendor, load(introId), answers, new Date());
  if (!result.ok) return { error: result.error };

  save(introId, result.saved);
  revalidatePath("/", "layout");
  redirect(`/intro/${introId}#choose`);
}

/** Runs when the lead submits any of the three answers. */
export async function answerIntro(introId: string, _: FormState, form: FormData): Promise<FormState> {
  const found = findIntro(introId, loadAll());
  if (!found) return { error: "This intro doesn't exist." };

  const choice = readChoice(form);
  if (!choice) return { error: "Pick one of the three answers." };

  // The page checks the form too, but the rules here are the ones that count.
  const result = choose(found.lead, found.vendor, load(introId), choice, new Date());
  if (!result.ok) return { error: result.error, questions: result.questions };

  save(introId, result.saved);
  revalidatePath("/", "layout");
  redirect(`/intro/${introId}#answer`); // Jump to the result, which is above the buttons.
}

/** Runs when a vendor accepts or declines a yes that doesn't match sign-up. */
export async function decideYes(vendorId: string, form: FormData) {
  const answers = loadAll();
  const waiting = allIntros(answers).find(({ intro, vendor }) => {
    const answer = answers[intro.id]?.answer;
    return vendor.id === vendorId && answer?.kind === "yes" && answer.check?.ref === form.get("ref");
  });
  if (waiting) {
    const decision = form.get("decision") === "accepted" ? "accepted" : "declined";
    // If the lead already changed their answer, this is refused and the page just refreshes.
    const result = decide(answers[waiting.intro.id], decision, new Date());
    if (result.ok) save(waiting.intro.id, result.saved);
  }
  revalidatePath("/", "layout");
  redirect(`/vendor/${vendorId}`);
}

/** Demo only: forget the answer so you can try another one. */
export async function resetIntro(introId: string) {
  clear(introId);
  revalidatePath("/", "layout");
  redirect(`/intro/${introId}`);
}

/** Demo only: forget every answer. */
export async function resetAll() {
  clearAll();
  revalidatePath("/", "layout");
  redirect("/");
}

function readChoice(form: FormData): Choice | null {
  switch (form.get("choice")) {
    case "yes":
      return {
        kind: "yes",
        explanations: Object.fromEntries(
          [...form].filter(([name]) => name.startsWith("why-")).map(([name, value]) => [name.slice(4), String(value)]),
        ),
      };
    case "not_now":
      return { kind: "not_now", triggerId: String(form.get("trigger")), date: String(form.get("date") ?? "") };
    case "not_for_me":
      return { kind: "not_for_me", reasonId: String(form.get("reason")) };
    default:
      return null;
  }
}

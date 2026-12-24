"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { choose, type Choice } from "@/lib/rules";
import type { Question } from "@/lib/signup-check";
import { clear, clearAll, load, loadAll, save } from "@/lib/store";
import { findIntro } from "@/lib/swap";

export type FormState = { error?: string; questions?: Question[] };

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
        confirmedIds: form.getAll("confirmed").map(String),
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

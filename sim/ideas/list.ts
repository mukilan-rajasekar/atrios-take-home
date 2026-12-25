// Every idea we tested in the second round. Each one is added to the first version of the app unless it says otherwise.

import type { Idea } from "./play.ts";

type Entry = Idea & { name: string; /** Added after we'd seen the first results. */ later?: true };
const app = { base: "new" } as const;
const both = { ...app, questions: true, wake: true } as const;

/** What the app does now. */
export const CHOSEN = "Neutral questions";
/** What we'd test next with real leads. */
export const NEXT = "Credit + neutral questions";

export const ideas: Entry[] = [
  { name: "First version of the app", ...app },
  // One idea at a time.
  { name: "Just pay less cash", ...app, cash: 0.25 },
  { name: "Credit only", ...app, pay: "credit" },
  { name: "Cash or credit", ...app, pay: "choice" },
  { name: "Cash or credit, and the vendor sees which", ...app, pay: "choiceSeen" },
  { name: "Most of the reward only if both were glad", ...app, pay: "split" },
  { name: "Small payment for passing", ...app, pay: "passPay" },
  { name: "Same small payment for any answer", ...app, pay: "flat" },
  { name: "Hidden reward", ...app, pay: "hidden" },
  { name: "Five-minute exit", ...app, exit5: true },
  { name: "Show a bill first", ...app, bill: true },
  { name: CHOSEN, ...app, questions: true },
  { name: "Holds open only after the event", ...app, wake: true },
  { name: "Two needs at most", ...app, two: true },
  { name: "A made-up product at sign-up", ...app, decoy: true },
  { name: "Tastemakers paid only if both were glad", ...app, keeper: true },
  // Together, on top of neutral questions and holds that open only after the event.
  { name: "Questions + event holds", ...both },
  { name: "Questions + event holds + less cash", ...both, cash: 0.25 },
  { name: "Questions + event holds + credit", ...both, pay: "credit" },
  { name: "Questions + event holds + cash or credit, seen", ...both, pay: "choiceSeen" },
  { name: "Questions + event holds + paid if glad", ...both, pay: "split" },
  { name: "Questions + event holds + same for any answer", ...both, pay: "flat" },
  { name: "Questions + event holds + bill", ...both, bill: true },
  { name: "Questions + event holds + two needs + made-up product", ...both, two: true, decoy: true },
  // Added later.
  { name: NEXT, ...app, questions: true, pay: "credit", later: true },
  { name: "Credit for any vendor + neutral questions", ...app, questions: true, pay: "wallet", later: true },
  { name: "Credit, or cash if both were glad + questions", ...app, questions: true, pay: "gladCash", later: true },
  { name: "Small payment for any answer + credit + questions", ...app, questions: true, pay: "credit", flatToo: true, later: true },
  { name: "Today's rules + credit, without our app", base: "fairToday", pay: "credit", later: true },
];
export const find = (name: string) => ideas.find((i) => i.name === name)!;

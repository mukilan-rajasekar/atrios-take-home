// Small text helpers shared by the lead and vendor pages.

import { parseDay } from "./rules.ts";

/** Takes a full date and time, or just a day like 2027-09-23. */
export function formatDate(text: string) {
  const date = parseDay(text) ?? new Date(text);
  return date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
}

export function lowerFirst(text: string) {
  return text[0].toLowerCase() + text.slice(1);
}

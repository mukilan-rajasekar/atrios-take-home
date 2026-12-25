// For the tests and the simulation: answers that don't rule anyone out, true or not.
// Don't use it on a page. It gives away what we don't tell leads.

import type { Vendor } from "./data.ts";
import type { Answers } from "./signup-check.ts";

export function answersThatFit(vendor: Vendor): Answers {
  return Object.fromEntries(vendor.dealBreakers.map((d) => [d.id, d.options.find((o) => !d.ruledOutBy.includes(o))!]));
}

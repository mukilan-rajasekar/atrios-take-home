// What a vendor is allowed to see. The vendor page gets only what this returns,
// so a name that isn't in here can't end up on the page or in its source.

import type { Intro, Lead } from "./data.ts";
import { statusOf, type Explained, type Saved } from "./rules.ts";

export type Row = { intro: Intro; lead: Lead; saved: Saved };

export function vendorView(rows: Row[], now: Date) {
  const view = {
    /** Said yes: name, company and tastemaker are shown. */
    calls: [] as {
      name: string;
      company: string;
      tastemaker: string;
      about: string;
      confirmed: string[];
      /** What didn't match sign-up, and why. Empty if everything matched. */
      explained: Explained[];
      waitedFor?: string;
    }[],
    /** Said yes, but it doesn't match sign-up. Only the mismatch and the reason, until the vendor accepts. */
    toCheck: [] as { ref: string; about: string; explained: Explained[] }[],
    /** On hold or passed: no name, company or tastemaker. */
    parked: [] as { about: string; trigger: string; date?: string; until: string }[],
    passed: [] as { about: string; reason: string }[],
    deciding: 0,
    expired: 0,
    declined: 0,
  };

  for (const { intro, lead, saved } of rows) {
    const { about } = lead;
    const { answer, hold } = saved;
    const status = statusOf(saved, now);

    if (status === "declined") {
      view.declined++;
    } else if (answer?.kind === "yes" && status === "checking") {
      view.toCheck.push({ ref: answer.check!.ref, about, explained: answer.explained ?? [] });
    } else if (answer?.kind === "yes") {
      const { name, company } = lead;
      const { tastemaker } = intro;
      const { confirmed, explained = [] } = answer;
      view.calls.push({ name, company, tastemaker, about, confirmed, explained, waitedFor: hold?.trigger });
    } else if (answer?.kind === "not_for_me") {
      view.passed.push({ about, reason: answer.reason });
    } else if (hold && status === "held") {
      view.parked.push({ about, trigger: hold.trigger, date: hold.date, until: hold.until });
    } else if (status === "expired") {
      view.expired++;
    } else {
      view.deciding++;
    }
  }
  return view;
}

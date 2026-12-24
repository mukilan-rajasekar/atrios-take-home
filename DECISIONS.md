# Decisions

What we chose, what we rejected and why, what broke, and what we changed. Newest entries go at the bottom.

## Setup

### 1. Keep the raw AI history out of the public repo (2026-12-23)

- **Chose:** save it in `ai-history/`, which git ignores, and send it to the company directly.
- **Rejected:** committing it here. It may include private conversations, and a public commit can't be fully taken back.

### 2. Export the original transcripts instead of rewriting them (2026-12-23)

- **Chose:** download each cloud conversation with `claude --teleport <session id>` and keep the transcript file it saves.
- **Rejected:** having the AI retype or summarize the conversation, because that isn't a true copy.
- **What broke:** the first tries saved nothing. One stopped at a startup prompt, and another was closed before it wrote the file.
- **What we changed:** start without extra tool servers so there is no prompt, then exit cleanly so the file is saved.
- **Known gaps:** the copy doesn't include the step-by-step transcripts of helper agents, only what they were asked and what they reported back. For the first research thread, we recovered those steps from the cloud session's event log instead. The model's private reasoning is blank. If a long conversation is compacted, the earlier messages are missing from later copies, so we export at the end of each phase.

## Product

### 3. The problem to work on (2026-12-23)

- **Chose:** leads have no good reason to say "not now" or "not for me" before a call, so everyone finds out during it. Under Atrios's [public terms](https://www.atrios.com/terms) (effective December 16, 2026), a cancelled call pays the lead no reward, so honesty costs them. Leads also need to understand what the vendor does before they can say no early.
- **Rejected:** a pre-call brief with a readiness score. The public terms already include vendor briefs, reward holds, and post-call feedback, so it would mostly repeat what exists.
- **Open risk:** if honesty is rewarded, people could farm that too.

### 4. What we're building (2026-12-23)

- **Chose:** three ideas as one feature. Before the call, the lead sees what the vendor does and a "don't take this call if..." list, then picks one of three answers:
  - **Yes:** the lead confirms that none of the "don't take this call if" lines apply.
  - **Not now:** the lead picks the event they're waiting for. The same reward is held, and paid only after that later call.
  - **Not for me:** the lead gives a reason and is offered at most one swap to a better-fit vendor, or none if nothing fits. A swap pays only if they take that call, and never more than the original offer.
- **Rules that keep it honest:**
  - Every "don't take this call if" line is a checkable fact about the lead or their company, and the vendor sees what the lead confirmed.
  - The original tastemaker keeps credit if the lead waits or swaps, so they have no reason to push for a yes.
  - "Not now" expires after 6 months and can be used once per intro, so people can't park everything.
  - Passing is never paid.
- **Rejected:**
  - Paying leads to pass. It's easy to farm.
  - Having leads predict how likely they are to buy, and scoring them on it. It takes too many calls to work.
- **Left out on purpose:** logins, payments, real messages, calendars, a tastemaker screen, a vendor editor, and automatic trigger detection.
- **Known limit:** a reward-only lead can still click yes. The confirmation catches false facts, not fake interest.

### 5. What would prove the idea wrong (2026-12-23)

Written before any app or simulation code. The simulation will send the same made-up leads through today's rules and the new ones. "Today" includes a pre-call brief and an unpaid "Not for me".

A **good call** is one both sides are glad they took. A **wasted call** is any other call that happens.

The idea is wrong if any of these happen:

1. Wasted calls fall by less than 25%.
2. Good calls, including later ones, fall by more than 5%.
3. Reward-only leads earn more than they do today.
4. The benefit disappears when only half of leads read the page, or when only a third of triggers happen.
5. The "don't take this call if" list alone gives at least 80% of the benefit. Then the swap and "not now" aren't worth building.

If we miss one, we report it and leave the numbers alone. We'll also show cost per good call, the change in bounties, and which assumptions change the result most.

The lead assumptions will be added here in their own commit, before the simulation is written.

### 6. How the app is built (2026-12-23)

- **Chose:** one Next.js app that saves answers to a JSON file on the server. A lead can answer on a phone and the vendor screen on a laptop reads the same answer, and it survives a refresh or a restart.
- **Rejected:** saving in the browser, because the vendor's browser would never see the lead's answer. A real database is more than a one-computer demo needs.
- **Chose:** `npm start` installs, builds and runs the app, so there's only one command.
- **What broke:** after answering on a phone, the result appeared above the part of the page in view, so it looked like nothing happened.
- **What we changed:** the page now jumps to the result.

### 7. Fixes after trying the lead page (2026-12-23)

- **What broke:** a yes was final, so a lead whose plans changed had no honest way out before the call.
- **What we changed:** a lead can switch from yes to "not now" or "not for me" any time before the call. If they already used their one hold, only "not for me" is left.
- **What broke:** every hold ended after 6 months, so a lead whose contract renews in 9 months lost the offer before they could use it.
- **What we changed:** for renewals, we ask for the date and hold until 30 days after it, 12 months at most. A renewal more than 12 months away can't be held, because the hold would end first. Everything else still expires after 6 months.

### 8. Hide who the lead is until they say yes (2026-12-23)

- **What broke:** the vendor saw the name and company of leads who were waiting or had passed. A vendor could email them directly when their contract ended, skip Atrios, and the tastemaker would never be paid.
- **Chose:** the vendor sees a lead's name, company and tastemaker only after a yes. Before that they see a short description like "Founder, 4 people", plus what the lead is waiting for or why they passed. The lead page says so, which may also make people more honest.
- **If a lead takes back a yes:** we hide the name again, but the vendor may already have seen it. The lead page says that instead of claiming it was never shown.
- **How this differs from Atrios today:** the [vendor agreement](https://www.atrios.com/legal/msa) (section 2, last updated September 2026) has Atrios share the lead's intake survey, including the brand and operator, before a meeting is booked, so the vendor can turn the lead down. Here the vendor learns that only after the lead's yes. That can still happen before booking, but it's later than a vendor might get it now, and this demo has no way for the vendor to decline.
- **Rejected:** relying on the contract alone. Section 14 bars vendors from doing business outside Atrios with an "Introduced Party", during the agreement and for 12 months after. But section 1 defines that as a lead the vendor has already had a meeting with. So a lead who is on hold, has passed, or has said yes but not had the call yet may not be covered. It also names no set fee, and Atrios would have to notice first.
- **Corrected:** this entry first said section 14 covered every introduced company. It's narrower than that, which makes hiding the name matter more.
- **Known limit:** a small vendor could still guess who someone is from their role, company size and renewal date.

### 9. How the swap decides what fits (2026-12-23)

- **Chose:** a plain checklist, no scores and no AI. A vendor fits only if all of these are true:
  1. The lead listed the need it covers when they signed up.
  2. None of its "don't take this call if" lines apply to them. If we don't know, it isn't a fit.
  3. Its reward is the same as the original or lower.
  4. It isn't the vendor they passed on. If they passed because they're happy with what they have, or don't have that problem, we skip every vendor of that kind.
- **If several fit:** pick the need the lead listed as most urgent. If two cover the same need, take the lower reward. If none fit, there's no swap.
- **When the lead's answers disagree:** the reason they just gave for passing beats what they said when they signed up.
- **What the lead sees:** the need it matched, that none of the lines apply as far as we know, and the reward compared with the original. They can also see why every other vendor was or wasn't picked.
- **Rejected:** a match score. Nobody could check it, and there's no data here to set the weights.
- **Known limit:** the rule is only as good as the sign-up answers. A missing answer means no swap, even when the vendor would have been a fit.

### 10. Tests without a test library (2026-12-23)

- **Chose:** Node's built-in test runner, started with `npm test`. It runs the TypeScript files directly, so there's nothing extra to install.
- **Covers:** holds, rewards, swaps and name hiding. The screens are checked by hand in a browser.

### 11. Check a yes against the sign-up answers (2026-12-23)

- **What broke:** lying still paid better. A lead who said at sign-up that they had no US employees could say yes, check every box and earn $200, while an honest pass earned nothing. Someone who listed no needs at all looked the same to the vendor as a real buyer. We already had the sign-up answers and weren't using them.
- **What we changed:** when a lead says yes, we compare it with their sign-up answers.
  - If a confirmed fact is the opposite of what they said, we show them the earlier answer and ask what changed.
  - If the vendor isn't something they said they need, we ask what they'd use it for.
  - They can still say yes. The vendor sees the earlier answer, the new one and the explanation.
- **Rejected:** blocking a yes that doesn't match. Things really do change, like hiring a first employee, and blocking would punish the people who tell us.
- **What this doesn't fix:** a lead can make up an explanation and still be paid, because the vendor can't decline here. A lead who lies at sign-up too has nothing to be compared with. The README lists these and other ways to game it.

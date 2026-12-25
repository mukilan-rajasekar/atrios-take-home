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
- **How this differs from Atrios today:** the [vendor agreement](https://www.atrios.com/legal/msa) (section 2, last updated September 2026) has Atrios share the lead's intake survey, including the brand and operator, before a meeting is booked, so the vendor can turn the lead down. Here the vendor learns that only after the lead's yes. That can still happen before booking, but it's later than a vendor might get it now, and this demo has no way for the vendor to decline. (Entry 13 adds that for answers that don't match sign-up.)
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
- **What this doesn't fix:** a lead can make up an explanation and still be paid, because the vendor can't decline here. (Entry 13 changes that.) A lead who lies at sign-up too has nothing to be compared with. The README lists these and other ways to game it.

### 12. What the simulation will assume (2026-12-23)

Written before any simulation code, and before running any numbers. The five cutoffs in entry 5 don't change. If we have to change something here later, we'll log what and why.

**Changed before running anything (2026-12-23):** vendors can now decline a yes that doesn't match sign-up, and leads hear about the swap before they pass (entry 13). So all three sets of rules let vendors decline at the same rate, since today's vendor agreement already allows it. Leads also count on a possible swap. Every other number stays the same.

**How it works**

- We make 1,000 leads and introduce each one to one of the app's five vendors, picked at random. We repeat this 200 times with new leads and report the average and the spread.
- The same leads, with the same luck, go through three sets of rules:
  - **Today:** yes, or an unpaid "Not for me", after reading a short brief about the vendor.
  - **New rules:** the app as it is now, using its real code for holds, swaps and the sign-up check.
  - **List only:** today, plus the "don't take this call if" list. No holds, swaps or sign-up check.
- Every lead picks whatever is worth the most to them. Nobody is honest because we told them to be. A call is worth the reward, plus the value of a useful call times the chance it's useful, minus their time.
- Leads know if they need the product. They only find out that a "don't take this call if" line applies if they read the page, or if the sign-up check points it out. A lead who doesn't read acts as they would today.
- On hold, a lead who comes back can still take the call if their event never happened, and gets paid. The app allows that, so some wasted calls will only move to later.
- Before passing, leads weigh the chance of a swap, because the page now says they might get one. They think of it as a call at the same reward, with a product they need if there's another one they need. A lead who listed no other needs at sign-up doesn't expect one. When they pass, they give the true reason.
- Vendors can decline a yes when the lead's sign-up answers say a line applies, or don't list that need. The rate is the same in all three sets of rules, and so is the luck. Leads know the rate and weigh it. A declined lead isn't paid and doesn't get a swap.
- Nobody's situation changes between sign-up and the intro, so in the simulation a mismatch is never an honest change.

**Kinds of leads**

| Kind | What it means | Share | Range to test | Source |
|---|---|---|---|---|
| Buying now | Needs this product now | 25% | 10-40% | Guess |
| Buying later | Will need it after some event | 30% | 15-45% | Guess |
| No need | Doesn't need this one, may need another | 25% | 10-40% | Guess |
| Reward-only | Needs nothing, wants the money | 20% | 5-50% | Guess |

When we change one share, the others shrink or grow to match.

**What leads do**

| Assumption | Value | Range to test | Source |
|---|---|---|---|
| Reward for a call | $100-$250, as in the app | Half to double | Made up, but close to the $100-$500 on [Atrios's homepage](https://www.atrios.com) |
| Time a call takes, with prep | 45 minutes | 30-90 | Guess |
| What an hour is worth to a lead | $50-$400, spread evenly | Half to double | Guess |
| The same for reward-only leads | $25-$100, spread evenly | Half to double | Guess |
| Value of a useful call to a buyer | $300 | $100-$1,000 | Guess |
| Leads who read the page | 80% | 50-100% | Guess. 50% is cutoff 4 |
| Each "don't take this call if" line applies | 10% of leads | 5-20% | Guess |
| Lead needs each of the other four products now | 20% | 0-40% | Guess |
| The event happens before the hold ends | 50% | 33-80% | Guess. 33% is cutoff 4 |
| Lead comes back after a hold | 70% | 30-100% | Guess |
| What a later payoff is worth today | 90% | 70-100% | Guess |
| Chance a lead expects of getting a swap | 30% | 0-100% | Guess. The page says "might" |

**How calls go**

| Assumption | Value | Range to test | Source |
|---|---|---|---|
| Right lead, right time, no line applies: both sides are glad | 70% | 50-90% | Guess |
| Buying later, but the call happens too early | 10% | 0-30% | Guess |
| No need, reward-only, or a line applies | 5% | 0-15% | Guess |
| Vendor pays, per call that happens | 2.5 times the reward | 1.5-5 times | Guess. It makes a $200 reward a $500 bounty, the average one [similar marketplace](https://www.ycombinator.com/launches/Kee-partnerhq-buy-warm-intros-to-your-prospects) claimed in 2024 |
| Vendor's own time per call | $150 | $75-$300 | Guess |
| Mismatched leads a vendor declines, under every set of rules | 50% | 0-100% | Guess. The [agreement](https://www.atrios.com/legal/msa) allows it, but doesn't say how often it happens |

A line that applies keeps applying, even after the event a lead was waiting for. That works against the new rules, because some of those lines would clear up in real life.

**People who lie at sign-up**

| Assumption | Value | Range to test | Source |
|---|---|---|---|
| Leads who lie at sign-up | 20%, picked at random | 0-100%, in steps of 5 | Guess |
| Sign-up answers left blank | 20% | 0-50% | Guess |
| Time to explain a mismatch | 3 minutes | 1-15 | Guess |
| A lie costs them the reward | Never | 0-50% of the time | The app doesn't do this. [Atrios's terms](https://www.atrios.com/terms) say false information forfeits the reward, but not how often it's caught |

- A liar says no line applies to them and that they need all five products. That gets past the sign-up check, and can get them a swap that doesn't fit.
- We'll also run it with reward-only leads lying first, since they have the most reason to.
- **"Stops working"** means the smallest share of liars where any of the five cutoffs is missed. If one is already missed with no liars, we'll say that instead.

**What a mismatch changes**

- **Under the new rules:** the lead spends a few minutes explaining, and may notice a line that applies to them. Then the vendor declines half of them.
- **Today, and with the list only:** the vendor sees the same sign-up answers and declines the same share, but the lead isn't asked to explain.
- A liar at sign-up has no mismatch, so they're never declined under any of the rules.

**How we'll measure the cutoffs**

Entry 5 left some words open, so this settles them now:

- **Cost per good call:** everything vendors pay, plus their time, divided by good calls.
- **Cutoff 3, "earn more":** the average reward paid to a reward-only lead is higher than today, by any amount.
- **Cutoff 4, "the benefit disappears":** cutoff 1 or 2 is missed when only 50% of leads read, or when only 33% of events happen.
- **Cutoff 5, "80% of the benefit":** the list alone gets at least 80% of the drop in cost per good call. If the new rules don't lower that cost at all, this cutoff is missed too.
- **Which assumptions matter most:** we move each one to the low and high end of its range, one at a time, and rank them by how much wasted calls and cost per good call change. We'll mark any that flip a cutoff.

**What it leaves out:** no-shows, Atrios's own screening before the intro, tastemakers changing who they introduce, vendors going around Atrios, and people taking many calls. Almost every number is a guess, so a good result only shows the rules work under these assumptions.

### 13. Let vendors decline a mismatch, and mention the swap (2026-12-23)

- **What broke:** a lead could make up any explanation and still be paid, because the vendor saw the mismatch but couldn't act on it.
- **What we changed:** when a yes doesn't match sign-up, the vendor accepts or declines it before the call. If they decline, nobody is paid. This covers both kinds of mismatch: a fact that changed, and a product the lead never said they needed.
- **The name stays hidden until they accept.** They see only the lead's short description, the mismatch and the reason. Otherwise a vendor could decline for free and email the lead directly.
- **Rejected:** letting vendors decline every yes. If a yes matches sign-up, there's nothing new to judge, and the lead has done what we asked.
- **Also changed:** leads now hear about the swap before they pass. The page says they might get one other offer if a different vendor fits, and that there might not be one. Before, someone deciding whether to pass had no reason to think anything came after it.
- **Known limits:** a believable made-up reason still gets through. A declined lead doesn't get a swap.

### 14. What the simulation found (2026-12-23)

- **Result:** by the test we set in entry 5, the idea didn't pass. We missed one cutoff of five, and said any miss counts.
- **Missed, cutoff 4:** wasted calls fell only 18.0% when half of leads read the page, and 22.9% when a third of events happened. Both needed 25%.
- **Met, but only just, cutoff 1:** wasted calls fell 25.5%. In the middle 90% of runs, the fall was between 22% and 29%, so some runs missed it.
- **Met, cutoff 2:** good calls rose 33.7%.
- **Met, but nothing improved, cutoff 3:** reward-only leads earned the same $105 each. The new rules don't stop them.
- **Met, cutoff 5:** the list alone got 7% of the benefit. Almost all of it came from waiting, swaps and the sign-up check.
- **Money:** a good call cost vendors $1,596 instead of $2,432. Bounties fell 13%, which is income for Atrios and tastemakers.
- **Liars:** cutoff 4 is missed with no liars at all, so by our definition it takes none. Cutoff 1 on its own is missed once 25% of leads lie at sign-up, or 15% if reward-only leads lie first.
- **What the result depends on most:** how much a useful call is worth to a buyer, how often a well-matched call goes well, and the share of reward-only leads. Moving any one of 21 of the 26 guesses to the end of its range is enough to miss cutoff 1. Cutoff 4 is missed at both ends of every range.
- **What we did about it:** nothing. We kept the numbers, cutoffs and rules as they were. The results in `sim/results.json` are from the first run.
- **Chose:** the simulation uses the app's own code for holds, swaps, vendor declines and payments, so the two can't drift apart. A test checks that the saved results still match the code.
- **Rejected:** running it live on the page. It takes about a minute on 8 cores, and everyone should see the same numbers.

### 15. Who the improvement comes from (2026-12-24)

- **Added to the results page:** a split by kind of lead. Every number from the first run is the same as before.
- **What it shows:** leads who would buy later make up 50% of the drop in wasted calls and 70% of the extra good calls. Reward-only leads don't change at all.
- **The comparison isn't quite even:** our version of today's rules never gives anyone a second intro. Under the new rules, 64 good calls came after a hold or a swap. Good calls on the first try fell from 150 to 137, so the whole rise comes from giving people another shot.
- **Chose:** leave cutoff 4 missed. We didn't change a rule or a number to fix it.
- **Next:** stop reward-only leads, then ask both sides after real calls if they were glad they took them.

### 16. Testing ways to fix what the first version missed (2026-12-25)

- **Why:** the first version missed cutoff 4 and did nothing about reward-only leads (entry 14). Entry 15 said we'd leave that alone. We came back to it as a new version, tested separately. The first results haven't changed.
- **What we tested:** 15 ideas on top of the first version, one at a time, then 8 combinations. After seeing those results we added 5 more. The results page lists all of them, and marks the ones added later.
- **Written before the first run:** the ideas, their settings, the new guesses and the pass marks. The later ideas and one more guess, how much of a credit's value founders count, were written down before they were run.
- **A fairer "today":** a lead who has no call gets one more chance, because entry 15 found our version of today's rules never gave one. The first version still beats it, with 29% fewer wasted calls, but still misses cutoff 4.
- **Pass marks:** the five cutoffs from entry 5, now against the fairer "today", plus three:
  6. Wasted calls from reward-only leads fall by at least half.
  7. Good calls from people buying now don't fall by more than 5%.
  8. Cutoffs 1 and 2 still hold when every reward-only lead lies at sign-up.
- **Guarding against luck:** with this many ideas, one could win by chance. So we ran them all again on fresh leads, and those are the numbers we report.

**New guesses that matter most** (the rest are in `sim/ideas/play.ts`)

| Assumption | Value | Range to test | Source |
|---|---|---|---|
| Credit, compared with the cash reward | 2 times | 1-4 | Made up |
| Good calls where the lead then buys | 50% | 20-80% | Guess |
| What the credit is worth to someone who won't buy | 5% of it | 0-50% | Guess |
| How much of a credit's value founders count | 100% | 28-100% | Guess. The low end is what [Medicaid patients](https://www3.nd.edu/~elieber/research/IK_vs_Cash.pdf) valued care at, which is a weak comparison |
| People who'd skip a page but answer questions properly | 80% | 0-100% | Guess |
| Lies that happen to pick the right answer | 50% | 20-100% | Guess. In [one study](https://gwern.net/doc/statistics/bias/2017-chandler.pdf), 45% claimed to qualify when they could see what was wanted, and 4% when they couldn't. A second study found a much smaller gap |

**What we found**

- **Won:** credit instead of cash, plus neutral questions. It passed all eight marks. Wasted calls fell 77% and good calls rose 8%.
- **Didn't stop reward-only leads:** paying in full only if both sides were glad, because people can bluff. Letting leads choose cash or credit, because they choose cash.
- **Lost real buyers:** asking for a bill first, the same small payment for any answer, and just paying less cash.
- **Made little difference:** opening a hold only once the event has happened, and hiding the reward.
- **Didn't pass, but useful:** a five-minute exit doesn't stop bad calls, but takes up far less time.

### 17. Paying in credit, and asking instead of telling (2026-12-25)

- **Chose:** the reward is credit with the vendor, worth twice the cash. The lead gets it for the call, whether or not they buy, but can't sell it or turn it into cash.
- **Chose:** neutral questions, one at a time, instead of the "don't take this call if" list. We never say which answer rules someone out. That also means nobody can say yes without answering.
- **How the questions work:**
  - Answers are final. Otherwise people could try until they found the ones that work.
  - An answer that rules them out closes "yes". They can still hold or pass, and the vendor sees that answer as the reason.
  - After a hold they answer again. If an answer that ruled them out has changed, they explain it and the vendor decides, so a hold isn't a free second try.
- **Removed:** "How we checked the other vendors", because it told people which facts matter.
- **Rejected:** credit that works at any vendor. It keeps real buyers better, but cuts wasted calls by 52% instead of 77%, and Atrios would have to work out which vendor pays. It's the backup if founders don't value credit.
- **What's still weak:**
  - Credit does most of the work. On today's rules, without our app, it cuts wasted calls 60% and passes all eight marks.
  - It misses mark 7 if founders count credit at 60% of its value or less, and mark 6 if reward-only leads can get 15% of its value.
  - Atrios and tastemakers earn 55% less at today's fees. If vendors paid enough extra to make that up, a good call would still cost them about $1,290, against $2,093.
  - In 400 random versions of our guesses, wasted calls fell by at least 25% in 94%. All eight marks held in 7%.
  - [Atrios's terms](https://www.atrios.com/terms) say call rewards are never for purchasing. Credit may be too close to that.
- **Not in the simulation:** leads who leave because there's no cash, reselling, vendors raising their quotes, and the two minutes the questions take. It also doesn't cover answers that change after a hold.

### 18. Back to cash, keeping the questions (2026-12-25)

- **Changed my mind:** entry 17 paid leads in credit. The app now pays cash again and keeps the neutral questions. Credit was built but never merged.
- **Why:**
  - Credit does most of the work without our app. On today's rules it cuts wasted calls 60% on its own.
  - Atrios and tastemakers would earn 55% less at today's fees. With questions and cash it's 27% less.
  - [Atrios](https://www.atrios.com) already gives leads perks like credits, cash bonuses and months free when they sign up with a vendor. Paying for the call in credit isn't that different.
  - Questions with cash already pass all five original cutoffs.
- **Checked that last point:** it holds on the first set of leads and on fresh ones, and against both versions of "today". On fresh leads:

| Cutoff | Against today, as first published | Against today with a second intro |
|---|---|---|
| 1. Wasted calls | Down 37.5% | Down 40.5% |
| 2. Good calls | Up 39.8% | Up 11.8% |
| 3. A reward-only lead earns | $92, from $105 | $92, from $105 |
| 4. Wasted calls if half read, or a third of events happen | Down 35.9%, 34.3% | Down 39.0%, 36.9% |
| 5. The list alone gets under 80% of the benefit | Met | Met |

- **What we give up:** it still barely stops people who only want the reward. Their wasted calls fall from 113 to 100 per 1,000 leads, so it misses mark 6 from entry 16. With credit it was 19. Overall, wasted calls fall 40% instead of 77%.
- **How sturdy it is:** against today with a second intro, moving any one guess to the end of its range never breaks an original cutoff. Against today as first published, 4 of 56 such changes miss cutoff 4: half of leads being reward-only, nobody needing another product, nobody hoping for a swap, and vendors declining every mismatch. With every guess drawn at random together, all five hold in 29% of 400 tries.
- **Be careful with this:** we picked it after seeing the results. It was one of the ideas written down before the first run, and nothing about it was tuned.
- **What stays from entry 17:** everything about how the questions work.
- **Next:** test credit against cash with real leads, to see if buyers still show up and who uses the credit.

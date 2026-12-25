# Before you take the call

A take-home project for [Atrios](https://www.atrios.com), a marketplace for warm intros between vendors and leads.

## The problem

It's for leads who get an intro at the wrong time or to the wrong vendor. Under [Atrios's terms](https://www.atrios.com/terms), a cancelled call pays the lead nothing. So saying "not for me" costs them the reward, and everyone finds out during the call instead.

## How it works

Before the call, the lead sees what the vendor does and answers a few neutral questions, like "How many US employees do you have?" We never say which answer rules them out. Then they pick one:

- **Yes:** only if nothing rules them out. If an answer doesn't match what they said at sign-up, they explain, and the vendor can decline without seeing who it is.
- **Not now:** they pick what they're waiting for. The same reward is held for a later call, and they answer again when they come back.
- **Not for me:** they say why, and may get one other vendor that fits, for the same reward or less.

Passing is never paid. If the lead waits or swaps, the tastemaker still gets paid for the intro when that later call happens. Vendors only see a name once a call is on.

## Run it

You need Node 24 or newer.

```bash
npm start
```

Open http://localhost:3000 and pick a lead. The results are at http://localhost:3000/results. Run the tests with `npm test`, and the simulations again with `npm run simulate` (first version) and `npm run simulate:ideas` (about 4 minutes).

## What the simulation found

We sent 1,000 made-up leads through each version. Almost every number behind this is a guess, so it only shows how the rules behave under our assumptions.

**The first version didn't pass the test we set before running it.** It paid cash and showed a list of reasons not to take the call. It missed one of five cutoffs, and did nothing about people who only want the reward.

**So we tested 29 versions and changed one thing:** neutral questions instead of the list. It now passes all five cutoffs, and the reward is still cash.

**It still barely stops people who only want the reward.** That's the biggest thing left to fix.

| For every 1,000 leads | Today, with a second intro | First version | Now |
|---|---|---|---|
| Good calls | 189 | 202 | 211 |
| Wasted calls | 476 | 336 | 284 |
| Wasted by reward-only leads | 113 | 113 | 100 |
| Vendors' cost per good call | $2,093 | $1,584 | $1,373 |

**What could be wrong with it:**

- **It misses one of three marks we added:** cutting reward-only waste in half. It fell 12%.
- **Atrios and tastemakers still earn 27% less** at today's fees, because there are fewer calls.
- **Several wrong guesses at once can break it.** No single guess did, but all five cutoffs held in only 29% of random versions of our guesses.

## What we cut

Logins, payments, real messages, calendars, a tastemaker screen, a vendor editor, and spotting events automatically.

## Limits

- A renewal more than 12 months away can't be held.
- Answers can't be changed, so an honest mistake closes the call until a hold.
- Nothing marks when a call happens, so "any time before the call" isn't enforced.
- Vendors have to refresh to see changes, and aren't told when a lead takes back a yes.

## How someone could game this

| What they'd do | What we'd do next |
|---|---|
| Say yes for the reward and make up a believable reason | Ask for something that backs it up |
| Lie at sign-up too, so nothing looks wrong | Check a few facts against outside records |
| Tastemakers send lots of intros, since swaps pay them too | Limit new intros when few of theirs lead to good calls |
| A vendor gets the lead to cancel and go direct | Ask leads who cancel, and cover them in the vendor agreement |
| A vendor declines, then works out who it was | Track declines, and ask those leads if the vendor got in touch |
| One person takes a lot of calls | Count paid calls per person, then set a limit |
| Vendors dispute facts to avoid paying | Have Atrios decide on evidence, and track who disputes |
| Friends compare notes on which answers work | Change the questions, and compare answers from the same tastemaker |

## What I'd build next

1. **Test credit against cash with real leads.** Only versions that paid in vendor credit passed every check. With the questions, wasted calls from reward-only leads fell from 113 to 19 in the simulation. We built it, then went back to cash:
   - Credit does most of the work even without this app. On today's rules it cuts wasted calls 60%.
   - Atrios and tastemakers would earn 55% less at today's fees.
   - It isn't that different from what [Atrios](https://www.atrios.com) already does. Leads who sign up with a vendor already get perks like credits, cash bonuses and months free.
   - It only works if real buyers want the credit and other people can't use it. Only a real test can show that.
2. Ask both sides after each call if they were glad they took it. That would show whether any of this is true.

Every decision, including what broke, is in [DECISIONS.md](DECISIONS.md).

Built with Claude Code. Planned and tested with Aside.

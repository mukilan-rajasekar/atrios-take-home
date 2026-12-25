# Before you take the call

A take-home project for [Atrios](https://www.atrios.com), a marketplace for warm intros between vendors and leads.

## The problem

It's for leads who get an intro at the wrong time or to the wrong vendor. Under [Atrios's terms](https://www.atrios.com/terms), a cancelled call pays the lead nothing. So saying "not for me" costs them the reward, and everyone finds out during the call instead.

## How it works

The reward is credit with that vendor, not cash. It's worth a lot to someone who'd buy, and little to someone who only wants the money.

Before the call, the lead sees what the vendor does and answers a few neutral questions, like "How many US employees do you have?" We never say which answer rules them out. Then they pick one:

- **Yes:** only if nothing rules them out. If an answer doesn't match what they said at sign-up, they explain, and the vendor can decline without seeing who it is.
- **Not now:** they pick what they're waiting for. The same credit is held for a later call, and they answer again when they come back.
- **Not for me:** they say why, and may get one other vendor that fits, for the same credit or less.

Passing is never paid. The tastemaker who made the intro keeps credit if the lead waits or swaps. Vendors only see a name once a call is on.

## Run it

You need Node 24 or newer.

```bash
npm start
```

Open http://localhost:3000 and pick a lead. The results are at http://localhost:3000/results. Run the tests with `npm test`, and the simulations again with `npm run simulate` (first version) and `npm run simulate:ideas` (about 4 minutes).

## What the simulation found

We sent 1,000 made-up leads through each version. Almost every number behind this is a guess, so it only shows how the rules behave under our assumptions.

**The first version didn't pass the test we set before running it.** It paid cash and showed a list of reasons not to take the call. It missed one of five cutoffs, and did nothing about people who only want the reward.

**So we tested 29 versions and changed two things:** credit instead of cash, and questions instead of the list. It now passes all five cutoffs, plus three we added.

| For every 1,000 leads | Today, with a second intro | First version | Now |
|---|---|---|---|
| Good calls | 189 | 202 | 205 |
| Wasted calls | 476 | 336 | 108 |
| Wasted by reward-only leads | 113 | 113 | 19 |
| Vendors' cost per good call | $2,093 | $1,584 | $807 |

**What could be wrong with it:**

- **Credit does most of the work, not the app.** On today's rules, credit alone cuts wasted calls by 60%. With the app it's 77%.
- **It needs founders to value credit.** We lose too many real buyers if they count it at 60% of its value or less.
- **Atrios and tastemakers earn about 55% less** at today's fees, because there are far fewer calls.
- **It may not fit Atrios's terms.** They say call rewards are never for purchasing. Credit is paid for the call, but only works if you buy.
- **It rarely survives every guess being wrong at once.** All eight checks held in 7% of random versions of our guesses.

## What we cut

Logins, payments, real messages, calendars, a tastemaker screen, a vendor editor, and spotting events automatically.

## Limits

- A renewal more than 12 months away can't be held.
- Answers can't be changed, so an honest mistake closes the call until a hold.
- Someone who gives up and leaves because there's no cash isn't in the simulation.
- Nothing marks when a call happens, so "any time before the call" isn't enforced.
- Vendors have to refresh to see changes, and aren't told when a lead takes back a yes.

## How someone could game this

| What they'd do | What we'd do next |
|---|---|
| Say yes for the credit and make up a believable reason | Ask for something that backs it up |
| Lie at sign-up too, so nothing looks wrong | Check a few facts against outside records |
| Tastemakers send lots of intros, since swaps pay them too | Limit new intros when few of theirs lead to good calls |
| A vendor gets the lead to cancel and go direct | Ask leads who cancel, and cover them in the vendor agreement |
| A vendor declines, then works out who it was | Track declines, and ask those leads if the vendor got in touch |
| One person takes a lot of calls | Count paid calls per person, then set a limit |
| Vendors dispute facts to avoid paying | Have Atrios decide on evidence, and track who disputes |
| Friends compare notes on which answers work | Change the questions, and compare answers from the same tastemaker |
| Sell the credit, or get a cut from the tastemaker | Tie credit to the company that took the call, and track who redeems it |
| A vendor raises the quote to cancel out the credit | Show the lead the public price next to the credit |

## What I'd build next

1. A small live test of cash against credit. Do real buyers still show up, and do they use it?
2. Ask both sides after each call if they were glad they took it. That would show whether any of this is true.

Every decision, including what broke, is in [DECISIONS.md](DECISIONS.md).

Built with Claude Code. Planned and tested with Aside.

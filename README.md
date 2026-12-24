# Before you take the call

A take-home project for [Atrios](https://www.atrios.com), a marketplace for warm intros between vendors and leads.

## The problem

It's for leads who get an intro at the wrong time or to the wrong vendor. Under [Atrios's terms](https://www.atrios.com/terms), a cancelled call pays the lead nothing. So saying "not for me" costs them the reward, and everyone finds out during the call instead.

## How it works

Before the call, the lead sees what the vendor does and a list of facts that mean they shouldn't take it. Then they pick one:

- **Yes:** they confirm each fact. If that doesn't match what they said at sign-up, they explain, and the vendor can decline without seeing who it is.
- **Not now:** they pick what they're waiting for. The same reward is held for a later call.
- **Not for me:** they say why, and may get one other vendor that fits, for the same reward or less.

Passing is never paid. The tastemaker who made the intro keeps credit if the lead waits or swaps. Vendors only see a name once a call is on.

## Run it

You need Node 24 or newer.

```bash
npm start
```

Open http://localhost:3000 and pick a lead. The results are at http://localhost:3000/results. Run the tests with `npm test`, and the simulation again with `npm run simulate`.

## What the simulation found

**It didn't pass the test we set before running it.** We sent 1,000 made-up leads through today's rules and the new ones.

- Wasted calls fell 25.5%, and we needed 25%. Good calls rose 33.7%.
- **We missed one of five cutoffs.** Wasted calls fall by less than 25% if only half of leads read the page, or only a third of the events people wait for happen.
- **It mostly helps people who would buy later.** They're half of the drop in wasted calls. Reward-only leads don't change at all.
- All of the extra good calls come from holds and swaps, which give people another shot. Our version of today's rules never does.

Almost every number behind this is a guess, so it only shows how the rules behave under our assumptions.

## What we cut

Logins, payments, real messages, calendars, a tastemaker screen, a vendor editor, and spotting events automatically.

## Limits

- A renewal more than 12 months away can't be held.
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
| People learn what to say from "How we checked the other vendors" | Show leads only why we picked their swap |

## What I'd build next

1. A way to stop reward-only leads, since nothing here does.
2. Ask both sides after each call if they were glad they took it. That would show whether any of this is true.

Every decision, including what broke, is in [DECISIONS.md](DECISIONS.md).

Built with Claude Code. Planned and tested with Aside.

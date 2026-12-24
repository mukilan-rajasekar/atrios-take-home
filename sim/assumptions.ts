// Every number the simulation uses, with the range we test. Same as DECISIONS.md, entry 12.

export const assumptions = {
  shareNow: { label: "Leads buying now", value: 0.25, low: 0.1, high: 0.4, unit: "%" },
  shareLater: { label: "Leads buying later", value: 0.3, low: 0.15, high: 0.45, unit: "%" },
  shareNoNeed: { label: "Leads with no need", value: 0.25, low: 0.1, high: 0.4, unit: "%" },
  shareRewardOnly: { label: "Reward-only leads", value: 0.2, low: 0.05, high: 0.5, unit: "%" },
  reward: { label: "Size of rewards", value: 1, low: 0.5, high: 2, unit: "x" },
  callMinutes: { label: "Time a call takes", value: 45, low: 30, high: 90, unit: " min" },
  hourly: { label: "What an hour is worth to a lead", value: 1, low: 0.5, high: 2, unit: "x" },
  hourlyRewardOnly: { label: "The same for reward-only leads", value: 1, low: 0.5, high: 2, unit: "x" },
  usefulValue: { label: "Value of a useful call to a buyer", value: 300, low: 100, high: 1000, unit: "$" },
  reads: { label: "Leads who read the page", value: 0.8, low: 0.5, high: 1, unit: "%" },
  lineApplies: { label: "Chance each line applies to a lead", value: 0.1, low: 0.05, high: 0.2, unit: "%" },
  otherNeeds: { label: "Chance of needing each other product", value: 0.2, low: 0, high: 0.4, unit: "%" },
  eventHappens: { label: "Event happens before the hold ends", value: 0.5, low: 0.33, high: 0.8, unit: "%" },
  comesBack: { label: "Lead comes back after a hold", value: 0.7, low: 0.3, high: 1, unit: "%" },
  laterWorth: { label: "What a later payoff is worth today", value: 0.9, low: 0.7, high: 1, unit: "%" },
  swapHope: { label: "Chance of a swap leads expect", value: 0.3, low: 0, high: 1, unit: "%" },
  goodRight: { label: "Good call: right lead, right time", value: 0.7, low: 0.5, high: 0.9, unit: "%" },
  goodEarly: { label: "Good call: too early", value: 0.1, low: 0, high: 0.3, unit: "%" },
  goodWrong: { label: "Good call: no need, or a line applies", value: 0.05, low: 0, high: 0.15, unit: "%" },
  bounty: { label: "What vendors pay, compared with the reward", value: 2.5, low: 1.5, high: 5, unit: "x" },
  vendorTime: { label: "Vendor's own time per call", value: 150, low: 75, high: 300, unit: "$" },
  declines: { label: "Mismatched leads a vendor declines", value: 0.5, low: 0, high: 1, unit: "%" },
  liars: { label: "Leads who lie at sign-up", value: 0.2, low: 0, high: 1, unit: "%" },
  blank: { label: "Sign-up answers left blank", value: 0.2, low: 0, high: 0.5, unit: "%" },
  explainMinutes: { label: "Time to explain a mismatch", value: 3, low: 1, high: 15, unit: " min" },
  lieCaught: { label: "A lie costs them the reward", value: 0, low: 0, high: 0.5, unit: "%" },
} as const;

export type Key = keyof typeof assumptions;
export type Values = Record<Key, number>;
export const defaults = Object.fromEntries(Object.entries(assumptions).map(([k, a]) => [k, a.value])) as Values;

/** Dollars an hour is worth, before scaling. Spread evenly. */
export const HOURLY = [50, 400] as const;
export const HOURLY_REWARD_ONLY = [25, 100] as const;

const shares = ["shareNow", "shareLater", "shareNoNeed", "shareRewardOnly"] as const;

/** Changes one number. Changing a share of leads scales the others so they still add up to 1. */
export function withValue(key: Key, value: number, base = defaults): Values {
  const next = { ...base, [key]: value };
  if ((shares as readonly string[]).includes(key)) {
    const others = shares.filter((s) => s !== key);
    const total = others.reduce((sum, s) => sum + base[s], 0);
    for (const s of others) next[s] = (base[s] / total) * (1 - value);
  }
  return next;
}

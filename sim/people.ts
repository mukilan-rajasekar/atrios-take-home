// Makes up leads. Each one's luck is drawn once, so every set of rules gets the same people and the same dice.

import { needs, vendors, type Lead, type Need, type Vendor } from "../lib/data.ts";
import { HOURLY, HOURLY_REWARD_ONLY, type Values } from "./assumptions.ts";

export type Kind = "now" | "later" | "noNeed" | "rewardOnly";
export type LiarOrder = "random" | "rewardOnlyFirst";

export type Person = {
  kind: Kind;
  vendor: Vendor;
  /** What they'd say about themselves at sign-up. True unless they lie. */
  lead: Lead;
  /** What's really true. */
  needsNow: Set<Need>;
  linesThatApply: Set<string>;
  liar: boolean;
  hourly: number;
  reads: boolean;
  eventHappens: boolean;
  comesBack: boolean;
  /** Dice from 0 to 1, used the same way under every set of rules. */
  luck: { call: number; swapCall: number; decline: number; caught: number };
};

const allNeeds = Object.keys(needs) as Need[];
const allLines = [...new Set(vendors.flatMap((v) => v.dealBreakers.map((d) => d.id)))];

/** A small random number generator, so a run can be repeated exactly. */
export function randomFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Always draws the same number of dice, so changing one assumption doesn't reshuffle everyone. */
export function makePerson(random: () => number, v: Values, scaledVendors: Vendor[], order: LiarOrder): Person {
  const kindDie = random();
  const vendor = scaledVendors[Math.floor(random() * scaledVendors.length)];
  const hourlyDie = random();
  const readDie = random();
  const eventDie = random();
  const backDie = random();
  const liarDie = random();
  const luck = { call: random(), swapCall: random(), decline: random(), caught: random() };
  const needDice = allNeeds.map((need) => ({ need, has: random(), order: random() }));
  const lineDice = allLines.map((id) => ({ id, applies: random(), blank: random() }));

  const kind: Kind =
    kindDie < v.shareNow
      ? "now"
      : kindDie < v.shareNow + v.shareLater
        ? "later"
        : kindDie < v.shareNow + v.shareLater + v.shareNoNeed
          ? "noNeed"
          : "rewardOnly";

  const needsNow = new Set<Need>();
  if (kind !== "rewardOnly") {
    for (const d of needDice) if (d.need !== vendor.covers && d.has < v.otherNeeds) needsNow.add(d.need);
  }
  if (kind === "now") needsNow.add(vendor.covers);
  const linesThatApply = new Set(lineDice.filter((d) => d.applies < v.lineApplies).map((d) => d.id));

  const liar = liarDie < liarChance(kind, v, order);
  const shuffled = [...needDice].sort((a, b) => a.order - b.order).map((d) => d.need);
  const listed = liar
    ? shuffled
    : shuffled.filter((n) => needsNow.has(n) || (kind === "later" && n === vendor.covers));
  const applies: Record<string, boolean> = {};
  for (const d of lineDice) {
    if (liar) applies[d.id] = false;
    else if (d.blank >= v.blank) applies[d.id] = linesThatApply.has(d.id);
  }

  const [low, high] = kind === "rewardOnly" ? HOURLY_REWARD_ONLY : HOURLY;
  const scale = kind === "rewardOnly" ? v.hourlyRewardOnly : v.hourly;
  return {
    kind,
    vendor,
    lead: { id: "x", name: "x", company: "x", about: "x", demo: { title: "", tryThis: "" }, intake: { needs: listed, applies } },
    needsNow,
    linesThatApply,
    liar,
    hourly: (low + hourlyDie * (high - low)) * scale,
    reads: readDie < v.reads,
    eventHappens: eventDie < v.eventHappens,
    comesBack: backDie < v.comesBack,
    luck,
  };
}

function liarChance(kind: Kind, v: Values, order: LiarOrder) {
  if (order === "random") return v.liars;
  const share = v.shareRewardOnly;
  if (kind === "rewardOnly") return Math.min(1, v.liars / share);
  return Math.max(0, (v.liars - share) / (1 - share));
}

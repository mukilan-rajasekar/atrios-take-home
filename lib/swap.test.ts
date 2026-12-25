// The swap rule. Run with: npm test

import assert from "node:assert/strict";
import { test } from "node:test";
import { answersThatFit } from "./answers-that-fit.ts";
import { getIntro, vendors, type Lead, type Vendor } from "./data.ts";
import { choose, payout, type Saved } from "./rules.ts";
import { allIntros, findIntro, findSwap, vendorsThatFit } from "./swap.ts";

const now = new Date(2026, 11, 23, 12);
const { intro, lead: theo, vendor: marlow } = getIntro("theo-marlow")!;
const vendor = (id: string) => vendors.find((v) => v.id === id)!;

function passOn(v: Vendor, reasonId: string): Saved {
  const result = choose(theo, v, {}, { kind: "not_for_me", reasonId }, now);
  assert.ok(result.ok);
  return result.saved;
}
/** The swap this lead gets after passing on Marlow, which pays $200. */
const swapFor = (lead: Lead, reasonId = "happy", list = vendors) =>
  findSwap(intro, lead, marlow, passOn(marlow, reasonId), list)?.id;

const withIntake = (needs: Lead["intake"]["needs"], applies = theo.intake.applies): Lead => ({
  ...theo,
  intake: { needs, applies },
});

test("each demo lead gets the swap their card promises", () => {
  const swapAfter = (introId: string, reasonId: string) => {
    const found = getIntro(introId)!;
    return findSwap(found.intro, found.lead, found.vendor, passOn(found.vendor, reasonId))?.id;
  };
  assert.equal(swapAfter("theo-marlow", "happy"), "palisade");
  assert.equal(swapAfter("priya-marlow", "no-employees"), undefined);
  assert.equal(swapAfter("marcus-marlow", "payroll-contract"), "orrin");
  assert.equal(swapAfter("jules-marlow", "no-need"), undefined);
});

test("only a pass gets a swap", () => {
  assert.equal(findSwap(intro, theo, marlow, {}), null);
  const held = choose(theo, marlow, {}, { kind: "not_now", triggerId: "funding" }, now);
  assert.ok(held.ok);
  assert.equal(findSwap(intro, theo, marlow, held.saved), null);
});

test("the vendor has to cover a need the lead listed", () => {
  assert.equal(swapFor(withIntake(["bookkeeping"])), "tallybird");
  assert.equal(swapFor(withIntake([])), undefined);
});

test("one line that applies rules a vendor out", () => {
  assert.equal(swapFor(withIntake(["security"], { ...theo.intake.applies, "has-soc2": true })), undefined);
});

test("not knowing if a line applies rules a vendor out", () => {
  const { "has-soc2": _, ...missing } = theo.intake.applies;
  assert.equal(swapFor(withIntake(["security"], missing)), undefined);
});

test("the reason for passing beats what they said at intake", () => {
  // Every vendor Theo could swap to needs someone who can sign.
  assert.equal(swapFor(theo, "cannot-sign"), undefined);
});

test("their new answers count too, but can't clear what they said at sign-up", () => {
  const fit = (lead: Lead, answers: Record<string, string>) =>
    vendorsThatFit(lead, marlow, "happy", vendors, answers).map((v) => v.id);
  const good = answersThatFit(marlow);
  const { "cannot-sign": _, ...unknown } = theo.intake.applies;
  assert.deepEqual(fit(withIntake(["security"], unknown), {}), []);
  assert.deepEqual(fit(withIntake(["security"], unknown), good), ["palisade"]);
  assert.deepEqual(fit(theo, { ...good, "cannot-sign": "Collect information" }), []);
  assert.deepEqual(fit(withIntake(["security"], { ...theo.intake.applies, "cannot-sign": true }), good), []);
});

test("a swap never pays more than the original", () => {
  // Support is Theo's most urgent need, but Cedarline pays $250.
  assert.equal(theo.intake.needs[0], "support");
  assert.equal(swapFor(withIntake(["support"])), undefined);
  const sameReward = { ...vendor("cedarline"), reward: 200 };
  assert.equal(swapFor(withIntake(["support"]), "happy", [sameReward]), "cedarline");

  // Whoever passes on whatever for any reason, the swap pays the same or less.
  for (const v of vendors) {
    for (const reasonId of ["happy", "no-need", ...v.dealBreakers.map((d) => d.id)]) {
      const swap = findSwap(intro, theo, v, passOn(v, reasonId));
      assert.ok(!swap || swap.reward <= v.reward);
    }
  }
});

test("the most urgent need wins, not the higher reward", () => {
  // Bookkeeping pays $150 and security pays $175.
  assert.equal(swapFor(withIntake(["bookkeeping", "security"])), "tallybird");
  assert.equal(swapFor(withIntake(["security", "bookkeeping"])), "palisade");
});

test("two fits for the same need: the lower reward wins", () => {
  const cheaper = { ...vendor("palisade"), id: "cheaper", reward: 90 };
  assert.equal(swapFor(withIntake(["security"]), "happy", [vendor("palisade"), cheaper]), "cheaper");
});

test("never the same vendor, or another of a kind they don't want", () => {
  const otherPayroll = { ...marlow, id: "other-payroll" };
  const lead = withIntake(["payroll"], { "not-us": false, "no-employees": false, "payroll-contract": false, "cannot-sign": false });
  const list = [marlow, otherPayroll];
  assert.equal(swapFor(lead, "happy", list), undefined);
  assert.equal(swapFor(lead, "no-need", list), undefined);
  assert.ok(!vendorsThatFit(lead, marlow, "other", list).some((v) => v.id === "marlow"));
});

test("only one swap", () => {
  const answers = { "theo-marlow": passOn(marlow, "happy") };
  const swap = findIntro("theo-marlow-swap", answers)!;
  assert.equal(findSwap(swap.intro, swap.lead, swap.vendor, passOn(swap.vendor, "has-soc2")), null);
});

test("the swap is its own intro and keeps the original tastemaker", () => {
  const answers = { "theo-marlow": passOn(marlow, "happy") };
  const swap = findIntro("theo-marlow-swap", answers)!;
  assert.equal(swap.vendor.id, "palisade");
  assert.equal(swap.intro.tastemaker, intro.tastemaker);
  assert.equal(allIntros(answers).length, allIntros({}).length + 1);
  assert.equal(findIntro("theo-marlow-swap", {}), null);
});

test("a swap pays only if they take that call", () => {
  const swap = findIntro("theo-marlow-swap", { "theo-marlow": passOn(marlow, "happy") })!;
  assert.equal(payout(intro, marlow, passOn(marlow, "happy"), now), null);
  assert.equal(payout(swap.intro, swap.vendor, {}, now), null);
  const yes = choose(swap.lead, swap.vendor, { answers: answersThatFit(swap.vendor) }, { kind: "yes" }, now);
  assert.ok(yes.ok);
  assert.deepEqual(payout(swap.intro, swap.vendor, yes.saved, now), { leadGets: 175, paidForIntro: "Renee Castillo" });
});

import { USE } from "@/lib/signup-check";
import type { Explained } from "@/lib/rules";

/** What didn't match what they said before. The lead and the vendor see the same thing. */
export function Mismatches({ explained = [] }: { explained?: Explained[] }) {
  return explained.map((e) => (
    <div key={e.id} className="mismatch">
      <h4>{e.id === USE ? "Not on the list of needs" : `Changed since ${e.beforeHold ? "the hold" : "sign-up"}`}</h4>
      <dl>
        <dt>{e.beforeHold ? "Before the hold" : "At sign-up"}</dt>
        <dd>&quot;{e.said}&quot;</dd>
        {e.now && (
          <>
            <dt>Now</dt>
            <dd>&quot;{e.now}&quot;</dd>
          </>
        )}
        <dt>{e.id === USE ? "Would use it for" : "What changed"}</dt>
        <dd>&quot;{e.why}&quot;</dd>
      </dl>
    </div>
  ));
}

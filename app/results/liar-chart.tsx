"use client";

import { useState } from "react";

type Point = { share: number; wastedChange: number };

const W = 640;
const H = 300;
const left = 44;
const right = 12;
const top = 12;
const bottom = 48;
const TOP = 0.4; // The chart goes from 0% to a 40% fall.

const x = (share: number) => left + share * (W - left - right);
const y = (fall: number) => top + (1 - fall / TOP) * (H - top - bottom);
const line = (points: Point[]) => points.map((p, i) => `${i ? "L" : "M"}${x(p.share)},${y(-p.wastedChange)}`).join("");
const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

/** How far wasted calls fall as more leads lie at sign-up. Hover, tap or use the arrow keys to read a point. */
export function LiarChart({ random, rewardOnlyFirst }: { random: Point[]; rewardOnlyFirst: Point[] }) {
  const [at, setAt] = useState<number | null>(null);
  const last = random.length - 1;

  function move(event: React.PointerEvent<SVGSVGElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    const share = (((event.clientX - box.left) / box.width) * W - left) / (W - left - right);
    setAt(Math.max(0, Math.min(last, Math.round(share * last))));
  }
  function key(event: React.KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!step) return;
    event.preventDefault();
    setAt(Math.max(0, Math.min(last, (at ?? 0) + step)));
  }

  return (
    <figure className="chart">
      <figcaption>
        <strong>How far wasted calls fall, compared with today</strong>
        <span className="legend">
          <span className="swatch one" /> Anyone might lie
          <span className="swatch two" /> Reward-only leads lie first
        </span>
        <span className="muted" aria-live="polite">
          {at === null
            ? "Point at the chart to see the numbers."
            : `${Math.round(random[at].share * 100)}% lie: down ${pct(-random[at].wastedChange)} if anyone might, ${pct(-rewardOnlyFirst[at].wastedChange)} if reward-only leads go first.`}
        </span>
      </figcaption>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Line chart. The fall in wasted calls shrinks as more leads lie at sign-up."
        tabIndex={0}
        onPointerMove={move}
        onPointerDown={move}
        onPointerLeave={() => setAt(null)}
        onKeyDown={key}
      >
        {[0, 0.1, 0.2, 0.3, 0.4].map((n) => (
          <g key={n}>
            <line x1={left} x2={W - right} y1={y(n)} y2={y(n)} className="grid" />
            <text x={left - 8} y={y(n) + 4} textAnchor="end">
              {n * 100}%
            </text>
          </g>
        ))}
        {[0, 0.25, 0.5, 0.75, 1].map((s) => (
          <text key={s} x={x(s)} y={H - 28} textAnchor={s === 1 ? "end" : "middle"}>
            {s * 100}%
          </text>
        ))}
        <text x={(left + W - right) / 2} y={H - 5} textAnchor="middle">
          Share of leads who lie at sign-up
        </text>

        <line x1={left} x2={W - right} y1={y(0.25)} y2={y(0.25)} className="cutoff" />
        <text x={W - right} y={y(0.25) - 7} textAnchor="end">
          Cutoff: 25%
        </text>

        <path d={line(random)} className="one" />
        <path d={line(rewardOnlyFirst)} className="two" />
        {at !== null && (
          <g>
            <line x1={x(random[at].share)} x2={x(random[at].share)} y1={top} y2={H - bottom} className="cursor" />
            <circle cx={x(random[at].share)} cy={y(-random[at].wastedChange)} r={5} className="one" />
            <circle cx={x(random[at].share)} cy={y(-rewardOnlyFirst[at].wastedChange)} r={5} className="two" />
          </g>
        )}
      </svg>
    </figure>
  );
}

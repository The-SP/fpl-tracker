"use client";

import { useEffect, useRef, useState } from "react";

interface RankPoint {
  gw: number;
  rank: number;
  points: number;
}

const DEFAULT_WIDTH = 640;
const HEIGHT = 180;
const PAD = { top: 16, right: 16, bottom: 28, left: 36 };

/**
 * Rank over time for one league. The y-axis is inverted so a better rank sits
 * higher. The rank history table below it is the accessible table view.
 */
export function RankChart({ data }: { data: RankPoint[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [WIDTH, setWidth] = useState(DEFAULT_WIDTH);
  const containerRef = useRef<HTMLDivElement>(null);

  // Size the SVG to its real width so axis text stays at its CSS size on phones.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setWidth(Math.max(Math.round(entry.contentRect.width), 240));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  if (data.length < 2) return null;

  const ranks = data.map((d) => d.rank);
  const worst = Math.max(...ranks, 2);
  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (i / (data.length - 1)) * innerW;
  const y = (rank: number) => PAD.top + ((rank - 1) / (worst - 1)) * innerH;

  const ticks = Array.from(new Set([1, Math.round((1 + worst) / 2), worst]));
  const labelEvery = Math.ceil(data.length / Math.max(Math.floor(innerW / 40), 2));
  const path = data.map((d, i) => `${i === 0 ? "M" : "L"}${x(i)},${y(d.rank)}`).join(" ");
  const best = Math.min(...ranks);
  const latest = data[data.length - 1];
  const activePoint = active !== null ? data[active] : null;

  return (
    <figure className="rounded-lg border border-line p-4">
      <figcaption className="mb-2 text-sm font-semibold">Rank by gameweek</figcaption>
      <div ref={containerRef} className="relative" onMouseLeave={() => setActive(null)}>
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="h-auto w-full overflow-visible"
          role="img"
          aria-label={`Rank from GW ${data[0].gw} to GW ${latest.gw}. Best rank ${best}, latest rank ${latest.rank}.`}
        >
          {ticks.map((t) => (
            <g key={t}>
              <line
                x1={PAD.left}
                x2={WIDTH - PAD.right}
                y1={y(t)}
                y2={y(t)}
                className="stroke-line-soft"
                strokeWidth={1}
              />
              <text
                x={PAD.left - 10}
                y={y(t)}
                textAnchor="end"
                dominantBaseline="middle"
                className="fill-ink-muted font-mono text-xs"
              >
                {t}
              </text>
            </g>
          ))}

          {data.map((d, i) =>
            i % labelEvery === 0 || i === data.length - 1 ? (
              <text
                key={d.gw}
                x={x(i)}
                y={HEIGHT - 6}
                textAnchor="middle"
                className="fill-ink-muted font-mono text-xs"
              >
                {d.gw}
              </text>
            ) : null
          )}

          {activePoint && active !== null && (
            <line
              x1={x(active)}
              x2={x(active)}
              y1={PAD.top}
              y2={HEIGHT - PAD.bottom}
              className="stroke-line"
              strokeWidth={1}
            />
          )}

          <path d={path} fill="none" className="stroke-turf" strokeWidth={2} strokeLinejoin="round" />

          {data.map((d, i) => (
            <circle
              key={d.gw}
              cx={x(i)}
              cy={y(d.rank)}
              r={active === i ? 5 : 4}
              className="fill-turf stroke-page"
              strokeWidth={2}
            />
          ))}

          {data.map((d, i) => {
            const left = i === 0 ? PAD.left : (x(i - 1) + x(i)) / 2;
            const right = i === data.length - 1 ? WIDTH - PAD.right : (x(i) + x(i + 1)) / 2;
            return (
              <rect
                key={d.gw}
                x={left}
                y={0}
                width={right - left}
                height={HEIGHT}
                fill="transparent"
                aria-hidden="true"
                onMouseEnter={() => setActive(i)}
                onTouchStart={() => setActive(i)}
              />
            );
          })}
        </svg>

        {activePoint && active !== null && (
          <div
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-md border border-line bg-page px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${Math.min(Math.max((x(active) / WIDTH) * 100, 12), 88)}%` }}
          >
            <p className="font-semibold">GW {activePoint.gw}</p>
            <p className="font-mono tabular-nums text-ink-muted">
              Rank {activePoint.rank}, {activePoint.points} pts
            </p>
          </div>
        )}
      </div>
    </figure>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { formatPersonName, formatSignedRs } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PotRaceSeries } from "@/lib/pot-db";

const DEFAULT_WIDTH = 560;
const HEIGHT = 240;
const PAD = { top: 12, right: 12, bottom: 28, left: 52 };
const TICK_STEPS = [100, 200, 500, 1000, 2000, 5000, 10000];
const MAX_TICKS = 6;

/**
 * Running net per member. One line is highlighted at a time, since eight
 * colours would be hard to tell apart. The list beside it names everyone and
 * shows the values for the gameweek being inspected.
 */
export function PotRaceChart({ series }: { series: PotRaceSeries[] }) {
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [activeGw, setActiveGw] = useState<number | null>(null);
  const [width, setWidth] = useState(DEFAULT_WIDTH);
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

  const gws = [...new Set(series.flatMap((s) => s.points.map((p) => p.gw)))].sort((a, b) => a - b);
  if (gws.length < 2) return null;

  const firstGw = gws[0];
  const lastGw = gws[gws.length - 1];
  const highlighted = series.find((s) => s.entry_id === selectedId) ?? series[0];
  const shownGw = activeGw ?? lastGw;

  const nets = series.flatMap((s) => s.points.map((p) => p.net));
  const low = Math.min(0, ...nets);
  const high = Math.max(0, ...nets);
  const step =
    TICK_STEPS.find((s) => Math.ceil(high / s) - Math.floor(low / s) < MAX_TICKS) ??
    TICK_STEPS[TICK_STEPS.length - 1];
  const yMin = Math.floor(low / step) * step;
  const yMax = Math.ceil(high / step) * step;
  const ticks = Array.from({ length: (yMax - yMin) / step + 1 }, (_, i) => yMin + i * step);

  const innerW = width - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (gw: number) => PAD.left + ((gw - firstGw) / (lastGw - firstGw)) * innerW;
  const y = (net: number) => PAD.top + ((yMax - net) / (yMax - yMin)) * innerH;
  const path = (s: PotRaceSeries) =>
    s.points.map((p, i) => `${i === 0 ? "M" : "L"}${x(p.gw)},${y(p.net)}`).join(" ");
  const labelEvery = Math.ceil(gws.length / Math.max(Math.floor(innerW / 40), 2));

  const netAt = (s: PotRaceSeries, gw: number) => s.points.find((p) => p.gw === gw)?.net;
  const highlightedNet = netAt(highlighted, shownGw);
  const standings = series
    .map((s) => ({ id: s.entry_id, name: formatPersonName(s.player_name), net: netAt(s, shownGw) }))
    .sort((a, b) => (b.net ?? -Infinity) - (a.net ?? -Infinity));

  const inspectAt = (event: React.PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = ((event.clientX - box.left) / box.width) * width;
    setActiveGw(gws.reduce((best, gw) => (Math.abs(x(gw) - px) < Math.abs(x(best) - px) ? gw : best)));
  };

  return (
    <figure className="rounded-lg border border-line p-4">
      <figcaption className="mb-3">
        <span className="block text-sm font-semibold">Pot race</span>
        <span className="block text-xs text-ink-muted">
          Net Rs across the whole season, after entry fees and ignoring settlements
        </span>
      </figcaption>
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_14rem]">
        <div ref={containerRef}>
          <svg
            viewBox={`0 0 ${width} ${HEIGHT}`}
            className="h-auto w-full touch-pan-y"
            role="img"
            aria-label={`Season net from GW ${firstGw} to GW ${lastGw}. ${formatPersonName(series[0].player_name)} leads on Rs ${formatSignedRs(netAt(series[0], lastGw) ?? 0)}.`}
            onPointerDown={inspectAt}
            onPointerMove={inspectAt}
            onPointerLeave={() => setActiveGw(null)}
          >
            {ticks.map((t) => (
              <g key={t}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(t)}
                  y2={y(t)}
                  className={t === 0 ? "stroke-ink-muted" : "stroke-line-soft"}
                  strokeWidth={1}
                />
                <text
                  x={PAD.left - 8}
                  y={y(t)}
                  textAnchor="end"
                  dominantBaseline="middle"
                  className="fill-ink-muted font-mono text-xs"
                >
                  {formatSignedRs(t)}
                </text>
              </g>
            ))}

            {gws.map((gw, i) =>
              (gws.length - 1 - i) % labelEvery === 0 ? (
                <text
                  key={gw}
                  x={x(gw)}
                  y={HEIGHT - 6}
                  textAnchor="middle"
                  className="fill-ink-muted font-mono text-xs"
                >
                  {gw}
                </text>
              ) : null
            )}

            {activeGw !== null && (
              <line
                x1={x(activeGw)}
                x2={x(activeGw)}
                y1={PAD.top}
                y2={HEIGHT - PAD.bottom}
                className="stroke-ink-faint"
                strokeWidth={1}
              />
            )}

            {series
              .filter((s) => s !== highlighted)
              .map((s) => (
                <path
                  key={s.entry_id}
                  d={path(s)}
                  fill="none"
                  className="stroke-ink-muted/50"
                  strokeWidth={1.5}
                  strokeLinejoin="round"
                />
              ))}
            <path
              d={path(highlighted)}
              fill="none"
              className="stroke-turf"
              strokeWidth={2.5}
              strokeLinejoin="round"
            />
            {highlightedNet !== undefined && (
              <circle
                cx={x(shownGw)}
                cy={y(highlightedNet)}
                r={5}
                className="fill-turf stroke-page"
                strokeWidth={2}
              />
            )}
          </svg>
        </div>

        <div>
          <p className="mb-1 px-2 text-xs text-ink-muted">After GW {shownGw}</p>
          <ul>
            {standings.map(({ id, name, net }) => {
              const isHighlighted = id === highlighted.entry_id;
              return (
                <li key={id}>
                  <button
                    type="button"
                    aria-pressed={isHighlighted}
                    onClick={() => setSelectedId(id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm hover:bg-row-hover focus-visible:outline-2 focus-visible:outline-turf",
                      isHighlighted && "bg-rail font-semibold"
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn("h-0.5 w-3 shrink-0 rounded-full", isHighlighted ? "bg-turf" : "bg-ink-muted/50")}
                    />
                    <span className="min-w-0 flex-1 truncate">{name}</span>
                    <span className="font-mono text-xs tabular-nums">
                      {net === undefined ? "–" : formatSignedRs(net)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </figure>
  );
}

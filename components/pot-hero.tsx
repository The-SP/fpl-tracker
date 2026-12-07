import { LiveDot } from "@/components/live-dot";
import { fplEventUrl } from "@/lib/fpl";
import { formatRs, formatPersonName } from "@/lib/format";
import type { PotGwResult } from "@/lib/pot-db";

interface PotHeroProps {
  gw: number;
  results: PotGwResult[];
  entryFee: number;
}

/** The latest gameweek's winner (or current leader while the gameweek is live). */
export function PotHero({ gw, results, entryFee }: PotHeroProps) {
  const winners = results.filter((r) => r.is_winner);
  if (winners.length === 0) return null;

  const isLive = results.some((r) => !r.is_final);
  const topPoints = winners[0].points;
  const runnerUpPoints = Math.max(
    ...results.filter((r) => !r.is_winner).map((r) => r.points),
    -Infinity
  );
  const margin = Number.isFinite(runnerUpPoints) ? topPoints - runnerUpPoints : null;
  const pot = entryFee * results.length;
  const isSplit = winners.length > 1;

  const heading = isLive
    ? `${isSplit ? "Joint leaders" : "Leading"} GW ${gw}`
    : `GW ${gw} ${isSplit ? "joint winners" : "winner"}`;

  return (
    <section
      aria-labelledby="pot-hero-heading"
      className={`rounded-xl border-2 px-5 py-5 sm:px-6 ${isLive ? "border-live/60" : "border-gold-line"}`}
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="pot-hero-heading" className="text-sm font-semibold text-ink-muted">
          {heading}
        </h2>
        {isLive && <LiveDot label="Live, may change" />}
      </div>

      <ul className="mt-2 space-y-2">
        {winners.map((w) => (
          <li key={w.entry_id}>
            <a
              href={fplEventUrl(w.entry_id, gw)}
              target="_blank"
              rel="noreferrer"
              className="font-display text-4xl font-black uppercase leading-none tracking-tight text-gold hover:underline sm:text-5xl"
            >
              {formatPersonName(w.player_name)}
            </a>
            <p className="mt-1 text-sm text-ink-muted">{w.entry_name}</p>
          </li>
        ))}
      </ul>

      <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
        <HeroStat label="Points" value={String(topPoints)} />
        <HeroStat
          label={isSplit ? "Tied at the top" : "Ahead of 2nd"}
          value={isSplit ? "Split" : margin === null ? "–" : `+${margin}`}
        />
        <HeroStat
          label={isSplit ? `Each of ${winners.length} gets` : "Pot"}
          value={`Rs ${formatRs(isSplit ? pot / winners.length : pot)}`}
        />
      </dl>
    </section>
  );
}

function HeroStat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-mono text-lg font-semibold tabular-nums sm:text-xl">{value}</dd>
    </div>
  );
}

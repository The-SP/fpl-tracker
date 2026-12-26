import { Trophy } from "lucide-react";
import { ChipBadge } from "@/components/chip-badge";
import { LiveDot } from "@/components/live-dot";
import { fplEventUrl } from "@/lib/fpl";
import { formatRs, formatPersonName } from "@/lib/format";
import type { PotGwResult } from "@/lib/pot-db";
import { CLUB_CRESTS, POT_FAVOURITE_CLUBS } from "@/config/pot";

const NEAR_MISS_MAX_RANK = 3;
const NEAR_MISS_MAX_ROWS = 3;

interface PotHeroProps {
  gw: number;
  results: PotGwResult[];
  entryFee: number;
  /** A newer gameweek that has started but has no points yet. */
  awaitingGw?: number;
}

/** The latest gameweek's winner (or current leader while the gameweek is live). */
export function PotHero({ gw, results, entryFee, awaitingGw }: PotHeroProps) {
  const winners = results.filter((r) => r.is_winner);
  if (winners.length === 0) return null;

  const isLive = results.some((r) => !r.is_final);
  const topPoints = winners[0].points;
  const runnerUpPoints = Math.max(
    ...results.filter((r) => !r.is_winner).map((r) => r.points),
    -Infinity
  );
  const margin = Number.isFinite(runnerUpPoints) ? topPoints - runnerUpPoints : null;
  const nearMisses = results
    .filter((r) => !r.is_winner && r.rank <= NEAR_MISS_MAX_RANK)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, NEAR_MISS_MAX_ROWS);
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
        <Trophy
          aria-hidden="true"
          className={`size-4 shrink-0 ${isLive ? "text-ink-muted" : "fill-gold/25 text-gold"}`}
        />
        <h2 id="pot-hero-heading" className="-ml-1.5 text-sm font-semibold text-ink-muted">
          {heading}
        </h2>
        {isLive && <LiveDot label="Live, may change" />}
        {awaitingGw !== undefined && <LiveDot label={`GW ${awaitingGw} started, no points yet`} />}
      </div>

      <ul className="mt-2 space-y-2">
        {winners.map((w) => {
          const clubKey = POT_FAVOURITE_CLUBS[w.entry_id];
          const club = clubKey ? CLUB_CRESTS[clubKey] : undefined;
          return (
            <li key={w.entry_id} className="flex items-center gap-4">
              {club && (
                // eslint-disable-next-line @next/next/no-img-element -- small remote crest, no optimisation needed
                <img
                  src={club.crestUrl}
                  alt=""
                  title={club.name}
                  width={56}
                  height={56}
                  className="size-12 shrink-0 object-contain sm:size-14"
                />
              )}
              <div className="min-w-0">
                <a
                  href={fplEventUrl(w.entry_id, gw)}
                  target="_blank"
                  rel="noreferrer"
                  className="font-display text-4xl font-black uppercase leading-none tracking-tight text-gold hover:underline sm:text-5xl"
                >
                  {formatPersonName(w.player_name)}
                </a>
                <p className="mt-1 text-sm text-ink-muted">
                  {w.entry_name}
                  <ChipBadge chip={w.chip} className="ml-2" />
                </p>
              </div>
            </li>
          );
        })}
      </ul>

      <dl className="mt-5 grid grid-cols-3 gap-4 border-t border-line pt-4">
        <HeroStat label="Points" value={String(topPoints)} />
        <HeroStat
          label={isSplit ? "Tied at the top" : "Ahead of 2nd"}
          value={isSplit ? "Split" : margin === null ? "–" : `+${margin}`}
        />
        <HeroStat
          label={
            isSplit
              ? `${isLive ? "Each would win" : "Each won"} (${winners.length}-way split)`
              : isLive ? "Would win" : "Won"
          }
          value={`Rs ${formatRs(isSplit ? pot / winners.length : pot)}`}
        />
      </dl>

      {nearMisses.length > 0 && (
        <ul
          aria-label="Near misses"
          className="mt-4 flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-3 text-sm text-ink-muted"
        >
          {nearMisses.map((r) => (
            <NearMiss
              key={r.entry_id}
              result={r}
              tied={results.filter((o) => o.rank === r.rank).length > 1}
              gap={topPoints - r.points}
            />
          ))}
        </ul>
      )}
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

function ordinal(n: number): string {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
}

function NearMiss({ result, tied, gap }: { result: PotGwResult; tied: boolean; gap: number }) {
  const clubKey = POT_FAVOURITE_CLUBS[result.entry_id];
  const club = clubKey ? CLUB_CRESTS[clubKey] : undefined;
  return (
    <li className="flex items-center gap-2">
      <span className="text-xs font-medium">
        {tied && "="}
        {ordinal(result.rank)}
      </span>
      {club && (
        // eslint-disable-next-line @next/next/no-img-element -- tiny remote crest, no optimisation needed
        <img src={club.crestUrl} alt="" title={club.name} width={18} height={18} loading="lazy" className="size-4.5 shrink-0 object-contain" />
      )}
      <a
        href={fplEventUrl(result.entry_id, result.gw)}
        target="_blank"
        rel="noreferrer"
        className="font-medium text-ink hover:underline"
      >
        {formatPersonName(result.player_name)}
      </a>
      <span className="font-mono tabular-nums">
        {result.points} <span className="text-xs">(−{gap})</span>
      </span>
    </li>
  );
}

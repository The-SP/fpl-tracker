import { getLeagueSnapshots, initializeDatabase } from "@/lib/db";
import { TRACKED_LEAGUES } from "@/config/leagues";
import { RankBadge } from "@/components/rank-badge";
import { RankChart } from "@/components/rank-chart";
import { fplEventUrl } from "@/lib/fpl";
import Link from "next/link";
import { notFound } from "next/navigation";
import { formatPersonName } from "@/lib/format";

interface Props {
  params: Promise<{ leagueId: string }>;
}

async function getLeagueData(leagueIdNum: number) {
  await initializeDatabase();
  return getLeagueSnapshots(leagueIdNum);
}

export default async function LeagueDetailPage({ params }: Props) {
  const { leagueId } = await params;
  const leagueIdNum = parseInt(leagueId, 10);

  const league = TRACKED_LEAGUES.find((l) => l.id === leagueIdNum);
  if (!league) {
    notFound();
  }

  const snapshots = await getLeagueData(leagueIdNum);
  const latest = snapshots.length > 0 ? snapshots[0] : null;
  const previous = snapshots.length > 1 ? snapshots[1] : null;
  const rankChange = latest && previous ? previous.my_rank - latest.my_rank : null;
  const chartData = [...snapshots]
    .reverse()
    .map((s) => ({ gw: s.gw, rank: s.my_rank, points: s.my_points }));

  return (
    <div className="min-h-svh bg-page text-ink">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <Link
            href="/sp"
            className="text-sm text-ink-muted hover:text-turf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf"
          >
            &larr; All leagues
          </Link>
          <h1 className="mt-2 font-display text-4xl font-black uppercase tracking-tight sm:text-5xl">
            {league.name}
          </h1>
          {league.notes && (
            <p className="mt-1 text-sm text-ink-muted">
              {league.notes}
            </p>
          )}
        </div>

        {snapshots.length === 0 || !latest ? (
          <div className="rounded-lg border-2 border-dashed border-line p-8 text-center">
            <p className="font-display text-xl font-bold uppercase tracking-tight">
              No snapshots yet
            </p>
            <p className="mt-1 text-sm text-ink-muted">
              Gameweek snapshots will appear here once they are finalized and fetched.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            <div className="grid grid-cols-3 divide-x divide-line rounded-lg border border-line">
              <StatBlock label="Latest GW" value={latest.gw} accent="turf" />
              <StatBlock
                label="Current rank"
                value={`#${latest.my_rank}`}
                accent="gold"
                extra={
                  rankChange !== null && previous ? (
                    <RankChange change={rankChange} sinceGw={previous.gw} />
                  ) : null
                }
              />
              <StatBlock label="Latest points" value={latest.my_points} accent="turf" />
            </div>

            <RankChart data={chartData} />

            <div>
              <h2 className="mb-3 text-sm font-semibold">Rank history</h2>
              <div className="overflow-x-auto rounded-lg border border-line">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs text-ink-muted">
                      <th className="px-4 py-3 text-left font-medium">GW</th>
                      <th className="px-4 py-3 text-center font-medium">Rank</th>
                      <th className="px-4 py-3 text-center font-medium">Points</th>
                      <th className="px-4 py-3 text-left font-medium">Top 5</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshots.map((snapshot) => (
                      <tr
                        key={`${snapshot.league_id}-${snapshot.gw}`}
                        className="border-b border-line-soft align-top last:border-0"
                      >
                        <td className="px-4 py-4">
                          <span className="font-mono font-semibold tabular-nums">{snapshot.gw}</span>
                        </td>
                        <td className="px-4 py-4 text-center">
                          <RankBadge rank={snapshot.my_rank} className="mx-auto" />
                        </td>
                        <td className="px-4 py-4 text-center font-mono font-semibold tabular-nums">
                          {snapshot.my_points}
                        </td>
                        <td className="px-4 py-4">
                          <ol className="space-y-1.5">
                            {snapshot.top5.map((manager) => (
                              <li
                                key={manager.entry_id}
                                className="flex items-center gap-2 text-sm"
                              >
                                <RankBadge rank={manager.rank} size="sm" />
                                <a
                                  href={fplEventUrl(manager.entry_id, snapshot.gw)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-turf hover:underline"
                                >
                                  {formatPersonName(manager.name)}
                                </a>
                                <span className="font-mono text-xs tabular-nums text-ink-muted">
                                  {manager.points} pts
                                </span>
                              </li>
                            ))}
                          </ol>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function RankChange({ change, sinceGw }: { change: number; sinceGw: number }) {
  if (change === 0) {
    return <p className="mt-1 text-xs text-ink-muted">No change since GW {sinceGw}</p>;
  }
  const up = change > 0;
  return (
    <p className={`mt-1 text-xs font-semibold ${up ? "text-turf" : "text-loss"}`}>
      <span aria-hidden="true">{up ? "▲" : "▼"}</span>
      <span className="font-mono tabular-nums"> {Math.abs(change)}</span>
      <span className="sr-only">{up ? " places up" : " places down"}</span>
      <span className="font-normal text-ink-muted"> since GW {sinceGw}</span>
    </p>
  );
}

function StatBlock({
  label,
  value,
  accent,
  extra,
}: {
  label: string;
  value: string | number;
  accent: "turf" | "gold";
  extra?: React.ReactNode;
}) {
  const accentColor =
    accent === "turf"
      ? "text-turf"
      : "text-gold";

  return (
    <div className="px-3 py-4 sm:px-5">
      <p className="text-xs text-ink-muted">{label}</p>
      <p className={`mt-1 font-display text-3xl font-black tabular-nums ${accentColor}`}>
        {value}
      </p>
      {extra}
    </div>
  );
}

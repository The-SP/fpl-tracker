import { getLatestSnapshots, initializeDatabase, type GWSnapshot } from "@/lib/db";
import { CheckLiveRankButton } from "@/components/check-live-rank-button";
import { RankBadge } from "@/components/rank-badge";
import Link from "next/link";
import { TRACKED_LEAGUES } from "@/config/leagues";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { FetchSnapshotButton } from "@/components/fetch-snapshot-button";
import { formatDate } from "@/lib/format";

async function getHomePageData() {
  await initializeDatabase();
  return getLatestSnapshots();
}

export default async function Page() {
  const snapshots = await getHomePageData();
  const snapshotMap = new Map<number, GWSnapshot>(
    snapshots.map((snapshot) => [snapshot.league_id, snapshot])
  );

  const latestGw = snapshots.length > 0 ? Math.max(...snapshots.map((s) => s.gw)) : null;
  const lastUpdated = snapshots.length > 0
    ? snapshots.map((s) => s.fetched_at).sort().at(-1)!
    : null;

  return (
    <div className="min-h-svh bg-page text-ink">
      <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Masthead */}
        <div className="flex items-start justify-between gap-4 border-b-2 border-ink pb-5">
          <div>
            <h1 className="font-display text-5xl font-black uppercase tracking-tight sm:text-6xl">
              Rank Tracker
            </h1>
            <p className="mt-1 text-sm text-ink-muted">
              My rank in each tracked mini-league.
            </p>
          </div>
          <ThemeToggle />
        </div>

        <Tabs defaultValue="standings" className="w-full">
          <TabsList className="h-auto min-h-12 w-full gap-1 rounded-lg bg-rail p-1">
            <TabsTrigger
              value="standings"
              className="rounded-md py-2.5 text-sm font-semibold data-active:bg-turf-solid dark:data-active:bg-turf-solid data-active:text-on-turf dark:data-active:text-on-turf"
            >
              League standings
            </TabsTrigger>
            <TabsTrigger
              value="live"
              className="rounded-md py-2.5 text-sm font-semibold data-active:bg-turf-solid dark:data-active:bg-turf-solid data-active:text-on-turf dark:data-active:text-on-turf"
            >
              Live rank check
            </TabsTrigger>
          </TabsList>

          <TabsContent value="standings" className="mt-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
              <p className="text-sm text-ink-muted">
                Fetch finalized gameweeks from FPL.
              </p>
              <FetchSnapshotButton />
            </div>
            {snapshots.length === 0 ? (
              <EmptyState />
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-line">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b border-line text-xs text-ink-muted">
                        <th className="px-4 py-3 text-left font-medium">League</th>
                        <th className="px-4 py-3 text-center font-medium">Rank</th>
                        <th className="px-4 py-3 text-right font-medium">
                          {latestGw !== null ? `GW ${latestGw} pts` : "Pts"}
                        </th>
                        <th className="px-4 py-3 text-right font-medium">League best</th>
                      </tr>
                    </thead>
                    <tbody>
                      {TRACKED_LEAGUES.map((league) => {
                        const snapshot = snapshotMap.get(league.id);
                        const gwTopScore = snapshot?.top5.find((manager) => manager.rank === 1)?.points;

                        return (
                          <tr
                            key={league.id}
                            className="relative border-b border-line-soft last:border-0 hover:bg-row-hover"
                          >
                            <td className="px-4 py-3 font-medium">
                              <Link
                                href={`/sp/leagues/${league.id}`}
                                className="after:absolute after:inset-0 hover:text-turf hover:underline focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-turf"
                              >
                                {league.name}
                              </Link>
                            </td>
                            <td className="px-4 py-3 text-center">
                              {snapshot ? (
                                <RankBadge rank={snapshot.my_rank} className="mx-auto" />
                              ) : (
                                <span className="font-mono text-ink-faint">–</span>
                              )}
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                              {snapshot ? snapshot.my_points : "–"}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-ink-muted">
                              {gwTopScore ?? "–"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {lastUpdated && (
                  <p className="mt-3 text-xs text-ink-muted">Last updated {formatDate(lastUpdated)}</p>
                )}
              </>
            )}
          </TabsContent>

          <TabsContent value="live" className="mt-6">
            <CheckLiveRankButton />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border-2 border-dashed border-line p-8 text-center">
      <p className="font-display text-xl font-bold uppercase tracking-tight">No data yet</p>
      <p className="mt-1 text-sm text-ink-muted">
        Pick a gameweek to fetch, or fetch all missing finalized gameweeks.
      </p>
    </div>
  );
}

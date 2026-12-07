"use client";

import { useState } from "react";
import { LiveDot } from "@/components/live-dot";
import { RankBadge } from "@/components/rank-badge";
import { fplEventUrl } from "@/lib/fpl";
import type { LiveRankResult } from "@/lib/live-rank";
import { formatPersonName } from "@/lib/format";

export function CheckLiveRankButton() {
  const [loading, setLoading] = useState(false);
  const [liveRanks, setLiveRanks] = useState<LiveRankResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleCheckLiveRank = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/live-rank");
      if (!response.ok) {
        throw new Error("Failed to fetch live ranks");
      }
      const data = await response.json();
      setLiveRanks(data.leagues);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  };

  const currentGw = liveRanks?.[0]?.current_gw ?? null;

  return (
    <div className="space-y-5">
      <button
        onClick={handleCheckLiveRank}
        disabled={loading}
        className="w-full rounded-lg bg-turf-solid py-3 text-sm font-semibold text-on-turf transition-colors hover:bg-turf-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf disabled:opacity-60"
      >
        {loading ? "Checking…" : liveRanks ? "Refresh live rank" : "Check live rank now"}
      </button>

      {currentGw !== null && (
        <div className="rounded-lg border border-line bg-panel px-3 py-2 text-right">
          <span className="text-xs text-ink-muted">Current GW</span>
          <div className="mt-1 font-mono text-lg font-semibold text-turf">
            {currentGw}
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border-l-4 border-loss bg-panel px-4 py-3">
          <p className="text-sm font-semibold text-loss">Couldn&apos;t check live rank</p>
          <p className="mt-0.5 text-sm text-ink-muted">{error}. Try again in a moment.</p>
        </div>
      )}

      {liveRanks && (
        <div>
          <div className="mb-3 flex items-center gap-2">
            <LiveDot />
            <p className="text-sm text-ink-muted">Bonus points are not final yet.</p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-xs text-ink-muted">
                  <th className="px-4 py-3 text-left font-medium">League</th>
                  <th className="px-4 py-3 text-center font-medium">Rank</th>
                  <th className="px-4 py-3 text-center font-medium">Points</th>
                  <th className="px-4 py-3 text-left font-medium">Top 5</th>
                </tr>
              </thead>
              <tbody>
                {liveRanks.map((league) => (
                  <tr
                    key={league.league_id}
                    className="border-b border-line-soft align-top last:border-0"
                  >
                    <td className="px-4 py-4 font-medium">{league.league_name}</td>
                    <td className="px-4 py-4 text-center">
                      <RankBadge rank={league.my_rank} className="mx-auto" />
                    </td>
                    <td className="px-4 py-4 text-center font-mono font-semibold tabular-nums">
                      {league.my_points}
                    </td>
                    <td className="px-4 py-4">
                      <ol className="space-y-1.5">
                        {league.top5.map((manager) => (
                          <li key={manager.entry_id} className="flex items-center gap-2 text-sm">
                            <RankBadge rank={manager.rank} size="sm" />
                            <a
                              href={fplEventUrl(manager.entry_id, league.current_gw)}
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
      )}
    </div>
  );
}

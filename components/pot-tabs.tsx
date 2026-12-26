"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useState } from "react";
import { Trophy } from "lucide-react";
import { ChipBadge } from "@/components/chip-badge";
import { LiveDot } from "@/components/live-dot";
import { FplTeamLink } from "@/components/fpl-team-link";
import { ManagerName, ManagerRow } from "@/components/manager-profiles";
import { PotRaceChart } from "@/components/pot-race-chart";
import { RankBadge } from "@/components/rank-badge";
import { SettleButton } from "@/components/settle-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CLUB_CRESTS, POT_FAVOURITE_CLUBS } from "@/config/pot";
import { fplEventUrl } from "@/lib/fpl";
import { formatRs, formatSignedRs } from "@/lib/format";
import { isAwaitingPoints } from "@/lib/pot-status";
import { cn } from "@/lib/utils";
import type { PotGwResult, PotOverallResult, PotBalance, PotRaceSeries, PotSettlement } from "@/lib/pot-db";

interface WeeklyResults {
  gw: number;
  results: PotGwResult[];
}

interface PotTabsProps {
  weeklyResults: WeeklyResults[];
  overallResults: PotOverallResult[];
  balances: PotBalance[];
  race: PotRaceSeries[];
  lastSettlement: PotSettlement | null;
  entryFee: number;
  latestFinalGw: number | null;
}

const WINNERS_PREVIEW_COUNT = 3;

const TAB_TRIGGER_CLASS =
  "rounded-md py-2.5 text-sm font-semibold data-active:bg-turf-solid data-active:text-on-turf dark:data-active:bg-turf-solid dark:data-active:text-on-turf";
const TABLE_CLASS = "w-full border-collapse text-sm [&_tbody_tr:hover]:bg-row-hover";
const TH_CLASS = "px-4 py-3 text-xs font-medium text-ink-muted";
const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf";

type GwSelection = number | "overall";

function parseGwParam(value: string | null, available: number[]): GwSelection | null {
  if (value === "overall") return "overall";
  const gw = Number(value);
  return Number.isInteger(gw) && available.includes(gw) ? gw : null;
}

export function PotTabs({ weeklyResults, overallResults, balances, race, lastSettlement, entryFee, latestFinalGw }: PotTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [showAllWinners, setShowAllWinners] = useState(false);

  const activeTab = searchParams.get("tab") === "pot" ? "pot" : "results";
  const availableGws = weeklyResults.map((week) => week.gw);
  const latestGw = availableGws[0];
  const selectedGw: GwSelection =
    parseGwParam(searchParams.get("gw"), availableGws) ?? latestGw ?? "overall";
  const selectedWeek = typeof selectedGw === "number"
    ? weeklyResults.find((week) => week.gw === selectedGw)
    : undefined;
  const selectedAwaiting = selectedWeek !== undefined && isAwaitingPoints(selectedWeek.results);

  const scoredWeeks = weeklyResults.filter((week) => !isAwaitingPoints(week.results));
  const winnerRows = scoredWeeks.flatMap(({ results }) => results.filter((r) => r.is_winner));
  const winnerGwCount = new Set(winnerRows.map((r) => r.gw)).size;
  const visibleWinnerGws = new Set(
    scoredWeeks.slice(0, showAllWinners ? undefined : WINNERS_PREVIEW_COUNT).map((week) => week.gw)
  );
  const visibleWinnerRows = winnerRows.filter((r) => visibleWinnerGws.has(r.gw));

  const settledThrough = lastSettlement?.settled_through_gw ?? 0;
  const canSettle = latestFinalGw !== null && latestFinalGw > settledThrough;
  const unsettledGwCount = weeklyResults.filter(
    (week) => week.gw > settledThrough && week.results.every((r) => r.is_final)
  ).length;
  const owedTotal = balances.reduce((sum, b) => sum + Math.max(b.net, 0), 0);

  const updateParams = (changes: Record<string, string | null>) => {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) params.delete(key);
      else params.set(key, value);
    }
    const query = params.toString();
    router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
  };

  const handleTabChange = (value: string) => updateParams({ tab: value === "results" ? null : value });
  const selectGw = (gw: GwSelection) =>
    updateParams({ gw: gw === latestGw ? null : String(gw) });

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
      <TabsList className="h-auto min-h-12 w-full gap-1 rounded-lg bg-rail p-1">
        <TabsTrigger value="results" className={TAB_TRIGGER_CLASS}>
          Weekly results
        </TabsTrigger>
        <TabsTrigger value="pot" className={TAB_TRIGGER_CLASS}>
          Pot and balances
        </TabsTrigger>
      </TabsList>

      <TabsContent value="results" className="mt-6">
        {weeklyResults.length === 0 ? (
          <EmptyState text="No gameweeks fetched yet. Use “Fetch latest pot data” below to load them." />
        ) : (
          <div className="space-y-6">
            <section aria-labelledby="winners-heading" className="overflow-hidden rounded-lg border border-line">
              <h2 id="winners-heading" className="border-b border-line bg-panel px-4 py-2.5 text-sm font-semibold">
                Winners
              </h2>
              <table className={TABLE_CLASS}>
                <thead>
                  <tr className="border-b border-line">
                    <th className={cn(TH_CLASS, "text-left")}>GW</th>
                    <th className={cn(TH_CLASS, "text-left")}>Winner</th>
                    <th className={cn(TH_CLASS, "text-right")}>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleWinnerRows.map((r) => (
                    <ManagerRow key={`${r.gw}-${r.entry_id}`} entryId={r.entry_id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3 align-top">
                        <span className="font-mono tabular-nums">{r.gw}</span>
                        {!r.is_final && <LiveDot className="ml-2" />}
                      </td>
                      <td className="px-4 py-3">
                        <ManagerLinks entryId={r.entry_id} href={fplEventUrl(r.entry_id, r.gw)} playerName={r.player_name} entryName={r.entry_name} chip={r.chip} />
                      </td>
                      <td className="px-4 py-3 text-right align-top font-mono tabular-nums">{r.points}</td>
                    </ManagerRow>
                  ))}
                </tbody>
              </table>
              {winnerGwCount > WINNERS_PREVIEW_COUNT && (
                <button
                  type="button"
                  aria-expanded={showAllWinners}
                  onClick={() => setShowAllWinners((value) => !value)}
                  className={cn(
                    "w-full border-t border-line px-4 py-2.5 text-sm font-medium text-turf hover:bg-row-hover",
                    FOCUS_RING,
                    "focus-visible:-outline-offset-2"
                  )}
                >
                  {showAllWinners ? `Show latest ${WINNERS_PREVIEW_COUNT}` : `Show all ${winnerGwCount} gameweeks`}
                </button>
              )}
            </section>

            <div className="space-y-3">
              <nav aria-label="Choose gameweek" className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
                <div className="flex w-max gap-1 rounded-lg bg-rail p-1">
                  <GwPill active={selectedGw === "overall"} onClick={() => selectGw("overall")}>
                    Overall
                  </GwPill>
                  {availableGws.map((gw) => (
                    <GwPill key={gw} active={selectedGw === gw} onClick={() => selectGw(gw)}>
                      GW <span className="font-mono tabular-nums">{gw}</span>
                    </GwPill>
                  ))}
                </div>
              </nav>

              {selectedGw === "overall" && overallResults.length > 0 && (
                <>
                  {overallResults.some((r) => !r.is_final) && (
                    <LiveBanner title="Overall ranking includes the live gameweek">
                      Totals may change until the gameweek is finalized.
                    </LiveBanner>
                  )}
                  <RankingTable
                    rows={overallResults.map((r) => ({
                      entryId: r.entry_id,
                      rank: r.rank,
                      playerName: r.player_name,
                      entryName: r.entry_name,
                      points: r.points,
                      href: fplEventUrl(r.entry_id, r.latest_gw),
                    }))}
                  />
                </>
              )}

              {selectedWeek && (
                <>
                  {selectedAwaiting ? (
                    <LiveBanner title={`GW ${selectedWeek.gw} has started`}>
                      No points yet. Rankings appear once the first points are in.
                    </LiveBanner>
                  ) : selectedWeek.results.some((r) => !r.is_final) && (
                    <LiveBanner title={`GW ${selectedWeek.gw} is still in progress`}>
                      Points, bonus points and the winner may change before it is finalized.
                    </LiveBanner>
                  )}
                  <RankingTable
                    rows={selectedWeek.results.map((r) => ({
                      entryId: r.entry_id,
                      rank: r.rank,
                      playerName: r.player_name,
                      entryName: r.entry_name,
                      points: r.points,
                      transferCost: r.transfer_cost,
                      chip: r.chip,
                      href: fplEventUrl(r.entry_id, r.gw),
                      won: r.is_winner,
                      isFinal: r.is_final,
                    }))}
                    awaitingPoints={selectedAwaiting}
                    isSplit={selectedWeek.results.filter((r) => r.is_winner).length > 1}
                  />
                </>
              )}
            </div>
          </div>
        )}
      </TabsContent>

      <TabsContent value="pot" className="mt-6 space-y-4">
        {balances.length === 0 ? (
          <EmptyState text="No unsettled results yet." />
        ) : (
          <>
            <p className="text-sm text-ink-muted">
              <span className="font-mono font-semibold tabular-nums text-ink">Rs {formatRs(owedTotal)}</span>{" "}
              to pay out across {unsettledGwCount} {unsettledGwCount === 1 ? "gameweek" : "gameweeks"}
              {lastSettlement ? ` since the GW ${settledThrough} settlement.` : " this season."}
            </p>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className={TABLE_CLASS}>
                <thead>
                  <tr className="border-b border-line">
                    <th className={cn(TH_CLASS, "text-left")}>Name</th>
                    <th className={cn(TH_CLASS, "text-left")}>GWs won</th>
                    <th className={cn(TH_CLASS, "text-center")}>Wins</th>
                    <th className={cn(TH_CLASS, "text-right")}>Net (Rs)</th>
                  </tr>
                </thead>
                <tbody>
                  {balances.map((b) => (
                    <ManagerRow key={b.entry_id} entryId={b.entry_id} className="border-b border-line-soft last:border-0">
                      <td className="px-4 py-3 font-medium">
                        <ManagerLinks entryId={b.entry_id} href={fplEventUrl(b.entry_id, b.latest_gw)} playerName={b.player_name} entryName={b.entry_name} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-56 flex-wrap gap-1">
                          {[...b.won_gws].sort((a, c) => a - c).map((gw) => (
                            <a
                              key={gw}
                              href={fplEventUrl(b.entry_id, gw)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={`GW ${gw}`}
                              title={`GW ${gw}`}
                              className="inline-flex h-7 min-w-7 items-center justify-center rounded-md border border-gold-line px-1.5 font-mono text-xs font-semibold tabular-nums text-gold hover:bg-rail focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-line"
                            >
                              {gw}
                            </a>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-center font-mono tabular-nums">{b.wins}</td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-mono font-semibold tabular-nums",
                          b.net > 0 && "text-turf",
                          b.net < 0 && "text-loss"
                        )}
                      >
                        {formatSignedRs(b.net)}
                      </td>
                    </ManagerRow>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
          <p className="text-sm text-ink-muted">
            {lastSettlement
              ? `Settled through GW ${settledThrough}. Showing balances since then.`
              : "Never settled. Showing balances from the start."}
          </p>
          {canSettle && <SettleButton throughGw={latestFinalGw} />}
        </div>
        <p className="text-xs text-ink-muted">
          Rs {entryFee} per person per gameweek. A positive net is owed to that person; a negative net is owed to the pot.
        </p>
        <PotRaceChart series={race} />
      </TabsContent>
    </Tabs>
  );
}

function GwPill({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "shrink-0 rounded-md px-3 py-2 text-sm font-medium whitespace-nowrap text-ink-muted transition-colors hover:text-ink",
        active && "bg-turf-solid text-on-turf hover:text-on-turf",
        FOCUS_RING
      )}
    >
      {children}
    </button>
  );
}

function ManagerLinks({
  entryId,
  href,
  playerName,
  entryName,
  chip,
}: {
  entryId: number;
  href: string;
  playerName: string;
  entryName: string;
  chip?: string | null;
}) {
  const clubKey = POT_FAVOURITE_CLUBS[entryId];
  const club = clubKey ? CLUB_CRESTS[clubKey] : undefined;
  return (
    <div className="flex items-center gap-3">
      {club ? (
        // eslint-disable-next-line @next/next/no-img-element -- tiny remote crest, no optimisation needed
        <img
          src={club.crestUrl}
          alt=""
          title={club.name}
          width={28}
          height={28}
          loading="lazy"
          className="size-7 shrink-0 object-contain"
        />
      ) : (
        <span aria-hidden="true" className="size-7 shrink-0" />
      )}
      <div className="min-w-0">
        <ManagerName entryId={entryId} name={playerName} fallbackHref={href} />
        <ChipBadge chip={chip} className="ml-2" />
        <div className="text-xs text-ink-muted">
          <FplTeamLink href={href} name={entryName} />
        </div>
      </div>
    </div>
  );
}

interface RankingRow {
  entryId: number;
  rank: number;
  playerName: string;
  entryName: string;
  points: number;
  transferCost?: number;
  chip?: string | null;
  href: string;
  won?: boolean;
  isFinal?: boolean;
}

function RankingTable({
  rows,
  isSplit = false,
  awaitingPoints = false,
}: {
  rows: RankingRow[];
  isSplit?: boolean;
  /** No one has scored yet, so ranks, leaders and gaps are left out. */
  awaitingPoints?: boolean;
}) {
  const topPoints = Math.max(...rows.map((row) => row.points));

  return (
    <div className="overflow-hidden rounded-lg border border-line">
      <table className={TABLE_CLASS}>
        <thead>
          <tr className="border-b border-line">
            <th className={cn(TH_CLASS, "w-12 pr-1 pl-3 text-left sm:px-4")}>Rank</th>
            <th className={cn(TH_CLASS, "px-1 text-left sm:px-2")}>Manager</th>
            <th className={cn(TH_CLASS, "px-1.5 text-right sm:px-4")}>Pts</th>
            <th className={cn(TH_CLASS, "pr-3 pl-1 text-right sm:px-4")}>
              <span aria-hidden="true">Behind</span>
              <span className="sr-only">Points behind first</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const gap = topPoints - row.points;
            const isTop = !awaitingPoints && row.rank === 1;
            return (
              <ManagerRow
                key={row.entryId}
                entryId={row.entryId}
                className={cn(
                  "border-b border-line-soft last:border-0",
                  isTop && "bg-panel shadow-[inset_3px_0_0_var(--gold-line)]"
                )}
              >
                <td className="w-12 py-2.5 pr-1 pl-3 sm:px-4">
                  {awaitingPoints ? (
                    <span className="inline-flex w-6 justify-center text-ink-muted">–</span>
                  ) : (
                    <RankBadge rank={row.rank} size="sm" />
                  )}
                </td>
                <td className="px-1 py-2.5 font-medium sm:px-2">
                  <ManagerLinks entryId={row.entryId} href={row.href} playerName={row.playerName} entryName={row.entryName} chip={row.chip} />
                </td>
                <td className="px-1.5 py-2.5 text-right font-mono font-semibold tabular-nums sm:px-4">
                  <span className="inline-flex items-center gap-1.5">
                    {row.won && !awaitingPoints && (
                      <WinnerMark provisional={row.isFinal === false} split={isSplit} />
                    )}
                    {awaitingPoints ? <span className="font-normal text-ink-muted">–</span> : row.points}
                  </span>
                  {row.transferCost ? (
                    <div className="font-sans text-xs font-normal whitespace-nowrap text-ink-muted">
                      {row.points + row.transferCost} <span className="text-loss">− {row.transferCost} hit</span>
                    </div>
                  ) : null}
                </td>
                <td className="py-2.5 pr-3 pl-1 text-right font-mono tabular-nums text-ink-muted sm:px-4">
                  {awaitingPoints || gap === 0 ? "" : `−${gap}`}
                </td>
              </ManagerRow>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function LiveBanner({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div role="status" className="rounded-lg border-l-4 border-live bg-live-soft px-4 py-3">
      <p className="flex items-center gap-2 text-sm font-semibold text-ink">
        <LiveDot label="" />
        {title}
      </p>
      <p className="mt-1 text-sm text-ink-muted">{children}</p>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="rounded-lg border-2 border-dashed border-line p-8 text-center">
      <p className="text-sm text-ink-muted">{text}</p>
    </div>
  );
}

function WinnerMark({ provisional, split }: { provisional: boolean; split: boolean }) {
  const label = provisional
    ? split ? "Joint leader, may change" : "Leading, may change"
    : split ? "Split the pot" : "Won the pot";
  return (
    <>
      {split && (
        <span className="rounded-sm border border-gold-line px-1 font-sans text-[10px] font-semibold uppercase tracking-wide text-gold">
          Split
        </span>
      )}
      <Trophy
        aria-hidden="true"
        className={cn("size-4 shrink-0", provisional ? "text-ink-muted" : "fill-gold/25 text-gold")}
        strokeWidth={provisional ? 1.75 : 2}
      />
      <span className="sr-only">
        {label}
      </span>
    </>
  );
}

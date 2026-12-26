import { Suspense } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  computePotRace,
  getAllPotResultsByGw,
  getOverallPotResults,
  getLastSettlement,
  getLatestFinalPotGw,
  getPotBalances,
} from "@/lib/pot-db";
import { initializeDatabase } from "@/lib/db";
import { formatDeadline } from "@/lib/format";
import { fplLeagueUrl } from "@/lib/fpl";
import { getNextDeadline } from "@/lib/deadline";
import { computePotProfiles } from "@/lib/pot-profiles";
import { computePotStorylines } from "@/lib/pot-storylines";
import { isAwaitingPoints } from "@/lib/pot-status";
import { POT_ENTRY_FEE, POT_LEAGUE_ID } from "@/config/pot";
import { PotTabs } from "@/components/pot-tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { FetchPotSnapshotButton } from "@/components/fetch-pot-snapshot-button";
import { ManagerProfiles } from "@/components/manager-profiles";
import { PotHero } from "@/components/pot-hero";
import { PotStorylines } from "@/components/pot-storylines";
import { DeadlineCountdown } from "@/components/deadline-countdown";

async function getPotPageData() {
  await initializeDatabase();
  const [byGw, overallResults, lastSettlement, latestFinalGw] = await Promise.all([
    getAllPotResultsByGw(),
    getOverallPotResults(),
    getLastSettlement(),
    getLatestFinalPotGw(),
  ]);
  const balances = await getPotBalances(lastSettlement?.settled_through_gw ?? 0, POT_ENTRY_FEE);

  const weeklyResults = Array.from(byGw.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([gw, results]) => ({ gw, results }));

  return {
    weeklyResults,
    overallResults,
    balances,
    lastSettlement,
    latestFinalGw,
    storylines: computePotStorylines(byGw),
    profiles: computePotProfiles(byGw),
    race: computePotRace(byGw, POT_ENTRY_FEE),
  };
}

// Streamed separately so a slow or unavailable FPL API never holds up the page.
async function NextDeadline() {
  const next = await getNextDeadline();
  if (!next) return null;
  return (
    <DeadlineCountdown gw={next.gw} deadline={next.deadline} deadlineLabel={formatDeadline(next.deadline)} />
  );
}

export default async function Page() {
  const { weeklyResults, overallResults, balances, lastSettlement, latestFinalGw, storylines, profiles, race } =
    await getPotPageData();
  // A gameweek with no points yet has no leader, so keep showing the last winner.
  const heroWeek = weeklyResults.find((week) => !isAwaitingPoints(week.results));
  const awaitingGw = weeklyResults.find((week) => isAwaitingPoints(week.results))?.gw;

  return (
    <ManagerProfiles profiles={profiles}>
      <div className="min-h-svh bg-page text-ink">
        <div className="mx-auto max-w-4xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
          <div className="flex items-start justify-between gap-4 border-b-2 border-ink pb-5">
            <div>
              <h1 className="font-display text-5xl font-black uppercase tracking-tight sm:text-6xl">
                Weekly Pot
              </h1>
              <p className="mt-1 text-sm text-ink-muted">
                Rs {POT_ENTRY_FEE} each per gameweek. Highest score takes the pot.
              </p>
              <a
                href={fplLeagueUrl(POT_LEAGUE_ID)}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 rounded-sm text-sm font-semibold text-turf hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf"
              >
                View league on FPL
                <ArrowUpRight aria-hidden="true" className="size-4" />
              </a>
            </div>
            <ThemeToggle />
          </div>

          <Suspense fallback={null}>
            <NextDeadline />
          </Suspense>

          {heroWeek && (
            <PotHero
              gw={heroWeek.gw}
              results={heroWeek.results}
              entryFee={POT_ENTRY_FEE}
              awaitingGw={awaitingGw}
            />
          )}

          <PotStorylines storylines={storylines} />

          <Suspense fallback={null}>
            <PotTabs
              weeklyResults={weeklyResults}
              overallResults={overallResults}
              balances={balances}
              race={race}
              lastSettlement={lastSettlement}
              entryFee={POT_ENTRY_FEE}
              latestFinalGw={latestFinalGw}
            />
            <FetchPotSnapshotButton />
          </Suspense>
        </div>
      </div>
    </ManagerProfiles>
  );
}

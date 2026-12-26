import { Suspense } from "react";
import {
  getAllPotResultsByGw,
  getOverallPotResults,
  getLastSettlement,
  getLatestFinalPotGw,
  getPotBalances,
} from "@/lib/pot-db";
import { initializeDatabase } from "@/lib/db";
import { isAwaitingPoints } from "@/lib/pot-status";
import { POT_ENTRY_FEE } from "@/config/pot";
import { PotTabs } from "@/components/pot-tabs";
import { ThemeToggle } from "@/components/theme-toggle";
import { FetchPotSnapshotButton } from "@/components/fetch-pot-snapshot-button";
import { PotHero } from "@/components/pot-hero";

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

  return { weeklyResults, overallResults, balances, lastSettlement, latestFinalGw };
}

export default async function Page() {
  const { weeklyResults, overallResults, balances, lastSettlement, latestFinalGw } = await getPotPageData();
  // A gameweek with no points yet has no leader, so keep showing the last winner.
  const heroWeek = weeklyResults.find((week) => !isAwaitingPoints(week.results));
  const awaitingGw = weeklyResults.find((week) => isAwaitingPoints(week.results))?.gw;

  return (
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
          </div>
          <ThemeToggle />
        </div>

        {heroWeek && (
          <PotHero
            gw={heroWeek.gw}
            results={heroWeek.results}
            entryFee={POT_ENTRY_FEE}
            awaitingGw={awaitingGw}
          />
        )}

        <Suspense fallback={null}>
          <PotTabs
            weeklyResults={weeklyResults}
            overallResults={overallResults}
            balances={balances}
            lastSettlement={lastSettlement}
            entryFee={POT_ENTRY_FEE}
            latestFinalGw={latestFinalGw}
          />
          <FetchPotSnapshotButton />
        </Suspense>
      </div>
    </div>
  );
}

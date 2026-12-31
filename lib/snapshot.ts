import {
  fetchBootstrap,
  fetchLeagueStandings,
  fetchEntryHistories,
  fetchEventStatus,
  getGameweekPointsFromHistory,
  type BootstrapData,
  type EntryHistory,
  type StandingsEntry,
} from "./fpl";
import {
  storeSnapshot,
  getSnapshotKeys,
  initializeDatabase,
  type GWSnapshot,
  type Top5Manager,
} from "./db";
import { TRACKED_LEAGUES, USER_ENTRY_ID } from "@/config/leagues";

/** The requested gameweek's results are not final on FPL yet. */
export class GameweekNotFinalError extends Error {}

interface ManagerScore {
  entry_id: number;
  name: string;
  points: number; // before transfer hits
  total_points: number;
}

/**
 * Finalized gameweeks that have no stored snapshot yet, grouped by league.
 */
export async function getGameweeksToSnapshot(): Promise<Map<number, number[]>> {
  const [bootstrap, existing] = await Promise.all([fetchBootstrap(), getSnapshotKeys()]);
  const finalizedGws = bootstrap.events
    .filter((event) => event.finished && event.data_checked)
    .map((event) => event.id);

  const toSnapshot = new Map<number, number[]>();
  for (const league of TRACKED_LEAGUES) {
    const gws = finalizedGws.filter((gw) => !existing.has(`${league.id}:${gw}`));
    if (gws.length > 0) toSnapshot.set(league.id, gws);
  }
  return toSnapshot;
}

// Standings pages can shift while paging, so an entry may appear twice.
function uniqueStandings(standings: StandingsEntry[]): StandingsEntry[] {
  return [...new Map(standings.map((s) => [s.entry, s])).values()];
}

/**
 * Build a league's snapshot for one gameweek from already-fetched data.
 * Returns null when the user has no result in that gameweek.
 */
export function buildLeagueSnapshot(
  leagueId: number,
  gw: number,
  standings: StandingsEntry[],
  histories: Map<number, EntryHistory>
): GWSnapshot | null {
  const managers = uniqueStandings(standings).flatMap((entry) => {
    const history = histories.get(entry.entry);
    const gwPoints = history ? getGameweekPointsFromHistory(history, gw) : null;
    return gwPoints
      ? [
          {
            entry_id: entry.entry,
            name: entry.entry_name || `Entry ${entry.entry}`,
            points: gwPoints.points,
            total_points: gwPoints.total_points,
          },
        ]
      : [];
  });

  return rankManagers(leagueId, gw, managers);
}

/**
 * Build a league's snapshot from its standings alone. Only valid for the
 * current gameweek, once finalized: `event_total` is always the current one.
 */
export function buildLeagueSnapshotFromStandings(
  leagueId: number,
  gw: number,
  standings: StandingsEntry[]
): GWSnapshot | null {
  const managers = uniqueStandings(standings).map((entry) => ({
    entry_id: entry.entry,
    name: entry.entry_name || `Entry ${entry.entry}`,
    points: entry.event_total,
    total_points: entry.total,
  }));

  return rankManagers(leagueId, gw, managers);
}

function rankManagers(leagueId: number, gw: number, scores: ManagerScore[]): GWSnapshot | null {
  // Sort by points descending, then by total_points descending for tiebreaker
  const managers = [...scores].sort(
    (a, b) => b.points - a.points || b.total_points - a.total_points
  );

  const userIndex = managers.findIndex((m) => m.entry_id === USER_ENTRY_ID);
  if (userIndex === -1) return null;

  const top5: Top5Manager[] = managers.slice(0, 5).map((m, index) => ({
    entry_id: m.entry_id,
    name: m.name,
    points: m.points,
    rank: index + 1,
  }));

  return {
    league_id: leagueId,
    gw,
    my_rank: userIndex + 1,
    my_points: managers[userIndex].points,
    top5,
    fetched_at: new Date().toISOString(),
  };
}

/**
 * Snapshot all missing gameweeks for one league. Every member's history is
 * fetched once and reused across gameweeks. If any history fails, nothing is
 * stored for the league: a missing manager would permanently skew the rank,
 * since stored gameweeks are never revisited.
 */
async function snapshotLeague(
  leagueId: number,
  gws: number[],
  historyCache: Map<number, EntryHistory>
): Promise<void> {
  const standings = await fetchLeagueStandings(leagueId);

  if (!standings.some((entry) => entry.entry === USER_ENTRY_ID)) {
    console.warn(`  Skipping league ${leagueId}: user entry ${USER_ENTRY_ID} is not in this league.`);
    return;
  }

  const uncached = standings.map((s) => s.entry).filter((id) => !historyCache.has(id));
  const { histories, failedIds } = await fetchEntryHistories(uncached);
  histories.forEach((history, entryId) => historyCache.set(entryId, history));

  if (failedIds.length > 0) {
    throw new Error(
      `Failed to fetch ${failedIds.length} manager histories for league ${leagueId}`
    );
  }

  for (const gw of gws) {
    const snapshot = buildLeagueSnapshot(leagueId, gw, standings, historyCache);
    if (!snapshot) {
      console.warn(`  Skipping league ${leagueId} for GW ${gw}: no result for user entry ${USER_ENTRY_ID}.`);
      continue;
    }

    await storeSnapshot(snapshot);
    console.log(`  ✓ GW ${gw} stored: rank ${snapshot.my_rank}, points ${snapshot.my_points}`);
  }
}

/**
 * Snapshot the current gameweek for one league using only its standings pages,
 * which avoids a history request per member.
 */
async function snapshotLeagueFromStandings(leagueId: number, gw: number): Promise<void> {
  const snapshot = buildLeagueSnapshotFromStandings(
    leagueId,
    gw,
    await fetchLeagueStandings(leagueId)
  );
  if (!snapshot) {
    console.warn(`  Skipping league ${leagueId}: user entry ${USER_ENTRY_ID} is not in this league.`);
    return;
  }

  await storeSnapshot(snapshot);
  console.log(`  ✓ GW ${gw} stored: rank ${snapshot.my_rank}, points ${snapshot.my_points}`);
}

/**
 * Check that a gameweek is final, and whether league standings still hold its
 * points. FPL resets them at the next deadline, which is checked directly in
 * case the bootstrap data is stale.
 */
async function canUseStandings(bootstrap: BootstrapData, gw: number): Promise<boolean> {
  const event = bootstrap.events.find((e) => e.id === gw);
  if (!event?.finished || !event.data_checked) {
    throw new GameweekNotFinalError(`GW ${gw} isn't final yet. Try again once FPL has confirmed it.`);
  }

  const next = bootstrap.events.find((e) => e.id === gw + 1);
  const nextStarted = next !== undefined && Date.now() >= new Date(next.deadline_time).getTime();
  if (!event.is_current || nextStarted) return false;

  const { leagues } = await fetchEventStatus();
  if (leagues !== "Updated") {
    throw new GameweekNotFinalError(`FPL is still updating league tables for GW ${gw}. Try again later.`);
  }
  return true;
}

/**
 * Run the snapshot job for every missing finalized gameweek, or for only `gw`
 * when given, replacing anything already stored for it. Leagues are processed
 * independently; if any league fails, the job throws after the others finish
 * so the run is not recorded as successful and stays retryable.
 */
export async function runSnapshotJob(gw?: number): Promise<void> {
  await initializeDatabase();

  const useStandings = gw !== undefined && (await canUseStandings(await fetchBootstrap(), gw));
  const toSnapshot =
    gw === undefined
      ? await getGameweeksToSnapshot()
      : new Map(TRACKED_LEAGUES.map((league) => [league.id, [gw]]));
  if (toSnapshot.size === 0) {
    console.log("No new gameweeks to snapshot");
    return;
  }

  // Managers often appear in several tracked leagues; fetch each once.
  const historyCache = new Map<number, EntryHistory>();
  const failedLeagues: number[] = [];

  for (const [leagueId, gws] of toSnapshot) {
    const league = TRACKED_LEAGUES.find((l) => l.id === leagueId);
    console.log(`\nProcessing league: ${league?.name} (ID: ${leagueId}), GWs ${gws.join(", ")}`);

    try {
      if (useStandings) {
        await snapshotLeagueFromStandings(leagueId, gw);
      } else {
        await snapshotLeague(leagueId, gws, historyCache);
      }
    } catch (error) {
      console.error(`  ✗ Failed to snapshot league ${leagueId}:`, error);
      failedLeagues.push(leagueId);
    }
  }

  if (failedLeagues.length > 0) {
    throw new Error(`Snapshot failed for leagues ${failedLeagues.join(", ")}`);
  }

  console.log("\n✓ Snapshot job completed");
}

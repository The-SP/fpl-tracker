import { db } from "./db"
import { competitionRank } from "./ranking"

export interface PotMember {
  entry_id: number
  entry_name: string
  player_name: string
  active: boolean
  // First gameweek this member counts toward the pot.
  joined_gw: number
}

export interface PotGwResult {
  gw: number
  entry_id: number
  // Joined from pot_members when results are read; not stored in
  // pot_gw_results.
  entry_name: string
  player_name: string
  // Net of transfer_cost, the points deducted for extra transfers.
  points: number
  transfer_cost: number
  rank: number
  is_winner: boolean
  chip: string | null
  is_final: boolean
}

export interface PotBalance {
  entry_id: number
  entry_name: string
  player_name: string
  gws_played: number
  latest_gw: number
  won_gws: number[]
  wins: number
  net: number
}

export interface PotSettlement {
  settled_through_gw: number
  settled_at: string
}

export interface PotOverallResult {
  entry_id: number
  entry_name: string
  player_name: string
  points: number
  rank: number
  gws_played: number
  latest_gw: number
  is_final: boolean
}

function nullableString(value: unknown): string {
  return value == null ? "" : String(value)
}

type DatabaseRow = Record<string, unknown>

export async function getLatestPotSnapshotCall(): Promise<string | null> {
  const result = await db.execute(
    "SELECT called_at FROM pot_snapshot_runs WHERE status = 'success' ORDER BY id DESC LIMIT 1"
  )
  return result.rows.length > 0 ? String(result.rows[0].called_at) : null
}

export async function recordPotSnapshotCall(calledAt: string): Promise<void> {
  await db.execute({
    sql: "INSERT INTO pot_snapshot_runs (called_at, status) VALUES (?, 'success')",
    args: [calledAt],
  })
}

export async function getPotMembers(): Promise<PotMember[]> {
  const result = await db.execute(
    "SELECT entry_id, entry_name, player_name, active, joined_gw FROM pot_members"
  )
  return (result.rows as DatabaseRow[]).map((r) => ({
    entry_id: Number(r.entry_id),
    entry_name: nullableString(r.entry_name),
    player_name: nullableString(r.player_name),
    active: !!r.active,
    joined_gw: Number(r.joined_gw ?? 1),
  }))
}

/**
 * Seeds pot_members from a resolved roster, but only if the table is empty.
 * This is the "capture the roster once" step — re-run manually (or edit the
 * table directly) if the roster ever needs to change, rather than
 * re-deriving it from the league automatically every run.
 */
export async function seedPotMembersIfEmpty(
  members: {
    entry_id: number
    entry_name: string
    player_name: string
    joined_gw: number
  }[]
): Promise<void> {
  const existing = await getPotMembers()
  if (existing.length > 0 || members.length === 0) return

  // One transaction, and OR IGNORE so a concurrent seed of the same roster
  // cannot fail on the primary key.
  await db.batch(
    members.map((m) => ({
      sql: "INSERT OR IGNORE INTO pot_members (entry_id, entry_name, player_name, active, joined_gw) VALUES (?, ?, ?, 1, ?)",
      args: [m.entry_id, m.entry_name, m.player_name, m.joined_gw],
    })),
    "write"
  )
}

/**
 * Adds configured late joiners to an established roster, or corrects their
 * start gameweek. Existing members are otherwise left alone. Any stored
 * results from before a joiner's start gameweek are removed. New rows get
 * empty names, which the snapshot job repairs from FPL.
 */
export async function upsertPotLateJoiners(
  joiners: { entry_id: number; joined_gw: number }[]
): Promise<void> {
  if (joiners.length === 0) return

  await db.batch(
    joiners.flatMap((j) => [
      {
        sql: `INSERT INTO pot_members (entry_id, entry_name, player_name, active, joined_gw)
              VALUES (?, '', '', 1, ?)
              ON CONFLICT(entry_id) DO UPDATE SET joined_gw = excluded.joined_gw`,
        args: [j.entry_id, j.joined_gw],
      },
      {
        sql: "DELETE FROM pot_gw_results WHERE entry_id = ? AND gw < ?",
        args: [j.entry_id, j.joined_gw],
      },
    ]),
    "write"
  )
}

export async function updatePotMemberNames(
  entryId: number,
  entryName: string,
  playerName: string
): Promise<void> {
  await db.execute({
    sql: "UPDATE pot_members SET entry_name = ?, player_name = ? WHERE entry_id = ?",
    args: [entryName, playerName, entryId],
  })
}

/**
 * Stored finality per gameweek and entry, in one query, so the snapshot job
 * can decide which gameweeks are already complete and final.
 */
export async function getStoredPotResultStatus(): Promise<
  Map<number, Map<number, boolean>>
> {
  const result = await db.execute(
    "SELECT gw, entry_id, is_final FROM pot_gw_results"
  )
  const byGw = new Map<number, Map<number, boolean>>()
  for (const row of result.rows as DatabaseRow[]) {
    const gw = Number(row.gw)
    if (!byGw.has(gw)) byGw.set(gw, new Map())
    byGw.get(gw)!.set(Number(row.entry_id), !!row.is_final)
  }
  return byGw
}

/** Upsert one gameweek's results atomically. */
export async function storePotResults(results: PotGwResult[]): Promise<void> {
  if (results.length === 0) return

  await db.batch(
    results.map((result) => ({
      sql: `INSERT INTO pot_gw_results (gw, entry_id, points, transfer_cost, rank, is_winner, chip, is_final)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(gw, entry_id) DO UPDATE SET
              points = excluded.points,
              transfer_cost = excluded.transfer_cost,
              rank = excluded.rank,
              is_winner = excluded.is_winner,
              chip = excluded.chip,
              is_final = excluded.is_final`,
      args: [
        result.gw,
        result.entry_id,
        result.points,
        result.transfer_cost,
        result.rank,
        result.is_winner ? 1 : 0,
        result.chip,
        result.is_final ? 1 : 0,
      ],
    })),
    "write"
  )
}

/**
 * Recompute rank and winner flags for every stored gameweek, writing only the
 * rows whose values changed. Keeps older rows consistent with the current
 * ranking rules.
 */
export async function recalculatePotRankings(): Promise<void> {
  const result = await db.execute(
    "SELECT gw, entry_id, points, rank, is_winner FROM pot_gw_results"
  )
  const byGw = new Map<
    number,
    { entryId: number; points: number; rank: number; isWinner: boolean }[]
  >()

  for (const row of result.rows as DatabaseRow[]) {
    const gw = Number(row.gw)
    if (!byGw.has(gw)) byGw.set(gw, [])
    byGw.get(gw)!.push({
      entryId: Number(row.entry_id),
      points: Number(row.points),
      rank: Number(row.rank),
      isWinner: !!row.is_winner,
    })
  }

  const updates: { sql: string; args: number[] }[] = []
  for (const [gw, rows] of byGw) {
    for (const { item, rank } of competitionRank(rows, (row) => row.points)) {
      const isWinner = rank === 1
      if (item.rank === rank && item.isWinner === isWinner) continue
      updates.push({
        sql: "UPDATE pot_gw_results SET rank = ?, is_winner = ? WHERE gw = ? AND entry_id = ?",
        args: [rank, isWinner ? 1 : 0, gw, item.entryId],
      })
    }
  }

  if (updates.length > 0) await db.batch(updates, "write")
}

export async function getAllPotResultsByGw(): Promise<
  Map<number, PotGwResult[]>
> {
  const result = await db.execute(
    `SELECT r.gw, r.entry_id, m.entry_name, m.player_name,
            r.points, r.transfer_cost, r.rank, r.is_winner, r.chip, r.is_final
     FROM pot_gw_results r
     JOIN pot_members m ON m.entry_id = r.entry_id
     ORDER BY r.gw DESC, r.rank ASC, m.player_name ASC`
  )

  const byGw = new Map<number, PotGwResult[]>()
  for (const row of result.rows as DatabaseRow[]) {
    const r: PotGwResult = {
      gw: Number(row.gw),
      entry_id: Number(row.entry_id),
      entry_name: nullableString(row.entry_name),
      player_name: nullableString(row.player_name),
      points: Number(row.points),
      transfer_cost: Number(row.transfer_cost),
      rank: Number(row.rank),
      is_winner: !!row.is_winner,
      chip: row.chip ? String(row.chip) : null,
      is_final: !!row.is_final,
    }
    if (!byGw.has(r.gw)) byGw.set(r.gw, [])
    byGw.get(r.gw)!.push(r)
  }
  return byGw
}

export async function getOverallPotResults(): Promise<PotOverallResult[]> {
  const result = await db.execute(
    `SELECT r.entry_id, m.entry_name, m.player_name,
            SUM(r.points) AS points,
            COUNT(DISTINCT r.gw) AS gws_played,
            MAX(r.gw) AS latest_gw,
            MIN(r.is_final) AS is_final
     FROM pot_gw_results r
     JOIN pot_members m ON m.entry_id = r.entry_id
     GROUP BY r.entry_id, m.entry_name, m.player_name
     ORDER BY points DESC, m.player_name ASC`
  )

  const rows = (result.rows as DatabaseRow[]).map((row) => ({
    entry_id: Number(row.entry_id),
    entry_name: nullableString(row.entry_name),
    player_name: nullableString(row.player_name),
    points: Number(row.points),
    gws_played: Number(row.gws_played),
    latest_gw: Number(row.latest_gw),
    is_final: !!row.is_final,
  }))

  return competitionRank(rows, (row) => row.points).map(({ item, rank }) => ({
    ...item,
    rank,
  }))
}

export async function getLastSettlement(): Promise<PotSettlement | null> {
  const result = await db.execute(
    "SELECT settled_through_gw, settled_at FROM pot_settlements ORDER BY settled_through_gw DESC LIMIT 1"
  )
  if (result.rows.length === 0) return null
  const row = result.rows[0] as DatabaseRow
  return {
    settled_through_gw: Number(row.settled_through_gw),
    settled_at: String(row.settled_at),
  }
}

/** The most recent gameweek whose stored results are all final. */
export async function getLatestFinalPotGw(): Promise<number | null> {
  const result = await db.execute(
    `SELECT gw FROM pot_gw_results
     GROUP BY gw
     HAVING MIN(is_final) = 1
     ORDER BY gw DESC
     LIMIT 1`
  )
  return result.rows.length > 0 ? Number(result.rows[0].gw) : null
}

export async function settlePot(throughGw: number): Promise<void> {
  await db.execute({
    sql: "INSERT INTO pot_settlements (settled_through_gw, settled_at) VALUES (?, ?)",
    args: [throughGw, new Date().toISOString()],
  })
}

/**
 * Balances since the given GW (exclusive) — pass the last settlement's
 * settled_through_gw, or 0 if never settled.
 * Weekly pot size is derived per-GW as feePerMember * (members who played
 * that GW), so it scales correctly even if the roster changes over time.
 * Ties split the pot evenly among that GW's winners. Gameweeks with any
 * provisional row are excluded.
 */
export function computePotBalances(
  byGw: Map<number, PotGwResult[]>,
  sinceGw: number,
  feePerMember: number
): PotBalance[] {
  const balances = new Map<number, PotBalance>()

  for (const [gw, rows] of [...byGw].sort(([a], [b]) => b - a)) {
    if (rows.some((row) => !row.is_final)) continue
    if (gw <= sinceGw) continue

    const potSize = feePerMember * rows.length
    const winners = rows.filter((r) => r.is_winner)
    const share = winners.length > 0 ? potSize / winners.length : 0

    for (const row of rows) {
      if (!balances.has(row.entry_id)) {
        balances.set(row.entry_id, {
          entry_id: row.entry_id,
          entry_name: row.entry_name,
          player_name: row.player_name,
          gws_played: 0,
          latest_gw: 0,
          won_gws: [],
          wins: 0,
          net: 0,
        })
      }
      const b = balances.get(row.entry_id)!
      b.gws_played += 1
      b.latest_gw = Math.max(b.latest_gw, gw)
      b.net -= feePerMember
      if (row.is_winner) {
        b.wins += 1
        b.won_gws.push(gw)
        b.net += share
      }
    }
  }

  return Array.from(balances.values()).sort((a, b) => b.net - a.net)
}

export async function getPotBalances(
  sinceGw: number,
  feePerMember: number
): Promise<PotBalance[]> {
  return computePotBalances(await getAllPotResultsByGw(), sinceGw, feePerMember)
}

export interface PotRaceSeries {
  entry_id: number
  player_name: string
  /** Running net after each finalized gameweek since this member joined. */
  points: { gw: number; net: number }[]
}

/**
 * Season-long running net per member, best first. Unlike the balances this
 * ignores settlements, so settling up does not reset the race.
 */
export function computePotRace(
  byGw: Map<number, PotGwResult[]>,
  feePerMember: number
): PotRaceSeries[] {
  const race = new Map<number, PotRaceSeries>()

  for (const [gw, rows] of [...byGw].sort(([a], [b]) => a - b)) {
    if (rows.length === 0 || rows.some((row) => !row.is_final)) continue

    const weekNets = new Map(
      computePotBalances(new Map([[gw, rows]]), 0, feePerMember).map((b) => [b.entry_id, b.net])
    )
    for (const row of rows) {
      if (!race.has(row.entry_id)) {
        race.set(row.entry_id, { entry_id: row.entry_id, player_name: row.player_name, points: [] })
      }
    }
    for (const series of race.values()) {
      const previous = series.points.at(-1)?.net ?? 0
      series.points.push({ gw, net: previous + (weekNets.get(series.entry_id) ?? 0) })
    }
  }

  return [...race.values()].sort(
    (a, b) =>
      b.points.at(-1)!.net - a.points.at(-1)!.net || a.player_name.localeCompare(b.player_name)
  )
}

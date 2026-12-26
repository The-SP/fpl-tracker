import { formatPersonName } from "./format"
import type { PotGwResult } from "./pot-db"

export interface PotStoryline {
  key: "hot-streak" | "drought" | "closest" | "highest"
  label: string
  headline: string
  detail: string
}

const STREAK_WINDOW = 5
const STREAK_MIN_WINS = 2
const DROUGHT_MIN_GWS = 3

function joinNames(rows: Pick<PotGwResult, "player_name">[]): string {
  const names = rows.map((row) => formatPersonName(row.player_name))
  if (names.length <= 1) return names[0] ?? ""
  return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`
}

/**
 * Season talking points for the homepage, from finalized gameweeks only so a
 * live score never rewrites them. Each one is left out until there is enough
 * data for it to mean something.
 */
export function computePotStorylines(byGw: Map<number, PotGwResult[]>): PotStoryline[] {
  const weeks = [...byGw]
    .filter(([, rows]) => rows.length > 0 && rows.every((row) => row.is_final))
    .sort(([a], [b]) => b - a)
    .map(([gw, rows]) => ({ gw, rows }))
  if (weeks.length === 0) return []

  // Current members only: whoever played the latest finalized gameweek.
  const members = weeks[0].rows
  const storylines: PotStoryline[] = []

  const recent = weeks.slice(0, STREAK_WINDOW)
  const recentWins = members.map((member) => ({
    member,
    wins: recent.filter(({ rows }) =>
      rows.some((row) => row.entry_id === member.entry_id && row.is_winner)
    ).length,
  }))
  const mostWins = Math.max(...recentWins.map((r) => r.wins))
  if (mostWins >= STREAK_MIN_WINS) {
    storylines.push({
      key: "hot-streak",
      label: "Hot streak",
      headline: joinNames(recentWins.filter((r) => r.wins === mostWins).map((r) => r.member)),
      detail: `${mostWins} wins in the last ${recent.length} gameweeks`,
    })
  }

  const droughts = members.map((member) => {
    const played = weeks.flatMap(({ rows }) => rows.filter((row) => row.entry_id === member.entry_id))
    const lastWin = played.findIndex((row) => row.is_winner)
    return { member, length: lastWin === -1 ? played.length : lastWin, neverWon: lastWin === -1 }
  })
  const longest = Math.max(...droughts.map((d) => d.length))
  if (longest >= DROUGHT_MIN_GWS) {
    const driest = droughts.filter((d) => d.length === longest)
    storylines.push({
      key: "drought",
      label: "Longest drought",
      headline: joinNames(driest.map((d) => d.member)),
      detail: driest.every((d) => d.neverWon)
        ? `No win yet in ${longest} gameweeks`
        : `${longest} gameweeks without a win`,
    })
  }

  // Outright wins only; a split pot has no margin. Recent weeks win ties.
  let closest: { gw: number; margin: number; winner: PotGwResult; chasers: PotGwResult[] } | null = null
  for (const { gw, rows } of weeks) {
    const winners = rows.filter((row) => row.is_winner)
    const others = rows.filter((row) => !row.is_winner)
    if (winners.length !== 1 || others.length === 0) continue
    const secondPoints = Math.max(...others.map((row) => row.points))
    const margin = winners[0].points - secondPoints
    if (closest === null || margin < closest.margin) {
      closest = { gw, margin, winner: winners[0], chasers: others.filter((row) => row.points === secondPoints) }
    }
  }
  if (closest) {
    storylines.push({
      key: "closest",
      label: "Closest finish",
      headline: `${closest.margin} ${closest.margin === 1 ? "point" : "points"} in GW ${closest.gw}`,
      detail: `${joinNames([closest.winner])} beat ${joinNames(closest.chasers)}`,
    })
  }

  const highest = Math.max(...weeks.flatMap(({ rows }) => rows.map((row) => row.points)))
  const highestWeek = weeks.find(({ rows }) => rows.some((row) => row.points === highest))!
  storylines.push({
    key: "highest",
    label: "Season high",
    headline: `${highest} points`,
    detail: `${joinNames(highestWeek.rows.filter((row) => row.points === highest))}, GW ${highestWeek.gw}`,
  })

  return storylines
}

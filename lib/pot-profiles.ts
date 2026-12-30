import type { PotGwResult } from "./pot-db"
import { competitionRank } from "./ranking"

export type ProfileTier = "gold" | "silver" | "bronze"

export interface RivalRecord {
  entry_id: number
  player_name: string
  won: number
  tied: number
  lost: number
}

export interface PotProfile {
  entry_id: number
  player_name: string
  entry_name: string
  rating: number
  tier: ProfileTier
  /** Rank on total points across finalized gameweeks. */
  rank: number
  gws_played: number
  /** Latest stored gameweek, including one still in progress. */
  latest_gw: number
  won_gws: number[]
  /** Top-three finishes, wins included. */
  podiums: number
  average: number
  best: { gw: number; points: number }
  worst: { gw: number; points: number }
  /** Share of head-to-head meetings won, 0 to 100. A tie counts as half. */
  beat_rate: number
  chips: { gw: number; chip: string }[]
  rivals: RivalRecord[]
}

const PODIUM_RANK = 3
const BASE_RATING = 75
const RATING_WEIGHT = 60
const MIN_RATING = 40
const MAX_RATING = 99

function tierFor(rating: number): ProfileTier {
  if (rating >= 75) return "gold"
  return rating >= 65 ? "silver" : "bronze"
}

/**
 * One profile per current member, best rated first, from finalized gameweeks.
 *
 * An average member rates 75. The rating moves up or down with how often they
 * outscore each rival, and how often they win the pot compared with an equal
 * share of wins. Both are rates, so late joiners are rated fairly.
 */
export function computePotProfiles(byGw: Map<number, PotGwResult[]>): PotProfile[] {
  const weeks = [...byGw]
    .filter(([, rows]) => rows.length > 0 && rows.every((row) => row.is_final))
    .sort(([a], [b]) => a - b)
    .map(([, rows]) => rows)
  const members = weeks.at(-1) ?? []

  const latestGws = new Map<number, number>()
  for (const { entry_id, gw } of [...byGw.values()].flat()) {
    latestGws.set(entry_id, Math.max(latestGws.get(entry_id) ?? 0, gw))
  }

  const profiles = members.map((member) => {
    const played = weeks.flatMap((rows) => {
      const own = rows.find((row) => row.entry_id === member.entry_id)
      return own ? [{ own, rows }] : []
    })
    const results = played.map(({ own }) => own)

    const rivals = members
      .filter((rival) => rival.entry_id !== member.entry_id)
      .map((rival): RivalRecord => {
        const record = { entry_id: rival.entry_id, player_name: rival.player_name, won: 0, tied: 0, lost: 0 }
        for (const { own, rows } of played) {
          const theirs = rows.find((row) => row.entry_id === rival.entry_id)
          if (!theirs) continue
          if (own.points > theirs.points) record.won += 1
          else if (own.points < theirs.points) record.lost += 1
          else record.tied += 1
        }
        return record
      })
      .sort((a, b) => b.won - b.lost - (a.won - a.lost))

    const meetings = rivals.reduce((sum, r) => sum + r.won + r.tied + r.lost, 0)
    const beatRate =
      meetings > 0 ? rivals.reduce((sum, r) => sum + r.won + r.tied / 2, 0) / meetings : 0.5
    const wins = results.filter((row) => row.is_winner)
    const equalShare = played.reduce((sum, { rows }) => sum + 1 / rows.length, 0)
    const winEdge = (wins.length - equalShare) / played.length
    const rating = Math.min(
      MAX_RATING,
      Math.max(MIN_RATING, Math.round(BASE_RATING + (beatRate - 0.5 + winEdge) * RATING_WEIGHT))
    )

    const total = results.reduce((sum, row) => sum + row.points, 0)
    const best = results.reduce((a, b) => (b.points >= a.points ? b : a))
    const worst = results.reduce((a, b) => (b.points <= a.points ? b : a))

    return {
      total,
      profile: {
        entry_id: member.entry_id,
        player_name: member.player_name,
        entry_name: member.entry_name,
        rating,
        tier: tierFor(rating),
        gws_played: results.length,
        latest_gw: latestGws.get(member.entry_id) ?? member.gw,
        won_gws: wins.map((row) => row.gw),
        podiums: results.filter((row) => row.rank <= PODIUM_RANK).length,
        average: Math.round(total / results.length),
        best: { gw: best.gw, points: best.points },
        worst: { gw: worst.gw, points: worst.points },
        beat_rate: Math.round(beatRate * 100),
        chips: results.flatMap((row) => (row.chip ? [{ gw: row.gw, chip: row.chip }] : [])),
        rivals,
      },
    }
  })

  return competitionRank(profiles, (p) => p.total)
    .map(({ item, rank }) => ({ ...item.profile, rank }))
    .sort((a, b) => b.rating - a.rating || a.rank - b.rank)
}

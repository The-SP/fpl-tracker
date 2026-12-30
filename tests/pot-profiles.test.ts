import { describe, expect, it } from "vitest"
import type { PotGwResult } from "@/lib/pot-db"
import { computePotProfiles } from "@/lib/pot-profiles"
import { competitionRank } from "@/lib/ranking"

function week(
  gw: number,
  scores: Record<number, number>,
  { isFinal = true, chips = {} }: { isFinal?: boolean; chips?: Record<number, string> } = {}
): [number, PotGwResult[]] {
  const rows = Object.entries(scores).map(([id, points]) => ({ id: Number(id), points }))
  return [
    gw,
    competitionRank(rows, (row) => row.points).map(({ item, rank }) => ({
      gw,
      entry_id: item.id,
      entry_name: `Team ${item.id}`,
      player_name: `Player ${item.id}`,
      points: item.points,
      transfer_cost: 0,
      rank,
      is_winner: rank === 1,
      chip: chips[item.id] ?? null,
      is_final: isFinal,
    })),
  ]
}

describe("computePotProfiles", () => {
  const profiles = computePotProfiles(
    new Map([
      week(1, { 1: 80, 2: 50 }, { chips: { 1: "3xc" } }),
      week(2, { 1: 60, 2: 60, 3: 40 }),
      week(3, { 1: 30, 2: 20, 3: 50 }),
      week(4, { 1: 0, 2: 0, 3: 99 }, { isFinal: false }),
    ])
  )
  const byId = new Map(profiles.map((p) => [p.entry_id, p]))

  it("summarises finalized gameweeks", () => {
    expect(byId.get(1)).toMatchObject({
      rank: 1,
      gws_played: 3,
      won_gws: [1, 2],
      podiums: 3,
      average: 57,
      best: { gw: 1, points: 80 },
      worst: { gw: 3, points: 30 },
      chips: [{ gw: 1, chip: "3xc" }],
    })
  })

  it("links to the gameweek in progress", () => {
    expect(byId.get(1)!.latest_gw).toBe(4)
  })

  it("counts head-to-heads only in shared gameweeks", () => {
    expect(byId.get(1)!.rivals).toEqual([
      expect.objectContaining({ entry_id: 2, won: 2, tied: 1, lost: 0 }),
      expect.objectContaining({ entry_id: 3, won: 1, tied: 0, lost: 1 }),
    ])
    expect(byId.get(3)!.gws_played).toBe(2)
  })

  it("rates an even record at 75 and stays within bounds", () => {
    const even = computePotProfiles(new Map([week(1, { 1: 50, 2: 40 }), week(2, { 1: 40, 2: 50 })]))
    expect(even.map((p) => p.rating)).toEqual([75, 75])
    const lopsided = computePotProfiles(new Map([week(1, { 1: 50, 2: 40 })]))
    expect(lopsided.map((p) => [p.rating, p.tier])).toEqual([[99, "gold"], [40, "bronze"]])
  })

  it("is empty until a gameweek is final", () => {
    expect(computePotProfiles(new Map([week(1, { 1: 5 }, { isFinal: false })]))).toEqual([])
  })
})

import { describe, expect, it } from "vitest"
import { findNextDeadline } from "@/lib/deadline"
import { formatCountdown } from "@/lib/format"
import { computePotRace, type PotGwResult } from "@/lib/pot-db"
import { computePotStorylines } from "@/lib/pot-storylines"

/** One gameweek from { entryId: points }; the top score wins. */
function week(gw: number, scores: Record<number, number>, isFinal = true): [number, PotGwResult[]] {
  const top = Math.max(...Object.values(scores))
  return [
    gw,
    Object.entries(scores).map(([id, points]) => ({
      gw,
      entry_id: Number(id),
      entry_name: `Team ${id}`,
      player_name: `Player ${id}`,
      points,
      transfer_cost: 0,
      rank: points === top ? 1 : 2,
      is_winner: points === top,
      chip: null,
      is_final: isFinal,
    })),
  ]
}

const storyMap = (weeks: [number, PotGwResult[]][]) =>
  Object.fromEntries(
    computePotStorylines(new Map(weeks)).map((s) => [s.key, `${s.headline} | ${s.detail}`])
  )

describe("computePotStorylines", () => {
  it("summarises streaks, droughts, margins and the season high", () => {
    expect(
      storyMap([
        week(1, { 1: 50, 2: 90, 3: 40 }),
        week(2, { 1: 60, 2: 59, 3: 59 }),
        week(3, { 1: 70, 2: 50, 3: 40 }),
        week(4, { 1: 70, 2: 50, 3: 40 }),
      ])
    ).toEqual({
      "hot-streak": "Player 1 | 3 wins in the last 4 gameweeks",
      drought: "Player 3 | No win yet in 4 gameweeks",
      closest: "1 point in GW 2 | Player 1 beat Player 2 and Player 3",
      highest: "90 points | Player 2, GW 1",
    })
  })

  it("counts a drought from the last win and names everyone tied", () => {
    const weeks = [
      week(1, { 1: 50, 2: 50, 3: 40 }),
      ...[2, 3, 4].map((gw) => week(gw, { 1: 30, 2: 30, 3: 60 })),
    ]
    expect(storyMap(weeks).drought).toBe("Player 1 and Player 2 | 3 gameweeks without a win")
  })

  it("ignores live gameweeks and split pots", () => {
    const stories = storyMap([
      week(1, { 1: 50, 2: 50 }),
      week(2, { 1: 120, 2: 119 }, false),
    ])
    expect(stories).toEqual({ highest: "50 points | Player 1 and Player 2, GW 1" })
    expect(storyMap([week(1, { 1: 5, 2: 4 }, false)])).toEqual({})
  })
})

describe("computePotRace", () => {
  it("accumulates finalized gameweeks and starts late joiners when they join", () => {
    const race = computePotRace(
      new Map([
        week(3, { 1: 99, 2: 1, 3: 1 }, false),
        week(2, { 1: 10, 2: 60, 3: 20 }),
        week(1, { 1: 80, 2: 50 }),
      ]),
      100
    )
    expect(race.map((s) => [s.entry_id, s.points])).toEqual([
      [2, [{ gw: 1, net: -100 }, { gw: 2, net: 100 }]],
      [1, [{ gw: 1, net: 100 }, { gw: 2, net: 0 }]],
      [3, [{ gw: 2, net: -100 }]],
    ])
  })
})

describe("deadline", () => {
  it("finds the next deadline still to come", () => {
    const deadlines = [
      { gw: 2, deadline: "2026-01-08T10:00:00Z" },
      { gw: 1, deadline: "2026-01-01T10:00:00Z" },
    ]
    expect(findNextDeadline(deadlines, Date.parse("2026-01-01T10:00:00Z"))?.gw).toBe(2)
    expect(findNextDeadline(deadlines, Date.parse("2026-02-01T10:00:00Z"))).toBeNull()
  })

  it("formats the time left", () => {
    expect(formatCountdown(2 * 86400 + 3 * 3600 + 240)).toBe("2d 3h 4m")
    expect(formatCountdown(3600)).toBe("1h 0m")
    expect(formatCountdown(125)).toBe("2m 5s")
  })
})

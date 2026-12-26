import { describe, expect, it } from "vitest"
import { isAwaitingPoints } from "@/lib/pot-status"

const row = (points: number, transferCost = 0, isFinal = false) => ({
  points,
  transfer_cost: transferCost,
  is_final: isFinal,
})

describe("isAwaitingPoints", () => {
  it("is true while everyone is on zero, even after a transfer hit", () => {
    expect(isAwaitingPoints([row(0), row(-4, 4)])).toBe(true)
  })

  it("is false once anyone scores, when final, or with no results", () => {
    expect(isAwaitingPoints([row(0), row(2)])).toBe(false)
    expect(isAwaitingPoints([row(0), row(0, 4)])).toBe(false)
    expect(isAwaitingPoints([row(0, 0, true)])).toBe(false)
    expect(isAwaitingPoints([])).toBe(false)
  })
})

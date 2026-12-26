import type { PotGwResult } from "./pot-db"

/**
 * Whether a live gameweek has no points on the board yet, so its stored
 * "winners" are only everyone tied on zero. Transfer hits are ignored: they
 * apply from the deadline, before any match has been played.
 */
export function isAwaitingPoints(
  results: Pick<PotGwResult, "points" | "transfer_cost" | "is_final">[]
): boolean {
  return (
    results.length > 0 &&
    results.every((r) => !r.is_final && r.points + r.transfer_cost === 0)
  )
}

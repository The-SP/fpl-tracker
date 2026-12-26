import { unstable_cache } from "next/cache"
import { fetchBootstrap } from "./fpl"

export interface GameweekDeadline {
  gw: number
  /** ISO timestamp. */
  deadline: string
}

const DEADLINE_CACHE_SECONDS = 60 * 60

// Only the deadlines are cached: the full bootstrap response is several
// megabytes and changes far more often.
const getCachedDeadlines = unstable_cache(
  async (): Promise<GameweekDeadline[]> => {
    const bootstrap = await fetchBootstrap()
    return bootstrap.events.map((event) => ({ gw: event.id, deadline: event.deadline_time }))
  },
  ["gameweek-deadlines"],
  { revalidate: DEADLINE_CACHE_SECONDS }
)

export function findNextDeadline(deadlines: GameweekDeadline[], now: number): GameweekDeadline | null {
  return (
    deadlines
      .filter(({ deadline }) => Date.parse(deadline) > now)
      .sort((a, b) => Date.parse(a.deadline) - Date.parse(b.deadline))[0] ?? null
  )
}

/** The next deadline, or null after the last one or when FPL is unavailable. */
export async function getNextDeadline(): Promise<GameweekDeadline | null> {
  try {
    return findNextDeadline(await getCachedDeadlines(), Date.now())
  } catch (error) {
    console.error("Failed to load the next gameweek deadline:", error)
    return null
  }
}

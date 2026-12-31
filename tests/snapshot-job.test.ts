import { beforeEach, describe, expect, it, vi } from "vitest"
import { TRACKED_LEAGUES, USER_ENTRY_ID } from "@/config/leagues"
import { POST } from "@/app/api/snapshot/route"
import { db, getLatestSnapshotCall, getSnapshot, getSnapshotKeys, initializeDatabase } from "@/lib/db"

const FUTURE = "2999-01-01T00:00:00Z"
const PAST = "2000-01-01T00:00:00Z"

let userPoints: number
let leaguesStatus: string
let nextDeadline: string
let failLeague: number | null
let paths: string[]

const event = (id: number, final: boolean, current: boolean, deadline = PAST) => ({
  id, finished: final, data_checked: final, is_current: current, deadline_time: deadline,
})

function respond(path: string) {
  if (path === "/bootstrap-static/") {
    return { events: [event(17, true, false), event(18, true, true), event(19, false, false, nextDeadline)] }
  }
  if (path === "/event-status/") return { status: [], leagues: leaguesStatus }
  if (path.startsWith("/leagues-classic/")) {
    const row = (entry: number, event_total: number) => ({ entry, entry_name: `Team ${entry}`, event_total, total: 900 })
    return { standings: { has_next: false, results: [row(1, 60), row(USER_ENTRY_ID, userPoints)] } }
  }
  const item = (gw: number, points: number) => ({ event: gw, points, total_points: 800, event_transfers_cost: 0 })
  return { current: [item(17, path.includes(`/${USER_ENTRY_ID}/`) ? 40 : 30), item(18, 1)], chips: [] }
}

const post = (query = "") => POST(new Request(`http://localhost/api/snapshot${query}`, { method: "POST" }))
const leagueId = TRACKED_LEAGUES[0].id

beforeEach(async () => {
  userPoints = 50
  leaguesStatus = "Updated"
  nextDeadline = FUTURE
  failLeague = null
  paths = []
  vi.spyOn(console, "log").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.stubGlobal("fetch", async (url: string) => {
    const path = url.split("/api").slice(1).join("/api")
    paths.push(path)
    if (failLeague && path.startsWith(`/leagues-classic/${failLeague}/`)) return new Response("", { status: 404 })
    return Response.json(respond(path))
  })
  await initializeDatabase()
  await db.execute("DELETE FROM gw_snapshots")
  await db.execute("DELETE FROM snapshot_runs")
})

describe("/api/snapshot?gw=N", () => {
  it("stores only the current gameweek, without fetching histories", async () => {
    expect((await post("?gw=18")).status).toBe(200)
    expect(await getSnapshotKeys()).toEqual(new Set(TRACKED_LEAGUES.map((l) => `${l.id}:18`)))
    expect(await getSnapshot(leagueId, 18)).toMatchObject({ my_rank: 2, my_points: 50 })
    expect(paths.some((path) => path.startsWith("/entry/"))).toBe(false)
  })

  it("replaces a stored gameweek once its cooldown has passed", async () => {
    await post("?gw=18")
    userPoints = 70
    expect(await (await post("?gw=18")).json()).toMatchObject({ skipped: true })
    await db.execute("DELETE FROM snapshot_runs")
    await post("?gw=18")
    expect(await getSnapshot(leagueId, 18)).toMatchObject({ my_rank: 1, my_points: 70 })
  })

  it("uses histories for a past gameweek", async () => {
    await post("?gw=17")
    expect(await getSnapshot(leagueId, 17)).toMatchObject({ my_rank: 1, my_points: 40 })
    expect(await getSnapshot(leagueId, 18)).toBeNull()
  })

  it("does not trust standings once the next deadline has passed", async () => {
    nextDeadline = PAST
    await post("?gw=18")
    expect(await getSnapshot(leagueId, 18)).toMatchObject({ my_points: 1 })
  })

  it("rejects gameweeks that are not final and stays retryable", async () => {
    expect((await post("?gw=19")).status).toBe(400)
    leaguesStatus = "Updating"
    expect((await post("?gw=18")).status).toBe(400)
    expect((await getSnapshotKeys()).size).toBe(0)
    expect(await getLatestSnapshotCall(18)).toBeNull()
  })

  it.each(["", "0", "39", "1.5", "abc"])("rejects gw=%j without calling FPL", async (gw) => {
    expect((await post(`?gw=${gw}`)).status).toBe(400)
    expect(paths).toEqual([])
  })

  it("keeps cooldowns independent between gameweeks and full runs", async () => {
    await post("?gw=18")
    expect(await getLatestSnapshotCall(17)).toBeNull()
    expect(await getLatestSnapshotCall()).toBeNull()
    expect(await (await post()).json()).toMatchObject({ skipped: false })
    expect(await getLatestSnapshotCall(17)).toBeNull()
    expect(await getSnapshot(leagueId, 17)).not.toBeNull()
  })

  it("does not record a run when a league fails", async () => {
    failLeague = leagueId
    expect((await post("?gw=18")).status).toBe(500)
    expect(await getLatestSnapshotCall(18)).toBeNull()
    expect((await getSnapshotKeys()).size).toBe(TRACKED_LEAGUES.length - 1)
  })
})

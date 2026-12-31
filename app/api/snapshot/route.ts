import { GameweekNotFinalError, runSnapshotJob } from "@/lib/snapshot";
import { TOTAL_GAMEWEEKS } from "@/lib/fpl";
import { getLatestSnapshotCall, initializeDatabase, recordSnapshotCall } from "@/lib/db";
import { NextResponse } from "next/server";

const SNAPSHOT_COOLDOWN_HOURS = 3;

// A first run fetches every tracked league member's history.
export const maxDuration = 60;

async function handleSnapshot(request: Request) {
  // Without `gw`, every missing finalized gameweek is fetched.
  const gwParam = new URL(request.url).searchParams.get("gw");
  const gw = gwParam === null ? undefined : Number(gwParam);
  if (gw !== undefined && (!Number.isInteger(gw) || gw < 1 || gw > TOTAL_GAMEWEEKS)) {
    return NextResponse.json(
      { error: `gw must be a whole number from 1 to ${TOTAL_GAMEWEEKS}` },
      { status: 400 }
    );
  }

  try {
    await initializeDatabase();
    const latestCall = await getLatestSnapshotCall(gw);

    if (latestCall) {
      const elapsedHours = (Date.now() - new Date(latestCall).getTime()) / (1000 * 60 * 60);
      if (elapsedHours < SNAPSHOT_COOLDOWN_HOURS) {
        return NextResponse.json({
          success: true,
          skipped: true,
          message: `Snapshot checked recently. Try again after ${SNAPSHOT_COOLDOWN_HOURS} hours.`,
          calledAt: latestCall,
        });
      }
    }

    const calledAt = new Date().toISOString();
    await runSnapshotJob(gw);
    await recordSnapshotCall(calledAt, gw);
    return NextResponse.json({ success: true, skipped: false, message: "Snapshot job completed", calledAt });
  } catch (error) {
    if (error instanceof GameweekNotFinalError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("Manual snapshot error:", error);
    return NextResponse.json(
      {
        error: "Snapshot job failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export const GET = handleSnapshot;
export const POST = handleSnapshot;

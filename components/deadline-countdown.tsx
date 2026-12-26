"use client";

import { useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import { formatCountdown } from "@/lib/format";

function subscribeToClock(onTick: () => void) {
  const timer = setInterval(onTick, 1000);
  return () => clearInterval(timer);
}

const getNowSeconds = () => Math.floor(Date.now() / 1000);
// The server has no countdown to show, so hydration never sees two clocks.
const getServerNowSeconds = () => null;

interface DeadlineCountdownProps {
  gw: number;
  deadline: string;
  /** Formatted on the server, since browsers can punctuate dates differently. */
  deadlineLabel: string;
}

export function DeadlineCountdown({ gw, deadline, deadlineLabel }: DeadlineCountdownProps) {
  const now = useSyncExternalStore(subscribeToClock, getNowSeconds, getServerNowSeconds);
  const secondsLeft = now === null ? null : Math.floor(Date.parse(deadline) / 1000) - now;

  return (
    <section
      aria-label={`GW ${gw} deadline`}
      className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-lg bg-rail px-4 py-3"
    >
      <p className="flex items-center gap-2 text-sm">
        <Clock aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
        <span>
          <span className="font-semibold">GW {gw} deadline</span>{" "}
          <time dateTime={deadline} className="text-ink-muted">
            {deadlineLabel}
          </time>
        </span>
      </p>
      <p className="ml-6 font-mono text-sm font-semibold tabular-nums sm:ml-0">
        {secondsLeft === null ? "" : secondsLeft > 0 ? `${formatCountdown(secondsLeft)} left` : "Deadline passed"}
      </p>
    </section>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function FetchSnapshotButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFetch = async () => {
    setLoading(true);
    setMessage(null);
    setError(null);

    try {
      const response = await fetch("/api/snapshot", { method: "POST" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.details || data.error || "Couldn't fetch gameweeks. Try again.");
      }

      setMessage(data.skipped ? "Gameweeks were checked in the last 3 hours. Try again later." : "New finalized gameweeks fetched.");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't fetch gameweeks. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-2" aria-live="polite">
      <button
        type="button"
        onClick={handleFetch}
        disabled={loading}
        className="rounded-lg bg-turf-solid px-4 py-2.5 text-sm font-semibold text-on-turf transition-colors hover:bg-turf-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf disabled:opacity-60"
      >
        {loading ? "Fetching…" : "Fetch latest gameweek"}
      </button>
      {message && <p className="text-sm text-turf">{message}</p>}
      {error && <p className="text-sm text-loss">{error}</p>}
    </div>
  );
}

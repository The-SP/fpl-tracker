"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import { TOTAL_GAMEWEEKS } from "@/lib/fpl";

const GAMEWEEKS = Array.from({ length: TOTAL_GAMEWEEKS }, (_, index) => index + 1);

export function FetchSnapshotButton() {
  const router = useRouter();
  // The typed number is the selection; picking from the list fills it in.
  const [gwInput, setGwInput] = useState("");
  const selectedGw = GAMEWEEKS.find((gw) => gw === Number(gwInput)) ?? null;
  const [loading, setLoading] = useState<"latest" | "single" | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFetch = async (gw?: number) => {
    setLoading(gw ? "single" : "latest");
    setMessage(null);
    setError(null);

    try {
      const response = await fetch(gw ? `/api/snapshot?gw=${gw}` : "/api/snapshot", { method: "POST" });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.details || data.error || "Couldn't fetch gameweeks. Try again.");
      }

      if (gw) {
        setMessage(
          data.skipped
            ? `GW ${gw} was fetched in the last 3 hours. Try again later.`
            : `GW ${gw} fetched. Open a league to see it.`
        );
      } else {
        setMessage(data.skipped ? "Gameweeks were checked in the last 3 hours. Try again later." : "New finalized gameweeks fetched.");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't fetch gameweeks. Try again.");
    } finally {
      setLoading(null);
    }
  };

  return (
    <div className="space-y-2" aria-live="polite">
      <div className="flex flex-wrap items-center gap-2">
        <Combobox
          items={GAMEWEEKS}
          value={selectedGw}
          inputValue={gwInput}
          onInputValueChange={(value) => setGwInput(value.replace(/\D/g, ""))}
          disabled={loading !== null}
        >
          <ComboboxInput
            aria-label="Gameweek to fetch"
            prefix="GW"
            placeholder={`1-${TOTAL_GAMEWEEKS}`}
            inputMode="numeric"
            className="w-28"
          />
          <ComboboxContent>
            <ComboboxEmpty>No match</ComboboxEmpty>
            <ComboboxList>
              {(gw: number) => (
                <ComboboxItem key={gw} value={gw}>
                  GW {gw}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
        <button
          type="button"
          onClick={() => selectedGw !== null && handleFetch(selectedGw)}
          disabled={loading !== null || selectedGw === null}
          className="rounded-lg border border-line px-4 py-2.5 text-sm font-semibold transition-colors hover:bg-row-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf disabled:opacity-60"
        >
          {loading === "single" ? "Fetching…" : "Fetch gameweek"}
        </button>
        <button
          type="button"
          onClick={() => handleFetch()}
          disabled={loading !== null}
          className="rounded-lg bg-turf-solid px-4 py-2.5 text-sm font-semibold text-on-turf transition-colors hover:bg-turf-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf disabled:opacity-60"
        >
          {loading === "latest" ? "Fetching…" : "Fetch all missing"}
        </button>
      </div>
      <p className="text-xs text-ink-muted">
        Past gameweeks take longer to fetch than the current one.
      </p>
      {message && <p className="text-sm text-turf">{message}</p>}
      {error && <p className="text-sm text-loss">{error}</p>}
    </div>
  );
}

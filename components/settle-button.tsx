"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function SettleButton({ throughGw }: { throughGw: number }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [token, setToken] = useState("");

  const handleOpenChange = (next: boolean) => {
    if (loading) return;
    setOpen(next);
    if (!next) setError(null);
  };

  const handleSettle = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/pot/settle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ throughGw, token }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || "Settlement failed. Check the token and try again.");
      }
      setOpen(false);
      setToken("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Settlement failed. Try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger className="rounded-lg border-2 border-turf px-4 py-2 text-sm font-semibold text-turf transition-colors hover:bg-turf hover:text-page focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf">
        Mark settled through GW {throughGw}
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={handleSettle}>
          <DialogTitle>Mark pot as settled?</DialogTitle>
          <DialogDescription>
            This settles the pot through GW {throughGw}. Balances restart from GW {throughGw + 1}.
          </DialogDescription>
          <label htmlFor="settle-token" className="mt-4 block text-sm font-medium">
            Settlement token
          </label>
          <input
            id="settle-token"
            type="password"
            autoComplete="current-password"
            required
            value={token}
            onChange={(event) => setToken(event.target.value)}
            disabled={loading}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "settle-error" : undefined}
            className="mt-1 w-full rounded-md border border-line bg-transparent px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-turf"
          />
          {error && (
            <p id="settle-error" role="alert" className="mt-2 text-sm text-loss">
              {error}
            </p>
          )}
          <div className="mt-6 flex justify-end gap-2">
            <DialogClose render={<Button type="button" variant="outline" disabled={loading} />}>
              Cancel
            </DialogClose>
            <Button type="submit" variant="default" disabled={loading || !token}>
              {loading ? "Settling…" : "Mark settled"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

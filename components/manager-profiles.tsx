"use client";

import { createContext, useContext, useMemo, useState } from "react";
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { ManagerCard } from "@/components/manager-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { formatChip, formatPersonName } from "@/lib/format";
import { fplEventUrl } from "@/lib/fpl";
import { cn } from "@/lib/utils";
import type { PotProfile, RivalRecord } from "@/lib/pot-profiles";

interface ProfilesContextValue {
  ids: Set<number>;
  openProfile: (entryId: number) => void;
}

const ProfilesContext = createContext<ProfilesContextValue | null>(null);

/** Holds the one profile pop-up that every manager name on the page opens. */
export function ManagerProfiles({ profiles, children }: { profiles: PotProfile[]; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  // Kept after closing so the card stays visible through the exit animation.
  const [entryId, setEntryId] = useState<number | null>(null);

  const context = useMemo(
    () => ({
      ids: new Set(profiles.map((p) => p.entry_id)),
      openProfile: (id: number) => {
        setEntryId(id);
        setOpen(true);
      },
    }),
    [profiles]
  );

  const index = profiles.findIndex((p) => p.entry_id === entryId);
  const profile = profiles[index];
  const step = (by: number) =>
    setEntryId(profiles[(index + by + profiles.length) % profiles.length].entry_id);

  return (
    <ProfilesContext value={context}>
      {children}
      <Dialog open={open && profile !== undefined} onOpenChange={setOpen}>
        {profile && (
          <DialogContent
            className="max-h-[calc(100dvh-2rem)] max-w-sm overflow-y-auto p-5 sm:max-w-3xl sm:p-6"
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft") step(-1);
              if (event.key === "ArrowRight") step(1);
            }}
          >
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="icon-lg" aria-label="Previous manager" onClick={() => step(-1)}>
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon-lg" aria-label="Next manager" onClick={() => step(1)}>
                  <ChevronRight />
                </Button>
                <span className="ml-1 font-mono text-xs tabular-nums text-ink-muted">
                  {index + 1} of {profiles.length}
                </span>
              </div>
              <DialogClose render={<Button variant="ghost" size="icon-lg" aria-label="Close" />}>
                <X />
              </DialogClose>
            </div>
            <DialogTitle className="sr-only">{formatPersonName(profile.player_name)}</DialogTitle>

            <div className="grid items-center gap-6 sm:grid-cols-[18rem_minmax(0,1fr)] sm:gap-8">
              <ManagerCard
                key={profile.entry_id}
                profile={profile}
                className="mx-auto motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in motion-safe:zoom-in-90"
              />
              <ProfileDetails profile={profile} />
            </div>

            <DialogDescription className="mt-5 border-t border-line pt-3 text-xs">
              The rating reflects how often a manager outscores each rival and wins the pot. 75 is average.
              Finalized gameweeks only.
            </DialogDescription>
          </DialogContent>
        )}
      </Dialog>
    </ProfilesContext>
  );
}

/** A manager's name. Opens their card, or FPL while they have no profile yet. */
export function ManagerName({
  entryId,
  name,
  fallbackHref,
  className,
}: {
  entryId: number;
  name: string;
  fallbackHref: string;
  className?: string;
}) {
  const profiles = useContext(ProfilesContext);
  if (!profiles?.ids.has(entryId)) {
    return (
      <a href={fallbackHref} target="_blank" rel="noreferrer" className={cn("hover:underline", className)}>
        {formatPersonName(name)}
      </a>
    );
  }
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => profiles.openProfile(entryId)}
      className={cn(
        "rounded-sm text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf",
        className
      )}
    >
      {formatPersonName(name)}
    </button>
  );
}

/**
 * A table row that opens the manager's card from anywhere in it. This is a
 * mouse and touch shortcut; keyboards and screen readers use ManagerName.
 */
export function ManagerRow({ entryId, className, ...props }: React.ComponentProps<"tr"> & { entryId: number }) {
  const profiles = useContext(ProfilesContext);
  if (!profiles?.ids.has(entryId)) return <tr className={className} {...props} />;

  const handleClick = (event: React.MouseEvent<HTMLTableRowElement>) => {
    const target = event.target as Element;
    // Links and buttons keep their own action, and clicks inside a chip pop-up
    // bubble here through React even though it is rendered outside the row.
    if (!event.currentTarget.contains(target) || target.closest("a, button")) return;
    // Selecting text in the row should not open the card.
    if (window.getSelection()?.type === "Range") return;
    profiles.openProfile(entryId);
  };

  return <tr className={cn("cursor-pointer", className)} onClick={handleClick} {...props} />;
}

function ProfileDetails({ profile }: { profile: PotProfile }) {
  const { entry_id: entryId, best, worst } = profile;
  return (
    <div className="min-w-0 space-y-5">
      <div className="flex items-center justify-between gap-3">
        <p className="min-w-0 truncate font-semibold">{profile.entry_name}</p>
        <a
          href={fplEventUrl(entryId, profile.latest_gw)}
          target="_blank"
          rel="noreferrer"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          View on FPL
          <ArrowUpRight aria-hidden="true" />
        </a>
      </div>

      <dl className="grid grid-cols-2 gap-4 text-sm">
        <Detail label="Best week">
          <GwLink entryId={entryId} gw={best.gw} />, {best.points} pts
        </Detail>
        <Detail label="Worst week">
          <GwLink entryId={entryId} gw={worst.gw} />, {worst.points} pts
        </Detail>
        <Detail label="Pots won">
          {profile.won_gws.length === 0 ? "None yet" : <GwList entryId={entryId} gws={profile.won_gws} />}
        </Detail>
        <Detail label="Chips used">
          {profile.chips.length === 0 ? (
            "None yet"
          ) : (
            <ul>
              {profile.chips.map(({ gw, chip }) => (
                <li key={gw}>
                  {formatChip(chip).name}, <GwLink entryId={entryId} gw={gw} />
                </li>
              ))}
            </ul>
          )}
        </Detail>
      </dl>

      <section aria-labelledby="h2h-heading">
        <h3 id="h2h-heading" className="mb-2 text-xs text-ink-muted">
          Head-to-head: weeks won–lost (tied)
        </h3>
        <ul className="space-y-1.5">
          {profile.rivals.map((rival) => (
            <RivalRow key={rival.entry_id} rival={rival} />
          ))}
        </ul>
      </section>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}

function GwLink({ entryId, gw }: { entryId: number; gw: number }) {
  return (
    <a
      href={fplEventUrl(entryId, gw)}
      target="_blank"
      rel="noreferrer"
      className="whitespace-nowrap text-turf hover:underline"
    >
      GW {gw}
    </a>
  );
}

function GwList({ entryId, gws }: { entryId: number; gws: number[] }) {
  return (
    <ul className="flex flex-wrap gap-x-2">
      {gws.map((gw) => (
        <li key={gw}>
          <GwLink entryId={entryId} gw={gw} />
        </li>
      ))}
    </ul>
  );
}

function RivalRow({ rival }: { rival: RivalRecord }) {
  const meetings = rival.won + rival.tied + rival.lost;
  const share = (count: number) => `${meetings > 0 ? (count / meetings) * 100 : 0}%`;
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-3 text-sm">
      <span className="truncate">{formatPersonName(rival.player_name)}</span>
      <span aria-hidden="true" className="flex h-1.5 gap-0.5 overflow-hidden rounded-full">
        <span className="bg-turf" style={{ width: share(rival.won) }} />
        <span className="bg-ink-faint" style={{ width: share(rival.tied) }} />
        <span className="bg-loss" style={{ width: share(rival.lost) }} />
      </span>
      <span className="w-16 text-right font-mono text-xs tabular-nums">
        <span aria-hidden="true">
          {rival.won}–{rival.lost}
          {rival.tied > 0 && <span className="text-ink-muted"> ({rival.tied})</span>}
        </span>
        <span className="sr-only">
          {rival.won} won, {rival.lost} lost, {rival.tied} tied
        </span>
      </span>
    </li>
  );
}

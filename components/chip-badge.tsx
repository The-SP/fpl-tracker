"use client";

import { Popover } from "@base-ui/react/popover";
import { formatChip } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * The chip a manager played that gameweek, as the usual FPL abbreviation.
 * Hovering or tapping shows the full name; a popover rather than a tooltip,
 * since tooltips never open on touch screens.
 */
export function ChipBadge({ chip, className }: { chip: string | null | undefined; className?: string }) {
  if (!chip) return null;
  const { short, name } = formatChip(chip);
  return (
    <Popover.Root>
      <Popover.Trigger
        openOnHover
        delay={100}
        aria-label={`${name} played`}
        className={cn(
          "inline-block rounded-sm border border-turf/50 px-1 align-middle font-sans text-[10px] leading-4 font-semibold tracking-wide text-turf hover:bg-rail focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-turf",
          className
        )}
      >
        {short}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner side="top" sideOffset={6} className="z-50">
          <Popover.Popup
            initialFocus={false}
            className="rounded-md border border-line bg-page px-2.5 py-1.5 text-xs font-semibold text-ink shadow-md outline-none"
          >
            {name}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}

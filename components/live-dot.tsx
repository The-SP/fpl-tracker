import { cn } from "@/lib/utils";

/** Live gameweek marker: a dot plus a "Live" label so it never relies on colour alone. */
export function LiveDot({ className, label = "Live" }: { className?: string; label?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-xs font-semibold text-live", className)}>
      <span
        aria-hidden="true"
        className="inline-block size-2 rounded-full bg-live ring-3 ring-live/20 motion-safe:animate-pulse"
      />
      {label}
    </span>
  );
}

import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";

/** A team name that opens on the FPL site, marked with an arrow so it reads as a link. */
export function FplTeamLink({ href, name, className }: { href: string; name: string; className?: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      title="View team on FPL"
      className={cn("hover:text-ink hover:underline", className)}
    >
      {name}
      <ArrowUpRight aria-hidden="true" className="ml-0.5 inline size-3 align-[-0.1em]" />
      <span className="sr-only"> on FPL</span>
    </a>
  );
}

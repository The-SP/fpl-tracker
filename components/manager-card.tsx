import { useId } from "react";
import { CLUB_CRESTS, POT_FAVOURITE_CLUBS } from "@/config/pot";
import { formatOrdinal, formatPersonName } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PotProfile, ProfileTier } from "@/lib/pot-profiles";

const CARD_PATH =
  "M150 4C176 19 214 22 245 13L292 34V328C292 360 268 371 234 379C194 389 170 398 150 416C130 398 106 389 66 379C32 371 8 360 8 328V34L55 13C86 22 124 19 150 4Z";
const RAY_COUNT = 24;

const FOIL_CLASS: Record<ProfileTier, string> = {
  gold: "foil-gold",
  silver: "foil-silver",
  bronze: "foil-bronze",
};

/** A collectible, football-game style card. Its foil colour follows the rating. */
export function ManagerCard({ profile, className }: { profile: PotProfile; className?: string }) {
  const id = useId();
  const clubKey = POT_FAVOURITE_CLUBS[profile.entry_id];
  const club = clubKey ? CLUB_CRESTS[clubKey] : undefined;
  const name = formatPersonName(profile.player_name);

  return (
    <div
      className={cn(
        "relative aspect-[300/420] w-72 font-display text-(--foil-ink) drop-shadow-xl",
        FOIL_CLASS[profile.tier],
        className
      )}
    >
      <svg viewBox="0 0 300 420" aria-hidden="true" className="absolute inset-0 size-full">
        <defs>
          <linearGradient id={`${id}-foil`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="var(--foil-light)" />
            <stop offset="0.45" stopColor="var(--foil-mid)" />
            <stop offset="0.6" stopColor="var(--foil-light)" />
            <stop offset="1" stopColor="var(--foil-mid)" />
          </linearGradient>
          <radialGradient id={`${id}-glow`} cx="0.5" cy="0.36" r="0.5">
            <stop offset="0" stopColor="var(--foil-light)" />
            <stop offset="1" stopColor="var(--foil-light)" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`${id}-shine`}>
            <stop offset="0" stopColor="white" stopOpacity="0" />
            <stop offset="0.5" stopColor="white" stopOpacity="0.55" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-shape`}>
            <path d={CARD_PATH} />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-shape)`}>
          <rect width="300" height="420" fill={`url(#${id}-foil)`} />
          <g className="fill-(--foil-deep)" opacity="0.16">
            {Array.from({ length: RAY_COUNT }, (_, i) => (
              <path key={i} d="M150 150L132 -330H168Z" transform={`rotate(${(i * 360) / RAY_COUNT} 150 150)`} />
            ))}
          </g>
          <rect width="300" height="420" fill={`url(#${id}-glow)`} />
          <rect
            x="-140"
            y="-40"
            width="110"
            height="500"
            fill={`url(#${id}-shine)`}
            className="card-shine"
          />
        </g>
        <path d={CARD_PATH} fill="none" stroke="var(--foil-deep)" strokeWidth="4" />
        <path
          d={CARD_PATH}
          fill="none"
          stroke="var(--foil-light)"
          strokeWidth="1.5"
          transform="translate(9 12.6) scale(0.94)"
        />
      </svg>

      <div className="absolute inset-0 flex flex-col px-[12%] pt-[14%] pb-[15%]">
        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          <div className="absolute top-0 left-0 flex flex-col items-center">
            <span className="text-6xl leading-[0.85] font-black">
              <span className="sr-only">Rating </span>
              {profile.rating}
            </span>
            <span className="mt-1.5 text-xl leading-none font-bold uppercase">
              {formatOrdinal(profile.rank)}
              <span className="sr-only"> on total points</span>
            </span>
          </div>
          {club ? (
            // eslint-disable-next-line @next/next/no-img-element -- remote crest, no optimisation needed
            <img
              src={club.crestUrl}
              alt={club.name}
              width={128}
              height={128}
              className="mt-6 ml-14 size-32 object-contain drop-shadow-lg"
            />
          ) : (
            <span aria-hidden="true" className="mt-6 ml-14 text-8xl font-black opacity-80">
              {name.charAt(0)}
            </span>
          )}
        </div>

        <p className="mt-2 text-center text-3xl leading-none font-black tracking-tight text-balance uppercase">
          {name}
        </p>
        <div aria-hidden="true" className="mx-auto mt-2 h-px w-4/5 bg-(--foil-ink)/35" />

        <dl className="mt-2.5 grid grid-flow-col grid-cols-2 grid-rows-3 gap-y-1">
          <CardStat label="Avg" title="Average points" value={profile.average} />
          <CardStat label="Win" title="Pots won" value={profile.won_gws.length} />
          <CardStat label="Top 3" title="Top-three finishes" value={profile.podiums} />
          <CardStat label="High" title="Best week" value={profile.best.points} />
          <CardStat label="Low" title="Worst week" value={profile.worst.points} />
          <CardStat label="H2H" title="Head-to-head win rate" value={`${profile.beat_rate}%`} />
        </dl>
      </div>
    </div>
  );
}

function CardStat({ label, title, value }: { label: string; title: string; value: number | string }) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-2 pl-3 leading-none">
      <dt className="text-base font-bold uppercase opacity-80">
        <span aria-hidden="true">{label}</span>
        <span className="sr-only">{title}</span>
      </dt>
      <dd className="min-w-9 text-right text-2xl leading-none font-black">{value}</dd>
    </div>
  );
}

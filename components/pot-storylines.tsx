import type { PotStoryline } from "@/lib/pot-storylines";

const EMOJIS: Record<PotStoryline["key"], string> = {
  "hot-streak": "🔥",
  drought: "🌵",
  closest: "🤏",
  highest: "🚀",
};

export function PotStorylines({ storylines }: { storylines: PotStoryline[] }) {
  if (storylines.length === 0) return null;

  return (
    <section aria-labelledby="storylines-heading">
      <h2 id="storylines-heading" className="mb-3 text-sm font-semibold">
        Season storylines
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {storylines.map(({ key, label, headline, detail }) => (
          <li key={key} className="flex items-center gap-4 rounded-lg border border-line px-4 py-3">
            <span aria-hidden="true" className="shrink-0 text-3xl leading-none">
              {EMOJIS[key]}
            </span>
            <div className="min-w-0">
              <p className="text-xs text-ink-muted">{label}</p>
              <p className="mt-0.5 font-semibold">{headline}</p>
              <p className="text-sm text-ink-muted">{detail}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

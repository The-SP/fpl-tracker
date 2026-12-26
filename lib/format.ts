// Shared display formatters. Dates are pinned to one locale and time zone so
// server-rendered output does not depend on where the server runs.

const DATE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kathmandu",
})

export function formatDate(value: string | Date): string {
  return DATE_FORMAT.format(typeof value === "string" ? new Date(value) : value)
}

export function formatRs(amount: number): string {
  return Math.abs(amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })
}

export function formatSignedRs(amount: number): string {
  const formatted = formatRs(amount)
  if (amount > 0) return `+${formatted}`
  if (amount < 0) return `-${formatted}`
  return formatted
}

// Uppercases the first letter of each word, leaving the rest untouched so
// names like "McDonald" keep their inner capitals.
export function formatPersonName(name: string): string {
  return name.replace(/(^|[\s-])(\p{Ll})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
}

const DEADLINE_FORMAT = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
  timeZone: "Asia/Kathmandu",
})

/** Date and time in Nepal time, e.g. "Sat, 27 Dec, 4:45 pm NPT". */
export function formatDeadline(value: string): string {
  return `${DEADLINE_FORMAT.format(new Date(value))} NPT`
}

/** Time left, dropping to seconds only in the final hour. */
export function formatCountdown(seconds: number): string {
  const days = Math.floor(seconds / 86400)
  const hours = Math.floor((seconds % 86400) / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  if (days > 0) return `${days}d ${hours}h ${minutes}m`
  if (hours > 0) return `${hours}h ${minutes}m`
  return `${minutes}m ${seconds % 60}s`
}

// Chip names as FPL's API spells them.
const CHIPS: Record<string, { short: string; name: string }> = {
  wildcard: { short: "WC", name: "Wildcard" },
  freehit: { short: "FH", name: "Free Hit" },
  bboost: { short: "BB", name: "Bench Boost" },
  "3xc": { short: "TC", name: "Triple Captain" },
  manager: { short: "AM", name: "Assistant Manager" },
}

export function formatChip(chip: string): { short: string; name: string } {
  return CHIPS[chip] ?? { short: chip.toUpperCase(), name: chip }
}

export function formatOrdinal(n: number): string {
  const mod100 = n % 100
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`
  return `${n}${["th", "st", "nd", "rd"][n % 10] ?? "th"}`
}

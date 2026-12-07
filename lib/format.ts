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

import type { DateRange } from "@/types/brief"

export const count = new Intl.NumberFormat("en-US")
export const dollars = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
})
const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
})
const editionDate = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})
export const dayLabel = (value: string) => shortDate.format(new Date(value))
function formatRange(format: Intl.DateTimeFormat, range: DateRange) {
  // ICU versions use different spacing around the range separator during SSR.
  return format.formatRange(new Date(range.from), new Date(range.to)).replace(/\s+/gu, " ")
}
export const editionLabel = (range: DateRange) => formatRange(editionDate, range)
export const periodLabel = (range: DateRange) => formatRange(shortDate, range)
export const serviceLabel = (value: string) =>
  value
    .split("-")
    .map((word) =>
      word === "api" ? "API" : word[0].toUpperCase() + word.slice(1)
    )
    .join(" ")

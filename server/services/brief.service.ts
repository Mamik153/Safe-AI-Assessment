import { readingSortFields } from "../../src/features/live-telemetry/query"
import sample from "../../data/service-usage.json"
import type {
  BriefRecord,
  BriefRecords,
  BriefSummary,
  DateRange,
  ServiceTrend,
} from "../../src/types/brief"

const seen = new Set<string>()
const records: BriefRecord[] = []
for (const [id, row] of sample.entries()) {
  const key = JSON.stringify(row)
  if (seen.has(key)) continue
  seen.add(key)
  records.push({ ...row, id, service: row.service.trim().toLowerCase() })
}

const services = [...new Set(records.map((r) => r.service))].sort()
const regions = [...new Set(records.map((r) => r.region))].sort()
const dates = records.map((r) => r.date).sort()
const bounds = { from: dates[0], to: dates[dates.length - 1] }
const dayMs = 86_400_000

function shift(date: string, days: number) {
  return new Date(Date.parse(date) + days * dayMs).toISOString().slice(0, 10)
}

export class BriefQueryError extends Error {}

function calendarDate(value: string) {
  const timestamp = Date.parse(value)
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(timestamp) ||
    new Date(timestamp).toISOString().slice(0, 10) !== value
  ) {
    throw new BriefQueryError("Use a valid date in YYYY-MM-DD format.")
  }
  return value
}

function positiveInteger(value: string, label: string, max: number) {
  const n = Number(value)
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < 1 || n > max) {
    throw new BriefQueryError(
      `Enter a valid positive ${label} (maximum ${max}).`
    )
  }
  return n
}

export function parseBriefQuery(params: URLSearchParams) {
  const windowDays = params.has("window")
    ? positiveInteger(params.get("window")!, "window", 30)
    : 7
  const from = calendarDate(
    params.get("from") ??
      (params.has("to") ? bounds.from : shift(bounds.to, 1 - windowDays))
  )
  const to = calendarDate(params.get("to") ?? bounds.to)
  if (from > to || from < bounds.from || to > bounds.to) {
    throw new BriefQueryError(
      `Choose a date range within ${bounds.from} and ${bounds.to}, with the start first.`
    )
  }
  const service = params.get("service")?.trim().toLowerCase() ?? ""
  const region = params.get("region")?.trim().toLowerCase() ?? ""
  if (service && !services.includes(service))
    throw new BriefQueryError("Unknown service.")
  if (region && !regions.includes(region))
    throw new BriefQueryError("Unknown region.")
  const cost = params.get("cost")
  if (cost !== null && cost !== "nonnegative")
    throw new BriefQueryError("Unknown cost filter.")
  const sort = params.get("sort") ?? "desc"
  if (sort !== "asc" && sort !== "desc")
    throw new BriefQueryError("Sort must be asc or desc.")
  return {
    from,
    to,
    service,
    region,
    nonnegativeCostOnly: cost === "nonnegative",
    sort,
    q: (params.get("q") ?? "").trim().toLowerCase(),
    page: positiveInteger(
      params.get("page") ?? "1",
      "page",
      Number.MAX_SAFE_INTEGER
    ),
    pageSize: positiveInteger(params.get("pageSize") ?? "20", "page size", 100),
  }
}

type Query = ReturnType<typeof parseBriefQuery>

function matchingRows(query: Query) {
  return records.filter(
    (r) =>
      (!query.service || query.service === r.service) &&
      (!query.region || query.region === r.region) &&
      (r.service.includes(query.q) || r.region.includes(query.q))
  )
}

function inRange(rows: BriefRecord[], range: DateRange) {
  return rows.filter((r) => r.date >= range.from && r.date <= range.to)
}

function metrics(rows: BriefRecord[]) {
  let requests = 0,
    errors = 0,
    cents = 0
  for (const row of rows) {
    requests += row.requests
    errors += row.errors
    if (row.cost_usd >= 0) cents += Math.round(row.cost_usd * 100)
  }
  return {
    requests,
    errorRate: requests ? (errors * 100) / requests : null,
    netCost: cents / 100,
  }
}

function insight(
  current: BriefRecord[],
  prior: BriefRecord[],
  days: number
): BriefSummary["insight"] {
  if (!current.length) return { kind: "empty" }
  let winner: { service: string; before: number; after: number } | undefined
  let comparable = 0
  const selected = [...new Set(current.map((r) => r.service))].sort()
  for (const service of selected) {
    const now = current.filter((r) => r.service === service)
    const then = prior.filter((r) => r.service === service)
    if (
      [now, then].some((rows) => new Set(rows.map((r) => r.date)).size !== days)
    )
      continue
    const after = metrics(now).errorRate
    const before = metrics(then).errorRate
    if (after === null || before === null) continue
    comparable++
    if (
      after > before &&
      (!winner || after - before > winner.after - winner.before)
    ) {
      winner = { service, before, after }
    }
  }
  if (!winner)
    return { kind: comparable === selected.length ? "steady" : "insufficient" }
  const history = [...prior, ...current].filter(
    (r) => r.service === winner.service
  )
  const daily = [...new Set(history.map((r) => r.date))]
    .sort()
    .flatMap((date) => {
      const rate = metrics(history.filter((r) => r.date === date)).errorRate
      return rate === null ? [] : [{ date, rate }]
    })
  return { kind: "rise", ...winner, daily }
}

export function getServiceCatalog() {
  return services.map((id) => ({
    id,
    regions: [
      ...new Set(records.filter((r) => r.service === id).map((r) => r.region)),
    ].sort(),
  }))
}

export function latestReadings(params: URLSearchParams) {
  const orderBy = params.get("orderBy") ?? "service"
  if (!Object.hasOwn(readingSortFields, orderBy))
    throw new BriefQueryError("Unknown readings sort field.")
  const scoped = new URLSearchParams(params)
  scoped.set("from", bounds.to)
  scoped.set("to", bounds.to)
  scoped.set("q", (params.get("q") ?? "").trim().replace(/\s+/g, "-"))
  scoped.set("sort", params.get("sort") ?? "asc")
  const day = records.filter((r) => r.date === bounds.to)
  const highest = (key: "requests" | "errors") =>
    day.reduce<BriefRecord | null>(
      (best, row) => (!best || row[key] > best[key] ? row : best),
      null
    )
  return {
    ...getBriefRecords(
      parseBriefQuery(scoped),
      orderBy as keyof typeof readingSortFields
    ),
    date: bounds.to,
    regions: [...new Set(day.map((r) => r.region))].sort(),
    services: [...new Set(day.map((r) => r.service))].sort(),
    summary: {
      readings: day.length,
      requests: metrics(day).requests,
      busiest: highest("requests"),
      mostErrors: highest("errors"),
    },
  }
}

function dailyMetrics(rows: BriefRecord[], range: DateRange) {
  return [...new Set(dates)]
    .filter((date) => date >= range.from && date <= range.to)
    .map((date) => {
      const day = rows.filter((r) => r.date === date)
      return day.length ? { date, ...metrics(day) } : { date }
    })
}

function monthEarlier(day: string) {
  const date = new Date(day)
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 0))
  last.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()))
  return last.toISOString().slice(0, 10)
}

// Compare the same reporting services and regions on every day in both windows.
export function comparableMetrics(
  current: BriefRecord[],
  prior: BriefRecord[],
  days: number
) {
  const pairs = new Set(current.map((r) => r.service + "/" + r.region))
  const coverage = (rows: BriefRecord[]) =>
    new Set(rows.map((r) => r.service + "/" + r.region + "/" + r.date)).size
  if (
    !pairs.size ||
    prior.some((r) => !pairs.has(r.service + "/" + r.region)) ||
    [current, prior].some((rows) => coverage(rows) !== pairs.size * days)
  )
    return null
  return metrics(prior)
}

export function getServiceTrend(query: Query): ServiceTrend {
  const range = { from: query.from, to: query.to }
  const rows = inRange(matchingRows(query), range)
  return {
    range,
    daily: dailyMetrics(rows, range),
    metrics: rows.length ? metrics(rows) : null,
    regions: [...new Set(rows.map((r) => r.region))].sort(),
  }
}

export function getBriefSummary(query: Query): BriefSummary {
  const range = { from: query.from, to: query.to }
  const days = (Date.parse(range.to) - Date.parse(range.from)) / dayMs + 1
  const previous = { from: shift(range.from, -days), to: shift(range.from, -1) }
  const matching = matchingRows(query)
  const current = inRange(matching, range)
  const prior = inRange(matching, previous)
  const lastMonth = {
    from: monthEarlier(range.from),
    to: monthEarlier(range.to),
  }
  const monthDays =
    (Date.parse(lastMonth.to) - Date.parse(lastMonth.from)) / dayMs + 1
  const focusService = query.service || "search"
  const focusRows = current.filter((r) => r.service === focusService)
  const priorFocus = prior.filter((r) => r.service === focusService)
  const complete = (rows: BriefRecord[]) =>
    new Set(rows.map((r) => r.date)).size === days
  const breakdown = services.flatMap((service) => {
    const rows = current.filter((r) => r.service === service)
    return rows.length
      ? [
          {
            service,
            regions: [...new Set(rows.map((r) => r.region))].sort(),
            ...metrics(rows),
          },
        ]
      : []
  })
  return {
    bounds,
    range,
    previous,
    previousMetrics: prior.length ? metrics(prior) : null,
    previousCoverageComplete: comparableMetrics(current, prior, days) !== null,
    lastMonth: {
      range: lastMonth,
      metrics:
        monthDays === days
          ? comparableMetrics(current, inRange(matching, lastMonth), days)
          : null,
    },
    services,
    regions,
    metrics: metrics(current),
    daily: dailyMetrics(current, range),
    breakdown,
    focus: {
      service: focusService,
      rate: metrics(focusRows).errorRate,
      previousRate:
        complete(focusRows) && complete(priorFocus)
          ? metrics(priorFocus).errorRate
          : null,
      daily: dailyMetrics(focusRows, range),
    },
    insight: insight(current, prior, days),
  }
}

export function getBriefRecords(
  query: Query,
  orderBy: "date" | keyof typeof readingSortFields = "date"
): BriefRecords {
  const matching = inRange(matchingRows(query), query)
  const rows = query.nonnegativeCostOnly
    ? matching.filter((row) => row.cost_usd >= 0)
    : matching
  rows.sort((a, b) => {
    const order =
      orderBy === "date" || orderBy === "service"
        ? a[orderBy].localeCompare(b[orderBy])
        : a[orderBy] - b[orderBy]
    return (
      (query.sort === "asc" ? order : -order) ||
      a.service.localeCompare(b.service) ||
      a.region.localeCompare(b.region) ||
      a.id - b.id
    )
  })
  const totalPages = Math.ceil(rows.length / query.pageSize)
  const page = Math.min(query.page, totalPages || 1)
  const start = (page - 1) * query.pageSize
  return {
    range: { from: query.from, to: query.to },
    records: rows.slice(start, start + query.pageSize),
    page,
    pageSize: query.pageSize,
    totalRecords: rows.length,
    totalPages,
  }
}

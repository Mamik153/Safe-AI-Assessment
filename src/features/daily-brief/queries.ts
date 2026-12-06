export const recordKeys = [
  "from",
  "to",
  "window",
  "service",
  "region",
  "cost",
  "q",
  "sort",
  "page",
  "pageSize",
]

export function recordsQuery(params: URLSearchParams) {
  const query = new URLSearchParams()
  for (const key of recordKeys) {
    const value = params.get(key)
    if (value !== null) query.set(key, value)
  }
  return query.toString()
}

export function trendQuery(params: URLSearchParams) {
  const query = new URLSearchParams({
    service: params.get("chartService")?.trim().toLowerCase() || "search",
    window: params.get("chartDays") ?? "7",
  })
  const region = params.get("chartRegion")?.trim().toLowerCase()
  if (region) query.set("region", region)
  return query
}

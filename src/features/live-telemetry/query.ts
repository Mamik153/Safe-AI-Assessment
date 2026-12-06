// Four cards fit one desktop row. The API also accepts larger pages.
export function liveQuery(search: string) {
  const params = new URLSearchParams(search)
  if (!params.has("pageSize")) params.set("pageSize", "4")
  return params
}

export const readingSortFields = {
  service: "Service name",
  requests: "Requests",
  errors: "Errors",
  cost_usd: "Net cost",
} as const

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { createApiApp } from "../server/app"
import type { BriefSummary, BriefRecords } from "../src/types/brief"

const api = createApiApp()
async function get<T>(path: string): Promise<T> {
  const response = await api.request("/brief" + path)
  assert.equal(response.status, 200)
  return ((await response.json()) as { data: T }).data
}
const rows = (query: string) => get<BriefRecords>("/records?" + query)
const summary = (query = "") => get<BriefSummary>("?" + query)
const full = "from=2026-10-01&to=2026-10-30"

describe("Public service daily brief", () => {
  it("reports the sample edition, weighted totals and greatest rise", async () => {
    const data = await summary()
    assert.deepEqual(data.range, { from: "2026-10-24", to: "2026-10-30" })
    assert.deepEqual(data.previous, { from: "2026-10-17", to: "2026-10-23" })
    assert.equal(data.services.length, 8)
    assert.equal(data.regions.length, 4)
    assert.equal(data.metrics.requests, 10454127)
    assert.equal(data.metrics.errorRate?.toFixed(2), "0.60")
    assert.equal(data.metrics.netCost, 3974.71)
    assert.equal(data.insight.kind, "rise")
    if (data.insight.kind !== "rise") return
    assert.equal(data.insight.service, "search")
    assert.equal(data.insight.before.toFixed(2), "0.84")
    assert.equal(data.insight.after.toFixed(2), "2.70")
    assert.equal(data.insight.daily.length, 14)
    assert.deepEqual(await summary("sort=asc&page=2"), data)
  })
  it("preserves distinct payments readings and missing latency", async () => {
    const collision = await rows(
      "service=Payments-API&from=2026-10-19&to=2026-10-19"
    )
    assert.equal(collision.totalRecords, 2)
    assert.equal(new Set(collision.records.map((r) => r.requests)).size, 2)
    assert.equal(
      (await rows("service=payments-api&from=2026-10-12&to=2026-10-12"))
        .totalRecords,
      1
    )
    assert.equal(
      (await rows("service=auth-api&from=2026-10-15&to=2026-10-15")).records[0]
        .p95_ms,
      null
    )
  })
  it("excludes negative amounts from spend while retaining traffic and filterable raw readings", async () => {
    const query = "service=search&from=2026-10-09&to=2026-10-09"
    const { metrics, daily, breakdown } = await summary(query)
    assert.equal(metrics.netCost, 0)
    assert.equal(daily[0].netCost, 0)
    assert.equal(breakdown[0].netCost, 0)
    assert.equal(metrics.requests, 273809)
    assert.equal(metrics.errorRate, (1695 * 100) / 273809)
    assert.equal((await rows(query)).records[0].cost_usd, -130.28)
    assert.equal((await rows(query + "&cost=nonnegative")).totalRecords, 0)
    const filtered = await rows(full + "&cost=nonnegative&pageSize=1&page=239")
    assert.equal(filtered.totalRecords, 239)
    assert.equal(filtered.page, 239)
    assert.equal(filtered.records.length, 1)
  })
  it("sorts and pages the full dataset without gaps or repeats", async () => {
    for (const sort of ["asc", "desc"]) {
      const query = full + "&sort=" + sort + "&pageSize=100"
      const pages = await Promise.all(
        [1, 2, 3].map((n) => rows(query + "&page=" + n))
      )
      assert.deepEqual(
        pages.map((p) => p.records.length),
        [100, 100, 40]
      )
      assert.ok(
        pages.every((p) => p.totalPages === 3 && p.totalRecords === 240)
      )
      const all = pages.flatMap((p) => p.records)
      assert.equal(new Set(all.map((r) => r.id)).size, 240)
      const dates = all.map((r) => r.date)
      assert.deepEqual(
        dates,
        sort === "asc" ? [...dates].sort() : [...dates].sort().reverse()
      )
    }
    assert.equal((await rows("page=99")).page, 3)
  })
  it("combines filters for rows and summaries, including both boundary dates", async () => {
    const query =
      "service=SEARCH&region=ap-southeast-1&q=SOUTH&from=2026-10-27&to=2026-10-28"
    const page = await rows(query)
    assert.deepEqual(
      page.records.map((r) => r.date),
      ["2026-10-28", "2026-10-27"]
    )
    assert.equal(
      (await summary(query)).metrics.requests,
      page.records.reduce((n, r) => n + r.requests, 0)
    )
    assert.equal((await rows("q=SeAr")).totalRecords, 7)
  })
  it("distinguishes empty, steady and insufficient comparisons", async () => {
    const empty = await summary("region=eu-west-1&service=search")
    assert.equal(empty.insight.kind, "empty")
    assert.deepEqual(empty.metrics, {
      requests: 0,
      errorRate: null,
      netCost: 0,
    })
    assert.equal((await rows("q=unmatched")).totalPages, 0)
    assert.equal((await summary(full)).insight.kind, "insufficient")
    assert.equal((await summary("service=reports")).insight.kind, "steady")
  })
  it("rejects invalid parameters with a useful 400 response", async () => {
    for (const query of [
      "page=0",
      "pageSize=101",
      "page=1.2",
      "sort=bad",
      "cost=unknown",
      "service=unknown",
      "region=unknown",
      "from=2026-02-31",
      "from=2026-10-30&to=2026-10-20",
      "to=2027-01-01",
    ]) {
      for (const path of ["/brief?", "/brief/records?"]) {
        const response = await api.request(path + query)
        assert.equal(response.status, 400)
        assert.equal(
          ((await response.json()) as { error: { code: string } }).error.code,
          "INVALID_QUERY"
        )
      }
    }
  })
})

it("derives chart values and regional service lists from the source rows", async () => {
  const { default: raw } = await import("../data/service-usage.json")
  const source = [...new Map(raw.map((r) => [JSON.stringify(r), r])).values()]
  const regions = [...new Set(source.map((r) => r.region))]
  for (const region of regions) {
    for (const days of [7, 14, 30]) {
      const first = "2026-10-" + String(31 - days).padStart(2, "0")
      const result = await summary("region=" + region + "&from=" + first)
      const subset = source.filter(
        (r) => r.region === region && r.date >= first
      )
      const searches = subset.filter(
        (r) => r.service.toLowerCase() === "search"
      )
      const requests = searches.reduce((n, r) => n + r.requests, 0)
      const errors = searches.reduce((n, r) => n + r.errors, 0)
      assert.equal(
        result.focus.rate,
        requests ? (100 * errors) / requests : null
      )
      assert.equal(result.focus.daily.length, days)
      assert.equal(result.daily.length, days)
      assert.deepEqual(
        result.breakdown.map((b) => b.service).sort(),
        [...new Set(subset.map((r) => r.service.toLowerCase()))].sort()
      )
      for (const b of result.breakdown) {
        const matches = subset.filter(
          (r) => r.service.toLowerCase() === b.service
        )
        assert.deepEqual(b.regions, [region])
        assert.equal(
          b.requests,
          matches.reduce((n, r) => n + r.requests, 0)
        )
        assert.equal(
          b.netCost,
          matches
            .filter((r) => r.cost_usd >= 0)
            .reduce((n, r) => n + Math.round(r.cost_usd * 100), 0) / 100
        )
      }
      for (const d of result.focus.daily) {
        const day = searches.filter((r) => r.date === d.date)
        const req = day.reduce((n, r) => n + r.requests, 0)
        assert.equal(
          d.errorRate,
          req ? (100 * day.reduce((n, r) => n + r.errors, 0)) / req : undefined
        )
      }
    }
  }
})

it("isolates the edition, chart, and records on shared URLs and invalid input", async () => {
  const { loadInitialDataForRoute } =
    await import("../server/rendering/page-data-loader")
  function load(query: string) {
    return loadInitialDataForRoute({
      route: "/",
      searchParams: new URLSearchParams(query),
      session: { authenticated: false, user: null },
      renderMeta: {
        route: "/",
        strategy: "ISR",
        reason: "test",
        renderedAt: "",
      },
    })
  }
  assert.equal(load(full + "&cost=nonnegative").rows?.totalRecords, 239)
  const edition = load("")
  assert.deepEqual(load("chartService=%20").trend, edition.trend)
  const chart =
    "chartDays=30&chartService=reports&chartRegion=eu-west-1&chartMetric=netCost"
  const table = "service=search&sort=asc&page=2&pageSize=2"
  const both = load(chart + "&" + table)
  assert.deepEqual(both.brief, edition.brief)
  assert.deepEqual(both.rows, load(table).rows)
  assert.deepEqual(both.trend, load(chart).trend)
  assert.equal(both.rows?.page, 2)
  assert.equal(both.rows?.records[0].service, "search")
  assert.equal(both.trend?.daily.length, 30)
  const apiTrend = await get<typeof both.trend>(
    "/trend?window=30&service=reports&region=eu-west-1"
  )
  assert.deepEqual(apiTrend, both.trend)
  assert.deepEqual(load(chart + "&sort=bad").trend, both.trend)
  assert.ok(load(chart + "&sort=bad").recordsError)
  assert.deepEqual(load(table + "&chartDays=bad").rows, both.rows)
  assert.ok(load(table + "&chartDays=bad").trendError)
  assert.deepEqual(edition.brief?.lastMonth, {
    range: { from: "2026-09-24", to: "2026-09-30" },
    metrics: null,
  })
  assert.equal(edition.brief?.previousCoverageComplete, false)
  assert.deepEqual(
    edition.brief?.previousMetrics,
    (await summary("from=2026-10-17&to=2026-10-23")).metrics
  )
})

it("requires matching service-region days for last-month comparisons", async () => {
  const { comparableMetrics } = await import("../server/services/brief.service")
  const r = (await rows("service=search")).records[0]
  const earlier = {
    ...r,
    date: "2026-09-30",
    requests: 100,
    errors: 2,
    cost_usd: -3.11,
  }
  assert.deepEqual(comparableMetrics([r], [earlier], 1), {
    requests: 100,
    errorRate: 2,
    netCost: 0,
  })
  assert.equal(comparableMetrics([r], [earlier], 2), null)
  assert.equal(
    comparableMetrics([r], [{ ...earlier, region: "another" }], 1),
    null
  )
})

it("filters and sorts latest-day readings before paging while keeping full-day highlights", async () => {
  const { loadInitialDataForRoute } =
    await import("../server/rendering/page-data-loader")
  const { liveQuery } = await import("../src/features/live-telemetry/query")
  async function live(query: string) {
    const result = await api.request("/usage/live?" + liveQuery(query))
    assert.equal(result.status, 200)
    return (
      (await result.json()) as {
        data: import("../src/types/brief").LatestReadings
      }
    ).data
  }
  const all = await live("pageSize=100")
  assert.equal(all.records.length, 8)
  assert.ok(all.records.every((row) => row.date === all.date))
  for (const field of ["service", "requests", "errors", "cost_usd"] as const) {
    for (const sort of ["asc", "desc"]) {
      const query = "orderBy=" + field + "&sort=" + sort
      const first = await live(query),
        second = await live(query + "&page=2")
      assert.equal(first.totalPages, 2)
      assert.equal(second.page, 2)
      const combined = [...first.records, ...second.records]
      const ordered = [...all.records].sort((a, b) => {
        const order =
          field === "service"
            ? a.service.localeCompare(b.service)
            : a[field] - b[field]
        return (
          (sort === "asc" ? order : -order) ||
          a.service.localeCompare(b.service) ||
          a.id - b.id
        )
      })
      assert.deepEqual(combined, ordered)
    }
  }
  const query = "service=AUTH-API&q=auth+api&region=ap-south-1&page=9"
  const filtered = await live(query)
  assert.deepEqual(
    filtered.records.map((row) => row.service),
    ["auth-api"]
  )
  assert.equal(filtered.page, 1)
  assert.equal(filtered.totalRecords, 1)
  assert.deepEqual(filtered.summary, all.summary)
  const empty = await live("service=reports&region=ap-south-1")
  assert.equal(empty.totalPages, 0)
  assert.deepEqual(empty.records, [])
  const ssr = loadInitialDataForRoute({
    route: "/live",
    searchParams: new URLSearchParams(query),
    session: { authenticated: false, user: null },
    renderMeta: {
      route: "/live",
      strategy: "SSR",
      reason: "test",
      renderedAt: "",
    },
  })
  assert.deepEqual(ssr.live, filtered)
  for (const param of [
    "page=-1",
    "pageSize=0",
    "orderBy=unknown",
    "sort=bad",
    "region=unknown",
  ]) {
    assert.equal((await api.request("/usage/live?" + param)).status, 400)
  }
})

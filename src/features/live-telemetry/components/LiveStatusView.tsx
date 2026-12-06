import { useState } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  AlertCircleIcon,
  Calendar03Icon,
  Globe02Icon,
} from "@hugeicons/core-free-icons"
import { LabeledSelect } from "@/components/layout/LabeledSelect"
import { Input } from "@/components/ui/input"
import { useAppRouter } from "@/app/router"
import { useBriefResource } from "@/features/daily-brief/use-brief"
import { liveQuery, readingSortFields } from "../query"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { useAuth } from "@/features/auth"
import { useInitialState } from "@/hooks/use-initial-state"
import { apiRequest } from "@/lib/api-client"
import type { LatestReadings } from "@/types/brief"
import {
  serviceLabel,
  dayLabel,
  count,
  dollars,
} from "@/features/daily-brief/format"
export function LiveStatusView() {
  const initial = useInitialState()
  const { search, replaceQuery } = useAppRouter()
  const params = liveQuery(search)
  const endpoint = "/usage/live?"
  const { data, error, loading, retry } = useBriefResource<LatestReadings>(
    endpoint + params,
    endpoint + liveQuery(initial?.search ?? ""),
    initial?.live,
    initial?.liveError
  )
  const [actionError, setActionError] = useState("")
  const [busy, setBusy] = useState(false)
  const { user } = useAuth()
  function update(patch: Record<string, string>) {
    const next = new URLSearchParams(search)
    if (!("page" in patch)) next.delete("page")
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    replaceQuery(next)
  }
  async function review(service: string) {
    setBusy(true)
    setActionError("")
    try {
      await apiRequest(
        "/usage/alerts/" + encodeURIComponent(service) + "/ack",
        {
          method: data?.acknowledgements[service] ? "DELETE" : "POST",
        }
      )
      retry()
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : "Could not update review."
      )
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <div className="brief-title">
        <h1>Latest readings</h1>
        <Button variant="outline" disabled={busy || loading} onClick={retry}>
          Refresh readings
        </Button>
      </div>
      {(error || actionError) && (
        <p role="alert" className="brief-notice">
          {error || actionError}
          {error && search && (
            <Button
              variant="outline"
              onClick={() => replaceQuery(new URLSearchParams())}
            >
              Reset filters
            </Button>
          )}
        </p>
      )}
      {!data && !error && <p role="status">Loading readings…</p>}
      {data && (
        <>
          <p className="page-subtitle live-date">
            <HugeiconsIcon icon={Calendar03Icon} size={16} />
            Latest reported day · {dayLabel(data.date)}, {data.date.slice(0, 4)}
          </p>
          <div className="kpi-grid live-kpis">
            <Card className="kpi-card">
              <dl>
                <dt>
                  <HugeiconsIcon icon={Globe02Icon} size={18} />
                  Reporting coverage
                </dt>
                <dd>{data.services.length} services</dd>
              </dl>
              <p className="chart-detail">
                {data.summary.readings} readings across {data.regions.length}{" "}
                regions on {dayLabel(data.date)}.
              </p>
            </Card>
            {[
              {
                label: "Busiest reading",
                row: data.summary.busiest,
                field: "requests",
                icon: Activity01Icon,
              },
              {
                label: "Most failed requests",
                row: data.summary.mostErrors,
                field: "errors",
                icon: AlertCircleIcon,
              },
            ].map(
              ({ label, row, field, icon }) =>
                row && (
                  <Card className="kpi-card" key={label}>
                    <dl>
                      <dt>
                        <HugeiconsIcon icon={icon} size={18} />
                        {label}
                      </dt>
                      <dd>
                        {count.format(
                          field === "errors" ? row.errors : row.requests
                        )}
                      </dd>
                    </dl>
                    <p className="chart-detail">
                      {serviceLabel(row.service)} · {row.region} · {field}
                    </p>
                  </Card>
                )
            )}
          </div>
          <section
            aria-labelledby="reading-title"
            aria-busy={loading}
            className="live-results"
          >
            <header className="section-title">
              <h2 id="reading-title">Service readings</h2>
              <span role="status">
                {loading
                  ? "Loading readings…"
                  : `${data.totalRecords} matching ${data.totalRecords === 1 ? "reading" : "readings"}`}
              </span>
            </header>
            <div className="live-toolbar">
              <div className="select-field">
                <label htmlFor="reading-search">Search</label>
                <Input
                  id="reading-search"
                  type="search"
                  placeholder="Search services or regions"
                  value={params.get("q") ?? ""}
                  onChange={(e) => update({ q: e.target.value })}
                />
              </div>
              <LabeledSelect
                label="Service"
                value={params.get("service")?.toLowerCase() || "all"}
                options={{
                  all: "All services",
                  ...Object.fromEntries(
                    data.services.map((s) => [s, serviceLabel(s)])
                  ),
                }}
                onChange={(s) => update({ service: s === "all" ? "" : s })}
              />
              <LabeledSelect
                label="Region"
                value={params.get("region")?.toLowerCase() || "all"}
                options={{
                  all: "All regions",
                  ...Object.fromEntries(data.regions.map((r) => [r, r])),
                }}
                onChange={(r) => update({ region: r === "all" ? "" : r })}
              />
              <LabeledSelect
                label="Sort by"
                value={params.get("orderBy") ?? "service"}
                options={readingSortFields}
                onChange={(key) =>
                  update({
                    orderBy: key,
                    sort: key === "service" ? "asc" : "desc",
                  })
                }
              />
              <LabeledSelect
                label="Order"
                value={params.get("sort") ?? "asc"}
                options={{ asc: "Ascending", desc: "Descending" }}
                onChange={(sort) => update({ sort })}
              />
              {search && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => replaceQuery(new URLSearchParams())}
                >
                  Reset
                </Button>
              )}
            </div>
            <div className="readings-grid">
              {data.records.map((r) => (
                <Card key={r.id} className="widget reading-card">
                  <div className="reading-heading">
                    <h3>{serviceLabel(r.service)}</h3>
                    <span>
                      {r.requests
                        ? ((100 * r.errors) / r.requests).toFixed(2) +
                          "% failed"
                        : "Rate unavailable"}
                    </span>
                  </div>
                  <small>{r.region}</small>
                  <div className="reading-share">
                    
                    <div className="rank-track" aria-hidden="true">
                      <i
                        style={{
                          width:
                            (data.summary.requests
                              ? (100 * r.requests) / data.summary.requests
                              : 0) + "%",
                        }}
                      />
                    </div>
                  </div>
                  <dl className="reading-data">
                    {[
                      ["Requests", count.format(r.requests)],
                      ["Errors", count.format(r.errors)],
                      [
                        "P95 latency",
                        r.p95_ms === null ? "Unavailable" : r.p95_ms + " ms",
                      ],
                      ["Net cost", dollars.format(r.cost_usd)],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {data.acknowledgements[r.service] && (
                    <small>
                      Reviewed by{" "}
                      {data.acknowledgements[r.service].acknowledgedBy}
                    </small>
                  )}
                  {user?.role === "ops_lead" && (
                    <Button
                      variant="outline"
                      disabled={busy || loading}
                      onClick={() => review(r.service)}
                    >
                      {data.acknowledgements[r.service]
                        ? "Clear review"
                        : "Mark reviewed"}
                    </Button>
                  )}
                </Card>
              ))}
            </div>
            {!data.totalRecords && (
              <p className="brief-empty">No readings match these filters.</p>
            )}
            <nav className="brief-pagination" aria-label="Readings pagination">
              <span>
                {data.totalPages
                  ? `Page ${data.page} of ${data.totalPages}`
                  : "0 pages"}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || data.page <= 1}
                onClick={() => update({ page: String(data.page - 1) })}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={loading || data.page >= data.totalPages}
                onClick={() => update({ page: String(data.page + 1) })}
              >
                Next
              </Button>
            </nav>
          </section>
        </>
      )}
    </>
  )
}

import { useState, useEffect } from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Activity01Icon,
  AlertCircleIcon,
  Calendar03Icon,
  Globe02Icon,
} from "@hugeicons/core-free-icons"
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
  const initial = useInitialState()?.live
  const [data, setData] = useState(initial)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const { user } = useAuth()
  useEffect(() => {
    if (initial) return
    const abort = new AbortController()
    apiRequest<LatestReadings>("/usage/live", { signal: abort.signal })
      .then(setData)
      .catch((e) => {
        if (!abort.signal.aborted) setError(e.message)
      })
    return () => abort.abort()
  }, [initial])
  async function refresh(service?: string) {
    setBusy(true)
    setError("")
    try {
      if (service)
        await apiRequest(
          "/usage/alerts/" + encodeURIComponent(service) + "/ack",
          {
            method: data?.acknowledgements[service] ? "DELETE" : "POST",
          }
        )
      setData(await apiRequest<LatestReadings>("/usage/live"))
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load readings.")
    } finally {
      setBusy(false)
    }
  }
  const rows = data?.records ?? []
  const regions = [...new Set(rows.map((r) => r.region))].sort()
  const volume = rows.reduce((sum, r) => sum + r.requests, 0)
  const busiest = rows.reduce<(typeof rows)[number] | undefined>(
    (best, r) => (!best || r.requests > best.requests ? r : best),
    undefined
  )
  const mostErrors = rows.reduce<(typeof rows)[number] | undefined>(
    (best, r) => (!best || r.errors > best.errors ? r : best),
    undefined
  )
  return (
    <>
      <div className="brief-title">
        <h1>Latest readings</h1>
        <Button variant="outline" disabled={busy} onClick={() => refresh()}>
          Refresh readings
        </Button>
      </div>
      {error && (
        <p role="alert" className="brief-notice">
          {error}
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
                <dd>{new Set(rows.map((r) => r.service)).size} services</dd>
              </dl>
              <p className="chart-detail">
                {rows.length} readings across {regions.length} regions on{" "}
                {dayLabel(data.date)}.
              </p>
            </Card>
            {[
              {
                label: "Busiest reading",
                row: busiest,
                field: "requests",
                icon: Activity01Icon,
              },
              {
                label: "Most failed requests",
                row: mostErrors,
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
          {regions.map((region) => (
            <section
              className="readings-region"
              key={region}
              aria-label={region + " readings"}
            >
              <header className="section-title">
                <h2>{region}</h2>
                <span>
                  {rows.filter((r) => r.region === region).length} readings
                </span>
              </header>
              <div className="readings-grid">
                {rows
                  .filter((r) => r.region === region)
                  .map((r) => (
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
                      <div className="reading-share">
                        <div>
                          <span>Share of the day’s requests</span>
                          <b>
                            {volume
                              ? ((100 * r.requests) / volume).toFixed(1) + "%"
                              : "Unavailable"}
                          </b>
                        </div>
                        <div className="rank-track" aria-hidden="true">
                          <i
                            style={{
                              width:
                                (volume ? (100 * r.requests) / volume : 0) +
                                "%",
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
                            r.p95_ms === null
                              ? "Unavailable"
                              : r.p95_ms + " ms",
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
                          disabled={busy}
                          onClick={() => refresh(r.service)}
                        >
                          {data.acknowledgements[r.service]
                            ? "Clear review"
                            : "Mark reviewed"}
                        </Button>
                      )}
                    </Card>
                  ))}
              </div>
            </section>
          ))}
          {!rows.length && <p>No readings for this day.</p>}
        </>
      )}
    </>
  )
}

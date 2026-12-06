import { useId } from "react"
import { useInitialState } from "@/hooks/use-initial-state"
import { trendQuery } from "./queries"
import { useBriefResource } from "./use-brief"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import type { BriefSummary, DailyMetrics } from "@/types/brief"
import { count, dollars, dayLabel, serviceLabel, periodLabel } from "./format"

type Field = "requests" | "errorRate" | "netCost"
const compact = new Intl.NumberFormat("en-US", {
  notation: "compact",
  maximumFractionDigits: 1,
})

export function Trend({
  points,
  field,
  label,
}: {
  points: DailyMetrics[]
  field: Field
  label: string
}) {
  const gradient = useId()
  const values = points.flatMap((p) => (p[field] == null ? [] : [p[field]]))
  if (!values.length)
    return <p className="chart-empty">No readings for this selection.</p>
  const min = Math.min(0, ...values)
  const max = Math.max(0, ...values) || (min === 0 ? 1 : 0)
  const format = (v: number) =>
    field === "errorRate"
      ? v.toFixed(2) + "%"
      : field === "netCost"
        ? dollars.format(v)
        : compact.format(v)
  const x = (i: number) =>
    4 + 492 * (points.length === 1 ? 0.5 : i / (points.length - 1))
  const y = (v: number) => 117 - ((v - min) / (max - min)) * 109
  const segments: string[][] = []
  points.forEach((p, i) => {
    if (p[field] == null) return
    if (!i || points[i - 1][field] == null) segments.push([])
    segments[segments.length - 1].push(x(i) + "," + y(p[field]))
  })
  return (
    <figure className="time-chart" aria-label={label}>
      <div className="chart-layout">
        <div className="chart-scale">
          {[max, (max + min) / 2, min].map((n) => (
            <span key={n}>{format(n)}</span>
          ))}
        </div>
        <svg
          viewBox="0 0 500 120"
          preserveAspectRatio="none"
          role="img"
          aria-label={
            label +
            " · " +
            points
              .map(
                (p) =>
                  dayLabel(p.date) +
                  " " +
                  (p[field] == null ? "unavailable" : format(p[field]))
              )
              .join(", ")
          }
        >
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#edc044" stopOpacity=".48" />
              <stop offset="100%" stopColor="#edc044" stopOpacity=".05" />
            </linearGradient>
          </defs>
          {[8, 62.5, 117].map((h) => (
            <line
              key={h}
              x1="0"
              x2="500"
              y1={h}
              y2={h}
              stroke="#e6e4d9"
              strokeDasharray="4 5"
            />
          ))}
          {segments.map((segment) => (
            <g key={segment[0]}>
              <polygon
                points={
                  segment[0].split(",")[0] +
                  "," +
                  y(0) +
                  " " +
                  segment.join(" ") +
                  " " +
                  segment[segment.length - 1].split(",")[0] +
                  "," +
                  y(0)
                }
                fill={"url(#" + gradient + ")"}
              />
              <polyline
                points={segment.join(" ")}
                fill="none"
                stroke="#ab7813"
                strokeWidth="2.5"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            </g>
          ))}
          {points.map((p, i) =>
            p[field] == null ? null : (
              <circle
                cx={x(i)}
                cy={y(p[field])}
                r={2.6}
                fill="#946611"
                key={p.date}
              >
                <title>
                  {dayLabel(p.date) +
                    " · " +
                    (field === "errorRate"
                      ? p[field].toFixed(2) + "%"
                      : field === "netCost"
                        ? dollars.format(p[field])
                        : count.format(p[field]))}
                </title>
              </circle>
            )
          )}
        </svg>
      </div>
      <figcaption>
        <span>{dayLabel(points[0].date)}</span>
        <span>{dayLabel(points[points.length - 1].date)}</span>
      </figcaption>
    </figure>
  )
}

export function Rankings({
  summary,
  field,
}: {
  summary: BriefSummary
  field: "requests" | "netCost"
}) {
  const ranked = [...summary.breakdown].sort((a, b) => b[field] - a[field])
  const minimum = Math.min(0, ...ranked.map((r) => r[field]))
  const maximum =
    field === "requests"
      ? summary.metrics.requests
      : Math.max(0, ...ranked.map((r) => r[field]))
  const span = maximum - minimum || 1
  return (
    <Card className="widget rank-widget">
      <h3>{field === "netCost" ? "Spend by service" : "Traffic by service"}</h3>
      <p className="chart-detail">
        {field === "netCost"
          ? "Net USD per service, including credits."
          : "Each service’s share of all requests."}
      </p>
      <div className="rank-list">
        {ranked.map((r) => (
          <div key={r.service} className="rank-item">
            <div>
              <span>{serviceLabel(r.service)}</span>
              <b>
                {field === "netCost"
                  ? dollars.format(r.netCost)
                  : summary.metrics.requests
                    ? ((100 * r.requests) / summary.metrics.requests).toFixed(
                        1
                      ) + "%"
                    : "—"}
              </b>
            </div>
            <div className="rank-track" aria-hidden="true">
              {minimum < 0 && (
                <span
                  className="rank-zero"
                  style={{ left: (-minimum / span) * 100 + "%" }}
                />
              )}
              <i
                style={{
                  marginLeft:
                    ((Math.min(0, r[field]) - minimum) / span) * 100 + "%",
                  width: (Math.abs(r[field]) / span) * 100 + "%",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      {!ranked.length && <p>No matching service readings.</p>}
    </Card>
  )
}

const fields = {
  errorRate: "Failure rate",
  requests: "Requests",
  netCost: "Net cost",
}

export function ServiceExplorer({
  summary,
  params,
  update,
}: {
  summary: BriefSummary
  params: URLSearchParams
  update: (patch: Record<string, string>) => void
}) {
  const initial = useInitialState()
  const path = "/brief/trend?"
  const query = trendQuery(params)
  const { data, loading, retry, error } = useBriefResource(
    path + query,
    path + trendQuery(new URLSearchParams(initial?.search)),
    initial?.trend,
    initial?.trendError
  )
  const service = query.get("service")!
  const days = query.get("window")!
  const region = query.get("region") ?? ""
  const requested = params.get("chartMetric")
  const field =
    requested === "requests" || requested === "netCost"
      ? requested
      : "errorRate"
  const value = data?.metrics?.[field]
  const display =
    value == null
      ? "—"
      : field === "errorRate"
        ? value.toFixed(2) + "%"
        : field === "netCost"
          ? dollars.format(value)
          : count.format(value)
  return (
    <Card className="widget trend-widget" aria-busy={loading}>
      <h2>Service trends</h2>
      <div className="widget-selects">
        <label>
          Service
          <select
            value={service}
            onChange={(e) => update({ chartService: e.target.value })}
          >
            {summary.services.map((s) => (
              <option value={s} key={s}>
                {serviceLabel(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Measure
          <select
            value={field}
            onChange={(e) => update({ chartMetric: e.target.value })}
          >
            {Object.entries(fields).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Period
          <select
            value={days}
            onChange={(e) => update({ chartDays: e.target.value })}
          >
            {!["7", "14", "30"].includes(days) && (
              <option value={days}>Custom period ({days})</option>
            )}
            {[7, 14, 30].map((n) => (
              <option value={n} key={n}>
                Last {n} days
              </option>
            ))}
          </select>
        </label>
        <label>
          Region
          <select
            value={region}
            onChange={(e) => update({ chartRegion: e.target.value })}
          >
            <option value="">All regions</option>
            {summary.regions.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </label>
      </div>
      {error ? (
        <div role="alert" className="brief-notice">
          {error} <Button onClick={retry}>Retry chart</Button>
          <Button
            variant="outline"
            onClick={() =>
              update({
                chartRegion: "",
                chartService: "",
                chartDays: "",
                chartMetric: "",
              })
            }
          >
            Reset chart
          </Button>
        </div>
      ) : loading ? (
        <p className="chart-empty" role="status">
          Loading service trend…
        </p>
      ) : (
        data && (
          <>
            <div className="trend-total">
              <strong className="plot-value">{display}</strong>
              <span>
                {serviceLabel(service)} · {fields[field].toLowerCase()}
                <small>
                  {periodLabel(data.range)} ·{" "}
                  {data.regions.join(", ") || region || "All regions"}
                </small>
              </span>
            </div>
            <Trend
              field={field}
              label={
                serviceLabel(service) + " daily " + fields[field].toLowerCase()
              }
              points={data.daily}
            />
          </>
        )
      )}
    </Card>
  )
}

export function WeeklyFinding({
  summary,
  inspect,
}: {
  summary: BriefSummary
  inspect: (service: string) => void
}) {
  const insight = summary.insight
  return (
    <Card className="widget finding-widget">
      <h2>Weekly finding</h2>
      {insight.kind === "rise" ? (
        <>
          <p className="finding-title">
            {serviceLabel(insight.service)} had the largest rise in failure
            rate.
          </p>
          <p className="finding-change">
            ↑ {(insight.after - insight.before).toFixed(2)} percentage points
          </p>
          <div className="finding-rates">
            {[
              { dates: summary.previous, n: insight.before },
              { dates: summary.range, n: insight.after },
            ].map(({ dates, n }) => {
              return (
                <div key={dates.from}>
                  <span>{periodLabel(dates)}</span>
                  <b>{n.toFixed(2)}%</b>
                  <div className="rank-track" aria-hidden="true">
                    <i style={{ width: (100 * n) / insight.after + "%" }} />
                  </div>
                </div>
              )
            })}
          </div>
          <Button variant="outline" onClick={() => inspect(insight.service)}>
            View {serviceLabel(insight.service)} records{" "}
            <span aria-hidden="true">↗</span>
          </Button>
        </>
      ) : (
        <p>
          {insight.kind === "steady"
            ? "No comparable service recorded a higher failure rate."
            : insight.kind === "empty"
              ? "No readings in this edition."
              : "There are too few comparable readings for this edition."}
        </p>
      )}
    </Card>
  )
}

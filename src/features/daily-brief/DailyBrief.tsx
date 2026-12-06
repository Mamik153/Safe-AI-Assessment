import { HugeiconsIcon } from "@hugeicons/react"
import {
  Calendar03Icon,
  Activity01Icon,
  AlertCircleIcon,
  Coins01Icon,
} from "@hugeicons/core-free-icons"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { useAppRouter } from "@/app/router"
import { useInitialState } from "@/hooks/use-initial-state"
import type { BriefSummary, UsageMetrics } from "@/types/brief"
import { count, dollars, editionLabel, periodLabel } from "./format"
import { useBriefResource } from "./use-brief"
import { recordKeys } from "./queries"
import { ServiceRecords } from "./ServiceRecords"
import { ServiceExplorer, Rankings, Trend, WeeklyFinding } from "./Charts"

const metrics = [
  {
    field: "requests",
    label: "Total service requests",
    icon: Activity01Icon,
    format: (n: number) => count.format(n),
    detail: "Requests summed across all services.",
  },
  {
    field: "errorRate",
    label: "Request failure rate",
    icon: AlertCircleIcon,
    format: (n: number) => n.toFixed(2) + "%",
    detail: "Failed requests as a share of all requests.",
  },
  {
    field: "netCost",
    label: "Net reported cost",
    icon: Coins01Icon,
    format: (n: number) => dollars.format(n),
    detail: "All reported USD charges and credits.",
  },
] as const

function difference(
  current: UsageMetrics,
  prior: UsageMetrics | null,
  field: keyof UsageMetrics
) {
  const now = current[field],
    then = prior?.[field]
  if (now == null || then == null) return null
  const change = now - then
  const size = Math.abs(change)
  const value =
    field === "errorRate"
      ? size.toFixed(2) + " pp"
      : field === "netCost"
        ? dollars.format(size)
        : count.format(size)
  return (change > 0 ? "↑ " : change < 0 ? "↓ " : "= ") + value
}

function EditionMetrics({ summary }: { summary: BriefSummary }) {
  return (
    <section aria-label="Edition totals">
      <div className="kpi-grid">
        {metrics.map(({ field, label, icon, format, detail }) => {
          const value = summary.metrics[field]
          const weekly = difference(
            summary.metrics,
            summary.previousMetrics,
            field
          )
          const monthly = difference(
            summary.metrics,
            summary.lastMonth.metrics,
            field
          )
          return (
            <Card className="kpi-card" key={field}>
              <dl>
                <dt>
                  <HugeiconsIcon icon={icon} size={18} />
                  {label}
                </dt>
                <dd>{value === null ? "Unavailable" : format(value)}</dd>
              </dl>
              <p className="chart-detail">{detail}</p>
              <div className="metric-comparisons">
                {weekly && (
                  <span title={periodLabel(summary.previous)}>
                    {weekly} vs. prior week
                  </span>
                )}
                <small>
                  {monthly
                    ? monthly + " vs. last month"
                    : "Last month unavailable"}{" "}
                  · {periodLabel(summary.lastMonth.range)}
                </small>
              </div>
            </Card>
          )
        })}
      </div>
      {summary.previousMetrics && !summary.previousCoverageComplete && (
        <p className="coverage-note">
          Weekly changes compare reported readings. Some services have missing
          days in the comparison with {periodLabel(summary.previous)}.
        </p>
      )}
    </section>
  )
}

export function DailyBrief() {
  const { search, replaceQuery } = useAppRouter()
  const initial = useInitialState()
  const {
    data: summary,
    loading,
    error,
    retry,
  } = useBriefResource("/brief", "/brief", initial?.brief)
  const params = new URLSearchParams(search)
  function update(patch: Record<string, string>, clear: string[] = []) {
    const next = new URLSearchParams(search)
    clear.forEach((key) => next.delete(key))
    for (const [key, value] of Object.entries(patch)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    replaceQuery(next)
  }
  function inspect(service: string) {
    update({ service }, recordKeys)
    const heading = document.getElementById("records-title")
    heading?.focus()
    heading?.scrollIntoView({ block: "start" })
  }
  return (
    <>
      <header className="brief-title">
        <h1>Daily Brief</h1>
        {summary && (
          <span className="brief-date">
            <HugeiconsIcon icon={Calendar03Icon} size={17} />
            {editionLabel(summary.range)}
          </span>
        )}
      </header>
      {loading && (
        <p role="status" className="brief-notice">
          Loading edition…
        </p>
      )}
      {error && (
        <div role="alert" className="brief-notice">
          {error} <Button onClick={retry}>Retry edition</Button>
        </div>
      )}
      {summary && (
        <>
          <p className="page-subtitle">
            Weekly totals across all {summary.services.length} services and{" "}
            {summary.regions.length} reporting regions.
          </p>
          <EditionMetrics summary={summary} />
          <div className="widget-grid">
            <ServiceExplorer
              summary={summary}
              params={params}
              update={update}
            />
            <WeeklyFinding summary={summary} inspect={inspect} />
          </div>
          <section className="fleet-section" aria-labelledby="fleet-heading">
            <header className="section-title">
              <h2 id="fleet-heading">Traffic and spend</h2>
              <p>All services · {periodLabel(summary.range)}</p>
            </header>
            <div className="fleet-grid">
              <Card className="widget">
                <h3>Daily request volume</h3>
                <p className="chart-detail">
                  Requests per day across all reporting regions.
                </p>
                <Trend
                  field="requests"
                  label="Daily requests across all services"
                  points={summary.daily}
                />
              </Card>
              <Rankings summary={summary} field="requests" />
              <Rankings summary={summary} field="netCost" />
            </div>
          </section>
          <ServiceRecords
            summary={summary}
            params={params}
            update={(patch) => update(patch, "page" in patch ? [] : ["page"])}
            reset={() => update({}, recordKeys)}
          />
        </>
      )}
    </>
  )
}

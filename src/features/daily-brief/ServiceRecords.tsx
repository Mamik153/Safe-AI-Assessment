import { HugeiconsIcon } from "@hugeicons/react"
import { Search01Icon } from "@hugeicons/core-free-icons"
import { useInitialState } from "@/hooks/use-initial-state"
import { recordsQuery } from "./queries"
import { useBriefResource } from "./use-brief"
import { Filters } from "./Filters"
import type { BriefSummary } from "@/types/brief"
import { count, dollars, periodLabel, dayLabel, serviceLabel } from "./format"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableHeader,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
} from "@/components/ui/table"

export function ServiceRecords({
  summary,
  params,
  update,
  reset,
}: {
  summary: BriefSummary
  params: URLSearchParams
  update: (patch: Record<string, string>) => void
  reset: () => void
}) {
  const initial = useInitialState()
  const endpoint = "/brief/records?"
  const {
    data: rows,
    error,
    loading,
    retry,
  } = useBriefResource(
    endpoint + recordsQuery(params),
    endpoint + recordsQuery(new URLSearchParams(initial?.search)),
    initial?.rows,
    initial?.recordsError
  )
  return (
    <section className="brief-records" aria-busy={loading}>
      <div className="brief-record-title">
        <div>
          <h2 id="records-title" tabIndex={-1}>
            Service records
          </h2>
          <p>
            {rows &&
              !error &&
              `${count.format(rows.totalRecords)} matching readings · ${periodLabel(rows.range)}`}
          </p>
        </div>
        <label className="brief-search">
          <HugeiconsIcon icon={Search01Icon} size={18} />
          <Input
            aria-label="Search services or regions"
            type="search"
            placeholder="Search services or regions"
            value={params.get("q") ?? ""}
            onChange={(e) => update({ q: e.target.value })}
          />
        </label>
      </div>
      <div className="brief-controls">
        <Filters
          range={rows?.range ?? summary.range}
          summary={summary}
          params={params}
          update={update}
        />
        {recordsQuery(params) && (
          <Button variant="ghost" size="sm" onClick={reset}>
            Reset
          </Button>
        )}
      </div>
      {loading && (
        <p className="brief-notice" role="status">
          Loading records…
        </p>
      )}
      {error && (
        <div role="alert" className="brief-notice">
          {error} <Button onClick={retry}>Retry records</Button>
        </div>
      )}
      {rows && !error && (
        <>
          <Table aria-label="Service usage records">
            <TableHeader>
              <TableRow>
                <TableHead
                  aria-sort={
                    params.get("sort") === "asc" ? "ascending" : "descending"
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      update({
                        sort: params.get("sort") === "asc" ? "desc" : "asc",
                      })
                    }
                  >
                    Date {params.get("sort") === "asc" ? "↑" : "↓"}
                  </button>
                </TableHead>
                {[
                  "Service",
                  "Region",
                  "Requests",
                  "Errors",
                  "P95 latency",
                  "Reported cost",
                ].map((t) => (
                  <TableHead key={t}>{t}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.records.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{dayLabel(r.date)}</TableCell>
                  <TableCell className="brief-service">
                    {serviceLabel(r.service)}
                  </TableCell>
                  <TableCell>
                    <span className="brief-region">{r.region}</span>
                  </TableCell>
                  <TableCell>{count.format(r.requests)}</TableCell>
                  <TableCell>{count.format(r.errors)}</TableCell>
                  <TableCell>
                    {r.p95_ms === null
                      ? "Unavailable"
                      : count.format(r.p95_ms) + " ms"}
                  </TableCell>
                  <TableCell>
                    {dollars.format(r.cost_usd)}
                    {r.cost_usd < 0 && " (excluded from spend)"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {rows.totalRecords === 0 && (
            <p className="brief-empty">No records match these filters.</p>
          )}
          <div className="brief-pagination">
            <span>
              {rows.totalPages
                ? `Page ${rows.page} of ${rows.totalPages}`
                : "0 pages"}
            </span>
            <Button
              size="sm"
              variant="outline"
              disabled={rows.page <= 1 || loading}
              onClick={() => update({ page: String(rows.page - 1) })}
            >
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={rows.page >= rows.totalPages || loading}
              onClick={() => update({ page: String(rows.page + 1) })}
            >
              Next
            </Button>
          </div>
        </>
      )}
    </section>
  )
}

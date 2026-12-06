export interface BriefRecord {
  id: number
  service: string
  region: string
  date: string
  requests: number
  errors: number
  p95_ms: number | null
  cost_usd: number
}

export interface DateRange {
  from: string
  to: string
}

export interface UsageMetrics {
  requests: number
  errorRate: number | null
  netCost: number
}
export type DailyMetrics = { date: string } & Partial<UsageMetrics>

export interface LatestReadings extends BriefRecords {
  date: string
  services: string[]
  regions: string[]
  summary: {
    readings: number
    requests: number
    busiest: BriefRecord | null
    mostErrors: BriefRecord | null
  }
  acknowledgements: Record<
    string,
    { acknowledgedBy: string; acknowledgedAt: string; note?: string }
  >
}

export interface BriefSummary {
  bounds: DateRange
  range: DateRange
  previous: DateRange
  previousMetrics: UsageMetrics | null
  previousCoverageComplete: boolean
  lastMonth: { range: DateRange; metrics: UsageMetrics | null }
  services: string[]
  regions: string[]
  metrics: UsageMetrics
  daily: DailyMetrics[]
  breakdown: ({ service: string; regions: string[] } & UsageMetrics)[]
  focus: {
    service: string
    rate: number | null
    previousRate: number | null
    daily: DailyMetrics[]
  }
  insight:
    | {
        kind: "rise"
        service: string
        before: number
        after: number
        daily: { date: string; rate: number }[]
      }
    | { kind: "empty" | "insufficient" | "steady" }
}

export interface BriefRecords {
  range: DateRange
  records: BriefRecord[]
  page: number
  pageSize: number
  totalRecords: number
  totalPages: number
}

export interface ServiceTrend {
  range: DateRange
  daily: DailyMetrics[]
  metrics: UsageMetrics | null
  regions: string[]
}

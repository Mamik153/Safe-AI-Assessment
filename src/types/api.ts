import type { SessionState } from "@/features/auth/types/auth.types"
import type {
  BriefSummary,
  BriefRecords,
  ServiceTrend,
  LatestReadings,
} from "./brief"

export type AppRoutePath = "/" | "/methodology" | "/live" | "/login"

export type RenderStrategy = "SSG" | "ISR" | "SSR"

export type CacheStatus = "HIT" | "STALE" | "MISS" | "STATIC" | "DYNAMIC"

export interface RenderMeta {
  strategy: RenderStrategy
  route: string
  reason: string
  renderedAt: string
  revalidateSeconds?: number
  cacheStatus?: CacheStatus
}

export interface InitialAppState {
  route: AppRoutePath
  renderMeta: RenderMeta
  session: SessionState
  search?: string
  brief?: BriefSummary
  rows?: BriefRecords
  recordsError?: string
  trend?: ServiceTrend
  trendError?: string
  live?: LatestReadings
  liveError?: string
}

export interface ApiResponse<T> {
  ok: true
  data: T
  meta: {
    timestamp: string
    requestId: string
    source: string
  }
}

export interface ApiErrorResponse {
  ok: false
  error: {
    code: string
    message: string
  }
}

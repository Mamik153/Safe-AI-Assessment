import { liveQuery } from "../../src/features/live-telemetry/query"
import { getLatestReadings } from "../repositories/usage.repository"
import {
  BriefQueryError,
  getBriefRecords,
  getBriefSummary,
  parseBriefQuery,
  getServiceTrend,
} from "../services/brief.service"
import type { SessionState } from "../../src/features/auth/types/auth.types"
import type {
  AppRoutePath,
  InitialAppState,
  RenderMeta,
} from "../../src/types/api"

import {
  recordsQuery,
  trendQuery,
} from "../../src/features/daily-brief/queries"

export type { InitialAppState }

export function serializeInitialState(state: InitialAppState): string {
  return JSON.stringify(state).replace(/</g, "\\u003c")
}

export function injectRenderedHtml(
  template: string,
  appHtml: string,
  state: InitialAppState
): string {
  const stateScript = `<script id="__INITIAL_STATE__" type="application/json">${serializeInitialState(
    state
  )}</script>`

  return template
    .replace("<!--app-html-->", appHtml)
    .replace("<!--initial-state-->", stateScript)
}

export function loadInitialDataForRoute(options: {
  route: AppRoutePath
  searchParams: URLSearchParams
  session: SessionState
  renderMeta: RenderMeta
}): InitialAppState {
  const { route, searchParams, session, renderMeta } = options

  if (route === "/") {
    const state: InitialAppState = {
      route,
      renderMeta,
      session,
      search: searchParams.toString(),
      brief: getBriefSummary(parseBriefQuery(new URLSearchParams())),
    }
    try {
      state.rows = getBriefRecords(
        parseBriefQuery(new URLSearchParams(recordsQuery(searchParams)))
      )
    } catch (err) {
      if (!(err instanceof BriefQueryError)) throw err
      state.recordsError = err.message
    }
    try {
      state.trend = getServiceTrend(parseBriefQuery(trendQuery(searchParams)))
    } catch (err) {
      if (!(err instanceof BriefQueryError)) throw err
      state.trendError = err.message
    }
    return state
  }

  if (route === "/live") {
    const state = {
      route,
      renderMeta,
      session,
      search: searchParams.toString(),
    }
    try {
      return { ...state, live: getLatestReadings(liveQuery(state.search)) }
    } catch (err) {
      if (!(err instanceof BriefQueryError)) throw err
      return { ...state, liveError: err.message }
    }
  }
  return { route, renderMeta, session }
}

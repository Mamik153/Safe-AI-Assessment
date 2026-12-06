import { Hono } from "hono"
import {
  BriefQueryError,
  getBriefRecords,
  getBriefSummary,
  getServiceTrend,
  parseBriefQuery,
} from "../services/brief.service"
import { sendApiSuccess } from "./response"

export const briefRoutes = new Hono()
briefRoutes.onError((err, c) => {
  if (!(err instanceof BriefQueryError)) throw err
  return c.json(
    { ok: false, error: { code: "INVALID_QUERY", message: err.message } },
    400
  )
})
briefRoutes.get("/", (c) =>
  sendApiSuccess(
    c,
    getBriefSummary(parseBriefQuery(new URL(c.req.url).searchParams))
  )
)
briefRoutes.get("/records", (c) =>
  sendApiSuccess(
    c,
    getBriefRecords(parseBriefQuery(new URL(c.req.url).searchParams))
  )
)

briefRoutes.get("/trend", (c) =>
  sendApiSuccess(
    c,
    getServiceTrend(parseBriefQuery(new URL(c.req.url).searchParams))
  )
)

import { Hono } from "hono"
import { requireAuthMiddleware, type AppVariables } from "../middleware/auth"
import {
  clearAcknowledgement,
  getLatestReadings,
  setAcknowledgement,
} from "../repositories/usage.repository"
import { BriefQueryError, getServiceCatalog } from "../services/brief.service"
import { briefRoutes } from "./brief.routes"
import { sendApiSuccess } from "./response"

export const usageRoutes = new Hono<{ Variables: AppVariables }>()
usageRoutes.get("/dashboard", (c) =>
  briefRoutes.request("/" + new URL(c.req.url).search)
)
usageRoutes.get("/daily", (c) =>
  briefRoutes.request("/records" + new URL(c.req.url).search)
)
usageRoutes.get("/live", (c) => {
  c.header("Cache-Control", "private, no-store")
  try {
    return sendApiSuccess(c, getLatestReadings(new URL(c.req.url).searchParams))
  } catch (err) {
    if (!(err instanceof BriefQueryError)) throw err
    return c.json(
      { ok: false, error: { code: "INVALID_QUERY", message: err.message } },
      400
    )
  }
})

usageRoutes.post("/alerts/:serviceId/ack", requireAuthMiddleware, async (c) => {
  c.header("Cache-Control", "private, no-store")
  const user = c.get("user")
  if (!user || user.role !== "ops_lead") {
    return c.json(
      {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Only Operations Leads can acknowledge service alerts.",
        },
      },
      403
    )
  }

  const serviceId = c.req.param("serviceId")
  const catalog = getServiceCatalog()
  if (!catalog.some((svc) => svc.id === serviceId)) {
    return c.json(
      {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: `Unknown service "${serviceId}".`,
        },
      },
      404
    )
  }

  const body = (await c.req.json().catch(() => null)) as {
    note?: string
  } | null
  const record = {
    acknowledgedBy: user.name,
    acknowledgedAt: new Date().toISOString(),
    note: body?.note?.trim() || undefined,
  }
  setAcknowledgement(serviceId, record)
  return sendApiSuccess(c, { serviceId, ...record })
})

usageRoutes.delete("/alerts/:serviceId/ack", requireAuthMiddleware, (c) => {
  c.header("Cache-Control", "private, no-store")
  const user = c.get("user")
  if (!user || user.role !== "ops_lead") {
    return c.json(
      {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Only Operations Leads can clear alert acknowledgements.",
        },
      },
      403
    )
  }

  const serviceId = c.req.param("serviceId")
  clearAcknowledgement(serviceId)
  return sendApiSuccess(c, { serviceId, cleared: true })
})

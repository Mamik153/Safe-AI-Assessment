import { Hono } from "hono"
import { sendApiSuccess } from "./response"

export const healthRoutes = new Hono()

healthRoutes.get("/", (c) => {
  return sendApiSuccess(c, {
    status: "healthy",
    service: "safe-ai-data-api",
    uptimeSeconds: Math.round(process.uptime()),
  })
})

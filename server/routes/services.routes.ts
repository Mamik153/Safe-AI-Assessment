import { Hono } from "hono"
import { getServiceCatalog } from "../services/brief.service"
import { sendApiSuccess } from "./response"

export const servicesRoutes = new Hono()

servicesRoutes.get("/", (c) => {
  c.header("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
  return sendApiSuccess(c, getServiceCatalog())
})

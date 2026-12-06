import { Hono } from "hono"
import { cors } from "hono/cors"
import { attachSessionMiddleware, type AppVariables } from "./middleware/auth"
import { apiErrorHandler } from "./middleware/error-handler"
import { authRoutes } from "./routes/auth.routes"
import { briefRoutes } from "./routes/brief.routes"
import { healthRoutes } from "./routes/health.routes"
import { methodologyRoutes } from "./routes/methodology.routes"
import { servicesRoutes } from "./routes/services.routes"
import { usageRoutes } from "./routes/usage.routes"

export function createApiApp(): Hono<{ Variables: AppVariables }> {
  const api = new Hono<{ Variables: AppVariables }>()

  api.onError(apiErrorHandler)
  api.use(
    "*",
    cors({
      origin: (origin) => origin || "*",
      credentials: true,
    })
  )
  api.use("*", attachSessionMiddleware)

  api.route("/brief", briefRoutes)
  api.route("/health", healthRoutes)
  api.route("/auth", authRoutes)
  api.route("/services", servicesRoutes)
  api.route("/usage", usageRoutes)
  api.route("/methodology", methodologyRoutes)

  return api
}

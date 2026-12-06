import { serve } from "@hono/node-server"
import { Hono } from "hono"
import { createApiApp } from "./app"
import { serverConfig } from "./config/env"

const rootApp = new Hono()
rootApp.route("/api/v1", createApiApp())

serve(
  {
    fetch: rootApp.fetch,
    port: serverConfig.apiPort,
  },
  (info) => {
    console.log(
      `[safe-ai-api] Data API server listening on http://localhost:${info.port}/api/v1`
    )
  }
)

import { serve } from "@hono/node-server"
import { serverConfig } from "./config/env"
import { createProductionServer } from "./index"

createProductionServer().then((app) => {
  serve(
    {
      fetch: app.fetch,
      port: serverConfig.port,
    },
    (info) => {
      console.log(
        `[safe-ai] Full-stack SSR/SSG/ISR + API server listening on http://localhost:${info.port}`
      )
    }
  )
})

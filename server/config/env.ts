import { resolve } from "node:path"

export const serverConfig = {
  port: Number(process.env.PORT ?? 3000),
  apiPort: Number(process.env.API_PORT ?? 4001),
  authSecret:
    process.env.AUTH_SECRET ?? "safe-ai-ops-dev-signing-secret-change-in-prod",
  sessionCookieName: "safeai_session",
  sessionTtlSeconds: 60 * 60 * 8,
  isrRevalidateSeconds: Number(process.env.ISR_REVALIDATE_SECONDS ?? 60),
  rootDir: resolve("."),
  distClientDir: resolve("dist/client"),
  distSsrDir: resolve("dist/server"),
  distSsgDir: resolve("dist/ssg"),
  isrCacheDir: resolve(".cache/isr"),
}

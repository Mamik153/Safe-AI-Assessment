import { resolve } from "node:path"

export const serverConfig = {
  port: Number(process.env.PORT ?? 3000),
  apiPort: Number(process.env.API_PORT ?? 4001),
  authSecret:
    process.env.AUTH_SECRET ?? "safe-ai-ops-dev-signing-secret-change-in-prod",
  sessionCookieName: "safeai_session",
  sessionTtlSeconds: 60 * 60 * 8,
  isrRevalidateSeconds: Number(process.env.ISR_REVALIDATE_SECONDS ?? 60),
  rootDir: resolve(import.meta.dirname, "../.."),
  distClientDir: resolve(import.meta.dirname, "../../dist/client"),
  distSsrDir: resolve(import.meta.dirname, "../../dist/server"),
  distSsgDir: resolve(import.meta.dirname, "../../dist/ssg"),
  isrCacheDir: resolve(import.meta.dirname, "../../.cache/isr"),
}

import type { MiddlewareHandler } from "hono"
import { serverConfig } from "../config/env"
import { parseCookieHeader, verifySessionToken } from "../services/auth.service"
import type { AuthUser } from "../../src/features/auth/types/auth.types"

export interface AppVariables {
  user: AuthUser | null
}

export const attachSessionMiddleware: MiddlewareHandler<{
  Variables: AppVariables
}> = async (c, next) => {
  const token = parseCookieHeader(
    c.req.header("cookie"),
    serverConfig.sessionCookieName
  )
  c.set("user", verifySessionToken(token))
  await next()
}

export const requireAuthMiddleware: MiddlewareHandler<{
  Variables: AppVariables
}> = async (c, next) => {
  const user = c.get("user")
  if (!user) {
    return c.json(
      {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message: "Authentication required. Please sign in first.",
        },
      },
      401
    )
  }
  await next()
}

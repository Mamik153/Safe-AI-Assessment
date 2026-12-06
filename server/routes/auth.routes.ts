import { Hono } from "hono"
import { setCookie, deleteCookie } from "hono/cookie"
import { serverConfig } from "../config/env"
import type { AppVariables } from "../middleware/auth"
import { verifyUserCredentials } from "../repositories/auth.repository"
import { createSessionToken } from "../services/auth.service"
import { sendApiSuccess } from "./response"
import type { SessionState } from "../../src/features/auth/types/auth.types"

export const authRoutes = new Hono<{ Variables: AppVariables }>()

authRoutes.get("/session", (c) => {
  c.header("Cache-Control", "private, no-store")
  const user = c.get("user")
  const state: SessionState = {
    authenticated: Boolean(user),
    user,
  }
  return sendApiSuccess(c, state)
})

authRoutes.post("/login", async (c) => {
  c.header("Cache-Control", "private, no-store")
  const body = (await c.req.json().catch(() => null)) as {
    email?: string
    password?: string
  } | null

  if (!body?.email || !body?.password) {
    return c.json(
      {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Email and password are required.",
        },
      },
      400
    )
  }

  const user = verifyUserCredentials(body.email, body.password)
  if (!user) {
    return c.json(
      {
        ok: false,
        error: {
          code: "INVALID_CREDENTIALS",
          message: "Invalid email or password.",
        },
      },
      401
    )
  }

  const isHttps =
    c.req.header("x-forwarded-proto") === "https" ||
    c.req.url.startsWith("https://")

  const token = createSessionToken(user)
  setCookie(c, serverConfig.sessionCookieName, token, {
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
    maxAge: serverConfig.sessionTtlSeconds,
    secure: isHttps,
  })

  return sendApiSuccess(c, {
    authenticated: true,
    user,
  } satisfies SessionState)
})

authRoutes.post("/logout", (c) => {
  c.header("Cache-Control", "private, no-store")
  deleteCookie(c, serverConfig.sessionCookieName, { path: "/" })
  return sendApiSuccess(c, {
    authenticated: false,
    user: null,
  } satisfies SessionState)
})

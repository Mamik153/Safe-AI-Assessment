import { createHmac, timingSafeEqual } from "node:crypto"
import { serverConfig } from "../config/env"
import { findUserById } from "../repositories/auth.repository"
import type { AuthUser } from "../../src/features/auth/types/auth.types"

interface SessionPayload {
  uid: string
  exp: number
}

function signPayload(encodedPayload: string): string {
  return createHmac("sha256", serverConfig.authSecret)
    .update(encodedPayload)
    .digest("base64url")
}

export function createSessionToken(user: AuthUser): string {
  const payload: SessionPayload = {
    uid: user.id,
    exp: Math.floor(Date.now() / 1000) + serverConfig.sessionTtlSeconds,
  }
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString(
    "base64url"
  )
  const signature = signPayload(encoded)
  return `${encoded}.${signature}`
}

export function verifySessionToken(token: string | undefined): AuthUser | null {
  if (!token) {
    return null
  }
  const parts = token.split(".")
  if (parts.length !== 2) {
    return null
  }

  const [encoded, providedSig] = parts
  if (!encoded || !providedSig) {
    return null
  }

  const expectedSig = signPayload(encoded)
  const providedBuf = Buffer.from(providedSig, "utf8")
  const expectedBuf = Buffer.from(expectedSig, "utf8")

  if (
    providedBuf.length !== expectedBuf.length ||
    !timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload
    if (!parsed.uid || typeof parsed.exp !== "number") {
      return null
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null
    }
    return findUserById(parsed.uid)
  } catch {
    return null
  }
}

export function parseCookieHeader(
  cookieHeader: string | undefined,
  name: string
): string | undefined {
  if (!cookieHeader) {
    return undefined
  }
  const pairs = cookieHeader.split(";")
  for (const pair of pairs) {
    const idx = pair.indexOf("=")
    if (idx === -1) continue
    const key = pair.slice(0, idx).trim()
    if (key === name) {
      return decodeURIComponent(pair.slice(idx + 1).trim())
    }
  }
  return undefined
}

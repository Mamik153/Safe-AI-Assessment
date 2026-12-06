import { serverConfig } from "../config/env"
import type { AppRoutePath, RenderStrategy } from "../../src/types/api"

export type { AppRoutePath }

export interface RouteRenderConfig {
  path: AppRoutePath
  strategy: RenderStrategy
  revalidateSeconds?: number
  reason: string
}

export const ROUTE_STRATEGIES: Record<AppRoutePath, RouteRenderConfig> = {
  "/": {
    path: "/",
    strategy: "ISR",
    revalidateSeconds: serverConfig.isrRevalidateSeconds,
    reason: "The public sample edition is shared across readers.",
  },
  "/methodology": {
    path: "/methodology",
    strategy: "SSG",
    reason:
      "The data guide is built from the measurement notes at deployment.",
  },
  "/live": {
    path: "/live",
    strategy: "SSR",
    reason:
      "The latest sample readings include review state and session-specific controls.",
  },
  "/login": {
    path: "/login",
    strategy: "SSR",
    reason:
      "Authentication entry inspects the current HttpOnly session cookie on every request.",
  },
}

export function resolveRouteConfig(pathname: string): RouteRenderConfig {
  const normalized = pathname === "/" ? "/" : pathname.replace(/\/+$/, "")
  if (normalized in ROUTE_STRATEGIES) {
    return ROUTE_STRATEGIES[normalized as AppRoutePath]
  }
  return ROUTE_STRATEGIES["/"]
}

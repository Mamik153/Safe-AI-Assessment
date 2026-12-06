import type { ServerResponse } from "node:http"
import type { Connect, Plugin } from "vite"
import { serverConfig } from "../config/env"
import { createApiApp } from "../app"
import { parseCookieHeader, verifySessionToken } from "../services/auth.service"
import { IsrCacheEngine } from "./isr-cache"
import {
  injectRenderedHtml,
  loadInitialDataForRoute,
  type InitialAppState,
} from "./page-data-loader"
import { resolveRouteConfig } from "./strategies"
import type { RenderMeta } from "../../src/types/api"

async function readRequestBody(req: Connect.IncomingMessage): Promise<Buffer> {
  const chunks: Buffer[] = []
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk)
  }
  return Buffer.concat(chunks)
}

async function sendWebResponse(
  res: ServerResponse,
  webResponse: Response
): Promise<void> {
  res.statusCode = webResponse.status
  webResponse.headers.forEach((value, key) => {
    res.setHeader(key, value)
  })
  const arrayBuffer = await webResponse.arrayBuffer()
  res.end(Buffer.from(arrayBuffer))
}

export const sharedDevIsrCache = new IsrCacheEngine()

export function safeAiFullStackPlugin(): Plugin {
  const apiApp = createApiApp()

  return {
    name: "safe-ai-fullstack-ssr-api",
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const rawUrl = req.url ?? "/"
        const url = new URL(rawUrl, "http://localhost")

        if (url.pathname.replace(/\/+$/, "") === "/ops") {
          res.writeHead(308, { Location: "/" + url.search }).end()
          return
        }

        // 1. Data API Server routes (/api/v1/*)
        if (url.pathname.startsWith("/api/v1")) {
          if (url.pathname === "/api/v1/revalidate" && req.method === "POST") {
            const token = parseCookieHeader(
              req.headers.cookie,
              serverConfig.sessionCookieName
            )
            const user = verifySessionToken(token)
            if (!user || user.role !== "ops_lead") {
              res.statusCode = 403
              res.setHeader("Content-Type", "application/json")
              res.end(
                JSON.stringify({
                  ok: false,
                  error: {
                    code: "FORBIDDEN",
                    message: "Operations Lead sign-in required to revalidate ISR cache.",
                  },
                })
              )
              return
            }
            const cleared = sharedDevIsrCache.invalidate()
            res.statusCode = 200
            res.setHeader("Content-Type", "application/json")
            res.end(
              JSON.stringify({
                ok: true,
                data: { revalidated: true, entriesCleared: cleared },
              })
            )
            return
          }

          const strippedPath = url.pathname.replace(/^\/api\/v1/, "") || "/"
          const apiUrl = new URL(`${strippedPath}${url.search}`, url.origin)
          const headers = new Headers()
          for (const [key, value] of Object.entries(req.headers)) {
            if (Array.isArray(value)) {
              value.forEach((v) => headers.append(key, v))
            } else if (typeof value === "string") {
              headers.set(key, value)
            }
          }
          const method = req.method ?? "GET"
          const body =
            method === "GET" || method === "HEAD"
              ? undefined
              : await readRequestBody(req)
          const webReq = new Request(apiUrl.toString(), {
            method,
            headers,
            body: body ? new Uint8Array(body) : undefined,
          })
          const webRes = await apiApp.fetch(webReq)
          await sendWebResponse(res, webRes)
          return
        }

        // Skip Vite internals, assets, and non-HTML requests
        if (
          url.pathname.startsWith("/@") ||
          url.pathname.startsWith("/src/") ||
          url.pathname.startsWith("/node_modules/") ||
          /\.[a-zA-Z0-9]+$/.test(url.pathname) ||
          req.method !== "GET"
        ) {
          next()
          return
        }

        try {
          const fs = await import("node:fs/promises")
          const { resolve } = await import("node:path")
          const rawTemplate = await fs.readFile(
            resolve(server.config.root, "index.html"),
            "utf8"
          )
          const template = await server.transformIndexHtml(rawUrl, rawTemplate)
          const { renderApp } = (await server.ssrLoadModule(
            "/src/entry-server.tsx"
          )) as {
            renderApp: (state: InitialAppState) => string
          }

          const routeConfig = resolveRouteConfig(url.pathname)
          const token = parseCookieHeader(
            req.headers.cookie,
            serverConfig.sessionCookieName
          )
          const user = verifySessionToken(token)

          const renderRouteHtml = async (
            cacheStatus: RenderMeta["cacheStatus"]
          ) => {
            const renderedAt = new Date().toISOString()
            const renderMeta: RenderMeta = {
              strategy: routeConfig.strategy,
              route: routeConfig.path,
              reason: routeConfig.reason,
              renderedAt,
              revalidateSeconds: routeConfig.revalidateSeconds,
              cacheStatus,
            }
            // SSG & ISR shells do not embed user-specific session cookies into shared HTML
            const sessionForRender =
              routeConfig.strategy === "SSR"
                ? { authenticated: Boolean(user), user }
                : { authenticated: false, user: null }

            const initialState = loadInitialDataForRoute({
              route: routeConfig.path,
              searchParams: url.searchParams,
              session: sessionForRender,
              renderMeta,
            })
            const appHtml = renderApp(initialState)
            return {
              html: injectRenderedHtml(template, appHtml, initialState),
              renderedAt,
            }
          }

          if (routeConfig.strategy === "ISR" && !url.search) {
            const cacheKey = `${routeConfig.path}${url.search}`
            const result = await sharedDevIsrCache.resolve(
              cacheKey,
              routeConfig.revalidateSeconds ?? 60,
              () => renderRouteHtml("HIT")
            )
            res.statusCode = 200
            res.setHeader("Content-Type", "text/html; charset=utf-8")
            res.setHeader("X-Render-Strategy", "ISR")
            res.setHeader("X-Cache", result.cacheStatus ?? "MISS")
            res.setHeader(
              "Cache-Control",
              `public, max-age=0, s-maxage=${routeConfig.revalidateSeconds ?? 60}, stale-while-revalidate=${routeConfig.revalidateSeconds ?? 60}`
            )
            res.end(result.html)
            return
          }

          const cacheStatus =
            routeConfig.strategy === "SSG" ? "STATIC" : "DYNAMIC"
          const rendered = await renderRouteHtml(cacheStatus)

          res.statusCode = 200
          res.setHeader("Content-Type", "text/html; charset=utf-8")
          res.setHeader("X-Render-Strategy", routeConfig.strategy)
          res.setHeader("X-Cache", cacheStatus)
          res.setHeader(
            "Cache-Control",
            routeConfig.strategy === "SSG"
              ? "public, max-age=3600"
              : "private, no-store"
          )
          res.end(rendered.html)
        } catch (err) {
          server.ssrFixStacktrace(err as Error)
          next(err)
        }
      })
    },
  }
}

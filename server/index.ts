import { readFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { extname, resolve } from "node:path"
import { serve } from "@hono/node-server"
import { Hono } from "hono"
import { createApiApp } from "./app"
import { serverConfig } from "./config/env"
import { parseCookieHeader, verifySessionToken } from "./services/auth.service"
import { IsrCacheEngine } from "./rendering/isr-cache"
import {
  injectRenderedHtml,
  loadInitialDataForRoute,
  type InitialAppState,
} from "./rendering/page-data-loader"
import { resolveRouteConfig } from "./rendering/strategies"
import type { RenderMeta } from "../src/types/api"

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
}

async function createProductionServer() {
  const app = new Hono()
  const isrCache = new IsrCacheEngine()

  const templatePath = resolve(serverConfig.distClientDir, "index.html")
  const templateHtml = await readFile(templatePath, "utf8")

  const ssrEntryPath = resolve(serverConfig.distSsrDir, "entry-server.js")
  const { renderApp } = (await import(ssrEntryPath)) as {
    renderApp: (state: InitialAppState) => string
  }

  // Seed ISR cache from build-time pre-rendered HTML if available
  const snapshot = resolve(serverConfig.distSsgDir, "index.html")
  if (existsSync(snapshot)) isrCache.seed("/", await readFile(snapshot, "utf8"))

  // Mount Data API Server (/api/v1/*)
  const apiApp = createApiApp()
  apiApp.post("/revalidate", (c) => {
    const token = parseCookieHeader(
      c.req.header("cookie"),
      serverConfig.sessionCookieName
    )
    const user = verifySessionToken(token)
    if (!user || user.role !== "ops_lead") {
      return c.json(
        {
          ok: false,
          error: {
            code: "FORBIDDEN",
            message: "Operations Lead sign-in required to revalidate ISR cache.",
          },
        },
        403
      )
    }
    const entriesCleared = isrCache.invalidate()
    return c.json({
      ok: true,
      data: { revalidated: true, entriesCleared },
    })
  })
  app.route("/api/v1", apiApp)

  // Serve built client static assets (/assets/*, /vite.svg, etc.)
  app.get("/assets/*", async (c) => {
    const relativePath = c.req.path.replace(/^\/+/, "")
    const filePath = resolve(serverConfig.distClientDir, relativePath)
    if (!filePath.startsWith(serverConfig.distClientDir) || !existsSync(filePath)) {
      return c.notFound()
    }
    const content = await readFile(filePath)
    const ext = extname(filePath)
    return new Response(content, {
      headers: {
        "Content-Type": CONTENT_TYPES[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    })
  })

  app.get("/vite.svg", async (c) => {
    const filePath = resolve(serverConfig.distClientDir, "vite.svg")
    if (!existsSync(filePath)) return c.notFound()
    const content = await readFile(filePath)
    return new Response(content, {
      headers: { "Content-Type": "image/svg+xml" },
    })
  })

  // Render pages with SSG, ISR, or SSR based on route data kind
  app.get("*", async (c) => {
    const url = new URL(c.req.url)
    if (url.pathname.replace(/\/+$/, "") === "/ops") return c.redirect("/" + url.search, 308)
    const routeConfig = resolveRouteConfig(url.pathname)

    // SSG: serve build-time static HTML directly
    if (routeConfig.strategy === "SSG") {
      const ssgPath = resolve(
        serverConfig.distSsgDir,
        routeConfig.path.replace(/^\//, ""),
        "index.html"
      )
      if (existsSync(ssgPath)) {
        const html = await readFile(ssgPath, "utf8")
        return new Response(html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "X-Render-Strategy": "SSG",
            "X-Cache": "STATIC",
            "Cache-Control": "public, max-age=3600",
          },
        })
      }
    }

    const token = parseCookieHeader(
      c.req.header("cookie"),
      serverConfig.sessionCookieName
    )
    const user = verifySessionToken(token)

    const renderRoute = async (cacheStatus: RenderMeta["cacheStatus"]) => {
      const renderedAt = new Date().toISOString()
      const renderMeta: RenderMeta = {
        strategy: routeConfig.strategy,
        route: routeConfig.path,
        reason: routeConfig.reason,
        renderedAt,
        revalidateSeconds: routeConfig.revalidateSeconds,
        cacheStatus,
      }
      const sessionForRender =
        routeConfig.strategy === "SSR"
          ? { authenticated: Boolean(user), user }
          : { authenticated: false, user: null }

      const state = loadInitialDataForRoute({
        route: routeConfig.path,
        searchParams: url.searchParams,
        session: sessionForRender,
        renderMeta,
      })
      const appHtml = renderApp(state)
      return {
        html: injectRenderedHtml(templateHtml, appHtml, state),
        renderedAt,
      }
    }

    // ISR: stale-while-revalidate cached HTML
    if (routeConfig.strategy === "ISR" && !url.search) {
      const cacheKey = `${routeConfig.path}${url.search}`
      const ttl = routeConfig.revalidateSeconds ?? 60
      const result = await isrCache.resolve(cacheKey, ttl, () =>
        renderRoute("HIT")
      )
      return new Response(result.html, {
        headers: {
          "Content-Type": "text/html; charset=utf-8",
          "X-Render-Strategy": "ISR",
          "X-Cache": result.cacheStatus ?? "MISS",
          "Cache-Control": `public, max-age=0, s-maxage=${ttl}, stale-while-revalidate=${ttl}`,
        },
      })
    }

    // SSR: dynamic per-request HTML with session context
    const rendered = await renderRoute("DYNAMIC")
    return new Response(rendered.html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "X-Render-Strategy": routeConfig.strategy,
        "X-Cache": routeConfig.strategy === "SSG" ? "STATIC" : "DYNAMIC",
        "Cache-Control": "private, no-store",
      },
    })
  })

  return app
}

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

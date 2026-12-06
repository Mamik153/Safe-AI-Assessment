import { mkdir, readFile, writeFile } from "node:fs/promises"
import { resolve } from "node:path"
import { serverConfig } from "../server/config/env"
import {
  injectRenderedHtml,
  loadInitialDataForRoute,
  type InitialAppState,
} from "../server/rendering/page-data-loader"
import { ROUTE_STRATEGIES, type AppRoutePath } from "../server/rendering/strategies"
import type { RenderMeta } from "../src/types/api"

async function runPrerender() {
  const templatePath = resolve(serverConfig.distClientDir, "index.html")
  const template = await readFile(templatePath, "utf8")

  const ssrEntryPath = resolve(serverConfig.distSsrDir, "entry-server.js")
  const { renderApp } = (await import(ssrEntryPath)) as {
    renderApp: (state: InitialAppState) => string
  }

  const prerenderTargets: Array<{
    route: AppRoutePath
    outFile: string
    cacheStatus: RenderMeta["cacheStatus"]
  }> = [
    {
      route: "/methodology",
      outFile: resolve(serverConfig.distSsgDir, "methodology/index.html"),
      cacheStatus: "STATIC",
    },
    {
      route: "/",
      outFile: resolve(serverConfig.distSsgDir, "index.html"),
      cacheStatus: "HIT",
    },
  ]

  for (const target of prerenderTargets) {
    const routeConfig = ROUTE_STRATEGIES[target.route]
    const renderMeta: RenderMeta = {
      strategy: routeConfig.strategy,
      route: routeConfig.path,
      reason: routeConfig.reason,
      renderedAt: new Date().toISOString(),
      revalidateSeconds: routeConfig.revalidateSeconds,
      cacheStatus: target.cacheStatus,
    }
    const state = loadInitialDataForRoute({
      route: target.route,
      searchParams: new URLSearchParams(),
      session: { authenticated: false, user: null },
      renderMeta,
    })
    const appHtml = renderApp(state)
    const html = injectRenderedHtml(template, appHtml, state)

    await mkdir(resolve(target.outFile, ".."), { recursive: true })
    await writeFile(target.outFile, html, "utf8")
    console.log(
      `[prerender] Built ${routeConfig.strategy} snapshot for ${target.route} -> ${target.outFile}`
    )
  }
}

runPrerender().catch((err) => {
  console.error("[prerender] Failed:", err)
  process.exit(1)
})

import { StrictMode } from "react"
import { createRoot, hydrateRoot } from "react-dom/client"
import "./index.css"
import { App } from "./app/App"
import { readHydratedStateFromDom } from "./hooks/use-initial-state"
import type { InitialAppState } from "./types/api"

const hydratedState: InitialAppState = readHydratedStateFromDom() ?? {
  route: "/",
  renderMeta: {
    strategy: "ISR",
    route: "/",
    reason: "Client fallback hydration.",
    renderedAt: new Date().toISOString(),
  },
  session: { authenticated: false, user: null },
}

const rootElement = document.getElementById("root")!

const appTree = (
  <StrictMode>
    <App
      initialState={hydratedState}
      initialSearch={window.location.search}
    />
  </StrictMode>
)

if (rootElement.hasChildNodes() && rootElement.innerHTML.trim() !== "<!--app-html-->") {
  hydrateRoot(rootElement, appTree)
} else {
  createRoot(rootElement).render(appTree)
}

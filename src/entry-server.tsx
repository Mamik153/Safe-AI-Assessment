import { renderToString } from "react-dom/server"
import { App } from "./app/App"
import type { InitialAppState } from "./types/api"

export function renderApp(initialState: InitialAppState): string {
  return renderToString(<App initialState={initialState} initialSearch={initialState.search} />)
}

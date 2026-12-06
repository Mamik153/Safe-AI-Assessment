import * as React from "react"
import type { InitialAppState } from "@/types/api"

const InitialStateContext = React.createContext<InitialAppState | null>(null)

export function InitialStateProvider({
  value,
  children,
}: {
  value: InitialAppState
  children: React.ReactNode
}) {
  return (
    <InitialStateContext.Provider value={value}>
      {children}
    </InitialStateContext.Provider>
  )
}

export function useInitialState(): InitialAppState | null {
  return React.useContext(InitialStateContext)
}

export function readHydratedStateFromDom(): InitialAppState | null {
  if (typeof document === "undefined") {
    return null
  }
  const el = document.getElementById("__INITIAL_STATE__")
  if (!el?.textContent) {
    return null
  }
  try {
    return JSON.parse(el.textContent) as InitialAppState
  } catch {
    return null
  }
}

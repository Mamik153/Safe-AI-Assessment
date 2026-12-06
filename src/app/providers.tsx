import * as React from "react"
import { TooltipProvider } from "@/components/ui/tooltip"
import { AuthProvider } from "@/features/auth"
import { InitialStateProvider } from "@/hooks/use-initial-state"
import { RouterProvider } from "./router"
import type { InitialAppState } from "@/types/api"

export function AppProviders({
  initialState,
  initialSearch = "",
  children,
}: {
  initialState: InitialAppState
  initialSearch?: string
  children: React.ReactNode
}) {
  return (
    <InitialStateProvider value={initialState}>
      <TooltipProvider>
        <RouterProvider
          initialPath={initialState.route}
          initialSearch={initialSearch}
        >
          <AuthProvider>{children}</AuthProvider>
        </RouterProvider>
      </TooltipProvider>
    </InitialStateProvider>
  )
}

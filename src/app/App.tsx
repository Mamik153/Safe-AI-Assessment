import { DailyBrief } from "@/features/daily-brief/DailyBrief"
import { PageShell } from "@/components/layout/PageShell"
import { LoginCard } from "@/features/auth"
import { LiveStatusView } from "@/features/live-telemetry"
import { MethodologyView } from "@/features/methodology"
import type { InitialAppState } from "@/types/api"
import { AppProviders } from "./providers"
import { useAppRouter } from "./router"

function ActiveRouteView() {
  const { pathname, navigate } = useAppRouter()
  return (
    <PageShell>
      {pathname === "/methodology" ? (
        <MethodologyView />
      ) : pathname === "/live" ? (
        <LiveStatusView />
      ) : pathname === "/login" ? (
        <div className="flex justify-center py-8">
          <LoginCard onSuccess={() => navigate("/live")} />
        </div>
      ) : (
        <DailyBrief />
      )}
    </PageShell>
  )
}

export function App({
  initialState,
  initialSearch = "",
}: {
  initialState: InitialAppState
  initialSearch?: string
}) {
  return (
    <AppProviders initialState={initialState} initialSearch={initialSearch}>
      <ActiveRouteView />
    </AppProviders>
  )
}

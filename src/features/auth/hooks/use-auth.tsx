import * as React from "react"
import { useInitialState } from "@/hooks/use-initial-state"
import { authApi } from "../api/auth.api"
import type { LoginCredentials, SessionState } from "../types/auth.types"

interface AuthContextValue extends SessionState {
  isLoading: boolean
  error: string | null
  login: (credentials: LoginCredentials) => Promise<boolean>
  logout: () => Promise<void>
  refreshSession: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialState = useInitialState()
  const [session, setSession] = React.useState<SessionState>(
    () => initialState?.session ?? { authenticated: false, user: null }
  )
  const [isLoading, setIsLoading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const refreshSession = React.useCallback(async () => {
    try {
      const next = await authApi.getSession()
      setSession(next)
    } catch {
      // Keep current session state on transient network error
    }
  }, [])

  React.useEffect(() => {
    // ISR/SSG pages intentionally omit user cookies from shared HTML; hydrate session client-side
    if (initialState?.renderMeta.strategy === "SSR") {
      return
    }
    let active = true
    authApi
      .getSession()
      .then((next) => {
        if (active) {
          setSession(next)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [initialState?.renderMeta.strategy])

  const login = React.useCallback(async (credentials: LoginCredentials) => {
    setIsLoading(true)
    setError(null)
    try {
      const next = await authApi.login(credentials)
      setSession(next)
      return true
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed.")
      return false
    } finally {
      setIsLoading(false)
    }
  }, [])

  const logout = React.useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const next = await authApi.logout()
      setSession(next)
    } finally {
      setIsLoading(false)
    }
  }, [])

  const value = React.useMemo(
    () => ({
      ...session,
      isLoading,
      error,
      login,
      logout,
      refreshSession,
    }),
    [session, isLoading, error, login, logout, refreshSession]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = React.useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider")
  }
  return ctx
}

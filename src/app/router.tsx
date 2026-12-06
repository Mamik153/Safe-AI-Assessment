import * as React from "react"
import type { AppRoutePath } from "@/types/api"

interface RouterContextValue {
  pathname: AppRoutePath
  search: string
  navigate: (to: string) => void
  replaceQuery: (params: URLSearchParams) => void
}

const RouterContext = React.createContext<RouterContextValue | null>(null)

function normalizeRoutePath(rawPath: string): AppRoutePath {
  const cleaned = rawPath === "/" ? "/" : rawPath.replace(/\/+$/, "")
  if (
    cleaned === "/methodology" ||
    cleaned === "/live" ||
    cleaned === "/login"
  ) {
    return cleaned
  }
  return "/"
}

export function RouterProvider({
  initialPath,
  initialSearch = "",
  children,
}: {
  initialPath: AppRoutePath
  initialSearch?: string
  children: React.ReactNode
}) {
  const [locationState, setLocationState] = React.useState<{
    pathname: AppRoutePath
    search: string
  }>(() => ({
    pathname:
      typeof window !== "undefined"
        ? normalizeRoutePath(window.location.pathname)
        : initialPath,
    search: typeof window !== "undefined" ? window.location.search : initialSearch,
  }))

  React.useEffect(() => {
    const onPopState = () => {
      setLocationState({
        pathname: normalizeRoutePath(window.location.pathname),
        search: window.location.search,
      })
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  const navigate = React.useCallback((to: string) => {
    if (typeof window === "undefined") return
    const url = new URL(to, window.location.origin)
    if (url.pathname.replace(/\/+$/, "") === "/ops") url.pathname = "/"
    window.history.pushState({}, "", `${url.pathname}${url.search}`)
    setLocationState({
      pathname: normalizeRoutePath(url.pathname),
      search: url.search,
    })
  }, [])

  const replaceQuery = React.useCallback((params: URLSearchParams) => {
    if (typeof window === "undefined") return
    const queryString = params.toString()
    const nextSearch = queryString ? `?${queryString}` : ""
    const nextUrl = `${window.location.pathname}${nextSearch}`
    window.history.replaceState({}, "", nextUrl)
    setLocationState((prev) => ({
      ...prev,
      search: nextSearch,
    }))
  }, [])

  const value = React.useMemo(
    () => ({
      pathname: locationState.pathname,
      search: locationState.search,
      navigate,
      replaceQuery,
    }),
    [locationState, navigate, replaceQuery]
  )

  return (
    <RouterContext.Provider value={value}>{children}</RouterContext.Provider>
  )
}

export function useAppRouter(): RouterContextValue {
  const ctx = React.useContext(RouterContext)
  if (!ctx) {
    throw new Error("useAppRouter must be used inside RouterProvider")
  }
  return ctx
}

import { useEffect, useState } from "react"
import { apiRequest } from "@/lib/api-client"

// Each widget hydrates and fetches only its own endpoint and query.
export function useBriefResource<T>(
  path: string,
  initialPath: string,
  data?: T,
  error?: string
) {
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState({ key: "0:" + initialPath, data, error })
  const key = attempt + ":" + path
  const settled = key === result.key && Boolean(result.data || result.error)
  useEffect(() => {
    if (settled) return
    const controller = new AbortController()
    apiRequest<T>(path, { signal: controller.signal })
      .then((data) => {
        if (!controller.signal.aborted)
          setResult({ key, data, error: undefined })
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted)
          setResult({ key, error: err.message, data: undefined })
      })
    return () => controller.abort()
  }, [path, key, settled])
  return {
    data: result.data,
    error: settled ? result.error : undefined,
    loading: !settled,
    retry: () => setAttempt((n) => n + 1),
  }
}

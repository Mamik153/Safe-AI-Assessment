import type { ApiErrorResponse, ApiResponse } from "@/types/api"

const API_BASE =
  (import.meta.env.VITE_API_ORIGIN?.replace(/\/+$/, "") ?? "") + "/api/v1"

export class ApiClientError extends Error {
  readonly code: string
  readonly status: number

  constructor(message: string, code: string, status: number) {
    super(message)
    this.name = "ApiClientError"
    this.code = code
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`
  const response = await fetch(`${API_BASE}${normalizedPath}`, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    ...init,
  })

  const json = (await response.json().catch(() => null)) as
    | ApiResponse<T>
    | ApiErrorResponse
    | null

  if (!response.ok || !json || !json.ok) {
    const errPayload = json && !json.ok ? json.error : null
    throw new ApiClientError(
      errPayload?.message ?? `Request failed with status ${response.status}`,
      errPayload?.code ?? "HTTP_ERROR",
      response.status
    )
  }

  return json.data
}

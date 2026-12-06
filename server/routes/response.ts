import type { Context } from "hono"
import { randomUUID } from "node:crypto"
import type { ApiResponse } from "../../src/types/api"

export function sendApiSuccess<T>(
  c: Context,
  data: T,
  status: 200 | 201 = 200
) {
  const payload: ApiResponse<T> = {
    ok: true,
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId: randomUUID(),
      source: "safe-ai-data-api",
    },
  }
  return c.json(payload, status)
}

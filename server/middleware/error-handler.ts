import type { ErrorHandler } from "hono"

export const apiErrorHandler: ErrorHandler = (err, c) => {
  console.error("[API Error]", err)
  return c.json(
    {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          err instanceof Error ? err.message : "An unexpected error occurred.",
      },
    },
    500
  )
}

import { Hono } from "hono"
import { measurementNotes } from "../../src/features/methodology/notes"
import { sendApiSuccess } from "./response"
export const methodologyRoutes = new Hono().get("/", c => sendApiSuccess(c, measurementNotes))

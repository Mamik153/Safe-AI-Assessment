import { getRequestListener } from "@hono/node-server"
import { createProductionServer } from "./index"

const app = createProductionServer()
export default getRequestListener(async (request) => (await app).fetch(request))

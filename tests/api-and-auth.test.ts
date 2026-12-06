import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { Hono } from "hono"
import { createApiApp } from "../server/app"

function createTestRoot() {
  const root = new Hono()
  root.route("/api/v1", createApiApp())
  return root
}

describe("Data API & Sample Auth", () => {
  it("serves health, 8 services, and filtered 30d usage dashboard", async () => {
    const app = createTestRoot()

    const healthRes = await app.request("/api/v1/health")
    assert.equal(healthRes.status, 200)

    const servicesRes = await app.request("/api/v1/services")
    assert.equal(servicesRes.status, 200)
    const servicesJson = (await servicesRes.json()) as {
      ok: boolean
      data: Array<{ id: string }>
    }
    assert.equal(servicesJson.ok, true)
    assert.equal(servicesJson.data.length, 8)

    const dashRes = await app.request(
      "/api/v1/usage/dashboard?service=search&window=7"
    )
    assert.equal(dashRes.status, 200)
    const { data } = (await dashRes.json()) as {
      data: { breakdown: { service: string }[] }
    }
    assert.deepEqual(
      data.breakdown.map((s) => s.service),
      ["search"]
    )
    assert.ok(servicesJson.data.some((s) => s.id === "web-gateway"))
  })

  it("enforces signed session auth and role permissions on alert acknowledgements", async () => {
    const app = createTestRoot()

    // Unauthenticated ack fails with 401
    const unauthAck = await app.request("/api/v1/usage/alerts/search/ack", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note: "test" }),
    })
    assert.equal(unauthAck.status, 401)

    // Viewer login -> 403 on ack
    const viewerLogin = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "devon.patel@safeai.ops",
        password: "viewer-2026",
      }),
    })
    assert.equal(viewerLogin.status, 200)
    const viewerCookie = viewerLogin.headers.get("set-cookie") ?? ""
    assert.ok(viewerCookie.includes("safeai_session="))

    const viewerAck = await app.request("/api/v1/usage/alerts/search/ack", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: viewerCookie.split(";")[0] ?? "",
      },
      body: JSON.stringify({ note: "attempt" }),
    })
    assert.equal(viewerAck.status, 403)

    // Ops Lead login -> 200 on ack and delete
    const opsLogin = await app.request("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "maya.chen@safeai.ops",
        password: "ops-morning-2026",
      }),
    })
    assert.equal(opsLogin.status, 200)
    const opsCookie =
      (opsLogin.headers.get("set-cookie") ?? "").split(";")[0] ?? ""

    const opsAck = await app.request("/api/v1/usage/alerts/search/ack", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: opsCookie,
      },
      body: JSON.stringify({ note: "Investigating upstream latency" }),
    })
    assert.equal(opsAck.status, 200)

    const clearAck = await app.request("/api/v1/usage/alerts/search/ack", {
      method: "DELETE",
      headers: { Cookie: opsCookie },
    })
    assert.equal(clearAck.status, 200)
  })
})

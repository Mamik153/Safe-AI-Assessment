import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { IsrCacheEngine } from "../server/rendering/isr-cache"

describe("IsrCacheEngine", () => {
  it("serves HIT within TTL, STALE while revalidating after TTL, and supports invalidation", async () => {
    const cache = new IsrCacheEngine()
    let renderCount = 0

    const renderFn = async () => {
      renderCount += 1
      return {
        html: `<html>render-${renderCount}</html>`,
        renderedAt: new Date().toISOString(),
      }
    }

    const first = await cache.resolve("/", 60, renderFn)
    assert.equal(first.cacheStatus, "MISS")
    assert.equal(first.html, "<html>render-1</html>")

    const second = await cache.resolve("/", 60, renderFn)
    assert.equal(second.cacheStatus, "HIT")
    assert.equal(second.html, "<html>render-1</html>")
    assert.equal(renderCount, 1)

    // Force immediate staleness with revalidateSeconds = 0
    const third = await cache.resolve("/", 0, renderFn)
    assert.equal(third.cacheStatus, "STALE")
    assert.equal(third.html, "<html>render-1</html>")

    // Wait a tick for background revalidation to finish
    await new Promise((r) => setTimeout(r, 20))
    const fourth = await cache.resolve("/", 60, renderFn)
    assert.equal(fourth.cacheStatus, "HIT")
    assert.equal(fourth.html, "<html>render-2</html>")

    const cleared = cache.invalidate("/")
    assert.equal(cleared, 1)
  })
})

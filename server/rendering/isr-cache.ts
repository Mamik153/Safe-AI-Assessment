import type { CacheStatus } from "../../src/types/api"

interface CacheEntry {
  html: string
  renderedAt: string
  createdAtMs: number
}

export interface IsrResult {
  html: string
  renderedAt: string
  cacheStatus: CacheStatus
}

export class IsrCacheEngine {
  private readonly store = new Map<string, CacheEntry>()
  private readonly inflight = new Map<string, Promise<CacheEntry>>()

  seed(key: string, html: string, renderedAt = new Date().toISOString()): void {
    this.store.set(key, {
      html,
      renderedAt,
      createdAtMs: Date.now(),
    })
  }

  invalidate(keyPrefix?: string): number {
    if (!keyPrefix) {
      const count = this.store.size
      this.store.clear()
      return count
    }
    let deleted = 0
    for (const key of this.store.keys()) {
      if (key === keyPrefix || key.startsWith(`${keyPrefix}?`)) {
        this.store.delete(key)
        deleted += 1
      }
    }
    return deleted
  }

  private async regenerate(
    key: string,
    renderFn: () => Promise<{ html: string; renderedAt: string }>
  ): Promise<CacheEntry> {
    const existingPromise = this.inflight.get(key)
    if (existingPromise) {
      return existingPromise
    }

    const promise = renderFn()
      .then((result) => {
        const entry: CacheEntry = {
          html: result.html,
          renderedAt: result.renderedAt,
          createdAtMs: Date.now(),
        }
        this.store.set(key, entry)
        return entry
      })
      .finally(() => {
        this.inflight.delete(key)
      })

    this.inflight.set(key, promise)
    return promise
  }

  async resolve(
    key: string,
    revalidateSeconds: number,
    renderFn: () => Promise<{ html: string; renderedAt: string }>
  ): Promise<IsrResult> {
    const existing = this.store.get(key)
    const ttlMs = revalidateSeconds * 1000

    if (existing) {
      const ageMs = Date.now() - existing.createdAtMs
      if (ageMs < ttlMs) {
        return {
          html: existing.html,
          renderedAt: existing.renderedAt,
          cacheStatus: "HIT",
        }
      }

      // Stale-While-Revalidate: serve cached HTML immediately, refresh in background
      void this.regenerate(key, renderFn).catch((err) => {
        console.error(`[ISR] Background revalidation failed for ${key}:`, err)
      })

      return {
        html: existing.html,
        renderedAt: existing.renderedAt,
        cacheStatus: "STALE",
      }
    }

    const fresh = await this.regenerate(key, renderFn)
    return {
      html: fresh.html,
      renderedAt: fresh.renderedAt,
      cacheStatus: "MISS",
    }
  }
}

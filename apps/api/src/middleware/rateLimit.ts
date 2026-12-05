export interface RateLimitResult {
  readonly allowed: boolean
  readonly remaining: number
  readonly retryAfterSeconds: number
}

export interface ExtractClientIpOptions {
  readonly trustProxy?: string
  readonly trustProxyHops?: number
  readonly socketAddress?: string | null
}

const MAX_BUCKETS = 20_000

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>()
  private readonly maxRequests: number
  private readonly windowMs: number
  private readonly pruneIntervalMs: number
  private lastPruneAt = 0

  constructor(maxRequests: number, windowMs: number, pruneIntervalMs?: number) {
    this.maxRequests = maxRequests
    this.windowMs = windowMs
    this.pruneIntervalMs =
      typeof pruneIntervalMs === "number" && Number.isFinite(pruneIntervalMs) && pruneIntervalMs > 0
        ? pruneIntervalMs
        : Math.max(1_000, Math.min(windowMs, 60_000))
  }

  getBucketCount(): number {
    return this.buckets.size
  }

  private maybePrune(now: number, cutoff: number): void {
    const overCap = this.buckets.size > MAX_BUCKETS
    const highWatermark = this.buckets.size > 5000
    const minInterval = highWatermark
      ? Math.min(5_000, this.pruneIntervalMs)
      : this.pruneIntervalMs
    if (!overCap && now - this.lastPruneAt < minInterval) {
      return
    }
    this.lastPruneAt = now
    for (const [k, list] of this.buckets.entries()) {
      if (list.length === 0 || list[list.length - 1]! <= cutoff) {
        this.buckets.delete(k)
      }
    }
    while (this.buckets.size > MAX_BUCKETS) {
      const oldestKey = this.buckets.keys().next().value
      if (oldestKey === undefined) break
      this.buckets.delete(oldestKey)
    }
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs
    const prev = this.buckets.get(key)
    let active: number[]
    if (!prev || prev.length === 0) {
      active = []
    } else if (prev[0]! > cutoff) {
      active = prev
    } else if (prev[prev.length - 1]! <= cutoff) {
      prev.length = 0
      active = prev
    } else if (prev[prev.length - 1]! <= now) {
      let firstValid = 0
      while (firstValid < prev.length && prev[firstValid]! <= cutoff) {
        firstValid += 1
      }
      if (firstValid > 0) {
        prev.splice(0, firstValid)
      }
      active = prev
    } else {
      active = prev.filter((ts) => ts > cutoff)
    }

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? now
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now)
      this.buckets.delete(key)
      this.buckets.set(key, active)
      this.maybePrune(now, cutoff)
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000)
      }
    }

    active.push(now)
    this.buckets.delete(key)
    this.buckets.set(key, active)
    this.maybePrune(now, cutoff)

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0
    }
  }
}

function sanitizeIp(raw: string | null | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!trimmed || trimmed.length > 128) return null
  return trimmed
}

function parseTrustProxyHops(raw: string | number | undefined): number {
  const n = typeof raw === "number" ? raw : Number(raw ?? 1)
  if (!Number.isFinite(n) || n < 1) return 1
  return Math.min(10, Math.floor(n))
}

export function extractClientIp(
  request: Request,
  options: ExtractClientIpOptions = {}
): string {
  const mode = (options.trustProxy ?? process.env.TRUST_PROXY ?? "cloudflare")
    .trim()
    .toLowerCase()

  if (mode === "false" || mode === "none" || mode === "off" || mode === "0") {
    return sanitizeIp(options.socketAddress) ?? "local"
  }

  if (mode === "cloudflare") {
    const cfIp = sanitizeIp(request.headers.get("cf-connecting-ip"))
    if (cfIp) return cfIp
  }

  const hops = parseTrustProxyHops(options.trustProxyHops ?? process.env.TRUST_PROXY_HOPS)
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => sanitizeIp(part))
      .filter((part): part is string => part !== null)
    if (parts.length > 0) {
      const idx = Math.max(0, parts.length - hops)
      return parts[idx]!
    }
  }

  const realIp = sanitizeIp(request.headers.get("x-real-ip"))
  if (realIp) return realIp

  return sanitizeIp(options.socketAddress) ?? "local"
}

export function extractClientKey(
  request: Request,
  options?: ExtractClientIpOptions
): string {
  return extractClientIp(request, options)
}

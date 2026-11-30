export interface RateLimitResult {
  readonly allowed: boolean
  readonly remaining: number
  readonly retryAfterSeconds: number
}

export class SlidingWindowRateLimiter {
  private readonly buckets = new Map<string, number[]>()
  private readonly maxRequests: number
  private readonly windowMs: number

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests
    this.windowMs = windowMs
  }

  check(key: string, now = Date.now()): RateLimitResult {
    const cutoff = now - this.windowMs
    const prev = this.buckets.get(key) ?? []
    const active = prev.filter((ts) => ts > cutoff)

    if (active.length >= this.maxRequests) {
      const oldest = active[0] ?? now
      const retryAfterMs = Math.max(1000, oldest + this.windowMs - now)
      this.buckets.set(key, active)
      return {
        allowed: false,
        remaining: 0,
        retryAfterSeconds: Math.ceil(retryAfterMs / 1000)
      }
    }

    active.push(now)
    this.buckets.set(key, active)

    if (this.buckets.size > 5000) {
      for (const [k, list] of this.buckets.entries()) {
        if (list.length === 0 || list[list.length - 1] <= cutoff) {
          this.buckets.delete(k)
        }
      }
    }

    return {
      allowed: true,
      remaining: Math.max(0, this.maxRequests - active.length),
      retryAfterSeconds: 0
    }
  }
}

export function extractClientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim()
    if (first) return first
  }
  const realIp = request.headers.get("x-real-ip")?.trim()
  if (realIp) return realIp
  return "local"
}

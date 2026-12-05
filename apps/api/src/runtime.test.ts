import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ConfigProvider, Effect, Exit, Layer, Redacted } from "effect"
import { DbService } from "@phark/db"
import { app, isAllowedMutationOrigin } from "./index.ts"
import {
  SlidingWindowRateLimiter,
  extractClientIp,
  extractClientKey
} from "./middleware/rateLimit.ts"
import {
  invalidateAuthContextCache,
  resolveAuthContext
} from "./middleware/session.ts"
import { AuthService } from "./services/auth.ts"
import { loadAppConfig } from "./services/config.ts"

describe("SlidingWindowRateLimiter", () => {
  it("allows requests within quota and blocks once exceeded", () => {
    const limiter = new SlidingWindowRateLimiter(2, 10_000)
    const r1 = limiter.check("10.0.0.1", 1000)
    const r2 = limiter.check("10.0.0.1", 2000)
    const r3 = limiter.check("10.0.0.1", 3000)

    assert.equal(r1.allowed, true)
    assert.equal(r1.remaining, 1)
    assert.equal(r2.allowed, true)
    assert.equal(r2.remaining, 0)
    assert.equal(r3.allowed, false)
    assert.ok(r3.retryAfterSeconds >= 8)

    const r4 = limiter.check("10.0.0.1", 11_500)
    assert.equal(r4.allowed, true)
  })

  it("extracts rightmost untrusted hop from x-forwarded-for instead of spoofed leading IP", () => {
    const req = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.5" }
    })
    assert.equal(extractClientKey(req), "203.0.113.5")
    assert.equal(extractClientIp(req, { trustProxy: "proxy", trustProxyHops: 1 }), "203.0.113.5")
  })

  it("prefers cf-connecting-ip over spoofed x-forwarded-for in cloudflare mode", () => {
    const req = new Request("http://localhost/api/auth/login", {
      headers: {
        "cf-connecting-ip": "198.51.100.77",
        "x-forwarded-for": "1.2.3.4, 203.0.113.5"
      }
    })
    assert.equal(extractClientIp(req, { trustProxy: "cloudflare" }), "198.51.100.77")
  })
})

describe("AppConfigService fail-fast production guard", () => {
  it("allows development fallback secret when NODE_ENV is development", async () => {
    const provider = ConfigProvider.fromMap(new Map([["NODE_ENV", "development"]]))
    const exit = await Effect.runPromiseExit(
      loadAppConfig.pipe(Effect.withConfigProvider(provider))
    )
    assert.equal(Exit.isSuccess(exit), true)
    if (Exit.isSuccess(exit)) {
      assert.equal(exit.value.isProduction, false)
      assert.ok(Redacted.value(exit.value.betterAuthSecret).length >= 32)
    }
  })

  it("fails fast in production when BETTER_AUTH_SECRET is missing", async () => {
    const provider = ConfigProvider.fromMap(new Map([["NODE_ENV", "production"]]))
    const exit = await Effect.runPromiseExit(
      loadAppConfig.pipe(Effect.withConfigProvider(provider))
    )
    assert.equal(Exit.isFailure(exit), true)
  })

  it("fails fast in production when BETTER_AUTH_SECRET is shorter than 32 chars", async () => {
    const provider = ConfigProvider.fromMap(
      new Map([
        ["NODE_ENV", "production"],
        ["BETTER_AUTH_SECRET", "too-short"]
      ])
    )
    const exit = await Effect.runPromiseExit(
      loadAppConfig.pipe(Effect.withConfigProvider(provider))
    )
    assert.equal(Exit.isFailure(exit), true)
  })

  it("loads production config cleanly with valid 32+ char secret", async () => {
    const provider = ConfigProvider.fromMap(
      new Map([
        ["NODE_ENV", "production"],
        ["BETTER_AUTH_SECRET", "0123456789abcdef0123456789abcdef"]
      ])
    )
    const exit = await Effect.runPromiseExit(
      loadAppConfig.pipe(Effect.withConfigProvider(provider))
    )
    assert.equal(Exit.isSuccess(exit), true)
    if (Exit.isSuccess(exit)) {
      assert.equal(exit.value.isProduction, true)
      assert.equal(exit.value.authRateLimitMax, 40)
    }
  })
})

describe("isAllowedMutationOrigin CSRF origin guard", () => {
  const allowed = new Set(["https://ark.srikresna.tech", "https://watch.srikresna.tech"])

  it("blocks evil cross-origin POST, PUT, PATCH, and DELETE requests", () => {
    for (const method of ["POST", "PUT", "PATCH", "DELETE"]) {
      const req = new Request("https://api.srikresna.tech/api/me/preferences", {
        method,
        headers: { origin: "https://evil.example" }
      })
      assert.equal(isAllowedMutationOrigin(req, allowed), false)
    }

    const nullOriginReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: { origin: "null" }
    })
    assert.equal(isAllowedMutationOrigin(nullOriginReq, allowed), false)

    const evilRefererReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: { referer: "https://evil.example/attack" }
    })
    assert.equal(isAllowedMutationOrigin(evilRefererReq, allowed), false)

    const spoofedRefererReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: { referer: "https://evil.example@ark.srikresna.tech/attack" }
    })
    assert.equal(isAllowedMutationOrigin(spoofedRefererReq, allowed), false)
  })

  it("allows trusted origin and trusted referer POST requests", () => {
    const trustedOriginReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: { origin: "https://ark.srikresna.tech" }
    })
    assert.equal(isAllowedMutationOrigin(trustedOriginReq, allowed), true)

    const trustedRefererReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "PATCH",
      headers: { referer: "https://watch.srikresna.tech/terminal?tab=macro" }
    })
    assert.equal(isAllowedMutationOrigin(trustedRefererReq, allowed), true)
  })

  it("allows GET requests even with untrusted origin", () => {
    const req = new Request("https://api.srikresna.tech/api/health", {
      method: "GET",
      headers: { origin: "https://evil.example" }
    })
    assert.equal(isAllowedMutationOrigin(req, allowed), true)
  })

  it("allows non-browser curl requests without Origin or Referer", () => {
    const req = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: { "content-type": "application/json" }
    })
    assert.equal(isAllowedMutationOrigin(req, allowed), true)
  })

  it("exempts /api/auth/* and token-authenticated requests", () => {
    const authReq = new Request("https://api.srikresna.tech/api/auth/sign-in/email", {
      method: "POST",
      headers: { origin: "https://evil.example" }
    })
    assert.equal(isAllowedMutationOrigin(authReq, allowed), true)

    const bearerReq = new Request("https://api.srikresna.tech/api/me/preferences", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        authorization: "Bearer tok_123"
      }
    })
    assert.equal(isAllowedMutationOrigin(bearerReq, allowed), true)

    const ingestReq = new Request("https://api.srikresna.tech/api/internal/watch/ingest", {
      method: "POST",
      headers: {
        origin: "https://evil.example",
        "x-watch-signature": "hmac-sig-123"
      }
    })
    assert.equal(isAllowedMutationOrigin(ingestReq, allowed), true)
  })

  it("rejects cross-origin POST in onRequest with 403 and baseline security headers", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "POST",
        headers: {
          origin: "https://evil.example",
          "content-type": "application/json"
        },
        body: "{invalid-json"
      })
    )
    assert.equal(res.status, 403)
    assert.equal(res.headers.get("x-content-type-options"), "nosniff")
    assert.equal(res.headers.get("referrer-policy"), "strict-origin-when-cross-origin")
    assert.equal(res.headers.get("x-frame-options"), "DENY")
    assert.equal(res.headers.get("cache-control"), "no-store")
    const payload = (await res.json()) as { code?: string }
    assert.equal(payload.code, "ForbiddenOrigin")

    const preflight = await app.handle(
      new Request("http://localhost/api/me/preferences", {
        method: "OPTIONS",
        headers: {
          origin: "https://watch.srikresna.tech",
          "access-control-request-method": "POST"
        }
      })
    )
    assert.equal(preflight.headers.get("access-control-max-age"), "86400")
  })
})

describe("resolveAuthContext short-TTL singleflight cache and invalidateAuthContextCache", () => {
  it("deduplicates concurrent DB loads, caches role lookups, and respects targeted and global invalidation", async () => {
    invalidateAuthContextCache()
    let sessionChecks = 0
    let dbQueries = 0
    let isAdminFlag = false

    const mockAuthLayer = Layer.succeed(AuthService, {
      instance: {} as AuthService["Type"]["instance"],
      handleRequest: () => Effect.die("unused"),
      getSession: (headers: Headers) =>
        Effect.sync(() => {
          sessionChecks += 1
          const uid = headers.get("x-test-user")
          if (!uid) return null
          return {
            user: { id: uid },
            session: { id: `sess-${uid}` }
          } as unknown as Awaited<ReturnType<AuthService["Type"]["instance"]["api"]["getSession"]>>
        })
    })

    const mockDbLayer = Layer.succeed(DbService, {
      db: {} as DbService["Type"]["db"],
      query: <A>() =>
        Effect.promise(async () => {
          dbQueries += 1
          await Bun.sleep(15)
          return [
            {
              user: { id: "user-1", email: "trader@phark.test", name: "Trader" },
              role: { id: "role-1", slug: isAdminFlag ? "admin" : "member", priority: 10, isAdmin: isAdminFlag, isMentor: isAdminFlag }
            }
          ] as unknown as A
        })
    })

    const testLayer = Layer.mergeAll(mockAuthLayer, mockDbLayer)
    const runResolve = (userId: string) =>
      Effect.runPromise(
        resolveAuthContext(new Headers({ "x-test-user": userId })).pipe(Effect.provide(testLayer))
      )

    const [first, second] = await Promise.all([runResolve("user-1"), runResolve("user-1")])
    assert.equal(first.user.id, "user-1")
    assert.equal(second.user.id, "user-1")
    assert.equal(first.isAdmin, false)
    assert.equal(dbQueries, 1)
    assert.equal(sessionChecks, 2)

    const third = await runResolve("user-1")
    assert.equal(third.isAdmin, false)
    assert.equal(dbQueries, 1)
    assert.equal(sessionChecks, 3)

    isAdminFlag = true
    invalidateAuthContextCache("user-1")
    const fourth = await runResolve("user-1")
    assert.equal(fourth.isAdmin, true)
    assert.equal(dbQueries, 2)
    assert.equal(sessionChecks, 4)

    invalidateAuthContextCache()
    const fifth = await runResolve("user-1")
    assert.equal(fifth.isAdmin, true)
    assert.equal(dbQueries, 3)
    assert.equal(sessionChecks, 5)
    invalidateAuthContextCache()
  })
})

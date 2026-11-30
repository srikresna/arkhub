import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { ConfigProvider, Effect, Exit, Redacted } from "effect"
import { SlidingWindowRateLimiter, extractClientKey } from "./middleware/rateLimit.ts"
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

  it("extracts forwarded client IP when available", () => {
    const req = new Request("http://localhost/api/auth/login", {
      headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.2" }
    })
    assert.equal(extractClientKey(req), "203.0.113.10")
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

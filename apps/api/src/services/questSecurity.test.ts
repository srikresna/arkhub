import { describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import {
  GUEST_ATTEMPT_VIEW_TTL_MS,
  GUEST_CLAIM_TTL_MS,
  buildEmbedFrameAncestorsCsp,
  createGuestAttemptViewToken,
  hashClientIp,
  hashTokenSha256,
  sanitizeEmbedAllowedOrigins,
  signGuestClaimToken,
  verifyGuestAttemptViewToken,
  verifyGuestClaimToken,
  verifyTelegramInitData,
  verifyTurnstileIfConfigured
} from "./questSecurity"

function buildTelegramInitData(
  fields: Record<string, string>,
  botToken: string
): string {
  const entries = Object.entries(fields).sort((a, b) =>
    a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0
  )
  const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n")
  const secretKey = createHmac("sha256", "WebAppData").update(botToken).digest()
  const hash = createHmac("sha256", secretKey).update(dataCheckString).digest("hex")
  const params = new URLSearchParams(fields)
  params.set("hash", hash)
  return params.toString()
}

describe("questSecurity guest claim tokens", () => {
  const secret = "test-guest-claim-secret-32-bytes-minimum"

  test("round-trips a valid token within 30 minutes", () => {
    expect(GUEST_CLAIM_TTL_MS).toBe(30 * 60_000)
    const issuedAtMs = 1_700_000_000_000
    const token = signGuestClaimToken(
      { attemptId: "att-123", scenarioId: "scn-456", issuedAtMs },
      secret
    )
    const verified = verifyGuestClaimToken(token, secret, issuedAtMs + 10 * 60_000)
    expect(verified).toEqual({
      ok: true,
      attemptId: "att-123",
      scenarioId: "scn-456",
      issuedAtMs
    })
    const atBoundary = verifyGuestClaimToken(token, secret, issuedAtMs + GUEST_CLAIM_TTL_MS)
    expect(atBoundary.ok).toBe(true)
  })

  test("rejects tampered payload, tampered signature, wrong secret, and malformed tokens", () => {
    const issuedAtMs = 1_700_000_000_000
    const token = signGuestClaimToken(
      { attemptId: "att-1", scenarioId: "scn-1", issuedAtMs },
      secret
    )
    const [body, sig] = token.split(".")
    const tamperedBody = Buffer.from(
      JSON.stringify({ a: "att-999", s: "scn-1", i: issuedAtMs }),
      "utf8"
    ).toString("base64url")
    expect(verifyGuestClaimToken(`${tamperedBody}.${sig}`, secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
    const flippedSig = `${sig.slice(0, -1)}${sig.endsWith("A") ? "B" : "A"}`
    expect(verifyGuestClaimToken(`${body}.${flippedSig}`, secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
    expect(verifyGuestClaimToken(token, "wrong-secret", issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
    expect(verifyGuestClaimToken("not-a-valid-token", secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "malformed"
    })
    expect(verifyGuestClaimToken("a.b.c", secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "malformed"
    })
    expect(verifyGuestClaimToken(".abc", secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "malformed"
    })
  })

  test("rejects tokens expired past 30 minutes or issued too far in the future", () => {
    const issuedAtMs = 1_700_000_000_000
    const token = signGuestClaimToken(
      { attemptId: "att-exp", scenarioId: "scn-exp", issuedAtMs },
      secret
    )
    expect(
      verifyGuestClaimToken(token, secret, issuedAtMs + GUEST_CLAIM_TTL_MS + 1)
    ).toEqual({
      ok: false,
      reason: "expired"
    })
    expect(verifyGuestClaimToken(token, secret, issuedAtMs - 60_001)).toEqual({
      ok: false,
      reason: "expired"
    })
  })
})

describe("questSecurity guest attempt view tokens", () => {
  const secret = "test-guest-view-secret-32-bytes-minimum"

  test("round-trips a valid attempt view token within 24 hours", () => {
    expect(GUEST_ATTEMPT_VIEW_TTL_MS).toBe(24 * 60 * 60_000)
    const issuedAtMs = 1_700_000_000_000
    const token = createGuestAttemptViewToken(
      { attemptId: "att-view-1", scenarioId: "scn-view-1", issuedAtMs },
      secret
    )
    const verified = verifyGuestAttemptViewToken(token, secret, issuedAtMs + 12 * 60 * 60_000)
    expect(verified).toEqual({
      ok: true,
      attemptId: "att-view-1",
      scenarioId: "scn-view-1",
      issuedAtMs
    })
    const atBoundary = verifyGuestAttemptViewToken(
      token,
      secret,
      issuedAtMs + GUEST_ATTEMPT_VIEW_TTL_MS
    )
    expect(atBoundary.ok).toBe(true)
  })

  test("rejects tampered, wrong-secret, malformed, expired, and cross-domain claim tokens", () => {
    const issuedAtMs = 1_700_000_000_000
    const token = createGuestAttemptViewToken(
      { attemptId: "att-view-2", scenarioId: "scn-view-2", issuedAtMs },
      secret
    )
    const [, sig] = token.split(".")
    const tamperedBody = Buffer.from(
      JSON.stringify({ a: "att-other", s: "scn-view-2", i: issuedAtMs }),
      "utf8"
    ).toString("base64url")
    expect(verifyGuestAttemptViewToken(`${tamperedBody}.${sig}`, secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
    expect(verifyGuestAttemptViewToken(token, "wrong-secret", issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
    expect(verifyGuestAttemptViewToken("bad-token", secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "malformed"
    })
    expect(
      verifyGuestAttemptViewToken(token, secret, issuedAtMs + GUEST_ATTEMPT_VIEW_TTL_MS + 1)
    ).toEqual({
      ok: false,
      reason: "expired"
    })
    const claimToken = signGuestClaimToken(
      { attemptId: "att-view-2", scenarioId: "scn-view-2", issuedAtMs },
      secret
    )
    expect(verifyGuestAttemptViewToken(claimToken, secret, issuedAtMs + 1000)).toEqual({
      ok: false,
      reason: "invalid_sig"
    })
  })
})

describe("questSecurity hashing helpers", () => {
  test("hashes raw tokens with sha256 hex and client IPs with domain-separated HMAC", () => {
    const h1 = hashTokenSha256("raw-token-1")
    const h2 = hashTokenSha256("raw-token-2")
    expect(h1).toMatch(/^[0-9a-f]{64}$/)
    expect(h1).not.toBe(h2)
    expect(hashTokenSha256("raw-token-1")).toBe(h1)

    const ipHashTrimmed = hashClientIp(" 203.0.113.5 ", "secret-a")
    const ipHashClean = hashClientIp("203.0.113.5", "secret-a")
    const ipHashOtherSecret = hashClientIp("203.0.113.5", "secret-b")
    expect(ipHashTrimmed).toMatch(/^[0-9a-f]{64}$/)
    expect(ipHashTrimmed).toBe(ipHashClean)
    expect(ipHashTrimmed).not.toBe(ipHashOtherSecret)
  })
})

describe("questSecurity embed origin sanitizer and strict CSP builder", () => {
  test("blocks embedding when embedEnabled is false or visibility is not public", () => {
    expect(buildEmbedFrameAncestorsCsp(false, "public", null)).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
    expect(
      buildEmbedFrameAncestorsCsp(false, "public", ["https://partner.example.com"])
    ).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
    expect(buildEmbedFrameAncestorsCsp(true, "member_only", null)).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
    expect(
      buildEmbedFrameAncestorsCsp(true, "private", ["https://partner.example.com"])
    ).toEqual({
      allowed: false,
      csp: "frame-ancestors 'none'"
    })
  })

  test("allows https: when origins is null or undefined on public embeddable quests", () => {
    expect(buildEmbedFrameAncestorsCsp(true, "public", null)).toEqual({
      allowed: true,
      csp: "frame-ancestors https:"
    })
    expect(buildEmbedFrameAncestorsCsp(true, "public", undefined)).toEqual({
      allowed: true,
      csp: "frame-ancestors https:"
    })
    expect(sanitizeEmbedAllowedOrigins(null)).toBeNull()
    expect(sanitizeEmbedAllowedOrigins(undefined)).toBeNull()
  })

  test("strips CSP injection attempts, http://, wildcards, paths, queries, and credentials", () => {
    const sanitized = sanitizeEmbedAllowedOrigins([
      "https://good.example.com/",
      " https://good.example.com ",
      "https://port.example.com:8443",
      "https://evil.com; script-src 'unsafe-inline'",
      "https://evil.com 'self'",
      "https://evil.com\"onload=1",
      "http://insecure.example.com",
      "https://*.wildcard.example.com",
      "*",
      "https://path.example.com/subpath",
      "https://query.example.com/?a=1",
      "https://hash.example.com/#frag",
      "https://user:pass@creds.example.com",
      "not-a-url",
      ""
    ])
    expect(sanitized).toEqual([
      "https://good.example.com",
      "https://port.example.com:8443"
    ])
    expect(
      buildEmbedFrameAncestorsCsp(true, "public", [
        "https://good.example.com/",
        "http://insecure.example.com",
        "https://evil.com; script-src 'none'"
      ])
    ).toEqual({
      allowed: true,
      csp: "frame-ancestors 'self' https://good.example.com"
    })
  })

  test("falls back to frame-ancestors 'self' when allowlist is empty or all entries are invalid", () => {
    expect(buildEmbedFrameAncestorsCsp(true, "public", [])).toEqual({
      allowed: true,
      csp: "frame-ancestors 'self'"
    })
    expect(
      buildEmbedFrameAncestorsCsp(true, "public", [
        "http://only-http.example.com",
        "https://*.wildcard.example.com",
        "https://inject.example.com; object-src 'none'"
      ])
    ).toEqual({
      allowed: true,
      csp: "frame-ancestors 'self'"
    })
  })
})

describe("questSecurity Telegram initData verification", () => {
  const botToken = "123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11"

  test("accepts valid signed initData within 300 seconds", () => {
    const nowSec = 1_700_000_500
    const initData = buildTelegramInitData(
      {
        query_id: "AAHdF6IQAAAAAN0XohDhrOrc",
        user: JSON.stringify({ id: 424242, first_name: "Alice", username: "alice_tma" }),
        auth_date: String(nowSec - 120)
      },
      botToken
    )
    expect(verifyTelegramInitData(initData, botToken, nowSec)).toEqual({
      ok: true,
      telegramUserId: "424242",
      username: "alice_tma"
    })
  })

  test("accepts valid initData when username is absent and returns null username", () => {
    const nowSec = 1_700_000_500
    const initData = buildTelegramInitData(
      {
        user: JSON.stringify({ id: 998877, first_name: "Bob" }),
        auth_date: String(nowSec)
      },
      botToken
    )
    expect(verifyTelegramInitData(initData, botToken, nowSec)).toEqual({
      ok: true,
      telegramUserId: "998877",
      username: null
    })
  })

  test("rejects stale auth_date older than 300 seconds or far in the future", () => {
    const nowSec = 1_700_000_500
    const stale = buildTelegramInitData(
      {
        user: JSON.stringify({ id: 424242, username: "alice" }),
        auth_date: String(nowSec - 301)
      },
      botToken
    )
    const future = buildTelegramInitData(
      {
        user: JSON.stringify({ id: 424242, username: "alice" }),
        auth_date: String(nowSec + 301)
      },
      botToken
    )
    expect(verifyTelegramInitData(stale, botToken, nowSec).ok).toBe(false)
    expect(verifyTelegramInitData(future, botToken, nowSec).ok).toBe(false)
  })

  test("rejects tampered signature, wrong bot token, or missing fields", () => {
    const nowSec = 1_700_000_500
    const valid = buildTelegramInitData(
      {
        user: JSON.stringify({ id: 424242, username: "alice" }),
        auth_date: String(nowSec - 10)
      },
      botToken
    )
    const tamperedParams = new URLSearchParams(valid)
    const origHash = tamperedParams.get("hash") ?? ""
    tamperedParams.set("hash", `${origHash.slice(0, -1)}${origHash.endsWith("0") ? "1" : "0"}`)

    expect(verifyTelegramInitData(tamperedParams.toString(), botToken, nowSec).ok).toBe(false)
    expect(verifyTelegramInitData(valid, "999999:wrong-token", nowSec).ok).toBe(false)
    expect(verifyTelegramInitData("auth_date=1700000500", botToken, nowSec).ok).toBe(false)
  })
})

describe("questSecurity Turnstile verification", () => {
  test("returns true when secret is not configured and false when token is blank", async () => {
    expect(await verifyTurnstileIfConfigured(null, "1.2.3.4", null)).toBe(true)
    expect(await verifyTurnstileIfConfigured("", "1.2.3.4", "secret-key")).toBe(false)
    expect(await verifyTurnstileIfConfigured("   ", "1.2.3.4", "secret-key")).toBe(false)
  })

  test("calls Cloudflare Turnstile siteverify when configured", async () => {
    const originalFetch = globalThis.fetch
    let capturedUrl = ""
    let capturedMethod = ""
    try {
      globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        capturedUrl = typeof input === "string" ? input : input.toString()
        capturedMethod = init?.method ?? "GET"
        return new Response(JSON.stringify({ success: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" }
        })
      }) as unknown as typeof fetch

      const ok = await verifyTurnstileIfConfigured("cf-token", "203.0.113.10", "cf-secret")
      expect(ok).toBe(true)
      expect(capturedUrl).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify")
      expect(capturedMethod).toBe("POST")

      globalThis.fetch = (async () =>
        new Response(JSON.stringify({ success: false }), { status: 200 })) as unknown as typeof fetch
      expect(await verifyTurnstileIfConfigured("cf-token", "203.0.113.10", "cf-secret")).toBe(false)

      globalThis.fetch = (async () =>
        new Response("err", { status: 500 })) as unknown as typeof fetch
      expect(await verifyTurnstileIfConfigured("cf-token", "203.0.113.10", "cf-secret")).toBe(false)
    } finally {
      globalThis.fetch = originalFetch
    }
  })
})

import { describe, expect, test } from "bun:test"
import type { WatchStreamEvent } from "@phark/shared"
import { app, buildCorsOrigins } from "../index"
import { extractClientIp, SlidingWindowRateLimiter } from "../middleware/rateLimit"
import {
  decrementActiveSseStreams,
  incrementActiveSseStreams,
  MAX_TRACKED_ROUTE_LABELS,
  normalizeRouteLabel,
  OTHER_ROUTE_LABEL,
  recordCacheHit,
  recordCacheMiss,
  recordHttpRequest,
  renderPrometheusMetrics,
  resetObservabilityMetrics,
  UNMATCHED_ROUTE_LABEL,
  verifyObservabilityToken
} from "../services/observability"
import { buildCountdownDedupKey } from "../services/watchAlerts"
import {
  getWatchBusReplicaId,
  handleRemoteWatchNotification,
  publishWatchEvent,
  subscribeWatchEvents
} from "../services/watchBus"
import { awaitPendingIngestAlerts, getPendingIngestAlertCount } from "../services/watchIngest"

describe("API HTTP integration routes", () => {
  test("POST /api/watch/quant/analogues returns 422 for vector length !== 6 and 401 when unauthenticated", async () => {
    const invalidRes = await app.handle(
      new Request("http://localhost/api/watch/quant/analogues", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-request-id": "req-analogues-422"
        },
        body: JSON.stringify({ vector: [1, 2, 3] })
      })
    )
    expect(invalidRes.status).toBe(422)
    expect(invalidRes.headers.get("x-request-id")).toBe("req-analogues-422")

    const unauthRes = await app.handle(
      new Request("http://localhost/api/watch/quant/analogues", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ vector: [0.1, 0.2, -0.1, 0.4, 0.0, -0.3] })
      })
    )
    expect(unauthRes.status).toBe(401)
    expect(unauthRes.headers.get("x-request-id")).toBeTruthy()
  })

  test("POST /api/watch/alerts/test returns 401 when unauthenticated", async () => {
    const res = await app.handle(
      new Request("http://localhost/api/watch/alerts/test", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ channel: "telegram" })
      })
    )
    expect(res.status).toBe(401)
  })

  test("GET /api/watch/quant/ledger and GET /api/quant/v1/ledger enforce auth guards", async () => {
    const watchLedgerUnauth = await app.handle(
      new Request("http://localhost/api/watch/quant/ledger?kind=walkforward&format=csv")
    )
    expect(watchLedgerUnauth.status).toBe(401)

    const v1LedgerUnauth = await app.handle(
      new Request("http://localhost/api/quant/v1/ledger?kind=events&format=jsonl")
    )
    expect(v1LedgerUnauth.status).toBe(401)

    const v1LedgerBadBearer = await app.handle(
      new Request("http://localhost/api/quant/v1/ledger?kind=divergence&format=csv", {
        headers: { authorization: "Bearer invalid-token-xyz" }
      })
    )
    expect(v1LedgerBadBearer.status).toBe(401)
  })

  test("GET /api/metrics rejects unauthenticated requests with 401 and serves Prometheus text with OBSERVABILITY_TOKEN", async () => {
    const prevToken = process.env.OBSERVABILITY_TOKEN
    try {
      delete process.env.OBSERVABILITY_TOKEN
      const unauthRes = await app.handle(new Request("http://localhost/api/metrics"))
      expect(unauthRes.status).toBe(401)

      process.env.OBSERVABILITY_TOKEN = "metrics-secret-token-for-test-only"
      const wrongRes = await app.handle(
        new Request("http://localhost/api/metrics", {
          headers: { authorization: "Bearer wrong-token" }
        })
      )
      expect(wrongRes.status).toBe(401)

      const okRes = await app.handle(
        new Request("http://localhost/api/metrics", {
          headers: { authorization: "Bearer metrics-secret-token-for-test-only" }
        })
      )
      expect(okRes.status).toBe(200)
      expect(okRes.headers.get("content-type")).toContain("text/plain")
      const text = await okRes.text()
      expect(text).toContain("# HELP phark_http_requests_total")
      expect(text).toContain("# TYPE phark_http_request_duration_seconds histogram")
      expect(text).toContain("# TYPE phark_cache_requests_total counter")
      expect(text).toContain("# TYPE phark_sse_active_streams gauge")
    } finally {
      if (prevToken === undefined) {
        delete process.env.OBSERVABILITY_TOKEN
      } else {
        process.env.OBSERVABILITY_TOKEN = prevToken
      }
    }
  })
})

describe("observability Prometheus rendering and CORS production guard", () => {
  test("renders Prometheus counters, histogram buckets, cache stats, and active SSE gauge", () => {
    resetObservabilityMetrics()
    recordHttpRequest({ method: "GET", path: "/api/watch/macro", status: 200, durationMs: 42 })
    recordCacheHit("watch_macro")
    recordCacheMiss("watch_macro")
    incrementActiveSseStreams()
    const output = renderPrometheusMetrics()
    decrementActiveSseStreams()

    expect(output).toContain('phark_http_requests_total{method="GET",route="/api/watch/macro",status="200"} 1')
    expect(output).toContain('phark_http_request_duration_seconds_bucket{method="GET",route="/api/watch/macro",le="0.05"} 1')
    expect(output).toContain('phark_http_request_duration_seconds_count{method="GET",route="/api/watch/macro"} 1')
    expect(output).toContain('phark_cache_requests_total{cache="watch_macro",outcome="hit"} 1')
    expect(output).toContain('phark_cache_requests_total{cache="watch_macro",outcome="miss"} 1')
    expect(output).toContain("phark_sse_active_streams 1")

    const validHeaders = new Headers({ authorization: "Bearer obs-check-123" })
    expect(verifyObservabilityToken(validHeaders, { OBSERVABILITY_TOKEN: "obs-check-123" })).toBe(true)
    expect(verifyObservabilityToken(validHeaders, { OBSERVABILITY_TOKEN: "obs-check-999" })).toBe(false)
  })

  test("normalizes unknown/404 paths to /__unmatched__ and caps route cardinality at <= 128 with /__other__", () => {
    resetObservabilityMetrics()
    expect(normalizeRouteLabel("/wp-login.php", 404)).toBe(UNMATCHED_ROUTE_LABEL)
    expect(normalizeRouteLabel("/api/watch/does-not-exist", 404)).toBe(UNMATCHED_ROUTE_LABEL)
    expect(normalizeRouteLabel("/random-scanner-probe", 200)).toBe(UNMATCHED_ROUTE_LABEL)

    for (let i = 0; i < 50; i += 1) {
      recordHttpRequest({ method: "GET", path: `/probe-${i}`, status: 404, durationMs: 2 })
    }
    for (let i = 0; i < 160; i += 1) {
      recordHttpRequest({ method: "GET", path: `/api/watch/custom-route-${i}`, status: 200, durationMs: 5 })
    }

    const output = renderPrometheusMetrics()
    expect(output).toContain(`phark_http_requests_total{method="GET",route="${UNMATCHED_ROUTE_LABEL}",status="404"} 50`)
    expect(output).toContain(`route="${OTHER_ROUTE_LABEL}"`)

    const routeMatches = new Set<string>()
    for (const m of output.matchAll(/phark_http_requests_total\{method="[^"]+",route="([^"]+)",status="[^"]+"\}/g)) {
      if (m[1]) routeMatches.add(m[1])
    }
    expect(routeMatches.size).toBeLessThanOrEqual(MAX_TRACKED_ROUTE_LABELS)
    resetObservabilityMetrics()
  })

  test("SlidingWindowRateLimiter prunes expired IP buckets periodically including on 429 paths", () => {
    const limiter = new SlidingWindowRateLimiter(2, 10_000, 5_000)
    expect(limiter.check("stale-ip-1", 1_000).allowed).toBe(true)
    expect(limiter.check("stale-ip-2", 1_000).allowed).toBe(true)
    expect(limiter.check("hot-ip", 20_000).allowed).toBe(true)
    expect(limiter.check("hot-ip", 20_100).allowed).toBe(true)
    const blocked = limiter.check("hot-ip", 26_000)
    expect(blocked.allowed).toBe(false)
    expect(limiter.getBucketCount()).toBe(1)
  })

  test("excludes localhost dev origins from CORS when NODE_ENV is production", () => {
    const prodOrigins = buildCorsOrigins(
      { webUrl: "https://ark.srikresna.tech", terminalUrl: "https://watch.srikresna.tech" },
      "production"
    )
    expect(prodOrigins).not.toContain("http://localhost:5173")
    expect(prodOrigins).not.toContain("http://localhost:5174")
    expect(prodOrigins).toContain("https://ark.srikresna.tech")
    expect(prodOrigins).toContain("https://watch.srikresna.tech")

    const devOrigins = buildCorsOrigins(
      { webUrl: "http://localhost:5173", terminalUrl: "http://localhost:5174" },
      "development"
    )
    expect(devOrigins).toContain("http://localhost:5173")
    expect(devOrigins).toContain("http://localhost:5174")
  })
})

describe("extractClientIp X-Forwarded-For spoofing defense", () => {
  test("extracts rightmost untrusted hop instead of spoofed leading XFF IP", () => {
    const req = new Request("http://localhost/api/watch/compute", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.5" }
    })
    expect(extractClientIp(req, { trustProxy: "cloudflare", trustProxyHops: 1 })).toBe("203.0.113.5")
    expect(extractClientIp(req, { trustProxy: "proxy", trustProxyHops: 1 })).toBe("203.0.113.5")
  })

  test("honors TRUST_PROXY_HOPS for multi-proxy chains and overrides XFF with cf-connecting-ip", () => {
    const chainReq = new Request("http://localhost/api/watch/compute", {
      headers: { "x-forwarded-for": "1.2.3.4, 203.0.113.5, 10.0.0.8" }
    })
    expect(extractClientIp(chainReq, { trustProxy: "proxy", trustProxyHops: 2 })).toBe("203.0.113.5")

    const cfReq = new Request("http://localhost/api/watch/compute", {
      headers: {
        "cf-connecting-ip": "198.51.100.44",
        "x-forwarded-for": "1.2.3.4, 203.0.113.5"
      }
    })
    expect(extractClientIp(cfReq, { trustProxy: "cloudflare" })).toBe("198.51.100.44")

    const directReq = new Request("http://localhost/api/watch/compute", {
      headers: {
        "cf-connecting-ip": "198.51.100.44",
        "x-forwarded-for": "1.2.3.4, 203.0.113.5"
      }
    })
    expect(extractClientIp(directReq, { trustProxy: "none", socketAddress: "127.0.0.1" })).toBe("127.0.0.1")
  })
})

describe("watchBus multi-subscriber fan-out, replicaId dedup, and shutdown helpers", () => {
  test("fans out to multiple subscribers, ignores own replicaId, and dispatches foreign replica notifications", async () => {
    const receivedA: WatchStreamEvent[] = []
    const receivedB: WatchStreamEvent[] = []
    const unsubA = subscribeWatchEvents((ev) => receivedA.push(ev))
    const unsubB = subscribeWatchEvents((ev) => receivedB.push(ev))

    try {
      const sampleEvent: WatchStreamEvent = {
        type: "ingest",
        scope: "macro",
        publishedAtUtc: "2026-12-04T00:00:00Z",
        updatedSnapshotKeys: ["regime"],
        updatedSymbols: ["XAUUSD"],
        signalCount: 1,
        newsCount: 0
      }

      publishWatchEvent(sampleEvent)
      expect(receivedA.length).toBe(1)
      expect(receivedB.length).toBe(1)

      const selfEcho = JSON.stringify({
        replicaId: getWatchBusReplicaId(),
        event: sampleEvent
      })
      expect(handleRemoteWatchNotification(selfEcho)).toBe(false)
      expect(receivedA.length).toBe(1)
      expect(receivedB.length).toBe(1)

      const foreignPayload = JSON.stringify({
        replicaId: "remote-replica-2",
        event: { ...sampleEvent, scope: "market" }
      })
      expect(handleRemoteWatchNotification(foreignPayload)).toBe(true)
      expect(receivedA.length).toBe(2)
      expect(receivedB.length).toBe(2)
      expect(receivedA[1]?.type).toBe("ingest")
      expect(handleRemoteWatchNotification("not-json")).toBe(false)

      expect(buildCountdownDedupKey("u1", "ev_cpi_2026", "2026-12-04")).toBe(
        "event_countdown:u1:ev_cpi_2026:2026-12-04"
      )
      expect(getPendingIngestAlertCount()).toBe(0)
      await awaitPendingIngestAlerts(100)
    } finally {
      unsubA()
      unsubB()
    }
  })
})

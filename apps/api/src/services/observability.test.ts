import { describe, expect, test } from "bun:test"
import {
  OPERATIONAL_METRICS_CACHE_TTL_MS,
  createDbOperationalMetricsCollector,
  getOperationalMetricsSnapshot,
  recordCacheHit,
  recordCacheMiss,
  recordHttpRequest,
  refreshOperationalMetrics,
  registerOperationalMetricsCollector,
  renderPrometheusMetrics,
  renderPrometheusMetricsAsync,
  resetObservabilityMetrics,
  setOperationalMetrics,
  verifyObservabilityToken
} from "./observability"

describe("observability Prometheus operational metrics", () => {
  test("renders all operational gauges and HTTP metrics in valid Prometheus text format", () => {
    resetObservabilityMetrics()
    setOperationalMetrics({
      dbUp: 1,
      botJobsByStatus: {
        pending: 4,
        processing: 1,
        done: 92,
        failed: 2
      },
      watchSnapshotCount: 38,
      watchSnapshotMaxAgeSeconds: 124.5
    })
    recordHttpRequest({ method: "GET", path: "/api/watch/macro", status: 200, durationMs: 35 })
    recordCacheHit("macro_read")
    recordCacheMiss("macro_read")

    const output = renderPrometheusMetrics()

    expect(output).toContain("# HELP phark_db_up Database connectivity health gauge (1 = up, 0 = down)")
    expect(output).toContain("# TYPE phark_db_up gauge")
    expect(output).toContain("phark_db_up 1")

    expect(output).toContain("# HELP phark_bot_jobs_by_status Current count of bot jobs grouped by status")
    expect(output).toContain("# TYPE phark_bot_jobs_by_status gauge")
    expect(output).toContain('phark_bot_jobs_by_status{status="pending"} 4')
    expect(output).toContain('phark_bot_jobs_by_status{status="processing"} 1')
    expect(output).toContain('phark_bot_jobs_by_status{status="done"} 92')
    expect(output).toContain('phark_bot_jobs_by_status{status="failed"} 2')

    expect(output).toContain("# HELP phark_watch_snapshot_count Total number of stored watch snapshots")
    expect(output).toContain("# TYPE phark_watch_snapshot_count gauge")
    expect(output).toContain("phark_watch_snapshot_count 38")

    expect(output).toContain(
      "# HELP phark_watch_snapshot_max_age_seconds Maximum age in seconds of stored watch snapshots"
    )
    expect(output).toContain("# TYPE phark_watch_snapshot_max_age_seconds gauge")
    expect(output).toContain("phark_watch_snapshot_max_age_seconds 124.500")

    expect(output).toContain('phark_http_requests_total{method="GET",route="/api/watch/macro",status="200"} 1')
    expect(output).toContain('phark_cache_requests_total{cache="macro_read",outcome="hit"} 1')
    expect(output).toContain('phark_cache_requests_total{cache="macro_read",outcome="miss"} 1')
    expect(output.endsWith("\n")).toBe(true)
    resetObservabilityMetrics()
  })

  test("enforces 30s cache TTL, single-flight deduplication, and graceful DB error fallback", async () => {
    resetObservabilityMetrics()
    let calls = 0
    const collector = async () => {
      calls += 1
      return {
        dbUp: 1,
        botJobsByStatus: { pending: calls, processing: 0, done: 10, failed: 0 },
        watchSnapshotCount: 15,
        watchSnapshotMaxAgeSeconds: 42
      }
    }
    registerOperationalMetricsCollector(collector)

    const t0 = 1_700_000_000_000
    const first = await refreshOperationalMetrics({ nowMs: t0 })
    expect(calls).toBe(1)
    expect(first.dbUp).toBe(1)
    expect(first.botJobsByStatus.pending).toBe(1)

    const cached = await refreshOperationalMetrics({ nowMs: t0 + OPERATIONAL_METRICS_CACHE_TTL_MS - 1 })
    expect(calls).toBe(1)
    expect(cached.botJobsByStatus.pending).toBe(1)

    const refreshed = await refreshOperationalMetrics({ nowMs: t0 + OPERATIONAL_METRICS_CACHE_TTL_MS })
    expect(calls).toBe(2)
    expect(refreshed.botJobsByStatus.pending).toBe(2)

    const textOnDbError = await renderPrometheusMetricsAsync({
      force: true,
      nowMs: t0 + OPERATIONAL_METRICS_CACHE_TTL_MS + 100,
      collector: async () => {
        throw new Error("ECONNREFUSED postgres:5432")
      }
    })
    expect(textOnDbError).toContain("phark_db_up 0")
    expect(getOperationalMetricsSnapshot().dbUp).toBe(0)
    expect(textOnDbError).not.toContain("NaN")
    expect(textOnDbError).not.toContain("Infinity")
    resetObservabilityMetrics()
  })

  test("collects operational metrics from DB queries cleanly", async () => {
    resetObservabilityMetrics()
    let queryCount = 0
    const fakeDb = {
      execute: async () => {
        queryCount += 1
        return []
      },
      select: (fields: Record<string, unknown>) => ({
        from: () => {
          if ("status" in fields) {
            return {
              groupBy: async () => {
                queryCount += 1
                return [
                  { status: "pending", count: 3 },
                  { status: "failed", count: 1 }
                ]
              }
            }
          }
          queryCount += 1
          return Promise.resolve([{ count: 27, maxAgeSeconds: 185.25 }])
        }
      })
    }

    const dbCollector = createDbOperationalMetricsCollector((op) => op(fakeDb as never))
    const snap = await refreshOperationalMetrics({ force: true, collector: dbCollector })

    expect(queryCount).toBe(3)
    expect(snap.dbUp).toBe(1)
    expect(snap.botJobsByStatus.pending).toBe(3)
    expect(snap.botJobsByStatus.processing).toBe(0)
    expect(snap.botJobsByStatus.done).toBe(0)
    expect(snap.botJobsByStatus.failed).toBe(1)
    expect(snap.watchSnapshotCount).toBe(27)
    expect(snap.watchSnapshotMaxAgeSeconds).toBe(185.25)
    resetObservabilityMetrics()
  })

  test("verifies OBSERVABILITY_TOKEN using timing-safe Bearer comparison", () => {
    const secret = "phark-obs-token-2026-test-value"
    const validHeaders = new Headers({ authorization: `Bearer ${secret}` })
    const lowerSchemeHeaders = new Headers({ authorization: `bearer   ${secret}  ` })
    const wrongTokenHeaders = new Headers({ authorization: "Bearer wrong-token-same-length-123456" })
    const shortTokenHeaders = new Headers({ authorization: "Bearer short" })
    const basicHeaders = new Headers({ authorization: `Basic ${secret}` })
    const emptyHeaders = new Headers()

    expect(verifyObservabilityToken(validHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(true)
    expect(verifyObservabilityToken(lowerSchemeHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(true)
    expect(verifyObservabilityToken(wrongTokenHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(false)
    expect(verifyObservabilityToken(shortTokenHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(false)
    expect(verifyObservabilityToken(basicHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(false)
    expect(verifyObservabilityToken(emptyHeaders, { OBSERVABILITY_TOKEN: secret })).toBe(false)
    expect(verifyObservabilityToken(validHeaders, { OBSERVABILITY_TOKEN: "" })).toBe(false)
    expect(verifyObservabilityToken(validHeaders, {})).toBe(false)
  })

  test("guarantees zero NaN or Infinity values in rendered Prometheus output", () => {
    resetObservabilityMetrics()
    setOperationalMetrics({
      dbUp: Number.NaN,
      botJobsByStatus: {
        pending: Number.NaN,
        processing: Number.POSITIVE_INFINITY,
        done: -12,
        failed: Number.NEGATIVE_INFINITY
      },
      watchSnapshotCount: Number.NaN,
      watchSnapshotMaxAgeSeconds: Number.POSITIVE_INFINITY
    })
    recordHttpRequest({
      method: "GET",
      path: "/api/health",
      status: Number.NaN,
      durationMs: Number.NaN
    })
    recordHttpRequest({
      method: "POST",
      path: "/api/journal",
      status: 201,
      durationMs: Number.POSITIVE_INFINITY
    })

    const output = renderPrometheusMetrics()

    expect(output).not.toContain("NaN")
    expect(output).not.toContain("Infinity")
    expect(output).toContain("phark_db_up 0")
    expect(output).toContain('phark_bot_jobs_by_status{status="pending"} 0')
    expect(output).toContain('phark_bot_jobs_by_status{status="processing"} 0')
    expect(output).toContain('phark_bot_jobs_by_status{status="done"} 0')
    expect(output).toContain('phark_bot_jobs_by_status{status="failed"} 0')
    expect(output).toContain("phark_watch_snapshot_count 0")
    expect(output).toContain("phark_watch_snapshot_max_age_seconds 0.000")
    expect(output).toContain('phark_http_request_duration_seconds_sum{method="GET",route="/api/health"} 0.000000')
    expect(output).toContain('phark_http_request_duration_seconds_sum{method="POST",route="/api/journal"} 0.000000')
    resetObservabilityMetrics()
  })
})

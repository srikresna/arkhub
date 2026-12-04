import { randomUUID, timingSafeEqual } from "node:crypto"

const LATENCY_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10] as const
const REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/

export const MAX_TRACKED_ROUTE_LABELS = 128
export const UNMATCHED_ROUTE_LABEL = "/__unmatched__"
export const OTHER_ROUTE_LABEL = "/__other__"
const MAX_NORMAL_ROUTE_LABELS = MAX_TRACKED_ROUTE_LABELS - 2

const KNOWN_API_PREFIXES = [
  "/api/health",
  "/api/metrics",
  "/api/auth/",
  "/api/profile",
  "/api/media",
  "/api/journal",
  "/api/public/",
  "/api/library",
  "/api/plans",
  "/api/challenges",
  "/api/market",
  "/api/watch",
  "/api/internal/",
  "/api/quant/",
  "/api/gamification",
  "/api/admin",
  "/api/og"
] as const

interface HistogramEntry {
  readonly counts: number[]
  sum: number
  count: number
}

const httpRequestsTotal = new Map<string, number>()
const httpDurationHistograms = new Map<string, HistogramEntry>()
const cacheEventsTotal = new Map<string, number>()
const trackedRouteLabels = new Set<string>()
let activeSseStreams = 0

export function resolveRequestId(request: Request): string {
  const incoming = request.headers.get("x-request-id")?.trim()
  if (incoming && REQUEST_ID_RE.test(incoming)) {
    return incoming
  }
  return randomUUID()
}

export function normalizeRouteLabel(rawPath: string, status?: number): string {
  const clean = rawPath.split("?")[0] || "/"
  if (status === 404) {
    return UNMATCHED_ROUTE_LABEL
  }
  if (clean.startsWith("/api/watch/series/") && clean !== "/api/watch/series/batch") {
    return "/api/watch/series/:seriesId"
  }
  if (clean.startsWith("/api/watch/flow/")) {
    return "/api/watch/flow/:domain"
  }
  if (clean.startsWith("/api/watch/lineage/pillar/")) {
    return "/api/watch/lineage/pillar/:block"
  }
  if (clean.startsWith("/api/watch/alerts/rules/")) {
    return "/api/watch/alerts/rules/:id"
  }
  if (clean.startsWith("/api/watch/quant/revisions/")) {
    return "/api/watch/quant/revisions/:seriesId"
  }
  if (clean.startsWith("/api/watch/quant/tokens/")) {
    return "/api/watch/quant/tokens/:id"
  }
  if (clean.startsWith("/api/admin/roles/")) {
    return "/api/admin/roles/:id"
  }
  if (clean.startsWith("/api/admin/members/")) {
    const parts = clean.split("/")
    if (parts.length >= 6) {
      return `/api/admin/members/:id/${parts[5]}`
    }
    return "/api/admin/members/:id"
  }
  if (clean.startsWith("/api/auth/")) {
    return "/api/auth/*"
  }
  const isKnown = KNOWN_API_PREFIXES.some(
    (prefix) => clean === prefix || clean.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`)
  )
  if (!isKnown) {
    return UNMATCHED_ROUTE_LABEL
  }
  return clean.replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, "/:uuid")
}

function capRouteLabel(route: string): string {
  if (route === UNMATCHED_ROUTE_LABEL || route === OTHER_ROUTE_LABEL) {
    return route
  }
  if (trackedRouteLabels.has(route)) {
    return route
  }
  if (trackedRouteLabels.size < MAX_NORMAL_ROUTE_LABELS) {
    trackedRouteLabels.add(route)
    return route
  }
  return OTHER_ROUTE_LABEL
}

export function recordHttpRequest(input: {
  readonly method: string
  readonly path: string
  readonly status: number
  readonly durationMs: number
}): void {
  const method = input.method.toUpperCase()
  const status = Number.isFinite(input.status) ? Math.floor(input.status) : 500
  const route = capRouteLabel(normalizeRouteLabel(input.path, status))
  const reqKey = `${method}|${route}|${status}`
  httpRequestsTotal.set(reqKey, (httpRequestsTotal.get(reqKey) ?? 0) + 1)

  const histKey = `${method}|${route}`
  let hist = httpDurationHistograms.get(histKey)
  if (!hist) {
    hist = {
      counts: Array.from({ length: LATENCY_BUCKETS.length }, () => 0),
      sum: 0,
      count: 0
    }
    httpDurationHistograms.set(histKey, hist)
  }
  const sec = Math.max(0, input.durationMs / 1000)
  hist.sum += sec
  hist.count += 1
  for (let i = 0; i < LATENCY_BUCKETS.length; i += 1) {
    if (sec <= LATENCY_BUCKETS[i]!) {
      hist.counts[i] = hist.counts[i]! + 1
    }
  }
}

export function recordCacheHit(cacheName: string): void {
  const key = `${cacheName}|hit`
  cacheEventsTotal.set(key, (cacheEventsTotal.get(key) ?? 0) + 1)
}

export function recordCacheMiss(cacheName: string): void {
  const key = `${cacheName}|miss`
  cacheEventsTotal.set(key, (cacheEventsTotal.get(key) ?? 0) + 1)
}

export function incrementActiveSseStreams(): void {
  activeSseStreams += 1
}

export function decrementActiveSseStreams(): void {
  activeSseStreams = Math.max(0, activeSseStreams - 1)
}

export function getActiveSseStreams(): number {
  return activeSseStreams
}

export function logStructuredHttpError(entry: {
  readonly requestId: string
  readonly method: string
  readonly path: string
  readonly status: number
  readonly durationMs: number
  readonly error?: string | null
}): void {
  const payload = {
    level: entry.status >= 500 ? "error" : "warn",
    ts: new Date().toISOString(),
    event: "http_error",
    requestId: entry.requestId,
    method: entry.method.toUpperCase(),
    path: entry.path,
    status: entry.status,
    durationMs: Math.round(entry.durationMs * 100) / 100,
    ...(entry.error ? { error: entry.error.slice(0, 300) } : {})
  }
  console.error(JSON.stringify(payload))
}

function escapePromLabel(raw: string): string {
  return raw.replaceAll("\\", "\\\\").replaceAll("\n", "\\n").replaceAll('"', '\\"')
}

export function renderPrometheusMetrics(): string {
  const lines: string[] = []

  lines.push("# HELP phark_process_uptime_seconds Process uptime in seconds")
  lines.push("# TYPE phark_process_uptime_seconds gauge")
  lines.push(`phark_process_uptime_seconds ${Math.floor(process.uptime())}`)

  lines.push("# HELP phark_sse_active_streams Active watch SSE stream connections")
  lines.push("# TYPE phark_sse_active_streams gauge")
  lines.push(`phark_sse_active_streams ${activeSseStreams}`)

  lines.push("# HELP phark_http_requests_total Total HTTP requests handled by route and status")
  lines.push("# TYPE phark_http_requests_total counter")
  for (const [key, value] of Array.from(httpRequestsTotal.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [method, route, status] = key.split("|")
    lines.push(
      `phark_http_requests_total{method="${escapePromLabel(method ?? "GET")}",route="${escapePromLabel(route ?? "/")}",status="${escapePromLabel(status ?? "200")}"} ${value}`
    )
  }

  lines.push("# HELP phark_http_request_duration_seconds HTTP request latency histogram in seconds")
  lines.push("# TYPE phark_http_request_duration_seconds histogram")
  for (const [key, hist] of Array.from(httpDurationHistograms.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [method, route] = key.split("|")
    const baseLabels = `method="${escapePromLabel(method ?? "GET")}",route="${escapePromLabel(route ?? "/")}"`
    for (let i = 0; i < LATENCY_BUCKETS.length; i += 1) {
      lines.push(
        `phark_http_request_duration_seconds_bucket{${baseLabels},le="${LATENCY_BUCKETS[i]}"} ${hist.counts[i]}`
      )
    }
    lines.push(`phark_http_request_duration_seconds_bucket{${baseLabels},le="+Inf"} ${hist.count}`)
    lines.push(`phark_http_request_duration_seconds_sum{${baseLabels}} ${hist.sum.toFixed(6)}`)
    lines.push(`phark_http_request_duration_seconds_count{${baseLabels}} ${hist.count}`)
  }

  lines.push("# HELP phark_cache_requests_total Single-flight TTL cache hits and misses")
  lines.push("# TYPE phark_cache_requests_total counter")
  for (const [key, value] of Array.from(cacheEventsTotal.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [cache, outcome] = key.split("|")
    lines.push(
      `phark_cache_requests_total{cache="${escapePromLabel(cache ?? "default")}",outcome="${escapePromLabel(outcome ?? "miss")}"} ${value}`
    )
  }

  return `${lines.join("\n")}\n`
}

export function verifyObservabilityToken(
  headers: Headers,
  env: Readonly<Record<string, string | undefined>> = process.env
): boolean {
  const configured = env.OBSERVABILITY_TOKEN?.trim()
  if (!configured) return false
  const authHeader = headers.get("authorization")?.trim() ?? ""
  if (!authHeader.toLowerCase().startsWith("bearer ")) return false
  const provided = authHeader.slice(7).trim()
  if (!provided) return false
  const a = Buffer.from(provided, "utf8")
  const b = Buffer.from(configured, "utf8")
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export function resetObservabilityMetrics(): void {
  httpRequestsTotal.clear()
  httpDurationHistograms.clear()
  cacheEventsTotal.clear()
  trackedRouteLabels.clear()
  activeSseStreams = 0
}

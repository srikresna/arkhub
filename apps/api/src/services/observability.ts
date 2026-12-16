import { randomUUID, timingSafeEqual } from "node:crypto"
import { sql } from "drizzle-orm"
import { botJobs, watchSnapshots } from "@phark/db"

const LATENCY_BUCKETS = [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5, 10] as const
const REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/

export const MAX_TRACKED_ROUTE_LABELS = 128
export const UNMATCHED_ROUTE_LABEL = "/__unmatched__"
export const OTHER_ROUTE_LABEL = "/__other__"
const MAX_NORMAL_ROUTE_LABELS = MAX_TRACKED_ROUTE_LABELS - 2

export const BOT_JOB_STATUSES = ["pending", "processing", "done", "failed"] as const
export const OPERATIONAL_METRICS_CACHE_TTL_MS = 30_000

export interface OperationalMetricsSnapshot {
  readonly dbUp: number
  readonly botJobsByStatus: Readonly<Record<string, number>>
  readonly watchSnapshotCount: number
  readonly watchSnapshotMaxAgeSeconds: number
}

export type OperationalMetricsCollector = () => Promise<Partial<OperationalMetricsSnapshot>>

export interface OperationalDbLike {
  readonly execute: (query: ReturnType<typeof sql>) => Promise<unknown>
  readonly select: (...args: unknown[]) => unknown
}

function createEmptyBotJobsMap(): Record<string, number> {
  return {
    pending: 0,
    processing: 0,
    done: 0,
    failed: 0
  }
}

function createDefaultOperationalMetrics(): OperationalMetricsSnapshot {
  return {
    dbUp: 0,
    botJobsByStatus: createEmptyBotJobsMap(),
    watchSnapshotCount: 0,
    watchSnapshotMaxAgeSeconds: 0
  }
}

function sanitizeGaugeNumber(value: unknown): number {
  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 ? value : 0
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value)
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0
  }
  return 0
}

function sanitizeIntegerGauge(value: unknown): number {
  return Math.floor(sanitizeGaugeNumber(value))
}

function sanitizeBinaryGauge(value: unknown): number {
  if (typeof value === "boolean") return value ? 1 : 0
  return sanitizeGaugeNumber(value) > 0 ? 1 : 0
}

function formatPromFloat(value: number, decimals = 6): string {
  const safe = sanitizeGaugeNumber(value)
  return safe.toFixed(decimals)
}

function normalizeOperationalMetrics(
  input: Partial<OperationalMetricsSnapshot>,
  base: OperationalMetricsSnapshot
): OperationalMetricsSnapshot {
  const botJobsByStatus = createEmptyBotJobsMap()
  const sourceCounts = input.botJobsByStatus ?? base.botJobsByStatus
  for (const [rawStatus, rawCount] of Object.entries(sourceCounts)) {
    const status = rawStatus.trim()
    if (!status) continue
    botJobsByStatus[status] = sanitizeIntegerGauge(rawCount)
  }
  return {
    dbUp: input.dbUp !== undefined ? sanitizeBinaryGauge(input.dbUp) : base.dbUp,
    botJobsByStatus,
    watchSnapshotCount:
      input.watchSnapshotCount !== undefined
        ? sanitizeIntegerGauge(input.watchSnapshotCount)
        : base.watchSnapshotCount,
    watchSnapshotMaxAgeSeconds:
      input.watchSnapshotMaxAgeSeconds !== undefined
        ? Math.round(sanitizeGaugeNumber(input.watchSnapshotMaxAgeSeconds) * 1000) / 1000
        : base.watchSnapshotMaxAgeSeconds
  }
}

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
let operationalMetrics: OperationalMetricsSnapshot = createDefaultOperationalMetrics()
let operationalMetricsUpdatedAtMs = 0
let operationalCollector: OperationalMetricsCollector | null = null
let inFlightOperationalRefresh: Promise<OperationalMetricsSnapshot> | null = null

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
  const sec = sanitizeGaugeNumber(input.durationMs) / 1000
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

export function setOperationalMetrics(
  snapshot: Partial<OperationalMetricsSnapshot>,
  nowMs: number = Date.now()
): OperationalMetricsSnapshot {
  operationalMetrics = normalizeOperationalMetrics(snapshot, operationalMetrics)
  operationalMetricsUpdatedAtMs = nowMs
  return operationalMetrics
}

export function getOperationalMetricsSnapshot(): OperationalMetricsSnapshot {
  return {
    dbUp: operationalMetrics.dbUp,
    botJobsByStatus: { ...operationalMetrics.botJobsByStatus },
    watchSnapshotCount: operationalMetrics.watchSnapshotCount,
    watchSnapshotMaxAgeSeconds: operationalMetrics.watchSnapshotMaxAgeSeconds
  }
}

export function registerOperationalMetricsCollector(
  collector: OperationalMetricsCollector | null
): void {
  operationalCollector = collector
}

export async function refreshOperationalMetrics(options?: {
  readonly force?: boolean
  readonly nowMs?: number
  readonly ttlMs?: number
  readonly collector?: OperationalMetricsCollector
}): Promise<OperationalMetricsSnapshot> {
  const nowMs = options?.nowMs ?? Date.now()
  const ttlMs = options?.ttlMs ?? OPERATIONAL_METRICS_CACHE_TTL_MS
  const collector = options?.collector ?? operationalCollector

  if (!collector) {
    return getOperationalMetricsSnapshot()
  }

  if (
    !options?.force &&
    operationalMetricsUpdatedAtMs > 0 &&
    nowMs - operationalMetricsUpdatedAtMs < ttlMs
  ) {
    return getOperationalMetricsSnapshot()
  }

  if (inFlightOperationalRefresh) {
    return inFlightOperationalRefresh
  }

  inFlightOperationalRefresh = (async () => {
    try {
      const next = await collector()
      return setOperationalMetrics(next, nowMs)
    } catch {
      return setOperationalMetrics({ dbUp: 0 }, nowMs)
    } finally {
      inFlightOperationalRefresh = null
    }
  })()

  return inFlightOperationalRefresh
}

export function createDbOperationalMetricsCollector(
  runQuery: <A>(op: (db: {
    readonly execute: (query: ReturnType<typeof sql>) => Promise<unknown>
    readonly select: (fields: Record<string, unknown>) => {
      readonly from: (table: unknown) => {
        readonly groupBy?: (col: unknown) => Promise<Array<Record<string, unknown>>>
      } & Promise<Array<Record<string, unknown>>>
    }
  }) => Promise<A>) => Promise<A>
): OperationalMetricsCollector {
  return async () => {
    await runQuery((db) => db.execute(sql`SELECT 1`))
    const botJobRows = await runQuery((db) =>
      (
        db.select({
          status: botJobs.status,
          count: sql<number>`count(*)::int`
        }).from(botJobs) as unknown as {
          groupBy: (col: unknown) => Promise<Array<{ status: string; count: number }>>
        }
      ).groupBy(botJobs.status)
    )
    const botJobsByStatus = createEmptyBotJobsMap()
    for (const row of botJobRows) {
      if (typeof row.status === "string" && row.status.trim().length > 0) {
        botJobsByStatus[row.status.trim()] = sanitizeIntegerGauge(row.count)
      }
    }
    const snapshotRows = await runQuery((db) =>
      db
        .select({
          count: sql<number>`count(*)::int`,
          maxAgeSeconds: sql<number>`COALESCE(MAX(EXTRACT(EPOCH FROM (NOW() - ${watchSnapshots.updatedAt}))), 0)::double precision`
        })
        .from(watchSnapshots) as Promise<Array<{ count: number; maxAgeSeconds: number }>>
    )
    const snap = snapshotRows[0]
    return {
      dbUp: 1,
      botJobsByStatus,
      watchSnapshotCount: sanitizeIntegerGauge(snap?.count ?? 0),
      watchSnapshotMaxAgeSeconds: sanitizeGaugeNumber(snap?.maxAgeSeconds ?? 0)
    }
  }
}

function renderPrometheusTextOnly(): string {
  const lines: string[] = []
  const uptimeSeconds = sanitizeIntegerGauge(process.uptime())

  lines.push("# HELP phark_process_uptime_seconds Process uptime in seconds")
  lines.push("# TYPE phark_process_uptime_seconds gauge")
  lines.push(`phark_process_uptime_seconds ${uptimeSeconds}`)

  lines.push("# HELP phark_db_up Database connectivity health gauge (1 = up, 0 = down)")
  lines.push("# TYPE phark_db_up gauge")
  lines.push(`phark_db_up ${sanitizeBinaryGauge(operationalMetrics.dbUp)}`)

  lines.push("# HELP phark_bot_jobs_by_status Current count of bot jobs grouped by status")
  lines.push("# TYPE phark_bot_jobs_by_status gauge")
  for (const [status, count] of Object.entries(operationalMetrics.botJobsByStatus).sort(([a], [b]) =>
    a.localeCompare(b)
  )) {
    lines.push(
      `phark_bot_jobs_by_status{status="${escapePromLabel(status)}"} ${sanitizeIntegerGauge(count)}`
    )
  }

  lines.push("# HELP phark_watch_snapshot_count Total number of stored watch snapshots")
  lines.push("# TYPE phark_watch_snapshot_count gauge")
  lines.push(
    `phark_watch_snapshot_count ${sanitizeIntegerGauge(operationalMetrics.watchSnapshotCount)}`
  )

  lines.push("# HELP phark_watch_snapshot_max_age_seconds Maximum age in seconds of stored watch snapshots")
  lines.push("# TYPE phark_watch_snapshot_max_age_seconds gauge")
  lines.push(
    `phark_watch_snapshot_max_age_seconds ${formatPromFloat(operationalMetrics.watchSnapshotMaxAgeSeconds, 3)}`
  )

  lines.push("# HELP phark_sse_active_streams Active watch SSE stream connections")
  lines.push("# TYPE phark_sse_active_streams gauge")
  lines.push(`phark_sse_active_streams ${sanitizeIntegerGauge(activeSseStreams)}`)

  lines.push("# HELP phark_http_requests_total Total HTTP requests handled by route and status")
  lines.push("# TYPE phark_http_requests_total counter")
  for (const [key, value] of Array.from(httpRequestsTotal.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [method, route, status] = key.split("|")
    lines.push(
      `phark_http_requests_total{method="${escapePromLabel(method ?? "GET")}",route="${escapePromLabel(route ?? "/")}",status="${escapePromLabel(status ?? "200")}"} ${sanitizeIntegerGauge(value)}`
    )
  }

  lines.push("# HELP phark_http_request_duration_seconds HTTP request latency histogram in seconds")
  lines.push("# TYPE phark_http_request_duration_seconds histogram")
  for (const [key, hist] of Array.from(httpDurationHistograms.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [method, route] = key.split("|")
    const baseLabels = `method="${escapePromLabel(method ?? "GET")}",route="${escapePromLabel(route ?? "/")}"`
    for (let i = 0; i < LATENCY_BUCKETS.length; i += 1) {
      lines.push(
        `phark_http_request_duration_seconds_bucket{${baseLabels},le="${LATENCY_BUCKETS[i]}"} ${sanitizeIntegerGauge(hist.counts[i])}`
      )
    }
    lines.push(
      `phark_http_request_duration_seconds_bucket{${baseLabels},le="+Inf"} ${sanitizeIntegerGauge(hist.count)}`
    )
    lines.push(`phark_http_request_duration_seconds_sum{${baseLabels}} ${formatPromFloat(hist.sum, 6)}`)
    lines.push(`phark_http_request_duration_seconds_count{${baseLabels}} ${sanitizeIntegerGauge(hist.count)}`)
  }

  lines.push("# HELP phark_cache_requests_total Single-flight TTL cache hits and misses")
  lines.push("# TYPE phark_cache_requests_total counter")
  for (const [key, value] of Array.from(cacheEventsTotal.entries()).sort(([a], [b]) => a.localeCompare(b))) {
    const [cache, outcome] = key.split("|")
    lines.push(
      `phark_cache_requests_total{cache="${escapePromLabel(cache ?? "default")}",outcome="${escapePromLabel(outcome ?? "miss")}"} ${sanitizeIntegerGauge(value)}`
    )
  }

  return `${lines.join("\n")}\n`
}

export function renderPrometheusMetrics(): string {
  if (
    operationalCollector &&
    !inFlightOperationalRefresh &&
    (operationalMetricsUpdatedAtMs === 0 ||
      Date.now() - operationalMetricsUpdatedAtMs >= OPERATIONAL_METRICS_CACHE_TTL_MS)
  ) {
    void refreshOperationalMetrics()
  }
  return renderPrometheusTextOnly()
}

export async function renderPrometheusMetricsAsync(options?: {
  readonly force?: boolean
  readonly nowMs?: number
  readonly ttlMs?: number
  readonly collector?: OperationalMetricsCollector
}): Promise<string> {
  await refreshOperationalMetrics(options)
  return renderPrometheusTextOnly()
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
  operationalMetrics = createDefaultOperationalMetrics()
  operationalMetricsUpdatedAtMs = 0
  operationalCollector = null
  inFlightOperationalRefresh = null
}

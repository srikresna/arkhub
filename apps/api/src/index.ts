import { Elysia } from "elysia"
import { cors } from "@elysiajs/cors"
import { Cause, Effect, Exit } from "effect"
import { sql } from "drizzle-orm"
import {
  createDbClient,
  DbService,
  ensureCoreExtensionTables,
  runVersionedMigrations
} from "@phark/db"
import { toDayKey } from "@phark/shared"
import { appRuntime, disposeRuntime } from "./runtime"
import { AppConfigService } from "./services/config"
import { AuthService, getAuthCapabilities } from "./services/auth"
import { SlidingWindowRateLimiter, extractClientKey } from "./middleware/rateLimit"
import { requireAdmin } from "./middleware/session"
import { profileRoutes } from "./routes/profile"
import { mediaRoutes } from "./routes/media"
import { journalRoutes, publicJournalRoutes } from "./routes/journal"
import { libraryRoutes } from "./routes/library"
import { adminRoutes } from "./routes/admin"
import { gamificationRoutes } from "./routes/gamification"
import { planRoutes } from "./routes/plans"
import { challengeRoutes } from "./routes/challenges"
import { playbookRoutes } from "./routes/playbooks"
import { reviewsRitualRoutes } from "./routes/reviewsRitual"
import { notificationRoutes } from "./routes/notifications"
import { publicProfileRoutes } from "./routes/publicProfile"
import { marketRoutes } from "./routes/market"
import { watchRoutes } from "./routes/watch"
import { watchPreviewRoutes } from "./routes/watchPreview"
import { watchInternalRoutes } from "./routes/watchInternal"
import { quantRoutes } from "./routes/quant"
import { ogRoutes } from "./routes/og"
import { questRoutes } from "./routes/quests"
import { questsInternalRoutes } from "./routes/questsInternal"
import { promoteDailyQuestForDateEffect } from "./services/questScheduler"
import { evaluateUpcomingEventCountdownAlerts } from "./services/watchAlerts"
import { closeWatchBus, initWatchBus } from "./services/watchBus"
import { awaitPendingIngestAlerts } from "./services/watchIngest"
import {
  createDbOperationalMetricsCollector,
  logStructuredHttpError,
  recordHttpRequest,
  registerOperationalMetricsCollector,
  renderPrometheusMetricsAsync,
  resolveRequestId,
  verifyObservabilityToken
} from "./services/observability"

const COUNTDOWN_ADVISORY_LOCK_ID = 884201
export const HEALTH_DB_TIMEOUT_MS = 5_000
const METRICS_DB_TIMEOUT_MS = 3_000

const dbOperationalMetricsCollector = createDbOperationalMetricsCollector((op) =>
  appRuntime.runPromise(
    Effect.gen(function* () {
      const dbService = yield* DbService
      return yield* dbService.query((db) => op(db as never), "metricsOperationalProbe")
    })
  )
)

registerOperationalMetricsCollector(() => {
  let timer: ReturnType<typeof setTimeout> | null = null
  return Promise.race([
    dbOperationalMetricsCollector(),
    new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error("Operational metrics DB probe timeout")),
        METRICS_DB_TIMEOUT_MS
      )
      timer.unref?.()
    })
  ]).finally(() => {
    if (timer) clearTimeout(timer)
  })
})

const bootConfig = await appRuntime.runPromise(AppConfigService)
const authLimiter = new SlidingWindowRateLimiter(
  bootConfig.authRateLimitMax,
  bootConfig.rateLimitWindowMs
)
const mediaLimiter = new SlidingWindowRateLimiter(
  bootConfig.mediaRateLimitMax,
  bootConfig.rateLimitWindowMs
)
const WATCH_RATE_LIMIT_WINDOW_MS = 60_000
const watchComputeLimiter = new SlidingWindowRateLimiter(60, WATCH_RATE_LIMIT_WINDOW_MS)
const watchQuantLimiter = new SlidingWindowRateLimiter(180, WATCH_RATE_LIMIT_WINDOW_MS)
const watchAlertsReadLimiter = new SlidingWindowRateLimiter(600, WATCH_RATE_LIMIT_WINDOW_MS)
const watchAlertsLimiter = new SlidingWindowRateLimiter(120, WATCH_RATE_LIMIT_WINDOW_MS)

export function isWatchAlertsReadOnlyPath(pathname: string, method: string): boolean {
  if (method.toUpperCase() !== "GET") return false
  return pathname === "/api/watch/alerts/history" || pathname === "/api/watch/alerts/status"
}
const quantV1Limiter = new SlidingWindowRateLimiter(120, WATCH_RATE_LIMIT_WINDOW_MS)
const ogLimiter = new SlidingWindowRateLimiter(60, WATCH_RATE_LIMIT_WINDOW_MS)
const publicApiLimiter = new SlidingWindowRateLimiter(60, WATCH_RATE_LIMIT_WINDOW_MS)
const profilePrefLimiter = new SlidingWindowRateLimiter(15, WATCH_RATE_LIMIT_WINDOW_MS)
const questReadLimiter = new SlidingWindowRateLimiter(120, WATCH_RATE_LIMIT_WINDOW_MS)
const questSubmitLimiter = new SlidingWindowRateLimiter(15, WATCH_RATE_LIMIT_WINDOW_MS)

export function buildCorsOrigins(
  config: { readonly webUrl: string; readonly terminalUrl: string },
  nodeEnv: string | undefined = process.env.NODE_ENV
): string[] {
  const base = [
    config.webUrl,
    config.terminalUrl,
    "https://ark.srikresna.tech",
    "https://watch.srikresna.tech"
  ]
  if (nodeEnv !== "production") {
    base.push(
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:5174",
      "http://127.0.0.1:5174"
    )
  }
  return Array.from(new Set(base))
}

const corsOrigins = buildCorsOrigins(bootConfig, process.env.NODE_ENV)
const allowedOriginsSet: ReadonlySet<string> = new Set(
  corsOrigins.map((origin) => origin.trim().replace(/\/+$/, "").toLowerCase())
)

function extractPathnameFast(url: string): string {
  const qIdx = url.indexOf("?")
  const clean = qIdx === -1 ? url : url.slice(0, qIdx)
  const protoIdx = clean.indexOf("://")
  if (protoIdx === -1) {
    return clean.startsWith("/") ? clean : `/${clean}`
  }
  const pathStart = clean.indexOf("/", protoIdx + 3)
  return pathStart === -1 ? "/" : clean.slice(pathStart)
}

function extractOriginFast(rawUrl: string): string | null {
  const protoIdx = rawUrl.indexOf("://")
  if (protoIdx <= 0) return null
  const scheme = rawUrl.slice(0, protoIdx).toLowerCase()
  if (scheme !== "http" && scheme !== "https") return null
  const afterProto = protoIdx + 3
  const slashIdx = rawUrl.indexOf("/", afterProto)
  const qIdx = rawUrl.indexOf("?", afterProto)
  const hashIdx = rawUrl.indexOf("#", afterProto)
  let end = rawUrl.length
  if (slashIdx !== -1 && slashIdx < end) end = slashIdx
  if (qIdx !== -1 && qIdx < end) end = qIdx
  if (hashIdx !== -1 && hashIdx < end) end = hashIdx
  if (end <= afterProto) return null
  const host = rawUrl.slice(afterProto, end)
  if (host.includes("@")) return null
  return `${scheme}://${host.toLowerCase()}`
}

export function isAllowedMutationOrigin(
  request: Request,
  allowedOrigins: ReadonlySet<string>
): boolean {
  const method = request.method.toUpperCase()
  if (method !== "POST" && method !== "PUT" && method !== "PATCH" && method !== "DELETE") {
    return true
  }

  const pathname = extractPathnameFast(request.url)
  if (pathname.startsWith("/api/auth/")) {
    return true
  }

  if (
    request.headers.get("authorization")?.trim() ||
    request.headers.get("x-watch-signature")?.trim() ||
    request.headers.get("x-ingest-token")?.trim()
  ) {
    return true
  }

  const origin = request.headers.get("origin")?.trim()
  if (origin) {
    const normalized = origin.replace(/\/+$/, "").toLowerCase()
    return allowedOrigins.has(origin) || allowedOrigins.has(normalized)
  }

  const referer = request.headers.get("referer")?.trim()
  if (!referer) {
    return true
  }

  const refOrigin = extractOriginFast(referer)
  if (!refOrigin) {
    return false
  }
  return allowedOrigins.has(refOrigin)
}

function isFrameSameOriginPath(pathname: string): boolean {
  if (pathname.startsWith("/api/og/page/")) return true
  return pathname.startsWith("/api/resources/") && pathname.endsWith("/pdf")
}

function isDynamicEmbedShellPath(pathname: string): boolean {
  return pathname.startsWith("/api/embed/shell/q/")
}

function isNoStorePath(pathname: string): boolean {
  if (!pathname.startsWith("/api/")) return false
  if (
    pathname.startsWith("/api/og/") ||
    pathname.startsWith("/api/public/") ||
    pathname === "/api/health"
  ) {
    return false
  }
  return true
}

export function applyBaselineSecurityHeaders(
  headers: Record<string, string | number | undefined>,
  pathname: string,
  requestId: string
): void {
  headers["x-request-id"] = requestId
  headers["x-content-type-options"] = "nosniff"
  headers["referrer-policy"] = "strict-origin-when-cross-origin"
  if (!isDynamicEmbedShellPath(pathname)) {
    headers["x-frame-options"] = isFrameSameOriginPath(pathname) ? "SAMEORIGIN" : "DENY"
  }
  if (process.env.NODE_ENV === "production") {
    headers["strict-transport-security"] = "max-age=31536000; includeSubDomains"
  }
  if (isNoStorePath(pathname)) {
    headers["cache-control"] = "no-store"
  }
}

interface RequestTraceState {
  readonly requestId: string
  readonly startedAt: number
  recorded: boolean
}

const requestTraceMap = new WeakMap<Request, RequestTraceState>()

function resolveHttpStatus(rawStatus: number | string | undefined, fallback: number): number {
  if (typeof rawStatus === "number" && Number.isFinite(rawStatus)) return rawStatus
  if (typeof rawStatus === "string") {
    const parsed = Number(rawStatus)
    if (Number.isFinite(parsed)) return parsed
  }
  return fallback
}

function finalizeRequestMetrics(
  request: Request,
  path: string,
  status: number,
  errorMessage?: string | null
): void {
  const state = requestTraceMap.get(request)
  if (!state || state.recorded) return
  state.recorded = true
  const durationMs = Math.max(0, performance.now() - state.startedAt)
  recordHttpRequest({
    method: request.method,
    path,
    status,
    durationMs
  })
  if (status >= 400) {
    logStructuredHttpError({
      requestId: state.requestId,
      method: request.method,
      path,
      status,
      durationMs,
      error: errorMessage ?? null
    })
  }
}

function checkRateLimitInOnRequest(
  limiter: SlidingWindowRateLimiter,
  request: Request,
  pathname: string,
  set: { status?: number | string; headers: Record<string, string | number | undefined> },
  message: string
): { readonly error: string; readonly code: "RateLimited" } | undefined {
  const check = limiter.check(extractClientKey(request))
  if (check.allowed) return undefined
  set.status = 429
  set.headers["retry-after"] = String(check.retryAfterSeconds)
  finalizeRequestMetrics(request, pathname, 429, message)
  return { error: message, code: "RateLimited" }
}

export const app = new Elysia({ name: "phark.api", aot: true, normalize: true })
  .use(
    cors({
      origin: corsOrigins,
      credentials: true,
      maxAge: 86400,
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
      exposeHeaders: ["X-Request-Id"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    })
  )
  .onRequest(({ request, set }) => {
    const requestId = resolveRequestId(request)
    requestTraceMap.set(request, {
      requestId,
      startedAt: performance.now(),
      recorded: false
    })
    const pathname = extractPathnameFast(request.url)
    applyBaselineSecurityHeaders(set.headers, pathname, requestId)

    const method = request.method
    if (method === "OPTIONS") return

    if (!isAllowedMutationOrigin(request, allowedOriginsSet)) {
      set.status = 403
      finalizeRequestMetrics(request, pathname, 403, "ForbiddenOrigin")
      return { error: "Cross-origin request blocked", code: "ForbiddenOrigin" }
    }

    if (pathname.startsWith("/api/auth/") && method === "POST") {
      return checkRateLimitInOnRequest(authLimiter, request, pathname, set, "Too many authentication requests")
    }
    if (pathname.startsWith("/api/media/") && method === "POST") {
      return checkRateLimitInOnRequest(mediaLimiter, request, pathname, set, "Too many media upload requests")
    }
    if (pathname === "/api/watch/compute") {
      return checkRateLimitInOnRequest(watchComputeLimiter, request, pathname, set, "Too many compute requests")
    }
    if (pathname.startsWith("/api/watch/quant/")) {
      return checkRateLimitInOnRequest(watchQuantLimiter, request, pathname, set, "Too many quant requests")
    }
    if (pathname.startsWith("/api/watch/alerts/")) {
      const limiter = isWatchAlertsReadOnlyPath(pathname, method)
        ? watchAlertsReadLimiter
        : watchAlertsLimiter
      return checkRateLimitInOnRequest(limiter, request, pathname, set, "Too many alert requests")
    }
    if (pathname.startsWith("/api/quant/v1/")) {
      return checkRateLimitInOnRequest(quantV1Limiter, request, pathname, set, "Too many quant API v1 requests")
    }
    if (pathname.startsWith("/api/og/")) {
      return checkRateLimitInOnRequest(ogLimiter, request, pathname, set, "Too many OG image requests")
    }
    if (
      pathname.startsWith("/api/public/") ||
      pathname.startsWith("/api/watch/preview/") ||
      pathname === "/api/watch/preview" ||
      pathname === "/api/auth/capabilities"
    ) {
      return checkRateLimitInOnRequest(publicApiLimiter, request, pathname, set, "Too many public requests")
    }
    if (pathname === "/api/gamification/preferences" && method === "PATCH") {
      return checkRateLimitInOnRequest(profilePrefLimiter, request, pathname, set, "Too many profile preference updates")
    }
    if (pathname.startsWith("/api/quests/") && pathname.endsWith("/submit") && method === "POST") {
      return checkRateLimitInOnRequest(questSubmitLimiter, request, pathname, set, "Too many quest submission requests")
    }
    if (pathname.startsWith("/api/quests/") || pathname.startsWith("/api/embed/shell/q/")) {
      return checkRateLimitInOnRequest(questReadLimiter, request, pathname, set, "Too many quest requests")
    }
  })
  .onError(({ request, path, set, error, code }) => {
    const state = requestTraceMap.get(request)
    const requestId = state?.requestId ?? resolveRequestId(request)
    applyBaselineSecurityHeaders(set.headers, path || extractPathnameFast(request.url), requestId)
    const errorStatus =
      typeof error === "object" &&
      error !== null &&
      "status" in error &&
      typeof error.status === "number" &&
      error.status >= 400
        ? error.status
        : undefined
    const fallbackStatus =
      code === "VALIDATION" || code === "INVALID_FILE_TYPE"
        ? 422
        : code === "NOT_FOUND"
          ? 404
          : code === "PARSE" || code === "INVALID_COOKIE_SIGNATURE"
            ? 400
            : (errorStatus ?? 500)
    const rawStatus = resolveHttpStatus(set.status, fallbackStatus)
    const status = rawStatus >= 400 ? rawStatus : fallbackStatus
    const message = error instanceof Error ? error.message : String(error ?? code)
    finalizeRequestMetrics(request, path, status, message)
    if (status >= 500 && process.env.NODE_ENV === "production") {
      set.status = 500
      return {
        error: "Internal server error",
        code: "InternalError",
        requestId
      }
    }
  })
  .onAfterResponse(({ request, path, set }) => {
    const status = resolveHttpStatus(set.status, 200)
    finalizeRequestMetrics(request, path, status)
  })
  .get("/api/health", async ({ set }) => {
    const uptimeSec = Math.floor(process.uptime())
    let timer: ReturnType<typeof setTimeout> | null = null
    try {
      const probe = appRuntime.runPromise(
        Effect.gen(function* () {
          const dbService = yield* DbService
          yield* dbService.query((db) => db.execute(sql`SELECT 1`), "healthProbe")
        })
      )
      const ok = await Promise.race([
        probe.then(() => true).catch(() => false),
        new Promise<boolean>((resolve) => {
          timer = setTimeout(() => resolve(false), HEALTH_DB_TIMEOUT_MS)
        })
      ])
      if (ok) {
        set.status = 200
        return {
          status: "ok",
          db: "up",
          uptimeSec,
          service: "phark-api",
          timestamp: new Date().toISOString()
        }
      }
    } finally {
      if (timer) clearTimeout(timer)
    }
    set.status = 503
    return {
      status: "degraded",
      db: "down",
      uptimeSec,
      service: "phark-api",
      timestamp: new Date().toISOString()
    }
  })
  .get("/api/metrics", async ({ request, set }) => {
    const tokenOk = verifyObservabilityToken(request.headers)
    if (!tokenOk) {
      const exit = await appRuntime.runPromiseExit(requireAdmin(request.headers))
      if (Exit.isFailure(exit)) {
        const failure = Cause.failureOption(exit.cause)
        if (failure._tag === "Some" && failure.value._tag === "ForbiddenError") {
          set.status = 403
          return { error: failure.value.message, code: "ForbiddenError" }
        }
        set.status = 401
        return { error: "Admin permission or observability token required", code: "UnauthorizedError" }
      }
    }
    const requestId = requestTraceMap.get(request)?.requestId ?? resolveRequestId(request)
    const metricsText = await renderPrometheusMetricsAsync()
    return new Response(metricsText, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId
      }
    })
  })
  .get("/api/auth/capabilities", () => getAuthCapabilities(bootConfig))
  .all("/api/auth/*", ({ request }) =>
    appRuntime.runPromise(Effect.flatMap(AuthService, (auth) => auth.handleRequest(request)))
  )
  .use(profileRoutes)
  .use(mediaRoutes)
  .use(journalRoutes)
  .use(publicJournalRoutes)
  .use(libraryRoutes)
  .use(planRoutes)
  .use(challengeRoutes)
  .use(playbookRoutes)
  .use(reviewsRitualRoutes)
  .use(notificationRoutes)
  .use(publicProfileRoutes)
  .use(marketRoutes)
  .use(watchPreviewRoutes)
  .use(watchRoutes)
  .use(watchInternalRoutes)
  .use(quantRoutes)
  .use(gamificationRoutes)
  .use(adminRoutes)
  .use(ogRoutes)
  .use(questRoutes)
  .use(questsInternalRoutes)

export type App = typeof app

if (import.meta.main) {
  const migrationResult = await runVersionedMigrations()
  await appRuntime.runPromise(
    Effect.logInfo("Database versioned migrations verified", {
      applied: migrationResult.applied.length,
      skipped: migrationResult.skipped.length
    })
  )
  await appRuntime.runPromise(ensureCoreExtensionTables)
  await initWatchBus()
  app.listen({
    port: bootConfig.apiPort,
    maxRequestBodySize: 25 * 1024 * 1024,
    idleTimeout: 60
  })
  await appRuntime.runPromise(
    Effect.logInfo(`ΦARK Elysia API running on http://localhost:${bootConfig.apiPort}`)
  )

  const schedulerLockClient = createDbClient(process.env.DATABASE_URL, { max: 2 }).client

  let countdownPromise: Promise<void> | null = null
  const runCountdownTick = () => {
    if (countdownPromise) return
    const task = (async () => {
      let reserved: Awaited<ReturnType<typeof schedulerLockClient.reserve>> | null = null
      let lockAcquired = false
      try {
        reserved = await schedulerLockClient.reserve()
        const rows = await reserved<{ locked: boolean }[]>`
          SELECT pg_try_advisory_lock(${COUNTDOWN_ADVISORY_LOCK_ID}) AS locked
        `
        lockAcquired = Boolean(rows[0]?.locked)
        if (!lockAcquired) return
        await appRuntime.runPromise(
          evaluateUpcomingEventCountdownAlerts().pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Event countdown alert evaluation failed", { error: String(err) })
            )
          )
        )
      } catch (err) {
        await appRuntime
          .runPromise(
            Effect.logWarning("Countdown advisory lock tick failed", {
              error: err instanceof Error ? err.message : String(err)
            })
          )
          .catch(() => undefined)
      } finally {
        if (reserved) {
          if (lockAcquired) {
            await reserved`SELECT pg_advisory_unlock(${COUNTDOWN_ADVISORY_LOCK_ID})`.catch(() => undefined)
          }
          reserved.release()
        }
      }
    })().finally(() => {
      if (countdownPromise === task) {
        countdownPromise = null
      }
    })
    countdownPromise = task
  }
  const countdownTimer = setInterval(runCountdownTick, 5 * 60_000)

  let questSchedulerPromise: Promise<void> | null = null
  const runQuestPromotionTick = () => {
    if (questSchedulerPromise) return
    const task = appRuntime
      .runPromise(
        promoteDailyQuestForDateEffect(toDayKey(new Date())).pipe(
          Effect.tap((result) =>
            result.promoted
              ? Effect.logInfo("Daily Chart Quest auto-promoted", {
                  scenarioId: result.scenarioId,
                  slug: result.slug,
                  questNumber: result.questNumber,
                  utcDateKey: result.utcDateKey,
                  jobId: result.jobId
                })
              : Effect.void
          ),
          Effect.catchAll((err) =>
            Effect.logWarning("Daily Chart Quest promotion tick failed", {
              error: err instanceof Error ? err.message : String(err)
            })
          ),
          Effect.asVoid
        )
      )
      .catch(() => undefined)
      .finally(() => {
        if (questSchedulerPromise === task) {
          questSchedulerPromise = null
        }
      })
    questSchedulerPromise = task
  }
  runQuestPromotionTick()
  const questSchedulerTimer = setInterval(runQuestPromotionTick, 60_000)

  let shuttingDown = false
  const handleShutdown = async (signal: string) => {
    if (shuttingDown) return
    shuttingDown = true
    clearInterval(countdownTimer)
    clearInterval(questSchedulerTimer)
    await appRuntime
      .runPromise(Effect.logInfo(`Shutting down ΦARK API (${signal})`))
      .catch(() => undefined)
    await app.stop().catch(() => undefined)
    await awaitPendingIngestAlerts(5_000).catch(() => undefined)
    const inflightJobs = [countdownPromise, questSchedulerPromise].filter(
      (p): p is Promise<void> => p !== null
    )
    if (inflightJobs.length > 0) {
      let timer: ReturnType<typeof setTimeout> | null = null
      try {
        await Promise.race([
          Promise.allSettled(inflightJobs).then(() => undefined),
          new Promise<void>((resolve) => {
            timer = setTimeout(resolve, 5_000)
          })
        ])
      } finally {
        if (timer) clearTimeout(timer)
      }
    }
    await closeWatchBus().catch(() => undefined)
    await schedulerLockClient.end({ timeout: 3 }).catch(() => undefined)
    await disposeRuntime().catch(() => undefined)
    process.exit(0)
  }

  process.on("SIGINT", () => {
    void handleShutdown("SIGINT")
  })
  process.on("SIGTERM", () => {
    void handleShutdown("SIGTERM")
  })
}

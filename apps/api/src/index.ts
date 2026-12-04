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
import { appRuntime, disposeRuntime } from "./runtime"
import { AppConfigService } from "./services/config"
import { AuthService } from "./services/auth"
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
import { marketRoutes } from "./routes/market"
import { watchRoutes } from "./routes/watch"
import { watchInternalRoutes } from "./routes/watchInternal"
import { quantRoutes } from "./routes/quant"
import { ogRoutes } from "./routes/og"
import { ensureWatchTables } from "./services/watchSchemaInit"
import { evaluateUpcomingEventCountdownAlerts } from "./services/watchAlerts"
import { closeWatchBus, initWatchBus } from "./services/watchBus"
import { awaitPendingIngestAlerts } from "./services/watchIngest"
import {
  logStructuredHttpError,
  recordHttpRequest,
  renderPrometheusMetrics,
  resolveRequestId,
  verifyObservabilityToken
} from "./services/observability"

const COUNTDOWN_ADVISORY_LOCK_ID = 884201
const HEALTH_DB_TIMEOUT_MS = 2_000

const bootConfig = await appRuntime.runPromise(AppConfigService)
const authLimiter = new SlidingWindowRateLimiter(
  bootConfig.authRateLimitMax,
  bootConfig.rateLimitWindowMs
)
const mediaLimiter = new SlidingWindowRateLimiter(
  bootConfig.mediaRateLimitMax,
  bootConfig.rateLimitWindowMs
)
const watchComputeLimiter = new SlidingWindowRateLimiter(30, bootConfig.rateLimitWindowMs)
const watchQuantLimiter = new SlidingWindowRateLimiter(60, bootConfig.rateLimitWindowMs)
const watchAlertsLimiter = new SlidingWindowRateLimiter(40, bootConfig.rateLimitWindowMs)
const quantV1Limiter = new SlidingWindowRateLimiter(60, bootConfig.rateLimitWindowMs)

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

export const app = new Elysia()
  .use(
    cors({
      origin: buildCorsOrigins(bootConfig, process.env.NODE_ENV),
      credentials: true,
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
    set.headers["x-request-id"] = requestId
  })
  .onBeforeHandle(({ request, path, set }) => {
    const state = requestTraceMap.get(request)
    if (state) {
      set.headers["x-request-id"] = state.requestId
    }
    if (request.method === "OPTIONS") return
    if (path.startsWith("/api/auth/") && request.method === "POST") {
      const check = authLimiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many authentication requests", code: "RateLimited" }
      }
    }
    if (path.startsWith("/api/media/") && request.method === "POST") {
      const check = mediaLimiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many media upload requests", code: "RateLimited" }
      }
    }
    if (path === "/api/watch/compute") {
      const check = watchComputeLimiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many compute requests", code: "RateLimited" }
      }
    }
    if (path.startsWith("/api/watch/quant/")) {
      const check = watchQuantLimiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many quant requests", code: "RateLimited" }
      }
    }
    if (path.startsWith("/api/watch/alerts/")) {
      const check = watchAlertsLimiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many alert requests", code: "RateLimited" }
      }
    }
    if (path.startsWith("/api/quant/v1/")) {
      const check = quantV1Limiter.check(extractClientKey(request))
      if (!check.allowed) {
        set.status = 429
        set.headers["retry-after"] = String(check.retryAfterSeconds)
        return { error: "Too many quant API v1 requests", code: "RateLimited" }
      }
    }
  })
  .onError(({ request, path, set, error, code }) => {
    const state = requestTraceMap.get(request)
    if (state) {
      set.headers["x-request-id"] = state.requestId
    }
    const fallbackStatus = code === "VALIDATION" ? 422 : code === "NOT_FOUND" ? 404 : 500
    const status = resolveHttpStatus(set.status, fallbackStatus)
    const message = error instanceof Error ? error.message : String(error ?? code)
    finalizeRequestMetrics(request, path, status, message)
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
    return new Response(renderPrometheusMetrics(), {
      status: 200,
      headers: {
        "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
        "Cache-Control": "no-store",
        "X-Request-Id": requestId
      }
    })
  })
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
  .use(marketRoutes)
  .use(watchRoutes)
  .use(watchInternalRoutes)
  .use(quantRoutes)
  .use(gamificationRoutes)
  .use(adminRoutes)
  .use(ogRoutes)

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
  await appRuntime.runPromise(ensureWatchTables)
  await initWatchBus()
  app.listen(bootConfig.apiPort)
  await appRuntime.runPromise(
    Effect.logInfo(`ΦARK Elysia API running on http://localhost:${bootConfig.apiPort}`)
  )

  const schedulerLockClient = createDbClient(process.env.DATABASE_URL).client

  let countdownPromise: Promise<void> | null = null
  const runCountdownTick = () => {
    if (countdownPromise) return
    const task = (async () => {
      const reserved = await schedulerLockClient.reserve()
      let lockAcquired = false
      try {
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
        if (lockAcquired) {
          await reserved`SELECT pg_advisory_unlock(${COUNTDOWN_ADVISORY_LOCK_ID})`.catch(() => undefined)
        }
        reserved.release()
      }
    })().finally(() => {
      if (countdownPromise === task) {
        countdownPromise = null
      }
    })
    countdownPromise = task
  }
  const countdownTimer = setInterval(runCountdownTick, 5 * 60_000)

  let shuttingDown = false
  const handleShutdown = async (signal: string) => {
    if (shuttingDown) return
    shuttingDown = true
    clearInterval(countdownTimer)
    await appRuntime
      .runPromise(Effect.logInfo(`Shutting down ΦARK API (${signal})`))
      .catch(() => undefined)
    await awaitPendingIngestAlerts(5_000).catch(() => undefined)
    if (countdownPromise) {
      await Promise.race([
        countdownPromise,
        new Promise<void>((resolve) => {
          setTimeout(resolve, 5_000)
        })
      ])
    }
    await closeWatchBus().catch(() => undefined)
    await schedulerLockClient.end({ timeout: 3 }).catch(() => undefined)
    await app.stop().catch(() => undefined)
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

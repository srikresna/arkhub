import { Elysia } from "elysia"
import { cors } from "@elysiajs/cors"
import { Effect } from "effect"
import { ensureCoreExtensionTables } from "@phark/db"
import { appRuntime, disposeRuntime } from "./runtime"
import { AppConfigService } from "./services/config"
import { AuthService } from "./services/auth"
import { SlidingWindowRateLimiter, extractClientKey } from "./middleware/rateLimit"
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

export const app = new Elysia()
  .use(
    cors({
      origin: [
        bootConfig.webUrl,
        bootConfig.terminalUrl,
        "https://ark.srikresna.tech",
        "https://watch.srikresna.tech",
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5174",
        "http://127.0.0.1:5174"
      ],
      credentials: true,
      allowedHeaders: ["Content-Type", "Authorization"],
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    })
  )
  .onBeforeHandle(({ request, path, set }) => {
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
  .get("/api/health", () => ({
    status: "ok",
    service: "phark-api",
    timestamp: new Date().toISOString()
  }))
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
  await appRuntime.runPromise(ensureCoreExtensionTables)
  await appRuntime.runPromise(ensureWatchTables)
  app.listen(bootConfig.apiPort)
  await appRuntime.runPromise(
    Effect.logInfo(`ΦARK Elysia API running on http://localhost:${bootConfig.apiPort}`)
  )

  let countdownPromise: Promise<void> | null = null
  const runCountdownTick = () => {
    if (countdownPromise) return
    const task = appRuntime
      .runPromise(
        evaluateUpcomingEventCountdownAlerts().pipe(
          Effect.catchAll((err) =>
            Effect.logWarning("Event countdown alert evaluation failed", { error: String(err) })
          )
        )
      )
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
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
    if (countdownPromise) {
      await Promise.race([
        countdownPromise,
        new Promise<void>((resolve) => {
          setTimeout(resolve, 5_000)
        })
      ])
    }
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

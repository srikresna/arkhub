import { Elysia, t } from "elysia"
import { Effect } from "effect"
import {
  ValidationError,
  type WatchCandleInterval,
  type WatchDomainName,
  type WatchTimezone,
  type WatchUiMode
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"
import { getLatestLiveQuotes, subscribeWatchEvents } from "../services/watchBus"
import {
  getWatchAssetDesk,
  getWatchAudit,
  getWatchBootstrap,
  getWatchCandles,
  getWatchFlowDomain,
  getWatchMacro,
  getWatchNewsIntel,
  getWatchPillarLineage,
  getWatchSeriesHistory,
  getWatchSignals,
  upsertUserWatchPreferences
} from "../services/watchRead"

const ALLOWED_INTERVALS = new Set<WatchCandleInterval>([
  "1m",
  "5m",
  "15m",
  "30m",
  "1h",
  "4h",
  "1d",
  "1w"
])

const ALLOWED_DOMAINS = new Set<WatchDomainName>([
  "cot",
  "futures_flow",
  "finra",
  "etf_flows",
  "crypto_deriv",
  "insider",
  "fedsurvey",
  "calendar",
  "soma",
  "fiscal"
])

export const watchRoutes = new Elysia({ prefix: "/api/watch" })
  .get("/bootstrap", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* getWatchBootstrap(ctx.user.id)
      }),
      set
    )
  )
  .get("/macro", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchMacro()
      }),
      set
    )
  )
  .get("/lineage/pillar/:block", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        const blk = params.block.trim().toUpperCase()
        if (!/^[A-F]$/.test(blk)) {
          return yield* Effect.fail(new ValidationError({ message: "Pillar block must be A-F" }))
        }
        return yield* getWatchPillarLineage(blk)
      }),
      set
    )
  )
  .get(
    "/series/:seriesId",
    ({ request, params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const limit = query.limit ? Number(query.limit) : 400
          const vintage = query.vintage?.trim() || "realtime"
          return yield* getWatchSeriesHistory(decodeURIComponent(params.seriesId), limit, vintage)
        }),
        set
      ),
    {
      query: t.Object({
        limit: t.Optional(t.String()),
        vintage: t.Optional(t.String())
      })
    }
  )
  .get(
    "/candles",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const rawIv = (query.interval ?? "5m").trim().toLowerCase() as WatchCandleInterval
          const interval: WatchCandleInterval = ALLOWED_INTERVALS.has(rawIv) ? rawIv : "5m"
          const limit = query.limit ? Number(query.limit) : 500
          const offset = query.offset ? Number(query.offset) : 0
          return yield* getWatchCandles(
            query.symbol,
            interval,
            Number.isFinite(limit) ? limit : 500,
            Number.isFinite(offset) ? offset : 0
          )
        }),
        set
      ),
    {
      query: t.Object({
        symbol: t.String(),
        interval: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        offset: t.Optional(t.String())
      })
    }
  )
  .get("/asset/:symbol", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* getWatchAssetDesk(params.symbol, ctx.user.id)
      }),
      set
    )
  )
  .get(
    "/flow/:domain",
    ({ request, params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const dom = params.domain.trim().toLowerCase() as WatchDomainName
          if (!ALLOWED_DOMAINS.has(dom)) {
            return yield* Effect.fail(new ValidationError({ message: `Unknown domain: ${params.domain}` }))
          }
          const limit = query.limit ? Number(query.limit) : 400
          return yield* getWatchFlowDomain(
            dom,
            query.entity?.trim() || undefined,
            Number.isFinite(limit) ? limit : 400
          )
        }),
        set
      ),
    {
      query: t.Object({
        entity: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .get(
    "/signals",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const limit = query.limit ? Number(query.limit) : 200
          return yield* getWatchSignals(
            query.symbol?.trim() || undefined,
            query.status?.trim() || undefined,
            Number.isFinite(limit) ? limit : 200
          )
        }),
        set
      ),
    {
      query: t.Object({
        symbol: t.Optional(t.String()),
        status: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .get(
    "/news",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const limit = query.limit ? Number(query.limit) : 80
          return yield* getWatchNewsIntel(
            query.asset?.trim() || undefined,
            Number.isFinite(limit) ? limit : 80
          )
        }),
        set
      ),
    {
      query: t.Object({
        asset: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .get("/quotes", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return { quotes: getLatestLiveQuotes() }
      }),
      set
    )
  )
  .get("/audit", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchAudit()
      }),
      set
    )
  )
  .put(
    "/preferences",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const uiMode: WatchUiMode | undefined =
            body.uiMode === "beginner" || body.uiMode === "quant" ? body.uiMode : undefined
          const timezone: WatchTimezone | undefined =
            body.timezone === "WIB" || body.timezone === "ET" || body.timezone === "UTC"
              ? body.timezone
              : undefined
          return yield* upsertUserWatchPreferences(ctx.user.id, {
            watchlist: body.watchlist,
            cfdOffsets: body.cfdOffsets,
            uiMode,
            timezone,
            layout: body.layout
          })
        }),
        set
      ),
    {
      body: t.Object({
        watchlist: t.Optional(t.Array(t.String())),
        cfdOffsets: t.Optional(t.Record(t.String(), t.Number())),
        uiMode: t.Optional(t.String()),
        timezone: t.Optional(t.String()),
        layout: t.Optional(t.Record(t.String(), t.Unknown()))
      })
    }
  )
  .get("/stream", async ({ request, set }) => {
    const authExit = await appRuntime.runPromiseExit(resolveAuthContext(request.headers))
    if (authExit._tag === "Failure") {
      set.status = 401
      return { error: "Authentication required", code: "UnauthorizedError" }
    }

    const encoder = new TextEncoder()
    let unsubscribe: (() => void) | null = null
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null

    const cleanup = () => {
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
      if (unsubscribe) {
        unsubscribe()
        unsubscribe = null
      }
    }

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        const send = (event: string, data: unknown) => {
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
          } catch {
            cleanup()
          }
        }

        send("connected", { tsUtc: new Date().toISOString() })
        const initialQuotes = getLatestLiveQuotes()
        if (initialQuotes.length > 0) {
          send("quotes", {
            type: "quotes",
            publishedAtUtc: new Date().toISOString(),
            quotes: initialQuotes
          })
        }

        unsubscribe = subscribeWatchEvents((ev) => {
          send(ev.type, ev)
        })

        heartbeatTimer = setInterval(() => {
          send("heartbeat", { type: "heartbeat", tsUtc: new Date().toISOString() })
        }, 25_000)

        request.signal.addEventListener("abort", () => {
          cleanup()
          try {
            controller.close()
          } catch {
            return
          }
        })
      },
      cancel() {
        cleanup()
      }
    })

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no"
      }
    })
  })

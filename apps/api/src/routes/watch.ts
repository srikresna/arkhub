import { Elysia, t } from "elysia"
import { Effect } from "effect"
import {
  ValidationError,
  WATCH_DOMAIN_NAMES,
  type CalcParams,
  type WatchAlertRuleConfig,
  type WatchDomainName,
  type WatchTimezone,
  type WatchUiMode
} from "@phark/shared"
import { requireAdmin, resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"
import { decrementActiveSseStreams, incrementActiveSseStreams } from "../services/observability"
import { subscribeWatchEvents } from "../services/watchBus"
import { computeWatchModel } from "../services/watchCompute"
import { safeDecodeSeriesId } from "../services/watchSql"
import {
  createWatchAlertRule, deleteWatchAlertRule, getWatchAlertHistory,
  listWatchAlertRules, markWatchAlertsRead, sendTestWatchAlert, updateWatchAlertRule
} from "../services/watchAlerts"
import { getAlertDeliveryStatus } from "../services/watchAlertDelivery"
import { watchCroRoutes } from "./watchCroRoutes"
import {
  getWatchAudit, getWatchBootstrap, getWatchCatalog, getWatchFlowDomain,
  getWatchImpact, getWatchMacro, getWatchNewsIntel, getWatchPillarLineage,
  getWatchResearch, getWatchSeriesBatch, getWatchSeriesHistory,
  MAX_SERIES_BATCH_IDS, normalizeSeriesRange, parseBatchSeriesIds,
  parseIsoDateParam, upsertUserWatchPreferences
} from "../services/watchRead"

const ALLOWED_DOMAINS = new Set<WatchDomainName>(WATCH_DOMAIN_NAMES)

const ALERT_CONFIG_SCHEMA = t.Optional(
  t.Union([
    t.Object({
      window: t.Optional(t.Number()),
      lookback: t.Optional(t.Number()),
      cooldownHours: t.Optional(t.Number()),
      severity: t.Optional(t.String())
    }),
    t.Null()
  ])
)

export const MAX_SSE_CONNECTIONS_PER_USER = 5
const activeSseConnectionsByUser = new Map<string, number>()
const activeSseClosersByUser = new Map<string, Set<() => void>>()

export function acquireUserSseSlot(userId: string): boolean {
  const current = activeSseConnectionsByUser.get(userId) ?? 0
  if (current >= MAX_SSE_CONNECTIONS_PER_USER) return false
  activeSseConnectionsByUser.set(userId, current + 1)
  incrementActiveSseStreams()
  return true
}

export function releaseUserSseSlot(userId: string): void {
  const current = activeSseConnectionsByUser.get(userId) ?? 0
  if (current <= 0) return
  if (current === 1) {
    activeSseConnectionsByUser.delete(userId)
  } else {
    activeSseConnectionsByUser.set(userId, current - 1)
  }
  decrementActiveSseStreams()
}

export function evictOldestUserSseStream(userId: string): boolean {
  const closers = activeSseClosersByUser.get(userId)
  if (!closers || closers.size === 0) return false
  const oldest = closers.values().next().value
  if (!oldest) return false
  oldest()
  return true
}

export function getActiveUserSseCount(userId: string): number {
  return activeSseConnectionsByUser.get(userId) ?? 0
}

export function sanitizeCfdOffsets(
  raw: Readonly<Record<string, number | null>> | undefined
): Record<string, number> | undefined {
  if (!raw) return undefined
  const out: Record<string, number> = {}
  let count = 0
  for (const [rawKey, rawVal] of Object.entries(raw)) {
    if (count >= 100) break
    const key = rawKey.trim().toUpperCase()
    if (/^[A-Z0-9._!/-]{1,24}$/.test(key) && typeof rawVal === "number" && Number.isFinite(rawVal) && Math.abs(rawVal) <= 1_000_000) {
      out[key] = rawVal
      count += 1
    }
  }
  return out
}

export const watchRoutes = new Elysia({ prefix: "/api/watch" })
  .use(watchCroRoutes)
  .get("/bootstrap", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* getWatchBootstrap(ctx.user.id)
      }),
      set
    )
  )
  .get("/impact", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchImpact()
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
  .get("/catalog", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchCatalog()
      }),
      set
    )
  )
  .get(
    "/series/batch",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const ids = parseBatchSeriesIds(query.ids)
          if (ids.length === 0) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'ids' must contain 1 to 20 series IDs" })
            )
          }
          if (ids.length > MAX_SERIES_BATCH_IDS) {
            return yield* Effect.fail(
              new ValidationError({
                message: `Maximum ${MAX_SERIES_BATCH_IDS} series IDs allowed per batch request`
              })
            )
          }
          const range = normalizeSeriesRange(query.range)
          if (!range) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'range' must be 1M, 3M, 1Y, 5Y, or MAX" })
            )
          }
          const from = query.from ? parseIsoDateParam(query.from) : null
          if (query.from && !from) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'from' must be YYYY-MM-DD" })
            )
          }
          const to = query.to ? parseIsoDateParam(query.to) : null
          if (query.to && !to) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'to' must be YYYY-MM-DD" })
            )
          }
          if (from && to && from > to) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'from' must be <= 'to'" })
            )
          }
          const vintage = query.vintage?.trim() || "realtime"
          return yield* getWatchSeriesBatch(ids, { range, from, to, vintage })
        }),
        set
      ),
    {
      query: t.Object({
        ids: t.Optional(t.String()),
        range: t.Optional(t.String()),
        from: t.Optional(t.String()),
        to: t.Optional(t.String()),
        vintage: t.Optional(t.String())
      })
    }
  )
  .get(
    "/series/:seriesId",
    ({ request, params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const decodedId = yield* safeDecodeSeriesId(params.seriesId)
          const limit = query.limit ? Number(query.limit) : 400
          const vintage = query.vintage?.trim() || "realtime"
          return yield* getWatchSeriesHistory(decodedId, Number.isFinite(limit) ? limit : 400, vintage)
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
    "/flow/:domain",
    ({ request, params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          const dom = params.domain.trim().toLowerCase() as WatchDomainName
          if (!ALLOWED_DOMAINS.has(dom)) {
            return yield* Effect.fail(new ValidationError({ message: `Unknown domain: ${params.domain}` }))
          }
          const from = query.from ? parseIsoDateParam(query.from) : null
          if (query.from && !from) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'from' must be YYYY-MM-DD" })
            )
          }
          const to = query.to ? parseIsoDateParam(query.to) : null
          if (query.to && !to) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'to' must be YYYY-MM-DD" })
            )
          }
          if (from && to && from > to) {
            return yield* Effect.fail(
              new ValidationError({ message: "Query parameter 'from' must be <= 'to'" })
            )
          }
          const limit = query.limit ? Number(query.limit) : 400
          return yield* getWatchFlowDomain(
            dom,
            query.entity?.trim() || undefined,
            Number.isFinite(limit) ? limit : 400,
            { from, to }
          )
        }),
        set
      ),
    {
      query: t.Object({
        entity: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        from: t.Optional(t.String()),
        to: t.Optional(t.String())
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
  .get("/audit", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchAudit()
      }),
      set
    )
  )
  .get("/research", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchResearch()
      }),
      set
    )
  )
  .post(
    "/compute",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          return yield* computeWatchModel({
            params: body.params as Partial<CalcParams> | undefined,
            symbol: body.symbol ?? null
          })
        }),
        set
      ),
    {
      body: t.Object({
        symbol: t.Optional(t.Union([t.String(), t.Null()])),
        params: t.Optional(
          t.Object({
            presetId: t.Optional(t.String()),
            deltaLookbackDays: t.Optional(t.Number()),
            zBaselineDays: t.Optional(t.Number()),
            zClip: t.Optional(t.Number()),
            shapleyWindowDays: t.Optional(t.Number()),
            shapleyHalfLifeDays: t.Optional(t.Number()),
            pillarWeights: t.Optional(
              t.Object({
                A: t.Number(),
                B: t.Number(),
                C: t.Number(),
                D: t.Number(),
                E: t.Number(),
                F: t.Number()
              })
            ),
            driverWeightOverrides: t.Optional(t.Record(t.String(), t.Number())),
            disabledDrivers: t.Optional(t.Array(t.String())),
            verdictBand: t.Optional(t.Number()),
            riskGatesEnabled: t.Optional(t.Boolean())
          })
        )
      })
    }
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
          const sanitizedOffsets = sanitizeCfdOffsets(body.cfdOffsets)
          return yield* upsertUserWatchPreferences(ctx.user.id, {
            watchlist: body.watchlist,
            cfdOffsets: sanitizedOffsets,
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
        cfdOffsets: t.Optional(t.Record(t.String(), t.Union([t.Number(), t.Null()]))),
        uiMode: t.Optional(t.String()),
        timezone: t.Optional(t.String()),
        layout: t.Optional(t.Record(t.String(), t.Unknown()))
      })
    }
  )
  .get(
    "/alerts/history",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          const limit = query.limit ? Number(query.limit) : 50
          return yield* getWatchAlertHistory(ctx.user.id, {
            limit: Number.isFinite(limit) ? limit : 50,
            type: query.type ?? null
          })
        }),
        set
      ),
    {
      query: t.Object({
        limit: t.Optional(t.String()),
        type: t.Optional(t.String())
      })
    }
  )
  .post(
    "/alerts/read",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          return yield* markWatchAlertsRead(ctx.user.id, {
            ids: body.ids,
            all: body.all
          })
        }),
        set
      ),
    {
      body: t.Object({
        ids: t.Optional(t.Array(t.String())),
        all: t.Optional(t.Boolean())
      })
    }
  )
  .get("/alerts/rules", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* listWatchAlertRules(ctx.user.id)
      }),
      set
    )
  )
  .post(
    "/alerts/rules",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          return yield* createWatchAlertRule(
            ctx.user.id,
            {
              name: body.name,
              ruleType: body.ruleType,
              symbol: body.symbol ?? null,
              direction: body.direction ?? null,
              threshold: body.threshold ?? null,
              channel: body.channel ?? null,
              configJson: (body.configJson as WatchAlertRuleConfig | null | undefined) ?? null
            },
            { isAdmin: ctx.isAdmin }
          )
        }),
        set
      ),
    {
      body: t.Object({
        name: t.String(),
        ruleType: t.String(),
        symbol: t.Optional(t.Union([t.String(), t.Null()])),
        direction: t.Optional(t.Union([t.String(), t.Null()])),
        threshold: t.Optional(t.Union([t.Number(), t.Null()])),
        channel: t.Optional(t.Union([t.String(), t.Null()])),
        configJson: ALERT_CONFIG_SCHEMA
      })
    }
  )
  .patch(
    "/alerts/rules/:id",
    ({ request, params, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          return yield* updateWatchAlertRule(
            ctx.user.id,
            params.id,
            {
              name: body.name,
              symbol: body.symbol,
              direction: body.direction,
              threshold: body.threshold,
              channel: body.channel,
              enabled: body.enabled,
              configJson: body.configJson as WatchAlertRuleConfig | null | undefined
            },
            { isAdmin: ctx.isAdmin }
          )
        }),
        set
      ),
    {
      body: t.Object({
        name: t.Optional(t.String()),
        symbol: t.Optional(t.Union([t.String(), t.Null()])),
        direction: t.Optional(t.Union([t.String(), t.Null()])),
        threshold: t.Optional(t.Union([t.Number(), t.Null()])),
        channel: t.Optional(t.Union([t.String(), t.Null()])),
        enabled: t.Optional(t.Boolean()),
        configJson: ALERT_CONFIG_SCHEMA
      })
    }
  )
  .delete("/alerts/rules/:id", ({ request, params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* deleteWatchAlertRule(ctx.user.id, params.id)
      }),
      set
    )
  )
  .get("/alerts/status", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return getAlertDeliveryStatus()
      }),
      set
    )
  )
  .post(
    "/alerts/test",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* requireAdmin(request.headers)
          return yield* sendTestWatchAlert(ctx.user.id, body.channel)
        }),
        set
      ),
    {
      body: t.Object({
        channel: t.String()
      })
    }
  )
  .get("/stream", async ({ request, set }) => {
    const authExit = await appRuntime.runPromiseExit(resolveAuthContext(request.headers))
    if (authExit._tag === "Failure") {
      set.status = 401
      return { error: "Authentication required", code: "UnauthorizedError" }
    }

    if (request.signal.aborted) return new Response(null, { status: 204 })

    const userId = authExit.value.user.id
    if (!acquireUserSseSlot(userId)) {
      evictOldestUserSseStream(userId)
      if (!acquireUserSseSlot(userId)) {
        set.status = 429
        return { error: `Maximum ${MAX_SSE_CONNECTIONS_PER_USER} concurrent stream connections per user`, code: "RateLimited" }
      }
    }

    const encoder = new TextEncoder()
    let unsubscribe: (() => void) | null = null
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null
    let onAbort: (() => void) | null = null
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null
    let cleaned = false

    const closeStream = () => {
      cleanup()
      if (!streamController) return
      const ctrl = streamController
      streamController = null
      try {
        ctrl.close()
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        if (!msg.toLowerCase().includes("closed")) {
          console.warn(JSON.stringify({ level: "warn", event: "watch_sse_close_failed", userId, error: msg }))
        }
      }
    }

    const cleanup = () => {
      if (cleaned) return
      cleaned = true
      const closers = activeSseClosersByUser.get(userId)
      if (closers) {
        closers.delete(closeStream)
        if (closers.size === 0) activeSseClosersByUser.delete(userId)
      }
      if (onAbort) {
        request.signal.removeEventListener("abort", onAbort)
        onAbort = null
      }
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer)
        heartbeatTimer = null
      }
      if (unsubscribe) {
        unsubscribe()
        unsubscribe = null
      }
      releaseUserSseSlot(userId)
    }

    const userClosers = activeSseClosersByUser.get(userId) ?? new Set<() => void>()
    userClosers.add(closeStream)
    activeSseClosersByUser.set(userId, userClosers)

    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        streamController = controller
        if (request.signal.aborted) {
          closeStream()
          return
        }
        const send = (event: string, data: unknown) => {
          if (cleaned) return
          try {
            controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
          } catch (err) {
            if (!cleaned) {
              const error = err instanceof Error ? err.message : String(err)
              console.warn(JSON.stringify({ level: "warn", event: "watch_sse_enqueue_failed", userId, error }))
            }
            cleanup()
          }
        }
        send("connected", { tsUtc: new Date().toISOString() })
        if (cleaned) return
        unsubscribe = subscribeWatchEvents((ev) => send(ev.type, ev))
        heartbeatTimer = setInterval(() => send("heartbeat", { type: "heartbeat", tsUtc: new Date().toISOString() }), 25_000)
        onAbort = () => closeStream()
        request.signal.addEventListener("abort", onAbort)
      },
      cancel: () => cleanup()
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

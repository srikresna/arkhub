import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"
import { decrementActiveSseStreams, incrementActiveSseStreams } from "../services/observability"
import { liveTapeHub } from "../services/liveTapeHub"
import { subscribeWatchEvents } from "../services/watchBus"
import {
  getWatchIntradayBars,
  getWatchIntradayDeskContext,
  getWatchIntradayDeskLedger
} from "../services/watchIntradayDesk"

export const MAX_SSE_CONNECTIONS_PER_USER = 10
export const WATCH_SSE_HEARTBEAT_MS = 10_000
const MAX_CONSECUTIVE_BACKPRESSURE = 3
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

export const watchIntradayRoutes = new Elysia()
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
    let unsubscribeTape: (() => void) | null = null
    let heartbeatTimer: ReturnType<typeof setInterval> | null = null
    let onAbort: (() => void) | null = null
    let streamController: ReadableStreamDefaultController<Uint8Array> | null = null
    let cleaned = false
    let backpressureStreak = 0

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
      if (unsubscribeTape) {
        unsubscribeTape()
        unsubscribeTape = null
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
          if (controller.desiredSize !== null && controller.desiredSize <= 0) {
            backpressureStreak += 1
            if (backpressureStreak >= MAX_CONSECUTIVE_BACKPRESSURE) {
              closeStream()
            }
            return
          }
          backpressureStreak = 0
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
        const initialSnap = liveTapeHub.snapshot()
        if (initialSnap.ticks.length > 0 || initialSnap.dailyState !== null) {
          send("tape", {
            type: "tape",
            publishedAtUtc: initialSnap.asOfUtc,
            ticks: initialSnap.ticks,
            dailyState: initialSnap.dailyState
          })
        }
        unsubscribe = subscribeWatchEvents((ev) => send(ev.type, ev))
        unsubscribeTape = liveTapeHub.subscribe((frame) => send("tape", frame))
        heartbeatTimer = setInterval(
          () => send("heartbeat", { type: "heartbeat", tsUtc: new Date().toISOString() }),
          WATCH_SSE_HEARTBEAT_MS
        )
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
  .get("/intraday/health", async ({ request, set }) => {
    const authExit = await appRuntime.runPromiseExit(resolveAuthContext(request.headers))
    if (authExit._tag === "Failure") {
      set.status = 401
      return { error: "Authentication required", code: "UnauthorizedError" }
    }
    return liveTapeHub.health()
  })
  .get("/intraday/tape", async ({ request, set }) => {
    const authExit = await appRuntime.runPromiseExit(resolveAuthContext(request.headers))
    if (authExit._tag === "Failure") {
      set.status = 401
      return { error: "Authentication required", code: "UnauthorizedError" }
    }
    return liveTapeHub.snapshot()
  })
  .get("/intraday/desk-context", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchIntradayDeskContext()
      }),
      set
    )
  )
  .get("/intraday/desk-ledger", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* getWatchIntradayDeskLedger(ctx.user.id)
      }),
      set
    )
  )
  .get(
    "/intraday/bars",
    ({ request, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          yield* resolveAuthContext(request.headers)
          return yield* getWatchIntradayBars(query.symbol ?? "", query.limit)
        }),
        set
      ),
    {
      query: t.Object({
        symbol: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )

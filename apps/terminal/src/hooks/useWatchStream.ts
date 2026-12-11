import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { WatchIntradayDailyState, WatchLiveQuote, WatchStreamEvent } from "@phark/shared"
import {
  ApiError,
  computeAlertBackoffDelayMs,
  WATCH_ALERTS_STATUS_QUERY_KEY,
  watchApi
} from "@/lib/api"
import {
  applyLiveTapeFrame,
  evaluateLiveTapeStaleness,
  markLiveTapeHeartbeat,
  setLiveTapeConnected
} from "@/lib/liveTapeStore"
import { isTerminalPreviewMode } from "@/lib/previewMode"

const RECONNECT_DELAYS_MS = [2_000, 4_000, 8_000, 16_000, 30_000] as const
const ALERT_STATUS_PROBE_MIN_INTERVAL_MS = 60_000
const RATE_LIMITED_RECONNECT_DELAY_MS = 60_000
const SLOW_PLANE_DEBOUNCE_MS = 750
const STALE_WATCHDOG_INTERVAL_MS = 5_000

export function shouldProbeAlertStatus(
  lastProbeAtMs: number,
  nowMs: number,
  minIntervalMs = ALERT_STATUS_PROBE_MIN_INTERVAL_MS
): boolean {
  return lastProbeAtMs <= 0 || nowMs - lastProbeAtMs >= minIntervalMs
}

export function computeReconnectDelayMs(
  retryAttempt: number,
  rateLimited: boolean,
  rateLimitAttempt = 0
): number {
  const base =
    RECONNECT_DELAYS_MS[Math.min(Math.max(0, retryAttempt), RECONNECT_DELAYS_MS.length - 1)] ??
    30_000
  if (!rateLimited) return base
  const rateLimitDelay = Math.max(
    RATE_LIMITED_RECONNECT_DELAY_MS,
    computeAlertBackoffDelayMs(Math.max(0, rateLimitAttempt))
  )
  return Math.max(base, rateLimitDelay)
}

export function useWatchStream(enabled: boolean) {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)
  const [lastEventUtc, setLastEventUtc] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled || isTerminalPreviewMode()) {
      setConnected(false)
      setLiveTapeConnected(false, false)
      return
    }
    let es: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let slowDebounceTimer: ReturnType<typeof setTimeout> | null = null
    let staleTimer: ReturnType<typeof setInterval> | null = null
    let pendingScopes = new Set<string>()
    let closed = false
    let retryAttempt = 0
    let rateLimitAttempt = 0
    let lastProbeAtMs = 0

    const flushSlowPlane = () => {
      slowDebounceTimer = null
      if (closed || pendingScopes.size === 0) return
      const scopes = Array.from(pendingScopes)
      pendingScopes = new Set<string>()
      void queryClient.invalidateQueries({ queryKey: ["watch", "bootstrap"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "impact"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "compute"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "quant"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "alerts"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "catalog"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "series-batch"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "series"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "audit"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "catalog-domain-raw"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "story-news"] })
      void queryClient.invalidateQueries({ queryKey: ["watch", "i101"] })
      if (scopes.includes("macro")) {
        void queryClient.invalidateQueries({ queryKey: ["watch", "macro"] })
        void queryClient.invalidateQueries({ queryKey: ["watch", "lineage"] })
        void queryClient.invalidateQueries({ queryKey: ["watch", "research"] })
      }
      if (scopes.includes("market")) {
        void queryClient.invalidateQueries({ queryKey: ["watch", "macro"] })
      }
      if (scopes.includes("flow")) {
        void queryClient.invalidateQueries({ queryKey: ["watch", "flow"] })
      }
      if (scopes.includes("intel")) {
        void queryClient.invalidateQueries({ queryKey: ["watch", "news"] })
      }
    }

    const scheduleSlowPlane = (scope: string) => {
      pendingScopes.add(scope)
      if (slowDebounceTimer !== null) return
      slowDebounceTimer = setTimeout(flushSlowPlane, SLOW_PLANE_DEBOUNCE_MS)
    }

    const scheduleReconnect = async () => {
      if (closed) return
      let rateLimited = false
      const nowMs = Date.now()
      if (shouldProbeAlertStatus(lastProbeAtMs, nowMs)) {
        lastProbeAtMs = nowMs
        try {
          await queryClient.fetchQuery({
            queryKey: WATCH_ALERTS_STATUS_QUERY_KEY,
            queryFn: ({ signal }) => watchApi.alertDeliveryStatus(signal),
            staleTime: ALERT_STATUS_PROBE_MIN_INTERVAL_MS,
            retry: false
          })
          rateLimitAttempt = 0
        } catch (err) {
          if (closed) return
          if (err instanceof ApiError && err.status === 401) {
            closed = true
            void queryClient.invalidateQueries({ queryKey: ["watch", "bootstrap"] })
            return
          }
          if (err instanceof ApiError && err.status === 429) {
            rateLimited = true
          }
        }
      }
      if (closed) return
      const delay = computeReconnectDelayMs(retryAttempt, rateLimited, rateLimitAttempt)
      retryAttempt += 1
      if (rateLimited) rateLimitAttempt += 1
      retryTimer = setTimeout(connect, delay)
    }

    const connect = () => {
      if (closed) return
      es = new EventSource("/api/watch/stream", { withCredentials: true })
      es.addEventListener("connected", () => {
        retryAttempt = 0
        rateLimitAttempt = 0
        setConnected(true)
        setLiveTapeConnected(true)
      })
      es.addEventListener("heartbeat", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as { tsUtc?: string }
          if (parsed.tsUtc) {
            setLastEventUtc(parsed.tsUtc)
            markLiveTapeHeartbeat(parsed.tsUtc)
          }
        } catch {
          return
        }
      })
      es.addEventListener("tape", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as {
            publishedAtUtc?: string
            ticks?: readonly WatchLiveQuote[]
            dailyState?: WatchIntradayDailyState | null
          }
          applyLiveTapeFrame(
            Array.isArray(parsed.ticks) ? parsed.ticks : [],
            parsed.dailyState,
            parsed.publishedAtUtc ?? null
          )
          if (parsed.publishedAtUtc) {
            setLastEventUtc(parsed.publishedAtUtc)
          }
        } catch {
          return
        }
      })
      es.addEventListener("ingest", (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as WatchStreamEvent
          if (payload.type === "ingest") {
            setLastEventUtc(payload.publishedAtUtc)
            scheduleSlowPlane(payload.scope)
          }
        } catch {
          return
        }
      })
      es.onerror = () => {
        setConnected(false)
        setLiveTapeConnected(false)
        es?.close()
        if (!closed) {
          void scheduleReconnect()
        }
      }
    }

    staleTimer = setInterval(() => evaluateLiveTapeStaleness(), STALE_WATCHDOG_INTERVAL_MS)
    connect()
    return () => {
      closed = true
      if (retryTimer) clearTimeout(retryTimer)
      if (slowDebounceTimer) clearTimeout(slowDebounceTimer)
      if (staleTimer) clearInterval(staleTimer)
      es?.close()
    }
  }, [enabled, queryClient])

  return { connected, lastEventUtc }
}

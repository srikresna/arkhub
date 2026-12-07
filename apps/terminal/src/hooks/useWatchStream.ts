import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { WatchStreamEvent } from "@phark/shared"

const RECONNECT_DELAYS_MS = [2_000, 4_000, 8_000, 16_000, 30_000] as const
const ALERT_STATUS_PROBE_MIN_INTERVAL_MS = 60_000
const RATE_LIMITED_RECONNECT_DELAY_MS = 60_000

export function shouldProbeAlertStatus(
  lastProbeAtMs: number,
  nowMs: number,
  minIntervalMs = ALERT_STATUS_PROBE_MIN_INTERVAL_MS
): boolean {
  return lastProbeAtMs <= 0 || nowMs - lastProbeAtMs >= minIntervalMs
}

export function computeReconnectDelayMs(retryAttempt: number, rateLimited: boolean): number {
  const base =
    RECONNECT_DELAYS_MS[Math.min(Math.max(0, retryAttempt), RECONNECT_DELAYS_MS.length - 1)] ??
    30_000
  return rateLimited ? Math.max(base, RATE_LIMITED_RECONNECT_DELAY_MS) : base
}

export function useWatchStream(enabled: boolean) {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)
  const [lastEventUtc, setLastEventUtc] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let es: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let probeAbort: AbortController | null = null
    let closed = false
    let retryAttempt = 0
    let lastProbeAtMs = 0

    const scheduleReconnect = async () => {
      if (closed) return
      let rateLimited = false
      const nowMs = Date.now()
      if (shouldProbeAlertStatus(lastProbeAtMs, nowMs)) {
        lastProbeAtMs = nowMs
        probeAbort?.abort()
        probeAbort = new AbortController()
        try {
          const res = await fetch("/api/watch/alerts/status", {
            credentials: "include",
            signal: probeAbort.signal
          })
          if (res.status === 401) {
            closed = true
            void queryClient.invalidateQueries({ queryKey: ["watch", "bootstrap"] })
            return
          }
          if (res.status === 429) {
            rateLimited = true
          }
        } catch {
          if (closed) return
        }
      }
      if (closed) return
      const delay = computeReconnectDelayMs(retryAttempt, rateLimited)
      retryAttempt += 1
      retryTimer = setTimeout(connect, delay)
    }

    const connect = () => {
      if (closed) return
      es = new EventSource("/api/watch/stream", { withCredentials: true })
      es.addEventListener("connected", () => {
        retryAttempt = 0
        setConnected(true)
      })
      es.addEventListener("heartbeat", (ev) => {
        try {
          const parsed = JSON.parse((ev as MessageEvent).data) as { tsUtc?: string }
          if (parsed.tsUtc) setLastEventUtc(parsed.tsUtc)
        } catch {
          return
        }
      })
      es.addEventListener("ingest", (ev) => {
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as WatchStreamEvent
          if (payload.type === "ingest") {
            setLastEventUtc(payload.publishedAtUtc)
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
            if (payload.scope === "macro") {
              void queryClient.invalidateQueries({ queryKey: ["watch", "macro"] })
              void queryClient.invalidateQueries({ queryKey: ["watch", "lineage"] })
              void queryClient.invalidateQueries({ queryKey: ["watch", "research"] })
            } else if (payload.scope === "market") {
              void queryClient.invalidateQueries({ queryKey: ["watch", "macro"] })
            } else if (payload.scope === "flow") {
              void queryClient.invalidateQueries({ queryKey: ["watch", "flow"] })
            } else if (payload.scope === "intel") {
              void queryClient.invalidateQueries({ queryKey: ["watch", "news"] })
            }
          }
        } catch {
          return
        }
      })
      es.onerror = () => {
        setConnected(false)
        es?.close()
        if (!closed) {
          void scheduleReconnect()
        }
      }
    }

    connect()
    return () => {
      closed = true
      probeAbort?.abort()
      if (retryTimer) clearTimeout(retryTimer)
      es?.close()
    }
  }, [enabled, queryClient])

  return { connected, lastEventUtc }
}

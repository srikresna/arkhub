import { useEffect, useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import type { WatchStreamEvent } from "@phark/shared"

export function useWatchStream(enabled: boolean) {
  const queryClient = useQueryClient()
  const [connected, setConnected] = useState(false)
  const [lastEventUtc, setLastEventUtc] = useState<string | null>(null)

  useEffect(() => {
    if (!enabled) return
    let es: EventSource | null = null
    let retryTimer: ReturnType<typeof setTimeout> | null = null
    let closed = false

    const connect = () => {
      if (closed) return
      es = new EventSource("/api/watch/stream", { withCredentials: true })
      es.addEventListener("connected", () => {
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
            if (payload.scope === "macro") {
              void queryClient.invalidateQueries({ queryKey: ["watch", "macro"] })
              void queryClient.invalidateQueries({ queryKey: ["watch", "lineage"] })
              void queryClient.invalidateQueries({ queryKey: ["watch", "research"] })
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
          retryTimer = setTimeout(connect, 5_000)
        }
      }
    }

    connect()
    return () => {
      closed = true
      if (retryTimer) clearTimeout(retryTimer)
      es?.close()
    }
  }, [enabled, queryClient])

  return { connected, lastEventUtc }
}

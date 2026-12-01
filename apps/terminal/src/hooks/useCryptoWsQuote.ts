import { useEffect, useState } from "react"
import type { WatchCandleInterval, WatchLiveQuote } from "@phark/shared"

const BINANCE_PAIRS: Readonly<Record<string, string>> = {
  BTCUSD: "btcusdt",
  ETHUSD: "ethusdt"
}

export function useCryptoWsQuote(
  symbol: string,
  interval: WatchCandleInterval
): WatchLiveQuote | null {
  const [quote, setQuote] = useState<WatchLiveQuote | null>(null)

  useEffect(() => {
    const pair = BINANCE_PAIRS[symbol.toUpperCase()]
    if (!pair) {
      setQuote(null)
      return
    }
    const streamInterval = interval === "1d" ? "1d" : "5m"
    let ws: WebSocket | null = null
    let closed = false

    try {
      ws = new WebSocket(`wss://stream.binance.com:9443/ws/${pair}@kline_${streamInterval}`)
      ws.onmessage = (ev) => {
        if (closed) return
        try {
          const msg = JSON.parse(String(ev.data)) as {
            k?: { t?: number; o?: string; h?: string; l?: string; c?: string; v?: string }
            E?: number
          }
          const k = msg.k
          if (!k || !k.c) return
          const close = Number(k.c)
          if (!Number.isFinite(close)) return
          const open = k.o ? Number(k.o) : null
          const high = k.h ? Number(k.h) : null
          const low = k.l ? Number(k.l) : null
          const volume = k.v ? Number(k.v) : null
          const tsMs = typeof k.t === "number" ? k.t : typeof msg.E === "number" ? msg.E : Date.now()
          setQuote({
            symbol: symbol.toUpperCase(),
            price: close,
            open: open !== null && Number.isFinite(open) ? open : null,
            high: high !== null && Number.isFinite(high) ? high : null,
            low: low !== null && Number.isFinite(low) ? low : null,
            volume: volume !== null && Number.isFinite(volume) ? volume : null,
            tsUtc: new Date(tsMs).toISOString(),
            source: "BINANCE_WS"
          })
        } catch {
          return
        }
      }
      ws.onerror = () => {
        ws?.close()
      }
    } catch {
      setQuote(null)
    }

    return () => {
      closed = true
      try {
        ws?.close()
      } catch {
        return
      }
    }
  }, [symbol, interval])

  return quote
}

import type {
  WatchIntradayBar1m,
  WatchIntradayDailyState,
  WatchIntradayFeedHealth,
  WatchIntradayHealthResponse,
  WatchLiveQuote
} from "@phark/shared"

export const LIVE_TAPE_MAX_SYMBOLS = 100
export const LIVE_TAPE_RING_CAPACITY = 390
export const LIVE_TAPE_FLUSH_INTERVAL_MS = 500

export interface LiveTapePushPayload {
  readonly publishedAtUtc?: string
  readonly ticks?: readonly WatchLiveQuote[]
  readonly dailyState?: WatchIntradayDailyState | null
  readonly feeds?: readonly WatchIntradayFeedHealth[]
}

export interface LiveTapeFrame {
  readonly type: "tape"
  readonly publishedAtUtc: string
  readonly ticks: readonly WatchLiveQuote[]
  readonly dailyState?: WatchIntradayDailyState | null
}

type TapeListener = (frame: LiveTapeFrame) => void

export class LiveTapeHub {
  private readonly latestBySymbol = new Map<string, WatchLiveQuote>()
  private readonly barsBySymbol = new Map<string, WatchIntradayBar1m[]>()
  private readonly feedsById = new Map<string, WatchIntradayFeedHealth>()
  private readonly listeners = new Set<TapeListener>()
  private readonly dirtySymbols = new Set<string>()
  private dailyState: WatchIntradayDailyState | null = null
  private dailyStateDirty = false
  private lastPushUtc: string | null = null
  private flushTimer: ReturnType<typeof setInterval> | null = null

  ingest(payload: LiveTapePushPayload): { acceptedTicks: number; droppedTicks: number } {
    const nowIso = payload.publishedAtUtc || new Date().toISOString()
    this.lastPushUtc = nowIso
    let acceptedTicks = 0
    let droppedTicks = 0

    if (Array.isArray(payload.ticks)) {
      for (const raw of payload.ticks) {
        if (!raw || typeof raw.symbol !== "string" || !Number.isFinite(raw.price) || raw.price <= 0) {
          droppedTicks += 1
          continue
        }
        const sym = raw.symbol.trim().toUpperCase()
        if (!sym || sym.length > 24) {
          droppedTicks += 1
          continue
        }
        if (!this.latestBySymbol.has(sym) && this.latestBySymbol.size >= LIVE_TAPE_MAX_SYMBOLS) {
          droppedTicks += 1
          continue
        }
        const normalized: WatchLiveQuote = {
          symbol: sym,
          price: raw.price,
          open: raw.open ?? null,
          high: raw.high ?? null,
          low: raw.low ?? null,
          volume: raw.volume ?? null,
          tsUtc: raw.tsUtc || nowIso,
          source: raw.source || "EODHD_WS"
        }
        this.latestBySymbol.set(sym, normalized)
        this.dirtySymbols.add(sym)
        this.upsertRingBar(sym, normalized)
        acceptedTicks += 1
      }
    }

    if (payload.dailyState && typeof payload.dailyState === "object") {
      this.dailyState = payload.dailyState
      this.dailyStateDirty = true
    }

    if (Array.isArray(payload.feeds)) {
      for (const feed of payload.feeds) {
        if (feed && typeof feed.feedId === "string" && feed.feedId.trim().length > 0) {
          this.feedsById.set(feed.feedId.trim(), feed)
        }
      }
    }

    this.ensureFlushLoop()
    return { acceptedTicks, droppedTicks }
  }

  private upsertRingBar(symbol: string, tick: WatchLiveQuote): void {
    const dt = new Date(tick.tsUtc)
    if (Number.isNaN(dt.getTime())) return
    dt.setUTCSeconds(0, 0)
    const bucketUtc = dt.toISOString()
    let ring = this.barsBySymbol.get(symbol)
    if (!ring) {
      ring = []
      this.barsBySymbol.set(symbol, ring)
    }
    const last = ring[ring.length - 1]
    if (last && last.bucketUtc === bucketUtc) {
      ring[ring.length - 1] = {
        bucketUtc,
        open: last.open,
        high: Math.max(last.high, tick.price),
        low: Math.min(last.low, tick.price),
        close: tick.price,
        volume: last.volume + (typeof tick.volume === "number" && Number.isFinite(tick.volume) ? Math.max(0, tick.volume) : 0)
      }
      return
    }
    ring.push({
      bucketUtc,
      open: tick.price,
      high: tick.price,
      low: tick.price,
      close: tick.price,
      volume: typeof tick.volume === "number" && Number.isFinite(tick.volume) ? Math.max(0, tick.volume) : 0
    })
    if (ring.length > LIVE_TAPE_RING_CAPACITY) {
      ring.splice(0, ring.length - LIVE_TAPE_RING_CAPACITY)
    }
  }

  private ensureFlushLoop(): void {
    if (this.flushTimer !== null) return
    this.flushTimer = setInterval(() => {
      this.flushNow()
    }, LIVE_TAPE_FLUSH_INTERVAL_MS)
    if (typeof this.flushTimer === "object" && "unref" in this.flushTimer) {
      ;(this.flushTimer as { unref?: () => void }).unref?.()
    }
  }

  flushNow(): boolean {
    if (this.dirtySymbols.size === 0 && !this.dailyStateDirty) return false
    const ticks: WatchLiveQuote[] = []
    for (const sym of this.dirtySymbols) {
      const q = this.latestBySymbol.get(sym)
      if (q) ticks.push(q)
    }
    this.dirtySymbols.clear()
    const includeState = this.dailyStateDirty
    this.dailyStateDirty = false
    if (this.listeners.size === 0) return false

    const frame: LiveTapeFrame = {
      type: "tape",
      publishedAtUtc: this.lastPushUtc || new Date().toISOString(),
      ticks,
      ...(includeState ? { dailyState: this.dailyState } : {})
    }
    for (const listener of this.listeners) {
      try {
        listener(frame)
      } catch {
        this.listeners.delete(listener)
      }
    }
    return true
  }

  subscribe(listener: TapeListener): () => void {
    this.listeners.add(listener)
    this.ensureFlushLoop()
    return () => {
      this.listeners.delete(listener)
    }
  }

  snapshot(): {
    asOfUtc: string
    ticks: WatchLiveQuote[]
    dailyState: WatchIntradayDailyState | null
  } {
    return {
      asOfUtc: this.lastPushUtc || new Date().toISOString(),
      ticks: Array.from(this.latestBySymbol.values()),
      dailyState: this.dailyState
    }
  }

  getBars(symbol: string): readonly WatchIntradayBar1m[] {
    return this.barsBySymbol.get(symbol.trim().toUpperCase()) ?? []
  }

  health(): WatchIntradayHealthResponse {
    const nowMs = Date.now()
    const feeds: WatchIntradayFeedHealth[] = Array.from(this.feedsById.values()).map((f) => {
      const msgMs = f.lastMsgUtc ? Date.parse(f.lastMsgUtc) : Number.NaN
      const ageSec = Number.isFinite(msgMs) ? Math.max(0, Math.round((nowMs - msgMs) / 1000)) : f.lastMsgAgeSec
      return {
        ...f,
        lastMsgAgeSec: ageSec
      }
    })
    return {
      asOfUtc: new Date(nowMs).toISOString(),
      hubSymbolsCount: this.latestBySymbol.size,
      maxSymbols: LIVE_TAPE_MAX_SYMBOLS,
      ringCapacityPerSymbol: LIVE_TAPE_RING_CAPACITY,
      lastTapePushUtc: this.lastPushUtc,
      feeds
    }
  }

  reset(): void {
    this.latestBySymbol.clear()
    this.barsBySymbol.clear()
    this.feedsById.clear()
    this.dirtySymbols.clear()
    this.dailyState = null
    this.dailyStateDirty = false
    this.lastPushUtc = null
    if (this.flushTimer !== null) {
      clearInterval(this.flushTimer)
      this.flushTimer = null
    }
  }
}

export const liveTapeHub = new LiveTapeHub()

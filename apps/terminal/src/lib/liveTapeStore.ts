import { useSyncExternalStore } from "react"
import { getKillzoneSnapshot, type WatchIntradayDailyState, type WatchLiveQuote } from "@phark/shared"

export interface LiveTapeClientState {
  readonly connected: boolean
  readonly sseDisconnected: boolean
  readonly feedStale: boolean
  readonly lastFrameUtc: string | null
  readonly lastTickUtc: string | null
  readonly quotesBySymbol: Readonly<Record<string, WatchLiveQuote>>
  readonly dailyState: WatchIntradayDailyState | null
}

const TAPE_BROADCAST_CHANNEL = "ark_watch_live_tape_v1"
const MAX_CLIENT_SYMBOLS = 100

type Listener = () => void

let state: LiveTapeClientState = {
  connected: false,
  sseDisconnected: false,
  feedStale: false,
  lastFrameUtc: null,
  lastTickUtc: null,
  quotesBySymbol: {},
  dailyState: null
}

const listeners = new Set<Listener>()
let channel: BroadcastChannel | null = null

function emit(): void {
  for (const listener of listeners) {
    listener()
  }
}

function ensureChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null
  if (channel) return channel
  channel = new BroadcastChannel(TAPE_BROADCAST_CHANNEL)
  channel.onmessage = (ev: MessageEvent) => {
    const msg = ev.data as {
      type?: string
      ticks?: readonly WatchLiveQuote[]
      dailyState?: WatchIntradayDailyState | null
      publishedAtUtc?: string
      connected?: boolean
      tsUtc?: string
    }
    if (!msg || typeof msg !== "object") return
    if (msg.type === "tape") {
      applyLiveTapeFrame(msg.ticks ?? [], msg.dailyState ?? null, msg.publishedAtUtc ?? null, false)
    } else if (msg.type === "heartbeat" && msg.tsUtc) {
      markLiveTapeHeartbeat(msg.tsUtc, false)
    } else if (msg.type === "connection" && typeof msg.connected === "boolean") {
      setLiveTapeConnected(msg.connected, false)
    }
  }
  return channel
}

export function setLiveTapeConnected(connected: boolean, broadcast = true): void {
  if (state.connected === connected && state.sseDisconnected === !connected) return
  state = {
    ...state,
    connected,
    sseDisconnected: !connected
  }
  emit()
  if (broadcast) {
    ensureChannel()?.postMessage({ type: "connection", connected })
  }
}

export function markLiveTapeHeartbeat(tsUtc: string, broadcast = true): void {
  state = {
    ...state,
    connected: true,
    sseDisconnected: false,
    lastFrameUtc: tsUtc
  }
  emit()
  if (broadcast) {
    ensureChannel()?.postMessage({ type: "heartbeat", tsUtc })
  }
}

export function applyLiveTapeFrame(
  ticks: readonly WatchLiveQuote[],
  dailyState: WatchIntradayDailyState | null | undefined,
  publishedAtUtc: string | null,
  broadcast = true
): void {
  const nextQuotes: Record<string, WatchLiveQuote> = { ...state.quotesBySymbol }
  let latestTickUtc = state.lastTickUtc
  for (const tick of ticks) {
    if (!tick || typeof tick.symbol !== "string" || !Number.isFinite(tick.price)) continue
    const sym = tick.symbol.trim().toUpperCase()
    if (!sym) continue
    if (!(sym in nextQuotes) && Object.keys(nextQuotes).length >= MAX_CLIENT_SYMBOLS) continue
    nextQuotes[sym] = { ...tick, symbol: sym }
    if (!latestTickUtc || tick.tsUtc > latestTickUtc) {
      latestTickUtc = tick.tsUtc
    }
  }
  const tsNow = publishedAtUtc || latestTickUtc || new Date().toISOString()
  state = {
    ...state,
    connected: true,
    sseDisconnected: false,
    feedStale: false,
    lastFrameUtc: tsNow,
    lastTickUtc: latestTickUtc,
    quotesBySymbol: nextQuotes,
    dailyState: dailyState !== undefined && dailyState !== null ? dailyState : state.dailyState
  }
  emit()
  if (broadcast) {
    ensureChannel()?.postMessage({
      type: "tape",
      ticks,
      dailyState: dailyState ?? null,
      publishedAtUtc: tsNow
    })
  }
}

export function isWeekendClosed(nowMs = Date.now()): boolean {
  return getKillzoneSnapshot(new Date(nowMs)).isWeekendClosed
}

export function evaluateLiveTapeStaleness(nowMs = Date.now()): void {
  const frameMs = state.lastFrameUtc ? Date.parse(state.lastFrameUtc) : Number.NaN
  const tickMs = state.lastTickUtc ? Date.parse(state.lastTickUtc) : Number.NaN
  const sseDisconnected = !state.connected || (Number.isFinite(frameMs) && nowMs - frameMs > 25_000)
  const feedStale = !isWeekendClosed(nowMs) && Number.isFinite(tickMs) && nowMs - tickMs > 15_000
  if (state.sseDisconnected !== sseDisconnected || state.feedStale !== feedStale) {
    state = { ...state, sseDisconnected, feedStale }
    emit()
  }
}

export function getLiveTapeSnapshot(): LiveTapeClientState {
  return state
}

export function subscribeLiveTape(listener: Listener): () => void {
  ensureChannel()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function resetLiveTapeStore(): void {
  state = {
    connected: false,
    sseDisconnected: false,
    feedStale: false,
    lastFrameUtc: null,
    lastTickUtc: null,
    quotesBySymbol: {},
    dailyState: null
  }
  emit()
}

export function useLiveTapeState(): LiveTapeClientState {
  return useSyncExternalStore(subscribeLiveTape, getLiveTapeSnapshot, getLiveTapeSnapshot)
}

export function useLiveTapeQuote(symbol: string): WatchLiveQuote | null {
  const sym = symbol.trim().toUpperCase()
  return useSyncExternalStore(
    subscribeLiveTape,
    () => state.quotesBySymbol[sym] ?? null,
    () => null
  )
}

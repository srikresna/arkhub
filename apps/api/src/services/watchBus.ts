import type { WatchLiveQuote, WatchStreamEvent } from "@phark/shared"

type WatchListener = (event: WatchStreamEvent) => void

const listeners = new Set<WatchListener>()
const latestQuotes = new Map<string, WatchLiveQuote>()

export function subscribeWatchEvents(listener: WatchListener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function publishWatchEvent(event: WatchStreamEvent): number {
  for (const listener of listeners) {
    try {
      listener(event)
    } catch {
      listeners.delete(listener)
    }
  }
  return listeners.size
}

export function updateLiveQuotes(quotes: readonly WatchLiveQuote[]): {
  readonly count: number
  readonly activeSubscribers: number
} {
  const valid: WatchLiveQuote[] = []
  for (const q of quotes) {
    if (!q.symbol || typeof q.price !== "number" || !Number.isFinite(q.price)) continue
    const sym = q.symbol.trim().toUpperCase()
    const normalized: WatchLiveQuote = { ...q, symbol: sym }
    latestQuotes.set(sym, normalized)
    valid.push(normalized)
  }
  if (valid.length > 0 && listeners.size > 0) {
    publishWatchEvent({
      type: "quotes",
      publishedAtUtc: new Date().toISOString(),
      quotes: valid
    })
  }
  return { count: valid.length, activeSubscribers: listeners.size }
}

export function getLatestLiveQuotes(): readonly WatchLiveQuote[] {
  return Array.from(latestQuotes.values())
}

export function getWatchSubscriberCount(): number {
  return listeners.size
}

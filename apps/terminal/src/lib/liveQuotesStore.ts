import { useSyncExternalStore } from "react"
import type { WatchLiveQuote } from "@phark/shared"

type Listener = () => void

let state: Readonly<Record<string, WatchLiveQuote>> = {}
const listeners = new Set<Listener>()

export function applyLiveQuotes(quotes: readonly WatchLiveQuote[]): void {
  if (quotes.length === 0) return
  let changed = false
  const next: Record<string, WatchLiveQuote> = { ...state }
  for (const q of quotes) {
    if (!q.symbol || typeof q.price !== "number" || !Number.isFinite(q.price)) continue
    const sym = q.symbol.toUpperCase()
    const prev = next[sym]
    if (!prev || prev.price !== q.price || prev.tsUtc !== q.tsUtc) {
      next[sym] = { ...q, symbol: sym }
      changed = true
    }
  }
  if (!changed) return
  state = next
  for (const fn of listeners) fn()
}

function subscribe(listener: Listener): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function getSnapshot(): Readonly<Record<string, WatchLiveQuote>> {
  return state
}

export function useLiveQuotes(): Readonly<Record<string, WatchLiveQuote>> {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}

import type { WatchStreamEvent } from "@phark/shared"

type WatchListener = (event: WatchStreamEvent) => void

const listeners = new Set<WatchListener>()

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

export function getWatchSubscriberCount(): number {
  return listeners.size
}

interface RawForexFactoryEvent {
  title?: string
  country?: string
  date?: string
  impact?: string
  forecast?: string
  previous?: string
}

export interface NormalizedEconomicEvent {
  id: string
  title: string
  country: string
  dateIso: string
  timestampMs: number
  impact: "High" | "Medium" | "Low" | "Holiday"
  forecast: string | null
  previous: string | null
}

interface FeedCacheEntry {
  events: NormalizedEconomicEvent[]
  fetchedAtMs: number
}

const FEED_TTL_MS = 15 * 60 * 1000
const FEED_FAILURE_BACKOFF_MS = 3 * 60 * 1000
const feedCache = new Map<"this" | "next", FeedCacheEntry>()
const failureBackoffUntil = new Map<"this" | "next", number>()
const inFlightFeed = new Map<
  "this" | "next",
  Promise<{
    events: NormalizedEconomicEvent[]
    cachedAt: string
    stale: boolean
  }>
>()

function normalizeImpact(raw?: string): "High" | "Medium" | "Low" | "Holiday" {
  const val = (raw ?? "").trim().toLowerCase()
  if (val === "high") return "High"
  if (val === "medium") return "Medium"
  if (val === "holiday") return "Holiday"
  return "Low"
}

export function getDateKeyInTz(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date)
  const y = parts.find((p) => p.type === "year")?.value ?? "2026"
  const m = parts.find((p) => p.type === "month")?.value ?? "01"
  const d = parts.find((p) => p.type === "day")?.value ?? "01"
  return `${y}-${m}-${d}`
}

export async function fetchForexFactoryFeed(week: "this" | "next"): Promise<{
  events: NormalizedEconomicEvent[]
  cachedAt: string
  stale: boolean
}> {
  const nowMs = Date.now()
  const cached = feedCache.get(week)
  if (cached && nowMs - cached.fetchedAtMs < FEED_TTL_MS) {
    return {
      events: cached.events,
      cachedAt: new Date(cached.fetchedAtMs).toISOString(),
      stale: false
    }
  }

  const backoffUntil = failureBackoffUntil.get(week) ?? 0
  if (nowMs < backoffUntil) {
    if (cached) {
      return {
        events: cached.events,
        cachedAt: new Date(cached.fetchedAtMs).toISOString(),
        stale: true
      }
    }
    return {
      events: [],
      cachedAt: new Date(nowMs).toISOString(),
      stale: true
    }
  }

  const existingInFlight = inFlightFeed.get(week)
  if (existingInFlight) {
    return existingInFlight
  }

  const url =
    week === "next"
      ? "https://nfs.faireconomy.media/ff_calendar_nextweek.json"
      : "https://nfs.faireconomy.media/ff_calendar_thisweek.json"

  const requestPromise = (async () => {
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "PHARK-Trading-Hub/1.0",
          Accept: "application/json"
        },
        signal: AbortSignal.timeout(8000)
      })
      if (!res.ok) {
        throw new Error(`Feed HTTP ${res.status}`)
      }
      const raw = (await res.json()) as RawForexFactoryEvent[]
      const normalized: NormalizedEconomicEvent[] = (Array.isArray(raw) ? raw : [])
        .map((item, idx) => {
          const parsedDate = item.date ? new Date(item.date) : null
          if (!parsedDate || Number.isNaN(parsedDate.getTime()) || !item.title?.trim()) {
            return null
          }
          return {
            id: `${week}_${idx}_${parsedDate.getTime()}_${(item.country ?? "ALL").toUpperCase()}`,
            title: item.title.trim(),
            country: (item.country ?? "All").trim().toUpperCase(),
            dateIso: parsedDate.toISOString(),
            timestampMs: parsedDate.getTime(),
            impact: normalizeImpact(item.impact),
            forecast: item.forecast?.trim() || null,
            previous: item.previous?.trim() || null
          }
        })
        .filter((x): x is NormalizedEconomicEvent => x !== null)
        .sort((a, b) => a.timestampMs - b.timestampMs)

      const fetchedAt = Date.now()
      feedCache.set(week, { events: normalized, fetchedAtMs: fetchedAt })
      failureBackoffUntil.delete(week)
      return {
        events: normalized,
        cachedAt: new Date(fetchedAt).toISOString(),
        stale: false
      }
    } catch {
      failureBackoffUntil.set(week, Date.now() + FEED_FAILURE_BACKOFF_MS)
      if (cached) {
        return {
          events: cached.events,
          cachedAt: new Date(cached.fetchedAtMs).toISOString(),
          stale: true
        }
      }
      return {
        events: [],
        cachedAt: new Date(nowMs).toISOString(),
        stale: true
      }
    }
  })()

  inFlightFeed.set(week, requestPromise)
  return requestPromise.finally(() => {
    if (inFlightFeed.get(week) === requestPromise) {
      inFlightFeed.delete(week)
    }
  })
}

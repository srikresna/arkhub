import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { fetchForexFactoryFeed, type NormalizedEconomicEvent } from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"

type MarketWeek = "this" | "next"

interface MarketFeedResult {
  events: NormalizedEconomicEvent[]
  cachedAt: string
  stale: boolean
}

interface PreEnrichedEvent extends NormalizedEconomicEvent {
  wibDayKey: string
  nyDayKey: string
}

interface PreEnrichedFeedSnapshot {
  cachedAt: string
  stale: boolean
  events: PreEnrichedEvent[]
  availableCountries: string[]
}

const FEED_TIMEOUT_MS = 9_000

const WIB_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
})

const NY_DATE_FORMATTER = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
})

const inFlightFeedByWeek = new Map<MarketWeek, Promise<MarketFeedResult>>()
const lastGoodFeedByWeek = new Map<MarketWeek, MarketFeedResult>()
const enrichedCacheByWeek = new Map<MarketWeek, PreEnrichedFeedSnapshot>()

function formatDayKey(formatter: Intl.DateTimeFormat, date: Date): string {
  const parts = formatter.formatToParts(date)
  let y = "2026"
  let m = "01"
  let d = "01"
  for (const part of parts) {
    if (part.type === "year") y = part.value
    else if (part.type === "month") m = part.value
    else if (part.type === "day") d = part.value
  }
  return `${y}-${m}-${d}`
}

async function fetchFeedDeduplicated(week: MarketWeek): Promise<MarketFeedResult> {
  const existing = inFlightFeedByWeek.get(week)
  if (existing) {
    return existing
  }

  const requestPromise = (async (): Promise<MarketFeedResult> => {
    let timer: ReturnType<typeof setTimeout> | undefined
    try {
      const feed = await Promise.race([
        fetchForexFactoryFeed(week),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Market feed timeout")), FEED_TIMEOUT_MS)
        })
      ])
      if (!feed.stale || !lastGoodFeedByWeek.has(week)) {
        lastGoodFeedByWeek.set(week, feed)
      }
      return feed
    } catch {
      const fallback = lastGoodFeedByWeek.get(week)
      if (fallback) {
        return {
          events: fallback.events,
          cachedAt: fallback.cachedAt,
          stale: true
        }
      }
      return {
        events: [],
        cachedAt: new Date().toISOString(),
        stale: true
      }
    } finally {
      if (timer) clearTimeout(timer)
    }
  })()

  inFlightFeedByWeek.set(week, requestPromise)
  try {
    return await requestPromise
  } finally {
    if (inFlightFeedByWeek.get(week) === requestPromise) {
      inFlightFeedByWeek.delete(week)
    }
  }
}

function getPreEnrichedSnapshot(week: MarketWeek, feed: MarketFeedResult): PreEnrichedFeedSnapshot {
  const cached = enrichedCacheByWeek.get(week)
  if (cached && cached.cachedAt === feed.cachedAt && cached.events.length === feed.events.length) {
    if (cached.stale !== feed.stale) {
      cached.stale = feed.stale
    }
    return cached
  }

  const countrySet = new Set<string>()
  const preEnriched: PreEnrichedEvent[] = feed.events.map((ev) => {
    const evDate = new Date(ev.timestampMs)
    countrySet.add(ev.country)
    return {
      ...ev,
      wibDayKey: formatDayKey(WIB_DATE_FORMATTER, evDate),
      nyDayKey: formatDayKey(NY_DATE_FORMATTER, evDate)
    }
  })

  const snapshot: PreEnrichedFeedSnapshot = {
    cachedAt: feed.cachedAt,
    stale: feed.stale,
    events: preEnriched,
    availableCountries: Array.from(countrySet).sort()
  }
  enrichedCacheByWeek.set(week, snapshot)
  return snapshot
}

export const marketRoutes = new Elysia({ name: "phark.routes.market", prefix: "/api/market" }).get(
  "/news",
  ({ request, query, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        const week: MarketWeek = query.week === "next" ? "next" : "this"
        const impactFilter = (query.impact ?? "all").toLowerCase()
        const countryFilter = (query.country ?? "all").toUpperCase()

        const feed = yield* Effect.promise(() => fetchFeedDeduplicated(week))
        const snapshot = getPreEnrichedSnapshot(week, feed)

        const now = new Date()
        const nowMs = now.getTime()
        const todayWibKey = formatDayKey(WIB_DATE_FORMATTER, now)
        const todayNyKey = formatDayKey(NY_DATE_FORMATTER, now)

        const highImpactToday = []
        const filtered = []

        for (const ev of snapshot.events) {
          const isTodayWib = ev.wibDayKey === todayWibKey
          const isTodayNy = ev.nyDayKey === todayNyKey
          const item = {
            ...ev,
            isPast: ev.timestampMs < nowMs,
            isTodayWib,
            isTodayNy,
            minutesUntil: Math.round((ev.timestampMs - nowMs) / 60_000)
          }

          if (ev.impact === "High" && (isTodayWib || isTodayNy)) {
            highImpactToday.push(item)
          }

          if (impactFilter === "high" && ev.impact !== "High") continue
          if (impactFilter === "high_medium" && ev.impact !== "High" && ev.impact !== "Medium") {
            continue
          }
          if (countryFilter !== "ALL" && ev.country !== countryFilter) continue

          filtered.push(item)
        }

        set.headers["Cache-Control"] = "private, max-age=30"

        return {
          source: "Forex Factory",
          week,
          cachedAt: snapshot.cachedAt,
          stale: snapshot.stale,
          highImpactTodayCount: highImpactToday.length,
          highImpactToday: highImpactToday.slice(0, 6),
          availableCountries: snapshot.availableCountries,
          events: filtered
        }
      }),
      set
    ),
  {
    query: t.Object({
      week: t.Optional(t.String()),
      impact: t.Optional(t.String()),
      country: t.Optional(t.String())
    })
  }
)

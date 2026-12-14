import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { and, eq, gte, lte, ne, notLike, sql } from "drizzle-orm"
import { DbService, watchDomainRaw, watchSnapshots } from "@phark/db"
import {
  enrichEventsWithActuals,
  fetchEconomicEventHistory,
  fetchForexFactoryFeed,
  normalizeCurrencyCode,
  type ActualReleaseCandidate,
  type NormalizedEconomicEvent
} from "@phark/shared"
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
  actualSignature: string
  stale: boolean
  events: PreEnrichedEvent[]
  availableCountries: string[]
}

const FEED_TIMEOUT_MS = 9_000
const HISTORY_TIMEOUT_MS = 10_000

const CURRENCY_IMPACT_SYMBOLS: Readonly<Record<string, readonly string[]>> = {
  USD: ["DXY", "XAUUSD", "ES1", "NQ1", "EURUSD", "USDJPY"],
  EUR: ["EURUSD", "EURGBP", "EURJPY", "DXY"],
  GBP: ["GBPUSD", "EURGBP", "GBPJPY", "DXY"],
  JPY: ["USDJPY", "EURJPY", "GBPJPY", "XAUUSD"],
  AUD: ["AUDUSD", "AUDJPY", "AUDNZD", "XAUUSD", "HG1"],
  CAD: ["USDCAD", "CADJPY", "CL1", "DXY"],
  CHF: ["USDCHF", "EURCHF", "CHFJPY", "XAUUSD"],
  NZD: ["NZDUSD", "AUDNZD", "NZDJPY", "AUDUSD"],
  CNY: ["HG1", "AUDUSD", "XAUUSD", "CL1", "BTCUSD"]
}

interface RelatedWatchImpactAsset {
  symbol: string
  name: string
  group: string
  score: number
  verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  close: number | null
  chg1dPct: number | null
}

function loadRelatedWatchImpactAssets(currency: string) {
  return Effect.gen(function* () {
    const ccy = normalizeCurrencyCode(currency, currency)
    const wantedSymbols = CURRENCY_IMPACT_SYMBOLS[ccy] ?? ["DXY", "XAUUSD", "ES1", "EURUSD"]
    const wantedSet = new Set(wantedSymbols)

    const dbService = yield* DbService
    const [snap] = yield* dbService.query(
      (db) =>
        db
          .select({
            asOfUtc: watchSnapshots.asOfUtc,
            payloadJson: watchSnapshots.payloadJson
          })
          .from(watchSnapshots)
          .where(eq(watchSnapshots.key, "assets:impact"))
          .limit(1),
      "marketNewsWatchImpactAssets"
    )

    const payload = (snap?.payloadJson ?? null) as {
      built_at_utc?: string
      assets?: Array<{
        symbol?: string
        name?: string
        group?: string
        score?: number
        verdict?: string
        price_eod?: { close?: number | null; chg_1d_pct?: number | null } | null
      }>
    } | null

    const rawAssets = Array.isArray(payload?.assets) ? payload.assets : []
    const bySymbol = new Map<string, RelatedWatchImpactAsset>()

    for (const item of rawAssets) {
      const sym = String(item.symbol ?? "").trim().toUpperCase().replace(/!$/, "")
      if (!sym || !wantedSet.has(sym)) continue
      const score = typeof item.score === "number" && Number.isFinite(item.score) ? item.score : 0
      const rawVerdict = String(item.verdict ?? "MIXED").toUpperCase()
      const verdict: "TAILWIND" | "MIXED" | "HEADWIND" =
        rawVerdict === "TAILWIND" || rawVerdict === "HEADWIND" ? rawVerdict : "MIXED"
      bySymbol.set(sym, {
        symbol: sym,
        name: String(item.name ?? sym),
        group: String(item.group ?? "FX"),
        score,
        verdict,
        close:
          typeof item.price_eod?.close === "number" && Number.isFinite(item.price_eod.close)
            ? item.price_eod.close
            : null,
        chg1dPct:
          typeof item.price_eod?.chg_1d_pct === "number" &&
          Number.isFinite(item.price_eod.chg_1d_pct)
            ? item.price_eod.chg_1d_pct
            : null
      })
    }

    const ordered: RelatedWatchImpactAsset[] = []
    for (const sym of wantedSymbols) {
      const hit = bySymbol.get(sym)
      if (hit) ordered.push(hit)
    }

    return {
      asOfUtc: snap?.asOfUtc ?? payload?.built_at_utc ?? null,
      affectedSymbols: wantedSymbols,
      assets: ordered
    }
  }).pipe(
    Effect.catchAll(() =>
      Effect.succeed({
        asOfUtc: null as string | null,
        affectedSymbols: CURRENCY_IMPACT_SYMBOLS[normalizeCurrencyCode(currency, currency)] ?? [
          "DXY",
          "XAUUSD",
          "ES1",
          "EURUSD"
        ],
        assets: [] as RelatedWatchImpactAsset[]
      })
    )
  )
}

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

function buildActualSignature(events: readonly NormalizedEconomicEvent[]): string {
  let filled = 0
  let hash = 0
  for (let i = 0; i < events.length; i += 1) {
    const act = events[i].actual
    if (!act) continue
    filled += 1
    for (let j = 0; j < act.length; j += 1) {
      hash = (hash * 31 + act.charCodeAt(j) + i) | 0
    }
  }
  return `${filled}:${hash}`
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

function loadWatchCalendarActualCandidates(events: readonly NormalizedEconomicEvent[], nowMs: number) {
  return Effect.gen(function* () {
    const missingPast = events.filter((ev) => ev.timestampMs <= nowMs + 60_000 && !ev.actual)
    if (missingPast.length === 0) return [] as ActualReleaseCandidate[]

    const minIso = new Date(missingPast[0].timestampMs - 2 * 3600 * 1000).toISOString()
    const maxIso = new Date(
      missingPast[missingPast.length - 1].timestampMs + 2 * 3600 * 1000
    ).toISOString()

    const dbService = yield* DbService
    const rows = yield* dbService.query(
      (db) =>
        db
          .select({
            recordTs: watchDomainRaw.recordTs,
            payloadJson: watchDomainRaw.payloadJson
          })
          .from(watchDomainRaw)
          .where(
            and(
              eq(watchDomainRaw.domain, "calendar"),
              ne(watchDomainRaw.subKey, "earnings_calendar"),
              notLike(watchDomainRaw.subKey, "earnings_calendar:%"),
              ne(watchDomainRaw.source, "earnings_calendar"),
              ne(watchDomainRaw.subKey, "fedwatch_snapshots"),
              notLike(watchDomainRaw.subKey, "fedwatch_snapshots:%"),
              ne(watchDomainRaw.source, "fedwatch_snapshots"),
              gte(watchDomainRaw.recordTs, minIso),
              lte(watchDomainRaw.recordTs, maxIso),
              sql`COALESCE(${watchDomainRaw.payloadJson}->>'actual', '') <> ''`
            )
          )
          .limit(240),
      "marketCalendarActualSupplement"
    )

    const candidates: ActualReleaseCandidate[] = []
    for (const row of rows) {
      const payload = (row.payloadJson ?? null) as Record<string, unknown> | null
      if (!payload) continue
      const rawActual = payload.actual
      if (rawActual === null || rawActual === undefined || String(rawActual).trim() === "") {
        continue
      }
      const tsStr = String(
        payload.ts_utc ?? payload.release_ts ?? payload.event_ts ?? row.recordTs ?? ""
      )
      const ts = Date.parse(tsStr)
      if (!Number.isFinite(ts)) continue
      const title = String(payload.name ?? payload.title ?? "").trim()
      if (!title) continue
      candidates.push({
        title,
        indicator: typeof payload.indicator_key === "string" ? payload.indicator_key : null,
        currency: typeof payload.currency === "string" ? payload.currency : null,
        country: typeof payload.country === "string" ? payload.country : null,
        timestampMs: ts,
        actual:
          typeof rawActual === "number" || typeof rawActual === "string"
            ? rawActual
            : String(rawActual),
        forecast:
          typeof payload.consensus === "number" || typeof payload.consensus === "string"
            ? payload.consensus
            : typeof payload.forecast === "number" || typeof payload.forecast === "string"
              ? payload.forecast
              : null,
        previous:
          typeof payload.previous === "number" || typeof payload.previous === "string"
            ? payload.previous
            : null,
        unit:
          typeof payload.unit === "string"
            ? payload.unit
            : typeof payload.units === "string"
              ? payload.units
              : null
      })
    }
    return candidates
  }).pipe(Effect.catchAll(() => Effect.succeed([] as ActualReleaseCandidate[])))
}

function getPreEnrichedSnapshot(week: MarketWeek, feed: MarketFeedResult): PreEnrichedFeedSnapshot {
  const actualSignature = buildActualSignature(feed.events)
  const cached = enrichedCacheByWeek.get(week)
  if (
    cached &&
    cached.cachedAt === feed.cachedAt &&
    cached.actualSignature === actualSignature &&
    cached.events.length === feed.events.length
  ) {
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
    actualSignature,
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

        const now = new Date()
        const nowMs = now.getTime()

        const rawFeed = yield* Effect.promise(() => fetchFeedDeduplicated(week))
        const dbCandidates = yield* loadWatchCalendarActualCandidates(rawFeed.events, nowMs)
        const mergedEvents =
          dbCandidates.length > 0
            ? enrichEventsWithActuals(rawFeed.events, dbCandidates)
            : rawFeed.events

        const snapshot = getPreEnrichedSnapshot(week, {
          ...rawFeed,
          events: mergedEvents
        })

        const todayWibKey = formatDayKey(WIB_DATE_FORMATTER, now)
        const todayNyKey = formatDayKey(NY_DATE_FORMATTER, now)

        const highImpactToday = []
        const filtered = []
        let actualCount = 0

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

          if (ev.actual) {
            actualCount += 1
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
          source: "Forex Factory + Live Actuals",
          week,
          cachedAt: snapshot.cachedAt,
          stale: snapshot.stale,
          actualCount,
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
).get(
  "/news/history",
  ({ request, query, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        const title = query.title.trim()
        const country = query.country.trim().toUpperCase()
        const parsedTs = query.timestampMs ? Number(query.timestampMs) : Number.NaN
        const timestampMs = Number.isFinite(parsedTs) ? parsedTs : null

        const [history, watchImpact] = yield* Effect.all(
          [
            Effect.promise(async () => {
              let timer: ReturnType<typeof setTimeout> | undefined
              try {
                return await Promise.race([
                  fetchEconomicEventHistory({
                    title,
                    country,
                    timestampMs,
                    forecast: query.forecast ?? null,
                    previous: query.previous ?? null
                  }),
                  new Promise<never>((_, reject) => {
                    timer = setTimeout(
                      () => reject(new Error("News history timeout")),
                      HISTORY_TIMEOUT_MS
                    )
                  })
                ])
              } catch {
                return {
                  matchedTitle: null,
                  category: null,
                  description: null,
                  source: null,
                  sourceUrl: null,
                  unit: null,
                  scale: null,
                  invertedPolarity: false,
                  impactRuleEn: `Actual > Forecast is typically bullish for ${country}.`,
                  impactRuleId: `Actual > Forecast umumnya bullish untuk ${country}.`,
                  stats: {
                    releaseCount: 0,
                    beatCount: 0,
                    missCount: 0,
                    inlineCount: 0,
                    avgSurprise: null,
                    avgSurpriseFormatted: null,
                    minActual: null,
                    maxActual: null,
                    minActualFormatted: null,
                    maxActualFormatted: null,
                    latestActualFormatted: null
                  },
                  points: []
                }
              } finally {
                if (timer) clearTimeout(timer)
              }
            }),
            loadRelatedWatchImpactAssets(country)
          ],
          { concurrency: "unbounded" }
        )

        set.headers["Cache-Control"] = "private, max-age=300"

        return {
          title,
          country,
          history,
          affectedSymbols: watchImpact.affectedSymbols,
          watchImpactAsOfUtc: watchImpact.asOfUtc,
          watchImpactAssets: watchImpact.assets
        }
      }),
      set
    ),
  {
    query: t.Object({
      title: t.String({ minLength: 1 }),
      country: t.String({ minLength: 1 }),
      timestampMs: t.Optional(t.String()),
      forecast: t.Optional(t.String()),
      previous: t.Optional(t.String())
    })
  }
)

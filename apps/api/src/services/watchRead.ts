import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchNewsIntel,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots,
  watchSyncState,
  watchUserPreferences
} from "@phark/db"
import {
  DEFAULT_WATCHLIST,
  ValidationError,
  WATCH_GLOSSARY,
  type WatchDomainName,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { createSingleFlightTtlCache, extractSqlRows, parseSeriesIds } from "./watchSql"

export const WATCH_SERIES_RANGES = ["1M", "3M", "1Y", "5Y", "MAX"] as const
export type WatchSeriesRange = (typeof WATCH_SERIES_RANGES)[number]
export const MAX_SERIES_BATCH_IDS = 20
export const MAX_SERIES_BATCH_POINTS = 4000
export const MAX_PREFERENCES_WATCHLIST_LENGTH = 50
export const MAX_PREFERENCES_LAYOUT_BYTES = 32_768
const PREFERENCES_SYMBOL_RE = /^[A-Z0-9._-]{1,24}$/
const WATCH_READ_CACHE_TTL_MS = 60_000

export interface WatchSeriesBatchItem {
  readonly meta: typeof watchSeriesMeta.$inferSelect | null
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly points: readonly (readonly [string, number])[]
}

export interface WatchSeriesBatchResponse {
  readonly range: WatchSeriesRange
  readonly from: string | null
  readonly to: string | null
  readonly vintage: string
  readonly series: Readonly<Record<string, WatchSeriesBatchItem>>
}

export interface WatchCatalogSeriesItem {
  readonly seriesId: string
  readonly name: string
  readonly block: string
  readonly tier: number
  readonly unit: string
  readonly valueFormat: string
  readonly freq: string
  readonly primarySource: string
  readonly expectedStart: string | null
  readonly firstTs: string | null
  readonly latestTs: string | null
  readonly latestValue: number | null
  readonly obsCount: number
  readonly active: boolean
}

export interface WatchCatalogGroup {
  readonly id: string
  readonly block: string
  readonly labelId: string
  readonly labelEn: string
  readonly category: "MACRO" | "LIQUIDITY" | "RISK" | "PRICE" | "BREADTH" | "OTHER"
  readonly count: number
  readonly activeCount: number
  readonly withDataCount: number
  readonly frequencies: readonly string[]
  readonly sources: readonly string[]
  readonly items: readonly WatchCatalogSeriesItem[]
}

export interface WatchCatalogDomainSummary {
  readonly domain: string
  readonly labelId: string
  readonly labelEn: string
  readonly category: "FLOW" | "MACRO_RAW" | "INTEL"
  readonly rowCount: number
  readonly entityCount: number
  readonly latestTs: string | null
}

export interface WatchCatalogAssetItem {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly priceSeriesId: string
  readonly close: number | null
  readonly chg1dPct: number | null
  readonly chg20dPct: number | null
  readonly asOf: string | null
  readonly score: number | null
  readonly verdict: string | null
}

export interface WatchCatalogResponse {
  readonly asOfUtc: string
  readonly totalSeries: number
  readonly totalWithData: number
  readonly totalAssets: number
  readonly totalDomains: number
  readonly groups: readonly WatchCatalogGroup[]
  readonly domains: readonly WatchCatalogDomainSummary[]
  readonly assets: readonly WatchCatalogAssetItem[]
  readonly syncStates: readonly (typeof watchSyncState.$inferSelect)[]
}

export interface WatchFinraDailyRollupPoint {
  readonly tradeDate: string
  readonly shortVolume: number
  readonly shortExemptVolume: number
  readonly totalVolume: number
  readonly shortRatio: number
  readonly shortExemptRatio: number
  readonly venueCount: number
  readonly venues: readonly string[]
}

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

export function parseIsoDateParam(raw: string | undefined): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!ISO_DATE_RE.test(trimmed)) return null
  const [yStr, mStr, dStr] = trimmed.split("-")
  const y = Number(yStr)
  const m = Number(mStr)
  const d = Number(dStr)
  const dt = new Date(Date.UTC(y, m - 1, d))
  if (
    Number.isNaN(dt.getTime()) ||
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null
  }
  return trimmed
}

export function nextIsoDate(dateIso: string): string {
  const [yStr, mStr, dStr] = dateIso.split("-")
  const dt = new Date(Date.UTC(Number(yStr), Number(mStr) - 1, Number(dStr) + 1))
  return dt.toISOString().slice(0, 10)
}

export function normalizeSeriesRange(raw: string | undefined): WatchSeriesRange | null {
  if (!raw || !raw.trim()) return "1Y"
  const upper = raw.trim().toUpperCase()
  return (WATCH_SERIES_RANGES as readonly string[]).includes(upper)
    ? (upper as WatchSeriesRange)
    : null
}

export function computeSeriesRangeStart(
  range: WatchSeriesRange,
  now: Date = new Date()
): string | null {
  if (range === "MAX") return null
  const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  if (range === "1M") {
    dt.setUTCMonth(dt.getUTCMonth() - 1)
  } else if (range === "3M") {
    dt.setUTCMonth(dt.getUTCMonth() - 3)
  } else if (range === "1Y") {
    dt.setUTCFullYear(dt.getUTCFullYear() - 1)
  } else if (range === "5Y") {
    dt.setUTCFullYear(dt.getUTCFullYear() - 5)
  }
  return dt.toISOString().slice(0, 10)
}

export function parseBatchSeriesIds(raw: string | undefined): string[] {
  return parseSeriesIds(raw)
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function buildFinraDailyRollup(
  rows: readonly {
    readonly recordTs: string
    readonly subKey: string
    readonly payloadJson: Record<string, unknown>
  }[]
): WatchFinraDailyRollupPoint[] {
  const byDay = new Map<
    string,
    {
      shortVolume: number
      shortExemptVolume: number
      totalVolume: number
      venues: Set<string>
    }
  >()

  for (const row of rows) {
    const tradeDate = String(row.recordTs).slice(0, 10)
    if (!tradeDate) continue
    const payload = row.payloadJson ?? {}
    const shortVol = toFiniteNumber(payload.short_volume) ?? 0
    const shortExVol = toFiniteNumber(payload.short_exempt_volume) ?? 0
    const totalVol = toFiniteNumber(payload.total_volume) ?? 0
    const venue = String(row.subKey || payload.market || "").trim()

    let agg = byDay.get(tradeDate)
    if (!agg) {
      agg = {
        shortVolume: 0,
        shortExemptVolume: 0,
        totalVolume: 0,
        venues: new Set<string>()
      }
      byDay.set(tradeDate, agg)
    }
    agg.shortVolume += shortVol
    agg.shortExemptVolume += shortExVol
    agg.totalVolume += totalVol
    if (venue) agg.venues.add(venue)
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([tradeDate, agg]) => {
      const venues = Array.from(agg.venues).sort()
      const shortRatio =
        agg.totalVolume > 0 ? Math.round((agg.shortVolume / agg.totalVolume) * 10000) / 10000 : 0
      const shortExemptRatio =
        agg.totalVolume > 0
          ? Math.round((agg.shortExemptVolume / agg.totalVolume) * 10000) / 10000
          : 0
      return {
        tradeDate,
        shortVolume: Math.round(agg.shortVolume * 100) / 100,
        shortExemptVolume: Math.round(agg.shortExemptVolume * 100) / 100,
        totalVolume: Math.round(agg.totalVolume * 100) / 100,
        shortRatio,
        shortExemptRatio,
        venueCount: venues.length,
        venues
      }
    })
}

const CATALOG_BLOCK_META: Readonly<
  Record<
    string,
    {
      readonly order: number
      readonly labelId: string
      readonly labelEn: string
      readonly category: WatchCatalogGroup["category"]
    }
  >
> = {
  A: {
    order: 1,
    labelId: "Pilar A · Suku Bunga & Bank Sentral",
    labelEn: "Pillar A · Policy Rates & Central Banks",
    category: "MACRO"
  },
  B: {
    order: 2,
    labelId: "Pilar B · Kurva Obligasi & Term Premium",
    labelEn: "Pillar B · Yield Curve & Term Premium",
    category: "MACRO"
  },
  C: {
    order: 3,
    labelId: "Pilar C · Inflasi & Komoditas",
    labelEn: "Pillar C · Inflation & Commodities",
    category: "MACRO"
  },
  D: {
    order: 4,
    labelId: "Pilar D · Pertumbuhan & Tenaga Kerja",
    labelEn: "Pillar D · Growth & Labor",
    category: "MACRO"
  },
  E: {
    order: 5,
    labelId: "Pilar E · Likuiditas, Repo & Fiskal",
    labelEn: "Pillar E · Liquidity, Repo & Fiscal",
    category: "LIQUIDITY"
  },
  F: {
    order: 6,
    labelId: "Pilar F · Kredit, Volatilitas & Geopolitik",
    labelEn: "Pillar F · Credit, Volatility & Geopolitics",
    category: "RISK"
  },
  PRICE: {
    order: 7,
    labelId: "Harga EOD 14 Aset Utama",
    labelEn: "14 Core Asset EOD Prices",
    category: "PRICE"
  },
  BREADTH: {
    order: 8,
    labelId: "Breadth Ekuitas S&P 500",
    labelEn: "S&P 500 Equity Breadth",
    category: "BREADTH"
  }
}

const CATALOG_DOMAIN_META: Readonly<
  Record<
    string,
    {
      readonly order: number
      readonly labelId: string
      readonly labelEn: string
      readonly category: WatchCatalogDomainSummary["category"]
    }
  >
> = {
  cot: {
    order: 1,
    labelId: "CFTC COT Positioning",
    labelEn: "CFTC COT Positioning",
    category: "FLOW"
  },
  futures_flow: {
    order: 2,
    labelId: "CME Futures, VOI & Opsi",
    labelEn: "CME Futures, VOI & Options",
    category: "FLOW"
  },
  etf_flows: {
    order: 3,
    labelId: "Spot ETF & Cadangan Sovereign",
    labelEn: "Spot ETF & Sovereign Reserves",
    category: "FLOW"
  },
  finra: {
    order: 4,
    labelId: "FINRA Short Volume (Dark Pool)",
    labelEn: "FINRA Short Volume (Dark Pool)",
    category: "FLOW"
  },
  crypto_deriv: {
    order: 5,
    labelId: "Derivatif Kripto (OKX)",
    labelEn: "Crypto Derivatives (OKX)",
    category: "FLOW"
  },
  insider: {
    order: 6,
    labelId: "SEC Form 4 Insiders",
    labelEn: "SEC Form 4 Insiders",
    category: "FLOW"
  },
  soma: {
    order: 7,
    labelId: "NY Fed SOMA & Operasi Repo",
    labelEn: "NY Fed SOMA & Repo Operations",
    category: "MACRO_RAW"
  },
  fiscal: {
    order: 8,
    labelId: "Lelang Treasury & Fiskal AS",
    labelEn: "US Treasury Auctions & Fiscal",
    category: "MACRO_RAW"
  },
  calendar: {
    order: 9,
    labelId: "Kalender Ekonomi, FedWatch & Earnings",
    labelEn: "Economic Calendar, FedWatch & Earnings",
    category: "MACRO_RAW"
  },
  fedsurvey: {
    order: 10,
    labelId: "Survei Regional The Fed",
    labelEn: "Regional Fed Surveys",
    category: "MACRO_RAW"
  },
  news_intel: {
    order: 11,
    labelId: "Radar Berita & Analisis Aset",
    labelEn: "News Radar & Asset Intelligence",
    category: "INTEL"
  }
}

export function assembleWatchCatalog(input: {
  readonly asOfUtc: string
  readonly metaRows: readonly (typeof watchSeriesMeta.$inferSelect)[]
  readonly latestBySeries: ReadonlyMap<
    string,
    {
      readonly latestTs: string | null
      readonly latestValue: number | null
      readonly obsCount: number
      readonly firstTs: string | null
    }
  >
  readonly impactPayload: Record<string, unknown> | null
  readonly domainStats: readonly {
    readonly domain: string
    readonly rowCount: number
    readonly entityCount: number
    readonly latestTs: string | null
  }[]
  readonly syncStates: readonly (typeof watchSyncState.$inferSelect)[]
}): WatchCatalogResponse {
  const byBlock = new Map<string, WatchCatalogSeriesItem[]>()
  let totalWithData = 0

  let activeSeriesCount = 0
  for (const row of input.metaRows) {
    const mj = (row.metaJson ?? {}) as Record<string, unknown>
    const active = mj.active === 0 || mj.active === false ? false : true
    if (!active) continue
    activeSeriesCount += 1
    const blockKey = (row.block || "OTHER").trim().toUpperCase()
    const hist = input.latestBySeries.get(row.seriesId)
    const latestTs =
      hist?.latestTs ?? (typeof mj.latest_ts === "string" && mj.latest_ts ? mj.latest_ts : null)
    const latestValue = hist?.latestValue ?? toFiniteNumber(mj.latest_value)
    const obsCount = hist?.obsCount ?? (toFiniteNumber(mj.obs_count) ?? 0)
    const firstTs = hist?.firstTs ?? row.expectedStart ?? null
    if (latestTs !== null && latestValue !== null) {
      totalWithData += 1
    }
    const item: WatchCatalogSeriesItem = {
      seriesId: row.seriesId,
      name: row.name,
      block: blockKey,
      tier: row.tier,
      unit: row.unit,
      valueFormat: row.valueFormat,
      freq: row.freq,
      primarySource: row.primarySource,
      expectedStart: row.expectedStart ?? null,
      firstTs,
      latestTs,
      latestValue,
      obsCount,
      active
    }
    const bucket = byBlock.get(blockKey) ?? []
    bucket.push(item)
    byBlock.set(blockKey, bucket)
  }

  const groups: WatchCatalogGroup[] = Array.from(byBlock.entries())
    .sort(([a], [b]) => {
      const oa = CATALOG_BLOCK_META[a]?.order ?? 99
      const ob = CATALOG_BLOCK_META[b]?.order ?? 99
      return oa !== ob ? oa - ob : a.localeCompare(b)
    })
    .map(([block, items]) => {
      const info = CATALOG_BLOCK_META[block]
      const frequencies = Array.from(
        new Set(items.map((i) => i.freq.trim().toUpperCase()).filter(Boolean))
      ).sort()
      const sources = Array.from(
        new Set(items.map((i) => i.primarySource.trim()).filter(Boolean))
      ).sort()
      const activeCount = items.filter((i) => i.active).length
      const withDataCount = items.filter((i) => i.latestTs !== null && i.latestValue !== null).length
      return {
        id: `block:${block.toLowerCase()}`,
        block,
        labelId: info?.labelId ?? `Blok ${block}`,
        labelEn: info?.labelEn ?? `Block ${block}`,
        category: info?.category ?? "OTHER",
        count: items.length,
        activeCount,
        withDataCount,
        frequencies,
        sources,
        items
      }
    })

  const domains: WatchCatalogDomainSummary[] = [...input.domainStats]
    .sort((a, b) => {
      const oa = CATALOG_DOMAIN_META[a.domain]?.order ?? 99
      const ob = CATALOG_DOMAIN_META[b.domain]?.order ?? 99
      return oa !== ob ? oa - ob : a.domain.localeCompare(b.domain)
    })
    .map((d) => {
      const info = CATALOG_DOMAIN_META[d.domain]
      return {
        domain: d.domain,
        labelId: info?.labelId ?? d.domain,
        labelEn: info?.labelEn ?? d.domain,
        category: info?.category ?? "FLOW",
        rowCount: d.rowCount,
        entityCount: d.entityCount,
        latestTs: d.latestTs
      }
    })

  const rawAssets = Array.isArray(input.impactPayload?.assets)
    ? (input.impactPayload?.assets as readonly Record<string, unknown>[])
    : []

  const assets: WatchCatalogAssetItem[] = rawAssets
    .map((a) => {
      const symbol = typeof a.symbol === "string" ? a.symbol : ""
      if (!symbol) return null
      const priceEod =
        a.price_eod && typeof a.price_eod === "object"
          ? (a.price_eod as Record<string, unknown>)
          : null
      return {
        symbol,
        name: typeof a.name === "string" ? a.name : symbol,
        group: typeof a.group === "string" ? a.group : "OTHER",
        priceSeriesId: `PRICE:${symbol}`,
        close: toFiniteNumber(priceEod?.close),
        chg1dPct: toFiniteNumber(priceEod?.chg_1d_pct),
        chg20dPct: toFiniteNumber(priceEod?.chg_20d_pct),
        asOf: typeof priceEod?.as_of === "string" ? priceEod.as_of : null,
        score: toFiniteNumber(a.score),
        verdict: typeof a.verdict === "string" ? a.verdict : null
      } satisfies WatchCatalogAssetItem
    })
    .filter((a): a is WatchCatalogAssetItem => a !== null)

  return {
    asOfUtc: input.asOfUtc,
    totalSeries: activeSeriesCount,
    totalWithData,
    totalAssets: assets.length,
    totalDomains: domains.length,
    groups,
    domains,
    assets,
    syncStates: input.syncStates
  }
}

const DEFAULT_PREFERENCES: WatchUserPreferencesDto = {
  watchlist: [...DEFAULT_WATCHLIST],
  cfdOffsets: {},
  uiMode: "beginner",
  timezone: "WIB",
  layout: {}
}

export function validateWatchPreferencesPatch(
  patch: Partial<{
    readonly watchlist: readonly string[]
    readonly layout: Record<string, unknown>
  }>
): Effect.Effect<
  { readonly watchlist?: readonly string[]; readonly layout?: Record<string, unknown> },
  ValidationError
> {
  return Effect.gen(function* () {
    let cleanedWatchlist: string[] | undefined
    if (patch.watchlist !== undefined) {
      const unique: string[] = []
      const seen = new Set<string>()
      for (const rawSym of patch.watchlist) {
        const sym = rawSym.trim().toUpperCase()
        if (!sym) continue
        if (!PREFERENCES_SYMBOL_RE.test(sym)) {
          return yield* Effect.fail(
            new ValidationError({
              message: `Invalid watchlist symbol: ${rawSym}`,
              field: "watchlist"
            })
          )
        }
        if (!seen.has(sym)) {
          seen.add(sym)
          unique.push(sym)
        }
      }
      if (unique.length > MAX_PREFERENCES_WATCHLIST_LENGTH) {
        return yield* Effect.fail(
          new ValidationError({
            message: `Watchlist exceeds maximum of ${MAX_PREFERENCES_WATCHLIST_LENGTH} symbols`,
            field: "watchlist"
          })
        )
      }
      cleanedWatchlist = unique
    }

    let validatedLayout: Record<string, unknown> | undefined
    if (patch.layout !== undefined) {
      let serialized = ""
      try {
        serialized = JSON.stringify(patch.layout)
      } catch {
        return yield* Effect.fail(
          new ValidationError({ message: "Layout payload must be JSON-serializable", field: "layout" })
        )
      }
      if (serialized.length > MAX_PREFERENCES_LAYOUT_BYTES) {
        return yield* Effect.fail(
          new ValidationError({
            message: `Layout payload exceeds maximum size of ${MAX_PREFERENCES_LAYOUT_BYTES} bytes`,
            field: "layout"
          })
        )
      }
      validatedLayout = { ...patch.layout }
    }

    return {
      watchlist: cleanedWatchlist,
      layout: validatedLayout
    }
  })
}

export function roundPrice(value: number, reference: number): number {
  const decimals = Math.abs(reference) < 20 ? 5 : Math.abs(reference) < 500 ? 3 : 2
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function getUserWatchPreferences(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [row] = yield* dbService.query(
      (db) => db.select().from(watchUserPreferences).where(eq(watchUserPreferences.userId, userId)),
      "getWatchUserPreferences"
    )
    if (!row) {
      return DEFAULT_PREFERENCES
    }
    return {
      watchlist: Array.isArray(row.watchlistJson) ? row.watchlistJson : DEFAULT_PREFERENCES.watchlist,
      cfdOffsets: row.cfdOffsetsJson ?? {},
      uiMode: row.uiMode ?? "beginner",
      timezone: row.timezone ?? "WIB",
      layout: row.layoutJson ?? {}
    } satisfies WatchUserPreferencesDto
  }).pipe(Effect.withSpan("watch.getUserPreferences"))
}

export function upsertUserWatchPreferences(
  userId: string,
  patch: Partial<{
    readonly watchlist: readonly string[]
    readonly cfdOffsets: Readonly<Record<string, number>>
    readonly uiMode: WatchUiMode
    readonly timezone: WatchTimezone
    readonly layout: Record<string, unknown>
  }>
) {
  return Effect.gen(function* () {
    const validated = yield* validateWatchPreferencesPatch({
      watchlist: patch.watchlist,
      layout: patch.layout
    })
    const dbService = yield* DbService
    const current = yield* getUserWatchPreferences(userId)
    const next: WatchUserPreferencesDto = {
      watchlist: validated.watchlist ?? current.watchlist,
      cfdOffsets: patch.cfdOffsets ? { ...patch.cfdOffsets } : current.cfdOffsets,
      uiMode: patch.uiMode ?? current.uiMode,
      timezone: patch.timezone ?? current.timezone,
      layout: validated.layout ?? current.layout
    }
    const now = new Date()
    yield* dbService.query(
      (db) =>
        db
          .insert(watchUserPreferences)
          .values({
            userId,
            watchlistJson: [...next.watchlist],
            cfdOffsetsJson: { ...next.cfdOffsets },
            uiMode: next.uiMode,
            timezone: next.timezone,
            layoutJson: next.layout,
            updatedAt: now
          })
          .onConflictDoUpdate({
            target: watchUserPreferences.userId,
            set: {
              watchlistJson: [...next.watchlist],
              cfdOffsetsJson: { ...next.cfdOffsets },
              uiMode: next.uiMode,
              timezone: next.timezone,
              layoutJson: next.layout,
              updatedAt: now
            }
          }),
      "upsertWatchUserPreferences"
    )
    return next
  }).pipe(Effect.withSpan("watch.upsertUserPreferences"))
}

export function getWatchBootstrap(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [preferences, snapshots, syncStates] = yield* Effect.all(
      [
        getUserWatchPreferences(userId),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(
                inArray(watchSnapshots.key, [
                  "regime",
                  "system:status",
                  "sentiment:radars",
                  "assets:impact",
                  "macro:morning_digest"
                ])
              ),
          "bootstrapWatchSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "bootstrapWatchSyncState"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snapshots.map((s) => [s.key, s]))
    return {
      preferences,
      regime: byKey["regime"]?.payloadJson ?? null,
      regimeAsOfUtc: byKey["regime"]?.asOfUtc ?? null,
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      impactAsOfUtc: byKey["assets:impact"]?.asOfUtc ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      morningDigestAsOfUtc: byKey["macro:morning_digest"]?.asOfUtc ?? null,
      syncStates,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getBootstrap"))
}

export function getWatchImpact() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "assets:impact",
              "regime",
              "sentiment:radars",
              "macro:morning_digest"
            ])
          ),
      "impactSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      asOfUtc: byKey["assets:impact"]?.asOfUtc ?? byKey["regime"]?.asOfUtc ?? null,
      regime: byKey["regime"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null
    }
  }).pipe(Effect.withSpan("watch.getImpact"))
}

const MACRO_BUNDLE_SERIES: readonly string[] = [
  "FRED:DFF",
  "FRED:IORB",
  "FRED:SOFR",
  "FRED:ECBDFR",
  "EODHD:POLICY_BOE",
  "GLOBAL:POLICY_BOE",
  "GLOBAL:POLICY_BOJ",
  "GLOBAL:YIELD_2Y_DE",
  "GLOBAL:YIELD_2Y_JP",
  "GLOBAL:YIELD_2Y_UK",
  "TREASURY:PAR_1M",
  "TREASURY:PAR_1_5Y",
  "TREASURY:PAR_3M",
  "TREASURY:PAR_6M",
  "TREASURY:PAR_1Y",
  "FRED:DGS2",
  "TREASURY:PAR_3Y",
  "TREASURY:PAR_5Y",
  "TREASURY:PAR_7Y",
  "FRED:DGS10",
  "TREASURY:PAR_20Y",
  "FRED:DGS30",
  "FRED:T10Y3M",
  "FRED:DFII5",
  "FRED:DFII10",
  "FRED:DFII20",
  "FRED:DFII30",
  "FRED:T5YIE",
  "FRED:T10YIE",
  "FRED:T5YIFR",
  "FRED:THREEFYTP10",
  "CAL:FOMC_DOT_2026",
  "CAL:FOMC_DOT_2027",
  "CAL:FOMC_DOT_2028",
  "CAL:FOMC_DOT_2029",
  "CAL:FOMC_LONGER",
  "NYFED:ACMTP01",
  "NYFED:ACMTP02",
  "NYFED:ACMTP05",
  "NYFED:ACMTP10",
  "NYFED:LW_RSTAR",
  "NYFED:HLW_RSTAR",
  "CLEVE:EXPINF_1Y",
  "CLEVE:EXPINF_10Y",
  "CLEVE:REALRATE_1Y",
  "CLEVE:REALRATE_10Y",
  "CLEVE:IRP_10Y_MODEL",
  "CLEVE:RRP_10Y_MODEL",
  "FRED:CPIAUCSL",
  "FRED:CPILFESL",
  "FRED:PCEPILFE",
  "FRED:PPIFIS",
  "FRED:WPSFD49507",
  "FRED:MEDCPIM158SFRBCLE",
  "FRED:STICKCPIM158SFRBATL",
  "FRED:FLEXCPIM158SFRBATL",
  "FRED:PMAIZMTUSDM",
  "FRED:PWHEAMTUSDM",
  "FRED:DALLAS_TRIM_12M",
  "NYFED:MCT",
  "FRED:CORESTICKM159SFRBATL",
  "FRED:MICH",
  "NYFED:GSCPI",
  "FRED:DCOILWTICO",
  "FRED:DCOILBRENTEU",
  "FRED:DHHNGSP",
  "FRED:GASREGW",
  "CLEVE:RECPROB",
  "PHILLY:ANXIOUS",
  "FRED:CFNAIMA3",
  "FRED:SAHMREALTIME",
  "FRED:ICSA",
  "FRED:CCSA",
  "FRED:UNRATE",
  "FRED:U6RATE",
  "FRED:PAYEMS",
  "FRED:JTSJOL",
  "FRED:CES0500000003",
  "FRED:FRBATLWGT3MMAWMHWGO",
  "ATL:WGT",
  "FRED:UMCSENT",
  "FRED:GACDFSA066MSFRBPHI",
  "FRED:PPCDFSA066MSFRBPHI",
  "FRED:ADXTNO",
  "FRED:DGORDER",
  "FRED:BOPGSTB",
  "FRED:DEXCHUS",
  "FRED:DEXUSEU",
  "FRED:DEXJPUS",
  "FRED:DEXUSUK",
  "FRED:GDPNOW",
  "FRED:INDPRO",
  "FRED:RSAFS",
  "FRED:HOUST",
  "FRED:PERMIT",
  "FRED:MORTGAGE30US",
  "NYFED:ESMS_HEADLINE",
  "NYFED:ESMS_NEW_ORDERS",
  "NYFED:ESMS_PRICES_PAID",
  "FRED:WALCL",
  "FRED:ECBASSETSW",
  "FRED:JPNASSETS",
  "FISCAL:TGA_DAILY",
  "FRED:RRPONTSYD",
  "FRED:ANFCI",
  "FRED:WRESBAL",
  "FRED:M2SL",
  "FRED:DCPF3M",
  "FRED:COMPOUT",
  "FRED:DPCREDIT",
  "EODHD:FS_EFFR_SOFR",
  "EODHD:FS_EFFR_TARGET_MID",
  "EODHD:FS_OBFR_EFFR",
  "EODHD:FS_SOFR_TARGET_LOWER",
  "EODHD:FS_TARGET_UPPER_SOFR",
  "EODHD:FS_TGCR_BGCR",
  "NYFED:SOFR_P1",
  "NYFED:SOFR_P25",
  "NYFED:SOFR_P75",
  "NYFED:SOFR_P99",
  "NYFED:SRF_TOTAL",
  "OFR:REPO_DVP_RATE",
  "OFR:REPO_DVP_VOL",
  "FISCAL:DEBT_TOTAL",
  "FRED:A091RC1Q027SBEA",
  "FRED:FYFSGDA188S",
  "FRED:BAMLH0A0HYM2",
  "FRED:BAMLC0A0CM",
  "FRED:DRTSCILM",
  "FRED:TOTBKCR",
  "FRED:TOTLL",
  "FEDBOARD:EBP",
  "FEDBOARD:GZ_SPREAD",
  "FEDBOARD:EBP_RECPROB",
  "FEDBOARD:FCIG_3YR",
  "FEDBOARD:FCIG_1YR",
  "GLOBAL:BIS_CREDIT_GAP_US",
  "EODHD:CMDI",
  "EODHD:CMDI_IG",
  "EODHD:CMDI_HY",
  "FRED:VIXCLS",
  "CBOE:VIX9D",
  "FRED:VXVCLS",
  "CBOE:VIX6M",
  "FRED:VXNCLS",
  "FRED:GVZCLS",
  "FRED:OVXCLS",
  "CBOE:SKEW",
  "YAHOO:MOVE",
  "NYFED:HHDC_DQ90_FLOW_CC",
  "NYFED:HHDC_DQ90_FLOW_AUTO",
  "NYFED:HHDC_DQ90_FLOW_MORTGAGE",
  "NYFED:HHDC_DQ90_FLOW_STUDENT",
  "GEO:GPR",
  "GEO:GPRD",
  "GEO:HARPEX",
  "EODHD:BDI",
  "LME:CA_STOCKS"
]

const catalogCache = createSingleFlightTtlCache<WatchCatalogResponse>(WATCH_READ_CACHE_TTL_MS)

export function clampSafeLimit(
  limit: number,
  fallback: number,
  min: number,
  max: number
): number {
  const numeric = Number.isFinite(limit) ? Math.floor(limit) : fallback
  return Math.max(min, Math.min(max, numeric))
}

function loadWatchMacroUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const keys = [
      "regime",
      "curve",
      "liquidity",
      "volterm",
      "fedwatch",
      "macro:deep_bundles",
      "macro:daily_pulse",
      "macro:morning_digest",
      "calendar:upcoming",
      "lineage:pillar:A",
      "lineage:pillar:B",
      "lineage:pillar:C",
      "lineage:pillar:D",
      "lineage:pillar:E",
      "lineage:pillar:F"
    ]
    const [snaps, metaRows, somaRaw, fiscalRaw, calendarRaw, bundleRows] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(inArray(watchSnapshots.key, keys)),
          "macroSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "macroSeriesMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "soma"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroSomaRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "fiscal"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroFiscalRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "calendar"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroCalendarRaw"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT series_id, ts, value
              FROM (
                SELECT series_id, ts, value,
                       ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND series_id IN (${sql.join(
                    MACRO_BUNDLE_SERIES.map((id) => sql`${id}`),
                    sql`, `
                  )})
              ) ranked
              WHERE rn <= 120
              ORDER BY series_id ASC, ts ASC
            `),
          "macroSeriesBundles"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    const pillarLineage: Record<string, unknown> = {}
    for (const blk of ["A", "B", "C", "D", "E", "F"]) {
      pillarLineage[blk] = byKey[`lineage:pillar:${blk}`]?.payloadJson ?? null
    }
    const rawBundleList = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(bundleRows)
    const grouped = new Map<string, [string, number][]>()
    for (const row of rawBundleList) {
      const sid = String(row.series_id)
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const arr = grouped.get(sid) ?? []
      arr.push([String(row.ts), val])
      grouped.set(sid, arr)
    }
    const seriesBundles: Record<
      string,
      {
        readonly latest: { readonly ts: string; readonly value: number } | null
        readonly points: readonly (readonly [string, number])[]
      }
    > = {}
    for (const [sid, pts] of grouped.entries()) {
      const last = pts[pts.length - 1]
      seriesBundles[sid] = {
        latest: last ? { ts: last[0], value: last[1] } : null,
        points: pts
      }
    }
    const baseDeep = (byKey["macro:deep_bundles"]?.payloadJson ?? null) as Record<string, unknown> | null
    const dailyPulseSnap = byKey["macro:daily_pulse"]
    const dailyPulsePayload = (dailyPulseSnap?.payloadJson ?? null) as Record<string, unknown> | null
    const deepSnap = byKey["macro:deep_bundles"]
    const pulseTs = dailyPulseSnap?.asOfUtc ? new Date(dailyPulseSnap.asOfUtc).getTime() : 0
    const deepTs = deepSnap?.asOfUtc ? new Date(deepSnap.asOfUtc).getTime() : 0
    const pulseIsNewer = Boolean(dailyPulseSnap && (!deepSnap || pulseTs >= deepTs))
    const mergedDeep =
      baseDeep || dailyPulsePayload
        ? {
            ...(baseDeep ?? {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_policy_pulse
              ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
              : baseDeep?.daily_policy_pulse
                ? {}
                : dailyPulsePayload?.daily_policy_pulse
                  ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
                  : {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_liquidity_pulse
              ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
              : baseDeep?.daily_liquidity_pulse
                ? {}
                : dailyPulsePayload?.daily_liquidity_pulse
                  ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
                  : {})
          }
        : null
    return {
      regime: byKey["regime"]?.payloadJson ?? null,
      curve: byKey["curve"]?.payloadJson ?? null,
      liquidity: byKey["liquidity"]?.payloadJson ?? null,
      volterm: byKey["volterm"]?.payloadJson ?? null,
      fedwatch: byKey["fedwatch"]?.payloadJson ?? null,
      deepBundles: mergedDeep,
      seriesBundles,
      calendar: byKey["calendar:upcoming"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      pillarLineage,
      seriesMeta: metaRows,
      raw: {
        soma: somaRaw,
        fiscal: fiscalRaw,
        calendar: calendarRaw
      },
      asOfUtc: byKey["regime"]?.asOfUtc ?? null
    }
  })
}

type WatchMacroPayload = Effect.Effect.Success<ReturnType<typeof loadWatchMacroUncached>>
const macroCache = createSingleFlightTtlCache<WatchMacroPayload>(WATCH_READ_CACHE_TTL_MS)

export function clearWatchReadCache(): void {
  macroCache.clear()
  catalogCache.clear()
}

export function getWatchMacro() {
  return macroCache
    .getOrLoad(loadWatchMacroUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.getMacro")
    )
}

export function getWatchSeriesHistory(seriesId: string, limit: number, vintage: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 10, MAX_SERIES_BATCH_POINTS)
    const [[meta], rows, vintages] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, seriesId)),
          "seriesMetaSingle"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, seriesId),
                  eq(watchSeriesHistory.vintageTs, vintage)
                )
              )
              .orderBy(desc(watchSeriesHistory.ts))
              .limit(safeLimit),
          "seriesHistoryPoints"
        ),
        dbService.query(
          (db) =>
            db
              .selectDistinct({ vintageTs: watchSeriesHistory.vintageTs })
              .from(watchSeriesHistory)
              .where(eq(watchSeriesHistory.seriesId, seriesId))
              .orderBy(desc(watchSeriesHistory.vintageTs))
              .limit(20),
          "seriesVintages"
        )
      ],
      { concurrency: "unbounded" }
    )
    return {
      seriesId,
      vintage,
      availableVintages: vintages.map((v) => v.vintageTs),
      meta: meta ?? null,
      points: [...rows].reverse()
    }
  }).pipe(Effect.withSpan("watch.getSeriesHistory"))
}

export function getWatchSeriesBatch(
  ids: readonly string[],
  options?: {
    readonly range?: WatchSeriesRange
    readonly from?: string | null
    readonly to?: string | null
    readonly vintage?: string
  }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const range: WatchSeriesRange = options?.range ?? "1Y"
    const vintage = options?.vintage?.trim() || "realtime"
    const effectiveFrom = options?.from ?? computeSeriesRangeStart(range)
    const effectiveTo = options?.to ?? null
    const toUpper = effectiveTo ? nextIsoDate(effectiveTo) : null

    if (ids.length === 0) {
      return {
        range,
        from: effectiveFrom,
        to: effectiveTo,
        vintage,
        series: {}
      } satisfies WatchSeriesBatchResponse
    }

    const [metaRows, historyRes] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(inArray(watchSeriesMeta.seriesId, [...ids])),
          "seriesBatchMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT series_id, ts, value
              FROM (
                SELECT series_id, ts, value,
                       ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = ${vintage}
                  AND series_id IN (${sql.join(
                    ids.map((id) => sql`${id}`),
                    sql`, `
                  )})
                  ${effectiveFrom ? sql`AND ts >= ${effectiveFrom}` : sql``}
                  ${toUpper ? sql`AND ts < ${toUpper}` : sql``}
              ) ranked
              WHERE rn <= ${MAX_SERIES_BATCH_POINTS}
              ORDER BY series_id ASC, ts ASC
            `),
          "seriesBatchHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const rawRows = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(historyRes)
    const pointsById = new Map<string, [string, number][]>()

    for (const row of rawRows) {
      const sid = String(row.series_id)
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const arr = pointsById.get(sid) ?? []
      arr.push([String(row.ts), val])
      pointsById.set(sid, arr)
    }

    const series: Record<string, WatchSeriesBatchItem> = {}
    for (const sid of ids) {
      const pts = pointsById.get(sid) ?? []
      const last = pts[pts.length - 1]
      series[sid] = {
        meta: metaById.get(sid) ?? null,
        latest: last ? { ts: last[0], value: last[1] } : null,
        points: pts
      }
    }

    return {
      range,
      from: effectiveFrom,
      to: effectiveTo,
      vintage,
      series
    } satisfies WatchSeriesBatchResponse
  }).pipe(Effect.withSpan("watch.getSeriesBatch"))
}

function loadWatchCatalogUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [metaRows, latestHistoryRes, impactSnaps, syncStates, domainRes, newsRes] =
      yield* Effect.all(
        [
          dbService.query(
            (db) =>
              db
                .select()
                .from(watchSeriesMeta)
                .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
            "catalogSeriesMeta"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  h.series_id,
                  h.ts AS latest_ts,
                  h.value AS latest_value,
                  agg.obs_count,
                  agg.first_ts
                FROM (
                  SELECT DISTINCT ON (series_id) series_id, ts, value
                  FROM watch_series_history
                  WHERE vintage_ts = 'realtime'
                  ORDER BY series_id ASC, ts DESC
                ) h
                JOIN (
                  SELECT series_id, COUNT(*)::int AS obs_count, MIN(ts) AS first_ts
                  FROM watch_series_history
                  WHERE vintage_ts = 'realtime'
                  GROUP BY series_id
                ) agg ON agg.series_id = h.series_id
              `),
            "catalogLatestHistory"
          ),
          dbService.query(
            (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "assets:impact")),
            "catalogImpactSnapshot"
          ),
          dbService.query(
            (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
            "catalogSyncStates"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  domain,
                  COUNT(*)::int AS row_count,
                  COUNT(DISTINCT entity_key)::int AS entity_count,
                  MAX(record_ts) AS latest_ts
                FROM watch_domain_raw
                GROUP BY domain
                ORDER BY domain ASC
              `),
            "catalogDomainStats"
          ),
          dbService.query(
            (db) =>
              db.execute(sql`
                SELECT
                  COUNT(*)::int AS row_count,
                  MAX(published_at) AS latest_ts
                FROM watch_news_intel
              `),
            "catalogNewsStats"
          )
        ],
        { concurrency: "unbounded" }
      )

    const latestBySeries = new Map<
      string,
      {
        readonly latestTs: string | null
        readonly latestValue: number | null
        readonly obsCount: number
        readonly firstTs: string | null
      }
    >()
    for (const row of extractSqlRows<{
      readonly series_id: string
      readonly latest_ts: string | null
      readonly latest_value: number | null
      readonly obs_count: number | null
      readonly first_ts: string | null
    }>(latestHistoryRes)) {
      const val = toFiniteNumber(row.latest_value)
      latestBySeries.set(String(row.series_id), {
        latestTs: row.latest_ts ? String(row.latest_ts) : null,
        latestValue: val,
        obsCount: Number(row.obs_count ?? 0),
        firstTs: row.first_ts ? String(row.first_ts) : null
      })
    }

    const domainStats: {
      readonly domain: string
      readonly rowCount: number
      readonly entityCount: number
      readonly latestTs: string | null
    }[] = extractSqlRows<{
      readonly domain: string
      readonly row_count: number | null
      readonly entity_count: number | null
      readonly latest_ts: string | null
    }>(domainRes).map((row) => ({
      domain: String(row.domain),
      rowCount: Number(row.row_count ?? 0),
      entityCount: Number(row.entity_count ?? 0),
      latestTs: row.latest_ts ? String(row.latest_ts) : null
    }))

    const newsStat = extractSqlRows<{
      readonly row_count: number | null
      readonly latest_ts: string | null
    }>(newsRes)[0]
    if (newsStat && Number(newsStat.row_count ?? 0) > 0) {
      domainStats.push({
        domain: "news_intel",
        rowCount: Number(newsStat.row_count ?? 0),
        entityCount: Number(newsStat.row_count ?? 0),
        latestTs: newsStat.latest_ts ? String(newsStat.latest_ts) : null
      })
    }

    const impactSnap = impactSnaps[0]
    const asOfUtc =
      impactSnap?.asOfUtc ?? syncStates[0]?.lastSyncUtc ?? new Date().toISOString()

    return assembleWatchCatalog({
      asOfUtc,
      metaRows,
      latestBySeries,
      impactPayload: (impactSnap?.payloadJson ?? null) as Record<string, unknown> | null,
      domainStats,
      syncStates
    })
  })
}

export function getWatchCatalog() {
  return catalogCache
    .getOrLoad(loadWatchCatalogUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.getCatalog")
    )
}

export function getWatchPillarLineage(block: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const normalized = block.trim().toUpperCase()
    const [snap] = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(eq(watchSnapshots.key, `lineage:pillar:${normalized}`)),
      "pillarLineageSnap"
    )
    const metaRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSeriesMeta)
          .where(eq(watchSeriesMeta.block, normalized))
          .orderBy(asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
      "pillarBlockSeriesMeta"
    )
    return {
      block: normalized,
      asOfUtc: snap?.asOfUtc ?? null,
      lineage: snap?.payloadJson ?? null,
      blockSeries: metaRows
    }
  }).pipe(Effect.withSpan("watch.getPillarLineage"))
}

export function getWatchFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number,
  options?: {
    readonly from?: string | null
    readonly to?: string | null
  }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 20, 2000)
    const fromDate = options?.from ?? null
    const toDate = options?.to ?? null
    const toUpper = toDate ? nextIsoDate(toDate) : null
    const summaryKeyMap: Partial<Record<WatchDomainName, string>> = {
      cot: "cot",
      futures_flow: "futures_flow:matrix",
      finra: "finra:summary",
      etf_flows: "etf_flows:summary",
      crypto_deriv: "crypto_deriv:summary",
      insider: "insider:recent"
    }
    const summaryKey = summaryKeyMap[domain]

    const summaryRows = summaryKey
      ? yield* dbService.query(
          (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, summaryKey)),
          "flowSummarySnap"
        )
      : []

    const rankedFinraSymbols: string[] = []
    if (domain === "finra") {
      const payload = summaryRows[0]?.payloadJson as { readonly rows?: readonly unknown[] } | null | undefined
      const rows = Array.isArray(payload?.rows) ? payload.rows : []
      const seen = new Set<string>()
      for (const item of rows) {
        if (item && typeof item === "object") {
          const sym = (item as { readonly symbol?: unknown }).symbol
          if (typeof sym === "string" && sym.trim() && !seen.has(sym)) {
            seen.add(sym)
            rankedFinraSymbols.push(sym)
          }
        }
      }
    }

    const useRankedFinra = domain === "finra" && rankedFinraSymbols.length > 0
    const availableEntities = useRankedFinra
      ? entityKey && !rankedFinraSymbols.includes(entityKey)
        ? [entityKey, ...rankedFinraSymbols]
        : rankedFinraSymbols
      : (
          yield* dbService.query(
            (db) =>
              db
                .selectDistinct({ entityKey: watchDomainRaw.entityKey })
                .from(watchDomainRaw)
                .where(eq(watchDomainRaw.domain, domain))
                .orderBy(asc(watchDomainRaw.entityKey)),
            "flowDomainEntities"
          )
        ).map((e) => e.entityKey)

    const effectiveEntity =
      entityKey ||
      (useRankedFinra
        ? rankedFinraSymbols[0]
        : domain === "cot" && availableEntities.length > 0
          ? availableEntities[0]
          : undefined)

    const whereConds = [eq(watchDomainRaw.domain, domain)]
    if (effectiveEntity) {
      whereConds.push(eq(watchDomainRaw.entityKey, effectiveEntity))
    }
    if (fromDate) {
      whereConds.push(gte(watchDomainRaw.recordTs, fromDate))
    }
    if (toUpper) {
      whereConds.push(lt(watchDomainRaw.recordTs, toUpper))
    }

    const rawRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchDomainRaw)
          .where(and(...whereConds))
          .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
          .limit(safeLimit),
      "flowDomainRawRows"
    )

    let dailyRollup: readonly WatchFinraDailyRollupPoint[] | undefined
    if (domain === "finra") {
      const rollupRes = yield* dbService.query(
        (db) =>
          db.execute(sql`
            SELECT
              LEFT(record_ts, 10) AS trade_date,
              SUM(
                CASE WHEN (payload_json->>'short_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'short_volume')::double precision
                  ELSE 0
                END
              ) AS short_volume,
              SUM(
                CASE WHEN (payload_json->>'short_exempt_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'short_exempt_volume')::double precision
                  ELSE 0
                END
              ) AS short_exempt_volume,
              SUM(
                CASE WHEN (payload_json->>'total_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'total_volume')::double precision
                  ELSE 0
                END
              ) AS total_volume,
              COUNT(DISTINCT sub_key)::int AS venue_count,
              ARRAY_AGG(DISTINCT sub_key ORDER BY sub_key ASC) AS venues
            FROM watch_domain_raw
            WHERE domain = 'finra'
              ${effectiveEntity ? sql`AND entity_key = ${effectiveEntity}` : sql``}
              ${fromDate ? sql`AND record_ts >= ${fromDate}` : sql``}
              ${toUpper ? sql`AND record_ts < ${toUpper}` : sql``}
            GROUP BY LEFT(record_ts, 10)
            ORDER BY trade_date ASC
          `),
        "flowFinraDailyRollup"
      )
      dailyRollup = extractSqlRows<{
        readonly trade_date: string
        readonly short_volume: number | string | null
        readonly short_exempt_volume: number | string | null
        readonly total_volume: number | string | null
        readonly venue_count: number | null
        readonly venues: readonly string[] | string | null
      }>(rollupRes).map((row) => {
        const shortVol = toFiniteNumber(row.short_volume) ?? 0
        const shortExVol = toFiniteNumber(row.short_exempt_volume) ?? 0
        const totalVol = toFiniteNumber(row.total_volume) ?? 0
        const rawVenues = Array.isArray(row.venues)
          ? row.venues.map((v) => String(v)).filter(Boolean)
          : []
        return {
          tradeDate: String(row.trade_date),
          shortVolume: Math.round(shortVol * 100) / 100,
          shortExemptVolume: Math.round(shortExVol * 100) / 100,
          totalVolume: Math.round(totalVol * 100) / 100,
          shortRatio: totalVol > 0 ? Math.round((shortVol / totalVol) * 10000) / 10000 : 0,
          shortExemptRatio: totalVol > 0 ? Math.round((shortExVol / totalVol) * 10000) / 10000 : 0,
          venueCount: Number(row.venue_count ?? rawVenues.length),
          venues: rawVenues
        } satisfies WatchFinraDailyRollupPoint
      })
    }

    return {
      domain,
      entityKey: effectiveEntity ?? null,
      from: fromDate,
      to: toDate,
      availableEntities,
      summary: summaryRows[0]?.payloadJson ?? null,
      summaryAsOfUtc: summaryRows[0]?.asOfUtc ?? null,
      rawCount: rawRows.length,
      rawRows,
      ...(dailyRollup !== undefined ? { dailyRollup } : {})
    }
  }).pipe(Effect.withSpan("watch.getFlowDomain"))
}

export function getWatchNewsIntel(asset: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 80, 10, 300)
    const assetUpper = asset?.trim().toUpperCase()

    const [snaps, articles] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["sentiment:radars", "news:velocity"])),
          "newsSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchNewsIntel)
              .where(
                assetUpper
                  ? sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([assetUpper])}::jsonb`
                  : undefined
              )
              .orderBy(desc(watchNewsIntel.publishedAt))
              .limit(safeLimit),
          "newsIntelArticles"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      radars: byKey["sentiment:radars"]?.payloadJson ?? null,
      velocity: byKey["news:velocity"]?.payloadJson ?? null,
      asOfUtc: byKey["sentiment:radars"]?.asOfUtc ?? null,
      articles
    }
  }).pipe(Effect.withSpan("watch.getNewsIntel"))
}

export function getWatchAudit() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, syncStates] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["system:status", "alerts:recent"])),
          "auditSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "auditSyncStates"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      alerts: byKey["alerts:recent"]?.payloadJson ?? null,
      syncStates
    }
  }).pipe(Effect.withSpan("watch.getAudit"))
}

export function getWatchResearch() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "research:models",
              "research:calibration",
              "research:governance"
            ])
          ),
      "researchSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      models: byKey["research:models"]?.payloadJson ?? null,
      calibration: byKey["research:calibration"]?.payloadJson ?? null,
      governance: byKey["research:governance"]?.payloadJson ?? null,
      asOfUtc:
        byKey["research:models"]?.asOfUtc ??
        byKey["research:calibration"]?.asOfUtc ??
        byKey["research:governance"]?.asOfUtc ??
        null,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getResearch"))
}

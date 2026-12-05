import { Effect } from "effect"
import type { watchSeriesMeta, watchSyncState } from "@phark/db"
import { ValidationError } from "@phark/shared"
import { parseSeriesIds } from "./watchSql"

export const WATCH_SERIES_RANGES = ["1M", "3M", "1Y", "5Y", "MAX"] as const
export type WatchSeriesRange = (typeof WATCH_SERIES_RANGES)[number]
export const MAX_SERIES_BATCH_IDS = 20
export const MAX_SERIES_BATCH_POINTS = 4000
export const MAX_PREFERENCES_WATCHLIST_LENGTH = 50
export const MAX_PREFERENCES_LAYOUT_BYTES = 32_768
export const WATCH_READ_CACHE_TTL_MS = 60_000

const PREFERENCES_SYMBOL_RE = /^[A-Z0-9._-]{1,24}$/
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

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

export type WatchCatalogBlockCategory =
  | "MACRO"
  | "LIQUIDITY"
  | "RISK"
  | "PRICE"
  | "BREADTH"
  | "CRYPTO_INST"
  | "COMMODITIES"
  | "PLUMBING"
  | "DERIVATIVES"
  | "FX_XCCY"
  | "COT"
  | "SIGNAL"
  | "ETF_PRICE"
  | "OTHER"

export interface WatchCatalogGroup {
  readonly id: string
  readonly block: string
  readonly labelId: string
  readonly labelEn: string
  readonly category: WatchCatalogBlockCategory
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

export function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const n = Number(value)
    if (Number.isFinite(n)) return n
  }
  return null
}

export function clampSafeLimit(
  limit: number,
  fallback: number,
  min: number,
  max: number
): number {
  const numeric = Number.isFinite(limit) ? Math.floor(limit) : fallback
  return Math.max(min, Math.min(max, numeric))
}

export function roundPrice(value: number, reference: number): number {
  const decimals = Math.abs(reference) < 20 ? 5 : Math.abs(reference) < 500 ? 3 : 2
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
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

import { Effect } from "effect"
import { eq, sql } from "drizzle-orm"
import { DbService, watchSnapshots } from "@phark/db"
import {
  computeLiveExactShapleyR2,
  DatabaseError,
  recomputeAssetImpact,
  recomputeMacroPillars,
  sanitizeCalcParams,
  type CalcParams,
  type CanonicalAssetInput,
  type LiveShapleyResult,
  type RecomputedAssetImpact,
  type RecomputedMacroResult,
  type SeriesMap,
  type SeriesPoint
} from "@phark/shared"
import { subscribeWatchEvents } from "./watchBus"

const COMPUTE_MAX_POINTS_PER_SERIES = 3000
const COMPUTE_CACHE_TTL_MS = 60_000
const COMPUTE_RESULT_CACHE_MAX = 128

export const COMPUTE_BASE_SERIES_IDS: readonly string[] = [
  "FRED:DFF",
  "FRED:DGS2",
  "FRED:DGS10",
  "FRED:T10Y3M",
  "CLEVE:EXPINF_1Y",
  "NYFED:HLW_RSTAR",
  "FRED:DFII10",
  "NYFED:ACMTP10",
  "FRED:T10YIE",
  "FRED:PCEPILFE",
  "NYFED:MCT",
  "FRED:DALLAS_TRIM_12M",
  "FRED:CPIAUCSL",
  "FRED:CFNAIMA3",
  "FRED:SAHMREALTIME",
  "FRED:ICSA",
  "FRED:CCSA",
  "FRED:GDPNOW",
  "FRED:WALCL",
  "FISCAL:TGA_DAILY",
  "FRED:RRPONTSYD",
  "FRED:WRESBAL",
  "FRED:DCPF3M",
  "FRED:ANFCI",
  "EODHD:CMDI",
  "FRED:VIXCLS",
  "FRED:VXVCLS",
  "FRED:BAMLH0A0HYM2",
  "FRED:DTWEXBGS",
  "GEO:GPRD",
  "YAHOO:MOVE",
  "FRED:GVZCLS",
  "FRED:OVXCLS",
  "FRED:DEXCHUS",
  "GLOBAL:YIELD_2Y_DE",
  "GLOBAL:YIELD_2Y_JP",
  "GLOBAL:YIELD_2Y_UK",
  "FEDBOARD:EBP",
  "PRICE:XAUUSD",
  "PRICE:XAGUSD",
  "PRICE:HG1",
  "PRICE:CL1",
  "PRICE:BZ1",
  "PRICE:ES1",
  "PRICE:NQ1",
  "PRICE:YM1",
  "PRICE:DXY",
  "PRICE:EURUSD",
  "PRICE:GBPUSD",
  "PRICE:USDJPY",
  "PRICE:BTCUSD",
  "PRICE:ETHUSD"
]

const COMPUTE_BASE_SET = new Set<string>(COMPUTE_BASE_SERIES_IDS)

const SHAPLEY_RETURN_MODES: Readonly<Record<string, "pct" | "diff">> = {
  dxy_daily: "pct",
  real_yield_10y: "diff",
  yield_2y: "diff",
  breakeven_10y: "diff",
  hy_oas: "diff",
  oil_cl1: "pct",
  vix_vol: "pct",
  gvz_vol: "pct"
}

export interface WatchComputeInput {
  readonly params?: Partial<CalcParams>
  readonly symbol?: string | null
}

export interface WatchComputeResponse {
  readonly computedAtUtc: string
  readonly cached: boolean
  readonly params: CalcParams
  readonly macro: RecomputedMacroResult
  readonly assets: readonly RecomputedAssetImpact[]
  readonly shapley: {
    readonly symbol: string
    readonly result: LiveShapleyResult | null
  } | null
}

interface ComputeDataSnapshot {
  readonly loadedAtMs: number
  readonly asOfUtc: string | null
  readonly seriesMap: SeriesMap
  readonly canonicalAssets: readonly CanonicalAssetInput[]
}

interface CachedComputeEntry {
  readonly storedAtMs: number
  readonly response: WatchComputeResponse
}

let cachedDataSnapshot: ComputeDataSnapshot | null = null
let inFlightSnapshot: { readonly gen: number; readonly promise: Promise<ComputeDataSnapshot> } | null = null
let cacheGeneration = 0
const cachedComputeResults = new Map<string, CachedComputeEntry>()

export function clearWatchComputeCache(): void {
  cacheGeneration += 1
  cachedDataSnapshot = null
  inFlightSnapshot = null
  cachedComputeResults.clear()
}

subscribeWatchEvents((ev) => {
  if (ev.type === "ingest") {
    clearWatchComputeCache()
  }
})

function extractSqlRows<T>(result: unknown): readonly T[] {
  if (Array.isArray(result)) {
    return result as readonly T[]
  }
  if (result && typeof result === "object" && "rows" in result) {
    const rows = (result as { readonly rows?: unknown }).rows
    if (Array.isArray(rows)) {
      return rows as readonly T[]
    }
  }
  return []
}

export function normalizeComputeSymbol(raw: string | null | undefined): string | null {
  if (!raw) return null
  const cleaned = raw.trim().toUpperCase()
  if (!cleaned || !/^[A-Z0-9._-]{1,24}$/.test(cleaned)) {
    return null
  }
  return cleaned
}

export function buildComputeCacheKey(params: CalcParams, symbol: string | null): string {
  return JSON.stringify({
    p: params.presetId,
    lb: params.deltaLookbackDays,
    zb: params.zBaselineDays,
    zc: params.zClip,
    sw: params.shapleyWindowDays,
    hl: params.shapleyHalfLifeDays,
    pw: params.pillarWeights,
    dw: Object.entries(params.driverWeightOverrides).sort(([a], [b]) => a.localeCompare(b)),
    dd: params.disabledDrivers,
    vb: params.verdictBand,
    rg: params.riskGatesEnabled,
    s: symbol ?? ""
  })
}

export function buildShapleyFactorSeries(
  seriesMap: SeriesMap
): Readonly<Record<string, readonly SeriesPoint[]>> {
  const dxyPts =
    (seriesMap["PRICE:DXY"]?.length ?? 0) >= 30
      ? seriesMap["PRICE:DXY"]
      : seriesMap["FRED:DTWEXBGS"]
  const map: Record<string, readonly SeriesPoint[]> = {}
  const entries: readonly (readonly [string, readonly SeriesPoint[] | undefined])[] = [
    ["dxy_daily", dxyPts],
    ["real_yield_10y", seriesMap["FRED:DFII10"]],
    ["yield_2y", seriesMap["FRED:DGS2"]],
    ["breakeven_10y", seriesMap["FRED:T10YIE"]],
    ["hy_oas", seriesMap["FRED:BAMLH0A0HYM2"]],
    ["oil_cl1", seriesMap["PRICE:CL1"]],
    ["vix_vol", seriesMap["FRED:VIXCLS"]],
    ["gvz_vol", seriesMap["FRED:GVZCLS"]]
  ]
  for (const [fid, pts] of entries) {
    if (pts && pts.length >= 30) {
      map[fid] = pts
    }
  }
  return map
}

export function buildWatchComputeResponse(input: {
  readonly params?: Partial<CalcParams>
  readonly symbol?: string | null
  readonly seriesMap: SeriesMap
  readonly canonicalAssets: readonly CanonicalAssetInput[]
  readonly computedAtUtc?: string
  readonly cached?: boolean
}): WatchComputeResponse {
  const cleanParams = sanitizeCalcParams(input.params ?? {})
  const symbol = normalizeComputeSymbol(input.symbol)
  const macro = recomputeMacroPillars(input.seriesMap, cleanParams)
  const assets = input.canonicalAssets.map((asset) =>
    recomputeAssetImpact(asset, input.seriesMap, cleanParams, macro)
  )

  let shapley: WatchComputeResponse["shapley"] = null
  if (symbol) {
    const targetPts = input.seriesMap[`PRICE:${symbol}`] ?? []
    const factorPts = buildShapleyFactorSeries(input.seriesMap)
    const result =
      targetPts.length >= 30 && Object.keys(factorPts).length > 0
        ? computeLiveExactShapleyR2(
            targetPts,
            factorPts,
            cleanParams.shapleyWindowDays,
            cleanParams.shapleyHalfLifeDays,
            {
              symbol,
              factorReturnModes: SHAPLEY_RETURN_MODES
            }
          )
        : null
    shapley = { symbol, result }
  }

  return {
    computedAtUtc: input.computedAtUtc ?? new Date().toISOString(),
    cached: input.cached ?? false,
    params: cleanParams,
    macro,
    assets,
    shapley
  }
}

function querySeriesHistoryMap(ids: readonly string[]) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    if (ids.length === 0) {
      return {} as Record<string, SeriesPoint[]>
    }
    const rowsRes = yield* dbService.query(
      (db) =>
        db.execute(sql`
          SELECT series_id, ts, value
          FROM (
            SELECT series_id, ts, value,
                   ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
            FROM watch_series_history
            WHERE vintage_ts = 'realtime'
              AND series_id IN (${sql.join(
                ids.map((id) => sql`${id}`),
                sql`, `
              )})
          ) ranked
          WHERE rn <= ${COMPUTE_MAX_POINTS_PER_SERIES}
          ORDER BY series_id ASC, ts ASC
        `),
      "watchComputeSeriesHistory"
    )

    const grouped: Record<string, SeriesPoint[]> = {}
    for (const row of extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(rowsRes)) {
      const sid = String(row.series_id)
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const bucket = grouped[sid]
      if (bucket) {
        bucket.push([String(row.ts), val] as const)
      } else {
        grouped[sid] = [[String(row.ts), val] as const]
      }
    }
    return grouped
  })
}

function toDatabaseError(err: unknown): DatabaseError {
  if (err instanceof DatabaseError) {
    return err
  }
  const msg = err instanceof Error ? err.message : "Failed to load compute data snapshot"
  return new DatabaseError({ message: msg, cause: err })
}

function loadComputeDataSnapshot() {
  return Effect.gen(function* () {
    const now = Date.now()
    if (cachedDataSnapshot && now - cachedDataSnapshot.loadedAtMs < COMPUTE_CACHE_TTL_MS) {
      return cachedDataSnapshot
    }

    const gen = cacheGeneration
    if (inFlightSnapshot && inFlightSnapshot.gen === gen) {
      return yield* Effect.tryPromise({
        try: () => inFlightSnapshot!.promise,
        catch: toDatabaseError
      })
    }

    const dbService = yield* DbService
    const loadEffect = Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, "assets:impact")),
          "watchComputeImpactSnapshot"
        ),
        querySeriesHistoryMap(COMPUTE_BASE_SERIES_IDS)
      ],
      { concurrency: "unbounded" }
    ).pipe(
      Effect.map(([impactRows, seriesMap]): ComputeDataSnapshot => {
        const impactSnap = impactRows[0]
        const payload = (impactSnap?.payloadJson ?? null) as {
          readonly assets?: readonly CanonicalAssetInput[]
        } | null
        const canonicalAssets = Array.isArray(payload?.assets) ? payload.assets : []
        return {
          loadedAtMs: Date.now(),
          asOfUtc: impactSnap?.asOfUtc ?? null,
          seriesMap,
          canonicalAssets
        }
      }),
      Effect.provideService(DbService, dbService)
    )

    const promise = Effect.runPromise(loadEffect)
      .then((snap) => {
        if (cacheGeneration === gen) {
          cachedDataSnapshot = snap
        }
        if (inFlightSnapshot?.promise === promise) {
          inFlightSnapshot = null
        }
        return snap
      })
      .catch((err) => {
        if (inFlightSnapshot?.promise === promise) {
          inFlightSnapshot = null
        }
        throw err
      })

    inFlightSnapshot = { gen, promise }
    return yield* Effect.tryPromise({
      try: () => promise,
      catch: toDatabaseError
    })
  })
}

export function computeWatchModel(input: WatchComputeInput) {
  return Effect.gen(function* () {
    const cleanParams = sanitizeCalcParams(input.params ?? {})
    const symbol = normalizeComputeSymbol(input.symbol)
    const cacheKey = buildComputeCacheKey(cleanParams, symbol)
    const now = Date.now()
    const cached = cachedComputeResults.get(cacheKey)
    if (cached && now - cached.storedAtMs < COMPUTE_CACHE_TTL_MS) {
      cachedComputeResults.delete(cacheKey)
      cachedComputeResults.set(cacheKey, cached)
      return {
        ...cached.response,
        cached: true
      } satisfies WatchComputeResponse
    }

    const gen = cacheGeneration
    const snap = yield* loadComputeDataSnapshot()
    let effectiveSeriesMap: SeriesMap = snap.seriesMap
    if (symbol) {
      const priceId = `PRICE:${symbol}`
      if (!COMPUTE_BASE_SET.has(priceId)) {
        const extra = yield* querySeriesHistoryMap([priceId])
        if (extra[priceId]?.length) {
          effectiveSeriesMap = { ...snap.seriesMap, [priceId]: extra[priceId] }
        }
      }
    }

    const response = buildWatchComputeResponse({
      params: cleanParams,
      symbol,
      seriesMap: effectiveSeriesMap,
      canonicalAssets: snap.canonicalAssets,
      computedAtUtc: new Date(now).toISOString(),
      cached: false
    })

    if (cacheGeneration === gen) {
      if (cachedComputeResults.size >= COMPUTE_RESULT_CACHE_MAX) {
        const oldestKey = cachedComputeResults.keys().next().value
        if (oldestKey) {
          cachedComputeResults.delete(oldestKey)
        }
      }
      cachedComputeResults.set(cacheKey, { storedAtMs: now, response })
    }

    return response
  }).pipe(Effect.withSpan("watch.computeModel"))
}

import { createHash, randomBytes, randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, isNull, like, lte, sql } from "drizzle-orm"
import {
  DbService,
  watchApiTokens,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import {
  buildNetLiquiditySeries,
  classifyGoldSafeHavenParadox,
  computeBestLagCorrelation,
  computeCrossAssetQuant,
  computeLeadLagCrossCorrelation,
  computePortfolioStress,
  computeRegimeAnalogues,
  computeRollingCorrelation,
  evaluateFormulaDsl,
  extractFormulaSeriesIds,
  ForbiddenError,
  NotFoundError,
  QUANT_API_ALLOWED_SCOPES,
  QUANT_CORE_ASSETS,
  REGIME_ANALOGUE_VECTOR_DIM,
  UnauthorizedError,
  ValidationError,
  type CrossAssetQuantResult,
  type GoldSafeHavenParadoxResult,
  type LeadLagCrossCorrelationResult,
  type PitArchivePoint,
  type PortfolioPositionInput,
  type QuantApiScope,
  type RegimeAnalogueMetric,
  type SeriesMap,
  type SeriesPoint,
  type WatchApiTokenItem
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { writeSeriesParquet, type ParquetSeriesRow } from "./parquetWriter"
import { createSingleFlightTtlCache, extractSqlRows, parseSeriesIds } from "./watchSql"

const CORRELATION_CACHE_TTL_MS = 60_000
const WORKBENCH_CACHE_TTL_MS = 60_000
const MAX_QUANT_V1_IDS = 50
const MAX_FORMULA_SERIES = 15
export const MAX_EXPORT_ROWS = 50_000
export const MAX_ACTIVE_API_TOKENS_PER_USER = 10
const ALLOWED_QUANT_SCOPE_SET = new Set<string>(QUANT_API_ALLOWED_SCOPES)

const CORRELATION_SERIES_IDS: readonly string[] = [
  ...QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`),
  "FRED:DFII10",
  "FRED:DGS2",
  "FRED:DGS10",
  "FRED:T10YIE",
  "FRED:BAMLH0A0HYM2",
  "FRED:VIXCLS",
  "FRED:WALCL",
  "FISCAL:TGA_DAILY",
  "FRED:RRPONTSYD",
  "FRED:DTWEXBGS",
  "FRED:DCOILWTICO"
]

export interface EnrichedCrossAssetQuantResult extends CrossAssetQuantResult {
  readonly bsadf: unknown
  readonly fxHedgeRebalancing: unknown
  readonly diagnostics2025AsOfUtc: string | null
}

const correlationCache = createSingleFlightTtlCache<EnrichedCrossAssetQuantResult>(
  CORRELATION_CACHE_TTL_MS
)

function hashApiToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex")
}

function toTokenDto(row: typeof watchApiTokens.$inferSelect): WatchApiTokenItem {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    prefix: row.prefix,
    scopes: Array.isArray(row.scopes) ? row.scopes : ["quant:read"],
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export function loadRealtimeSeriesMap(
  seriesIds: readonly string[],
  maxPointsPerSeries = 1200
) {
  return Effect.gen(function* () {
    const uniqueIds = Array.from(new Set(seriesIds.map((s) => s.trim()).filter(Boolean)))
    if (uniqueIds.length === 0) return {} as SeriesMap

    const dbService = yield* DbService
    const idParams = uniqueIds.map((id) => sql`${id}`)
    const rawResult = yield* dbService.query(
      (db) =>
        db.execute(sql`
          WITH ranked AS (
            SELECT
              series_id,
              ts,
              value,
              ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
            FROM watch_series_history
            WHERE vintage_ts = 'realtime'
              AND series_id IN (${sql.join(idParams, sql`, `)})
          )
          SELECT series_id, ts, value
          FROM ranked
          WHERE rn <= ${maxPointsPerSeries}
          ORDER BY series_id ASC, ts ASC
        `),
      "loadQuantSeriesMap"
    )

    const rows = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(rawResult)

    const map: Record<string, SeriesPoint[]> = {}
    for (const r of rows) {
      const val = Number(r.value)
      if (!Number.isFinite(val)) continue
      let arr = map[r.series_id]
      if (!arr) {
        arr = []
        map[r.series_id] = arr
      }
      arr.push([String(r.ts), val] as const)
    }
    return map as SeriesMap
  })
}

function asJsonRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

function toFiniteNum(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null
}

function findBsadfEntry(
  bsadfRaw: unknown,
  symbol: string
): {
  readonly stat: number | null
  readonly cv95: number | null
  readonly gsadfStat: number | null
  readonly gsadfCv95: number | null
  readonly explosive: boolean
} | null {
  const symUpper = symbol.toUpperCase()
  let rec: Record<string, unknown> | null = null

  if (Array.isArray(bsadfRaw)) {
    for (const item of bsadfRaw) {
      const cand = asJsonRecord(item)
      if (cand && String(cand.symbol ?? "").trim().toUpperCase() === symUpper) {
        rec = cand
        break
      }
    }
  } else {
    const obj = asJsonRecord(bsadfRaw)
    if (obj) {
      const direct = asJsonRecord(obj[symUpper]) ?? asJsonRecord(obj[symbol])
      if (direct) {
        rec = direct
      } else {
        const nested = obj.assets ?? obj.series ?? obj.symbols
        if (Array.isArray(nested)) {
          for (const item of nested) {
            const cand = asJsonRecord(item)
            if (cand && String(cand.symbol ?? "").trim().toUpperCase() === symUpper) {
              rec = cand
              break
            }
          }
        } else {
          const nestedRec = asJsonRecord(nested)
          if (nestedRec) {
            rec = asJsonRecord(nestedRec[symUpper]) ?? asJsonRecord(nestedRec[symbol])
          }
        }
      }
    }
  }

  if (!rec) return null
  const stat = toFiniteNum(rec.bsadfStat) ?? toFiniteNum(rec.bsadf_stat) ?? toFiniteNum(rec.stat)
  const cv95 =
    toFiniteNum(rec.criticalValue95) ??
    toFiniteNum(rec.critical_value_95) ??
    toFiniteNum(rec.cv95)
  const gsadfStat =
    toFiniteNum(rec.gsadfStat) ??
    toFiniteNum(rec.gsadf_stat) ??
    null
  const gsadfCv95 =
    toFiniteNum(rec.gsadfCriticalValue95) ??
    toFiniteNum(rec.gsadf_critical_value_95) ??
    toFiniteNum(rec.gsadfCv95) ??
    toFiniteNum(rec.gsadf_cv95) ??
    null
  const explosive =
    typeof rec.explosive === "boolean"
      ? rec.explosive
      : stat !== null && cv95 !== null
        ? stat > cv95
        : false
  if (stat === null && cv95 === null && gsadfStat === null && gsadfCv95 === null) return null
  return { stat, cv95, gsadfStat, gsadfCv95, explosive }
}

export function enrichCorrelationWithDiagnostics2025(
  result: CrossAssetQuantResult,
  diagnosticsPayload: Record<string, unknown> | null,
  diagnosticsAsOfUtc: string | null = null
): EnrichedCrossAssetQuantResult {
  if (!diagnosticsPayload) {
    return {
      ...result,
      goldSafeHavenParadox: {
        ...result.goldSafeHavenParadox,
        bsadfSource: "proxy"
      },
      bsadf: null,
      fxHedgeRebalancing: null,
      diagnostics2025AsOfUtc: null
    }
  }

  const bsadfRaw = diagnosticsPayload.bsadf ?? diagnosticsPayload.bsadf_series ?? null
  const fxHedgeRaw =
    diagnosticsPayload.fxHedgeRebalancing ?? diagnosticsPayload.fx_hedge_rebalancing ?? null
  const diagParadox =
    asJsonRecord(diagnosticsPayload.goldParadox) ??
    asJsonRecord(diagnosticsPayload.gold_paradox) ??
    asJsonRecord(diagnosticsPayload.goldSafeHavenParadox) ??
    asJsonRecord(diagnosticsPayload.gold_safe_haven_paradox)

  const xauEntry = findBsadfEntry(bsadfRaw, "XAUUSD")
  const es1Entry = findBsadfEntry(bsadfRaw, "ES1")
  const hasRealPsy = Boolean(
    (xauEntry && (xauEntry.stat !== null || xauEntry.gsadfStat !== null)) ||
      (es1Entry && (es1Entry.stat !== null || es1Entry.gsadfStat !== null))
  )

  const diagCorr60 =
    toFiniteNum(diagParadox?.corrXauEs1_60d) ??
    toFiniteNum(diagParadox?.corr_xau_es1_60d) ??
    toFiniteNum(diagParadox?.corr60d) ??
    toFiniteNum(diagParadox?.corr_60d)
  const effectiveCorr60 = result.goldSafeHavenParadox.corrXauEs1_60d ?? diagCorr60
  const etfVsCotDiverging = Boolean(
    diagParadox?.etfVsCotDiverging ?? diagParadox?.etf_vs_cot_diverging ?? false
  )
  const effectiveXauExplosive = hasRealPsy
    ? Boolean(xauEntry?.explosive)
    : Boolean(result.goldSafeHavenParadox.bsadfXauExplosive)
  const effectiveEs1Explosive = hasRealPsy
    ? Boolean(es1Entry?.explosive)
    : Boolean(result.goldSafeHavenParadox.bsadfEs1Explosive)

  const reconciled = classifyGoldSafeHavenParadox({
    corr: effectiveCorr60,
    bsadfExplosive: effectiveXauExplosive,
    etfVsCotDiverging
  })

  const goldSafeHavenParadox: GoldSafeHavenParadoxResult = {
    ...result.goldSafeHavenParadox,
    corrXauEs1_60d: effectiveCorr60,
    status: reconciled.status,
    paradoxActive: reconciled.paradoxActive,
    severity: reconciled.severity,
    etfVsCotDiverging,
    bsadfProxyXau: hasRealPsy
      ? (xauEntry?.stat ?? result.goldSafeHavenParadox.bsadfProxyXau)
      : result.goldSafeHavenParadox.bsadfProxyXau,
    bsadfProxyEs1: hasRealPsy
      ? (es1Entry?.stat ?? result.goldSafeHavenParadox.bsadfProxyEs1)
      : result.goldSafeHavenParadox.bsadfProxyEs1,
    bsadfXauStat: hasRealPsy ? (xauEntry?.stat ?? null) : null,
    bsadfXauCv95: hasRealPsy ? (xauEntry?.cv95 ?? null) : null,
    bsadfXauGsadfStat: hasRealPsy ? (xauEntry?.gsadfStat ?? null) : null,
    bsadfXauGsadfCv95: hasRealPsy ? (xauEntry?.gsadfCv95 ?? null) : null,
    bsadfXauExplosive: effectiveXauExplosive,
    bsadfEs1Stat: hasRealPsy ? (es1Entry?.stat ?? null) : null,
    bsadfEs1Cv95: hasRealPsy ? (es1Entry?.cv95 ?? null) : null,
    bsadfEs1Explosive: effectiveEs1Explosive,
    bsadfSource: hasRealPsy ? "psy_2015" : "proxy",
    noteId: reconciled.noteId,
    noteEn: reconciled.noteEn
  }

  return {
    ...result,
    goldSafeHavenParadox,
    bsadf: bsadfRaw,
    fxHedgeRebalancing: fxHedgeRaw,
    diagnostics2025AsOfUtc: diagnosticsAsOfUtc
  }
}

export function getWatchQuantCorrelation() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const entry = yield* correlationCache.getOrLoad(() =>
      Effect.gen(function* () {
        const [seriesMap, diagSnaps] = yield* Effect.all(
          [
            loadRealtimeSeriesMap(CORRELATION_SERIES_IDS, 600),
            dbService.query(
              (db) =>
                db
                  .select()
                  .from(watchSnapshots)
                  .where(eq(watchSnapshots.key, "quant:diagnostics_2025")),
              "loadQuantDiagnostics2025Snapshot"
            )
          ],
          { concurrency: "unbounded" }
        )
        const baseResult = computeCrossAssetQuant(seriesMap)
        const diagSnap = diagSnaps[0] ?? null
        return enrichCorrelationWithDiagnostics2025(
          baseResult,
          diagSnap?.payloadJson ?? null,
          diagSnap?.asOfUtc ?? null
        )
      })
    )
    return {
      cached: entry.cached,
      computedAtUtc: new Date(entry.storedAtMs).toISOString(),
      ...entry.value
    }
  }).pipe(Effect.withSpan("watch.quant.correlation"))
}

const LEAD_LAG_SERIES_ALIASES: Readonly<Record<string, readonly string[]>> = {
  dxy_daily: ["PRICE:DXY", "FRED:DTWEXBGS"],
  real_yield_10y: ["FRED:DFII10"],
  dfii10: ["FRED:DFII10"],
  yield_2y: ["FRED:DGS2"],
  dgs2: ["FRED:DGS2"],
  yield_10y: ["FRED:DGS10"],
  dgs10: ["FRED:DGS10"],
  breakeven_10y: ["FRED:T10YIE"],
  t10yie: ["FRED:T10YIE"],
  hy_oas: ["FRED:BAMLH0A0HYM2"],
  oil_cl1: ["PRICE:CL1", "FRED:DCOILWTICO"],
  vix_vol: ["FRED:VIXCLS"],
  vix: ["FRED:VIXCLS"],
  gvz_vol: ["FRED:GVZCLS"],
  gvz: ["FRED:GVZCLS"],
  ebp: ["FEDBOARD:EBP"],
  anfci: ["FRED:ANFCI"],
  t10y3m: ["FRED:T10Y3M"],
  net_liq: ["NET_LIQ"],
  net_liquidity: ["NET_LIQ"]
}

export function resolveLeadLagSeriesCandidates(rawInput: string): readonly string[] {
  const trimmed = rawInput.trim()
  if (!trimmed) return []
  const lower = trimmed.toLowerCase()
  const alias = LEAD_LAG_SERIES_ALIASES[lower]
  if (alias) return alias
  if (trimmed.includes(":")) {
    const upper = trimmed.toUpperCase()
    return upper === trimmed ? [trimmed] : [trimmed, upper]
  }
  const upper = trimmed.toUpperCase()
  return [`PRICE:${upper}`, upper]
}

export interface WatchQuantLeadLagResponse extends LeadLagCrossCorrelationResult {
  readonly seriesA: string
  readonly seriesB: string
  readonly resolvedSeriesA: string
  readonly resolvedSeriesB: string
}

export function getWatchQuantLeadLag(input: {
  readonly seriesA: string
  readonly seriesB: string
  readonly maxLag?: number
}) {
  return Effect.gen(function* () {
    const rawA = input.seriesA.trim()
    const rawB = input.seriesB.trim()
    if (!rawA || rawA.length > 80) {
      return yield* Effect.fail(
        new ValidationError({ message: "Query parameter 'seriesA' is required", field: "seriesA" })
      )
    }
    if (!rawB || rawB.length > 80) {
      return yield* Effect.fail(
        new ValidationError({ message: "Query parameter 'seriesB' is required", field: "seriesB" })
      )
    }
    const maxLag =
      typeof input.maxLag === "number" && Number.isFinite(input.maxLag)
        ? Math.max(1, Math.min(60, Math.floor(input.maxLag)))
        : 20

    const candA = resolveLeadLagSeriesCandidates(rawA)
    const candB = resolveLeadLagSeriesCandidates(rawB)
    const needNetLiq = candA.includes("NET_LIQ") || candB.includes("NET_LIQ")
    const idsToLoad = new Set<string>()
    for (const id of [...candA, ...candB]) {
      if (id !== "NET_LIQ") idsToLoad.add(id)
    }
    if (needNetLiq) {
      idsToLoad.add("FRED:WALCL")
      idsToLoad.add("FISCAL:TGA_DAILY")
      idsToLoad.add("FRED:RRPONTSYD")
    }

    const seriesMap = yield* loadRealtimeSeriesMap(Array.from(idsToLoad), 1800)
    const netLiqPoints = needNetLiq ? buildNetLiquiditySeries(seriesMap) : []

    const pickSeries = (cands: readonly string[], fallback: string) => {
      for (const id of cands) {
        if (id === "NET_LIQ") {
          if (netLiqPoints.length > 0) return { id: "NET_LIQ", points: netLiqPoints }
          continue
        }
        const pts = seriesMap[id]
        if (pts && pts.length > 0) return { id, points: pts }
      }
      return { id: cands[0] ?? fallback, points: [] as readonly SeriesPoint[] }
    }

    const pickedA = pickSeries(candA, rawA)
    const pickedB = pickSeries(candB, rawB)

    const computed = computeLeadLagCrossCorrelation(pickedA.points, pickedB.points, {
      maxLag,
      seriesIdA: pickedA.id,
      seriesIdB: pickedB.id
    })

    return {
      seriesA: rawA,
      seriesB: rawB,
      resolvedSeriesA: pickedA.id,
      resolvedSeriesB: pickedB.id,
      ...computed
    } satisfies WatchQuantLeadLagResponse
  }).pipe(Effect.withSpan("watch.quant.leadLag"))
}

function extractCurrentPillarVector(regimePayload: Record<string, unknown> | null): number[] {
  if (!regimePayload) return [0, 0, 0, 0, 0, 0]
  const pillars = regimePayload.pillars
  const order = ["A", "B", "C", "D", "E", "F"]
  if (Array.isArray(pillars)) {
    const byId = new Map<string, number>()
    for (const p of pillars) {
      if (p && typeof p === "object") {
        const rec = p as Record<string, unknown>
        const id = String(rec.id ?? rec.block ?? "").trim().toUpperCase()
        const z = typeof rec.z === "number" && Number.isFinite(rec.z) ? rec.z : null
        if (id && z !== null) byId.set(id, z)
      }
    }
    return order.map((id) => byId.get(id) ?? 0)
  }
  if (pillars && typeof pillars === "object") {
    const rec = pillars as Record<string, unknown>
    return order.map((id) => {
      const entry = rec[id]
      if (entry && typeof entry === "object") {
        const z = (entry as Record<string, unknown>).z
        if (typeof z === "number" && Number.isFinite(z)) return z
      }
      if (typeof entry === "number" && Number.isFinite(entry)) return entry
      return 0
    })
  }
  return [0, 0, 0, 0, 0, 0]
}

function parsePitArchive(payload: Record<string, unknown> | null): PitArchivePoint[] {
  if (!payload) return []
  const rawList = Array.isArray(payload.points)
    ? payload.points
    : Array.isArray(payload.archive)
      ? payload.archive
      : Array.isArray(payload.items)
        ? payload.items
        : []

  const out: PitArchivePoint[] = []
  for (const item of rawList) {
    if (!item || typeof item !== "object") continue
    const rec = item as Record<string, unknown>
    if (typeof rec.ts !== "string" || !Array.isArray(rec.z)) continue
    out.push({
      ts: rec.ts,
      z: rec.z.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
      dalioX: typeof rec.dalioX === "number" ? rec.dalioX : typeof rec.dalio_x === "number" ? rec.dalio_x : null,
      dalioY: typeof rec.dalioY === "number" ? rec.dalioY : typeof rec.dalio_y === "number" ? rec.dalio_y : null,
      quadrant: typeof rec.quadrant === "string" ? rec.quadrant : null,
      ebp: typeof rec.ebp === "number" ? rec.ebp : null,
      t10y3m: typeof rec.t10y3m === "number" ? rec.t10y3m : null,
      vixRatio: typeof rec.vixRatio === "number" ? rec.vixRatio : typeof rec.vix_ratio === "number" ? rec.vix_ratio : null,
      regimeLabel:
        typeof rec.regimeLabel === "string"
          ? rec.regimeLabel
          : typeof rec.regime_label === "string"
            ? rec.regime_label
            : null,
      fwd5: rec.fwd5 && typeof rec.fwd5 === "object" ? (rec.fwd5 as Record<string, number | null>) : undefined,
      fwd20: rec.fwd20 && typeof rec.fwd20 === "object" ? (rec.fwd20 as Record<string, number | null>) : undefined,
      fwd60: rec.fwd60 && typeof rec.fwd60 === "object" ? (rec.fwd60 as Record<string, number | null>) : undefined
    })
  }
  return out
}

export function postWatchQuantAnalogues(input: {
  readonly vector?: readonly number[]
  readonly topK?: number
  readonly minGapDays?: number
  readonly metric?: string
  readonly asset?: string | null
}) {
  return Effect.gen(function* () {
    const metricRaw = (input.metric?.trim().toLowerCase() || "rbp") as RegimeAnalogueMetric
    if (metricRaw !== "mahalanobis" && metricRaw !== "cosine" && metricRaw !== "rbp") {
      return yield* Effect.fail(
        new ValidationError({ message: "metric must be 'mahalanobis', 'cosine', or 'rbp'", field: "metric" })
      )
    }

    if (input.vector !== undefined) {
      if (
        !Array.isArray(input.vector) ||
        input.vector.length !== REGIME_ANALOGUE_VECTOR_DIM ||
        !input.vector.every((v) => typeof v === "number" && Number.isFinite(v))
      ) {
        return yield* Effect.fail(
          new ValidationError({
            message: `vector must contain exactly ${REGIME_ANALOGUE_VECTOR_DIM} finite numbers`,
            field: "vector"
          })
        )
      }
    }

    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(inArray(watchSnapshots.key, ["quant:pit_archive", "regime"])),
      "loadQuantAnalogueSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    const archive = parsePitArchive(byKey["quant:pit_archive"]?.payloadJson ?? null)
    const targetVector =
      input.vector !== undefined
        ? [...input.vector]
        : extractCurrentPillarVector(byKey["regime"]?.payloadJson ?? null)

    const assets = input.asset?.trim()
      ? [input.asset.trim().toUpperCase(), ...QUANT_CORE_ASSETS.filter((a) => a !== input.asset!.trim().toUpperCase())]
      : [...QUANT_CORE_ASSETS]

    const result = computeRegimeAnalogues(archive, targetVector, {
      topK: input.topK ?? 10,
      minGapDays: input.minGapDays ?? 60,
      metric: metricRaw,
      assets
    })

    return {
      archiveAvailable: archive.length > 0,
      archiveAsOfUtc: byKey["quant:pit_archive"]?.asOfUtc ?? null,
      ...result
    }
  }).pipe(Effect.withSpan("watch.quant.analogues"))
}

export function postWatchQuantPortfolioStress(input: {
  readonly positions: readonly PortfolioPositionInput[]
}) {
  return Effect.gen(function* () {
    if (!Array.isArray(input.positions) || input.positions.length === 0) {
      return yield* Effect.fail(
        new ValidationError({ message: "positions must be a non-empty array", field: "positions" })
      )
    }
    if (input.positions.length > 30) {
      return yield* Effect.fail(
        new ValidationError({ message: "Maximum 30 positions allowed", field: "positions" })
      )
    }

    const cleaned: PortfolioPositionInput[] = []
    for (const pos of input.positions) {
      const sym = String(pos.symbol ?? "").trim().toUpperCase()
      const w = Number(pos.weight)
      if (!sym || !/^[A-Z0-9._-]{1,24}$/.test(sym) || !Number.isFinite(w)) {
        return yield* Effect.fail(
          new ValidationError({ message: `Invalid position entry: ${String(pos.symbol)}`, field: "positions" })
        )
      }
      if (Math.abs(w) > 1e-9) {
        cleaned.push({ symbol: sym, weight: w })
      }
    }
    if (cleaned.length === 0) {
      return yield* Effect.fail(
        new ValidationError({ message: "At least one non-zero weight position is required", field: "positions" })
      )
    }

    const neededIds = Array.from(
      new Set([
        ...cleaned.map((p) => `PRICE:${p.symbol}`),
        "PRICE:DXY",
        "PRICE:CL1",
        "FRED:DFII10",
        "FRED:DGS2",
        "FRED:DGS10",
        "FRED:T10YIE",
        "FRED:BAMLH0A0HYM2",
        "FRED:VIXCLS",
        "FRED:WALCL",
        "FISCAL:TGA_DAILY",
        "FRED:RRPONTSYD",
        "FRED:DTWEXBGS"
      ])
    )
    const seriesMap = yield* loadRealtimeSeriesMap(neededIds, 1800)
    return computePortfolioStress(cleaned, seriesMap)
  }).pipe(Effect.withSpan("watch.quant.portfolioStress"))
}

export function postWatchQuantFormula(input: {
  readonly expression: string
  readonly targetSymbol?: string | null
  readonly corrWindow?: number
}) {
  return Effect.gen(function* () {
    const expr = input.expression.trim()
    if (!expr) {
      return yield* Effect.fail(
        new ValidationError({ message: "Formula expression is required", field: "expression" })
      )
    }

    let referencedIds: string[]
    try {
      referencedIds = extractFormulaSeriesIds(expr)
    } catch (err) {
      return yield* Effect.fail(
        new ValidationError({
          message: err instanceof Error ? err.message : "Invalid formula syntax",
          field: "expression"
        })
      )
    }

    if (referencedIds.length > MAX_FORMULA_SERIES) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Formula references too many series (max ${MAX_FORMULA_SERIES})`,
          field: "expression"
        })
      )
    }

    const targetSym = input.targetSymbol?.trim() ? input.targetSymbol.trim().toUpperCase() : null
    const targetSeriesId = targetSym
      ? targetSym.includes(":")
        ? targetSym
        : `PRICE:${targetSym}`
      : null

    const allIds = targetSeriesId ? [...referencedIds, targetSeriesId] : referencedIds
    const seriesMap = yield* loadRealtimeSeriesMap(allIds, 3000)

    let evaluated
    try {
      evaluated = evaluateFormulaDsl(expr, seriesMap)
    } catch (err) {
      return yield* Effect.fail(
        new ValidationError({
          message: err instanceof Error ? err.message : "Failed to evaluate formula",
          field: "expression"
        })
      )
    }

    let targetCorrelation: {
      readonly targetSeriesId: string
      readonly window: number
      readonly rolling: readonly { readonly ts: string; readonly value: number }[]
      readonly bestLag: ReturnType<typeof computeBestLagCorrelation>
    } | null = null

    if (targetSeriesId && seriesMap[targetSeriesId] && evaluated.points.length >= 10) {
      const w = Math.max(10, Math.min(252, Math.floor(input.corrWindow ?? 60)))
      targetCorrelation = {
        targetSeriesId,
        window: w,
        rolling: computeRollingCorrelation(evaluated.points, seriesMap[targetSeriesId]!, w),
        bestLag: computeBestLagCorrelation(evaluated.points, seriesMap[targetSeriesId]!, 20)
      }
    }

    return {
      ...evaluated,
      targetCorrelation
    }
  }).pipe(Effect.withSpan("watch.quant.formula"))
}

export function getWatchQuantRevisions(seriesId: string) {
  return Effect.gen(function* () {
    const sid = seriesId.trim()
    if (!sid) {
      return yield* Effect.fail(new ValidationError({ message: "seriesId is required" }))
    }

    const dbService = yield* DbService
    const [metaRows, historyRows] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, sid)),
          "getRevisionSeriesMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                ts: watchSeriesHistory.ts,
                vintageTs: watchSeriesHistory.vintageTs,
                value: watchSeriesHistory.value,
                source: watchSeriesHistory.source,
                releaseTs: watchSeriesHistory.releaseTs
              })
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, sid),
                  inArray(watchSeriesHistory.vintageTs, ["first", "realtime"])
                )
              )
              .orderBy(asc(watchSeriesHistory.ts)),
          "getRevisionSeriesHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const byTs = new Map<
      string,
      {
        first: number | null
        realtime: number | null
        releaseTs: string | null
        source: string
      }
    >()

    for (const row of historyRows) {
      const existing = byTs.get(row.ts) ?? {
        first: null,
        realtime: null,
        releaseTs: null,
        source: row.source
      }
      if (row.vintageTs === "first") {
        existing.first = row.value
        if (row.releaseTs) existing.releaseTs = row.releaseTs
      } else {
        existing.realtime = row.value
        if (!existing.releaseTs && row.releaseTs) existing.releaseTs = row.releaseTs
      }
      byTs.set(row.ts, existing)
    }

    const points: {
      readonly ts: string
      readonly first: number | null
      readonly realtime: number | null
      readonly revision: number | null
      readonly releaseTs: string | null
    }[] = []
    const diffs: number[] = []
    let firstOnlyCount = 0
    let realtimeOnlyCount = 0

    for (const [ts, entry] of Array.from(byTs.entries()).sort(([a], [b]) => a.localeCompare(b))) {
      let revision: number | null = null
      if (entry.first !== null && entry.realtime !== null) {
        revision = Math.round((entry.realtime - entry.first) * 1_000_000) / 1_000_000
        diffs.push(revision)
      } else if (entry.first !== null) {
        firstOnlyCount += 1
      } else if (entry.realtime !== null) {
        realtimeOnlyCount += 1
      }
      points.push({
        ts,
        first: entry.first,
        realtime: entry.realtime,
        revision,
        releaseTs: entry.releaseTs
      })
    }

    const n = diffs.length
    const meanBias = n > 0 ? Math.round((diffs.reduce((a, b) => a + b, 0) / n) * 10000) / 10000 : null
    const mae =
      n > 0 ? Math.round((diffs.reduce((a, b) => a + Math.abs(b), 0) / n) * 10000) / 10000 : null
    const rmse =
      n > 0
        ? Math.round(Math.sqrt(diffs.reduce((a, b) => a + b * b, 0) / n) * 10000) / 10000
        : null
    let maxAbsRaw = 0
    for (let i = 0; i < n; i += 1) {
      const absVal = Math.abs(diffs[i]!)
      if (absVal > maxAbsRaw) maxAbsRaw = absVal
    }
    const maxAbsRevision = n > 0 ? Math.round(maxAbsRaw * 10000) / 10000 : null
    const latestPaired = [...points].reverse().find((p) => p.revision !== null) ?? null

    return {
      seriesId: sid,
      meta: metaRows[0] ?? null,
      stats: {
        pairedCount: n,
        firstOnlyCount,
        realtimeOnlyCount,
        meanBias,
        mae,
        rmse,
        maxAbsRevision,
        latestRevision: latestPaired?.revision ?? null,
        latestPairedTs: latestPaired?.ts ?? null
      },
      points
    }
  }).pipe(Effect.withSpan("watch.quant.revisions"))
}

function loadWatchQuantWorkbenchUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, signalMetaRows, signalHistoryRaw] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(
                inArray(watchSnapshots.key, [
                  "quant:rolling_shapley",
                  "quant:event_studies",
                  "quant:walkforward_audit",
                  "quant:alfred_revisions",
                  "quant:pit_archive",
                  "quant:seasonality",
                  "quant:liquidity_cycle",
                  "quant:inst_retail_divergence",
                  "quant:diagnostics_2025"
                ])
              ),
          "loadQuantWorkbenchSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                seriesId: watchSeriesMeta.seriesId,
                name: watchSeriesMeta.name,
                freq: watchSeriesMeta.freq
              })
              .from(watchSeriesMeta)
              .where(like(watchSeriesMeta.seriesId, "SIGNAL:%"))
              .orderBy(asc(watchSeriesMeta.seriesId)),
          "loadQuantSignalMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT DISTINCT series_id
              FROM watch_series_history
              WHERE series_id LIKE 'SIGNAL:%'
              ORDER BY series_id ASC
            `),
          "loadQuantSignalHistoryIds"
        )
      ],
      { concurrency: "unbounded" }
    )

    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    const historySignalIds = extractSqlRows<{ readonly series_id: string }>(signalHistoryRaw).map(
      (r) => String(r.series_id)
    )
    const signalSeriesIds = Array.from(
      new Set([...signalMetaRows.map((m) => m.seriesId), ...historySignalIds])
    ).sort()

    return {
      rollingShapley: byKey["quant:rolling_shapley"]?.payloadJson ?? null,
      rollingShapleyAsOfUtc: byKey["quant:rolling_shapley"]?.asOfUtc ?? null,
      eventStudies: byKey["quant:event_studies"]?.payloadJson ?? null,
      eventStudiesAsOfUtc: byKey["quant:event_studies"]?.asOfUtc ?? null,
      walkforwardAudit: byKey["quant:walkforward_audit"]?.payloadJson ?? null,
      walkforwardAuditAsOfUtc: byKey["quant:walkforward_audit"]?.asOfUtc ?? null,
      alfredRevisions: byKey["quant:alfred_revisions"]?.payloadJson ?? null,
      alfredRevisionsAsOfUtc: byKey["quant:alfred_revisions"]?.asOfUtc ?? null,
      seasonality: byKey["quant:seasonality"]?.payloadJson ?? null,
      seasonalityAsOfUtc: byKey["quant:seasonality"]?.asOfUtc ?? null,
      liquidityCycle: byKey["quant:liquidity_cycle"]?.payloadJson ?? null,
      liquidityCycleAsOfUtc: byKey["quant:liquidity_cycle"]?.asOfUtc ?? null,
      instRetailDivergence: byKey["quant:inst_retail_divergence"]?.payloadJson ?? null,
      instRetailDivergenceAsOfUtc: byKey["quant:inst_retail_divergence"]?.asOfUtc ?? null,
      diagnostics2025: byKey["quant:diagnostics_2025"]?.payloadJson ?? null,
      diagnostics2025AsOfUtc: byKey["quant:diagnostics_2025"]?.asOfUtc ?? null,
      pitArchiveAvailable: Boolean(byKey["quant:pit_archive"]),
      pitArchiveAsOfUtc: byKey["quant:pit_archive"]?.asOfUtc ?? null,
      signalSeriesIds,
      signalSeriesMeta: signalMetaRows
    }
  })
}

type WatchQuantWorkbenchPayload = Effect.Effect.Success<
  ReturnType<typeof loadWatchQuantWorkbenchUncached>
>
const workbenchCache = createSingleFlightTtlCache<WatchQuantWorkbenchPayload>(
  WORKBENCH_CACHE_TTL_MS
)

export function clearWatchQuantCache(): void {
  correlationCache.clear()
  workbenchCache.clear()
}

export function getWatchQuantWorkbench() {
  return workbenchCache
    .getOrLoad(loadWatchQuantWorkbenchUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.quant.workbench")
    )
}

export function listWatchApiTokens(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchApiTokens)
          .where(eq(watchApiTokens.userId, userId))
          .orderBy(desc(watchApiTokens.createdAt)),
      "listWatchApiTokens"
    )
    return { tokens: rows.map(toTokenDto) }
  }).pipe(Effect.withSpan("watch.quant.listTokens"))
}

export function validateQuantApiScopes(
  rawScopes?: readonly string[]
): Effect.Effect<QuantApiScope[], ValidationError> {
  return Effect.suspend(() => {
    if (!Array.isArray(rawScopes) || rawScopes.length === 0) {
      return Effect.succeed(["quant:read"] as QuantApiScope[])
    }
    const cleaned = Array.from(new Set(rawScopes.map((s) => s.trim()).filter(Boolean)))
    if (cleaned.length === 0) {
      return Effect.succeed(["quant:read"] as QuantApiScope[])
    }
    for (const scope of cleaned) {
      if (!ALLOWED_QUANT_SCOPE_SET.has(scope)) {
        return Effect.fail(
          new ValidationError({
            message: `Unsupported scope '${scope}'. Allowed scopes: ${QUANT_API_ALLOWED_SCOPES.join(", ")}`,
            field: "scopes"
          })
        )
      }
    }
    return Effect.succeed(cleaned as QuantApiScope[])
  })
}

export function assertQuantApiScope(
  auth: QuantApiAuthContext,
  requiredScope: QuantApiScope
): Effect.Effect<void, ForbiddenError> {
  if (auth.scopes.includes(requiredScope)) {
    return Effect.void
  }
  return Effect.fail(
    new ForbiddenError({
      message: `API token missing required scope '${requiredScope}'`
    })
  )
}

export function createWatchApiToken(
  userId: string,
  input: { readonly name: string; readonly scopes?: readonly string[] }
) {
  return Effect.gen(function* () {
    const name = input.name.trim()
    if (!name || name.length > 80) {
      return yield* Effect.fail(
        new ValidationError({ message: "Token name must be 1 to 80 characters", field: "name" })
      )
    }

    const scopes = yield* validateQuantApiScopes(input.scopes)

    const dbService = yield* DbService
    const activeTokens = yield* dbService.query(
      (db) =>
        db
          .select({ id: watchApiTokens.id })
          .from(watchApiTokens)
          .where(and(eq(watchApiTokens.userId, userId), isNull(watchApiTokens.revokedAt))),
      "countActiveWatchApiTokens"
    )
    if (activeTokens.length >= MAX_ACTIVE_API_TOKENS_PER_USER) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Maximum ${MAX_ACTIVE_API_TOKENS_PER_USER} active API tokens allowed per user`,
          field: "tokens"
        })
      )
    }

    const rawToken = `phark_q_${randomBytes(24).toString("hex")}`
    const prefix = rawToken.slice(0, 14)
    const tokenHash = hashApiToken(rawToken)
    const id = randomUUID()
    const now = new Date()

    const [inserted] = yield* dbService.query(
      (db) =>
        db
          .insert(watchApiTokens)
          .values({
            id,
            userId,
            name,
            tokenHash,
            prefix,
            scopes,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: now
          })
          .returning(),
      "createWatchApiToken"
    )

    return {
      token: rawToken,
      item: toTokenDto(inserted!)
    }
  }).pipe(Effect.withSpan("watch.quant.createToken"))
}

export function revokeWatchApiToken(userId: string, tokenId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const now = new Date()
    const updated = yield* dbService.query(
      (db) =>
        db
          .update(watchApiTokens)
          .set({ revokedAt: now })
          .where(and(eq(watchApiTokens.id, tokenId), eq(watchApiTokens.userId, userId)))
          .returning({ id: watchApiTokens.id }),
      "revokeWatchApiToken"
    )
    if (updated.length === 0) {
      return yield* Effect.fail(new NotFoundError({ resource: "WatchApiToken", id: tokenId }))
    }
    return { ok: true as const }
  }).pipe(Effect.withSpan("watch.quant.revokeToken"))
}

export interface QuantApiAuthContext {
  readonly authType: "token" | "session"
  readonly userId: string
  readonly scopes: readonly string[]
  readonly tokenId?: string
}

export function resolveQuantApiAuth(headers: Headers) {
  return Effect.gen(function* () {
    const authHeader = headers.get("authorization")?.trim() ?? ""
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const rawToken = authHeader.slice(7).trim()
      if (!rawToken.startsWith("phark_q_") || rawToken.length < 24) {
        return yield* Effect.fail(new UnauthorizedError({ message: "Invalid Quant API token format" }))
      }
      const tokenHash = hashApiToken(rawToken)
      const dbService = yield* DbService
      const [row] = yield* dbService.query(
        (db) =>
          db
            .select()
            .from(watchApiTokens)
            .where(and(eq(watchApiTokens.tokenHash, tokenHash), isNull(watchApiTokens.revokedAt))),
        "verifyWatchApiToken"
      )
      if (!row) {
        return yield* Effect.fail(new UnauthorizedError({ message: "Invalid or revoked Quant API token" }))
      }
      yield* dbService
        .query(
          (db) =>
            db
              .update(watchApiTokens)
              .set({ lastUsedAt: new Date() })
              .where(eq(watchApiTokens.id, row.id)),
          "touchWatchApiToken"
        )
        .pipe(Effect.ignore)

      return {
        authType: "token",
        userId: row.userId,
        scopes: Array.isArray(row.scopes) ? row.scopes : ["quant:read"],
        tokenId: row.id
      } satisfies QuantApiAuthContext
    }

    const ctx = yield* resolveAuthContext(headers)
    return {
      authType: "session",
      userId: ctx.user.id,
      scopes: [...QUANT_API_ALLOWED_SCOPES]
    } satisfies QuantApiAuthContext
  }).pipe(Effect.withSpan("quant.resolveApiAuth"))
}

export function parseQuantV1Ids(raw: string | undefined): string[] {
  return parseSeriesIds(raw)
}

export function getQuantV1Series(input: {
  readonly ids: readonly string[]
  readonly from: string | null
  readonly to: string | null
  readonly vintage: "realtime" | "first"
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const conditions = [
      inArray(watchSeriesHistory.seriesId, [...input.ids]),
      eq(watchSeriesHistory.vintageTs, input.vintage)
    ]
    if (input.from) conditions.push(gte(watchSeriesHistory.ts, input.from))
    if (input.to) conditions.push(lte(watchSeriesHistory.ts, `${input.to}T23:59:59Z`))

    const [metaRows, historyRowsRaw] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .where(inArray(watchSeriesMeta.seriesId, [...input.ids])),
          "quantV1SeriesMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                seriesId: watchSeriesHistory.seriesId,
                ts: watchSeriesHistory.ts,
                vintageTs: watchSeriesHistory.vintageTs,
                value: watchSeriesHistory.value,
                source: watchSeriesHistory.source,
                releaseTs: watchSeriesHistory.releaseTs
              })
              .from(watchSeriesHistory)
              .where(and(...conditions))
              .orderBy(asc(watchSeriesHistory.seriesId), asc(watchSeriesHistory.ts))
              .limit(MAX_EXPORT_ROWS + 1),
          "quantV1SeriesHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const truncated = historyRowsRaw.length > MAX_EXPORT_ROWS
    const historyRows = truncated ? historyRowsRaw.slice(0, MAX_EXPORT_ROWS) : historyRowsRaw

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const grouped = new Map<
      string,
      { readonly ts: string; readonly value: number; readonly releaseTs: string | null; readonly source: string }[]
    >()
    for (const id of input.ids) grouped.set(id, [])

    for (const row of historyRows) {
      grouped.get(row.seriesId)?.push({
        ts: row.ts,
        value: row.value,
        releaseTs: row.releaseTs ?? null,
        source: row.source
      })
    }

    const series: Record<
      string,
      {
        readonly meta: typeof watchSeriesMeta.$inferSelect | null
        readonly count: number
        readonly points: readonly {
          readonly ts: string
          readonly value: number
          readonly releaseTs: string | null
          readonly source: string
        }[]
      }
    > = {}

    for (const id of input.ids) {
      const pts = grouped.get(id) ?? []
      series[id] = {
        meta: metaById.get(id) ?? null,
        count: pts.length,
        points: pts
      }
    }

    return {
      vintage: input.vintage,
      from: input.from,
      to: input.to,
      totalRows: historyRows.length,
      truncated,
      maxRows: MAX_EXPORT_ROWS,
      series
    }
  }).pipe(Effect.withSpan("quant.v1.series"))
}

function defaultPublicationLagDays(freq: string | null | undefined): number {
  const f = (freq ?? "").trim().toUpperCase()
  if (f === "Q" || f === "QUARTERLY") return 60
  if (f === "M" || f === "MONTHLY") return 35
  if (f === "W" || f === "WEEKLY") return 7
  return 0
}

function addDaysIso(dateIso: string, days: number): string {
  const ms = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return dateIso.slice(0, 10)
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10)
}

export function getQuantV1Pit(input: {
  readonly asOf: string
  readonly ids: readonly string[]
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const [metaRows, historyRowsRaw] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .where(inArray(watchSeriesMeta.seriesId, [...input.ids])),
          "quantV1PitMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select({
                seriesId: watchSeriesHistory.seriesId,
                ts: watchSeriesHistory.ts,
                vintageTs: watchSeriesHistory.vintageTs,
                value: watchSeriesHistory.value,
                source: watchSeriesHistory.source,
                releaseTs: watchSeriesHistory.releaseTs
              })
              .from(watchSeriesHistory)
              .where(
                and(
                  inArray(watchSeriesHistory.seriesId, [...input.ids]),
                  inArray(watchSeriesHistory.vintageTs, ["first", "realtime"]),
                  lte(watchSeriesHistory.ts, `${input.asOf}T23:59:59Z`)
                )
              )
              .orderBy(asc(watchSeriesHistory.seriesId), asc(watchSeriesHistory.ts))
              .limit(MAX_EXPORT_ROWS + 1),
          "quantV1PitHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const truncated = historyRowsRaw.length > MAX_EXPORT_ROWS
    const historyRows = truncated ? historyRowsRaw.slice(0, MAX_EXPORT_ROWS) : historyRowsRaw

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const perSeriesByTs = new Map<
      string,
      Map<
        string,
        {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        }
      >
    >()
    for (const id of input.ids) perSeriesByTs.set(id, new Map())

    for (const row of historyRows) {
      const obsDate = row.ts.slice(0, 10)
      if (obsDate > input.asOf) continue

      const meta = metaById.get(row.seriesId)
      const lagDays = defaultPublicationLagDays(meta?.freq)
      const effectiveRelease = row.releaseTs
        ? row.releaseTs.slice(0, 10)
        : addDaysIso(obsDate, lagDays)
      if (effectiveRelease > input.asOf) continue

      const map = perSeriesByTs.get(row.seriesId)!
      const existing = map.get(row.ts)
      if (!existing || (existing.vintage !== "first" && row.vintageTs === "first")) {
        map.set(row.ts, {
          ts: row.ts,
          value: row.value,
          vintage: row.vintageTs,
          releaseTs: row.releaseTs ?? null,
          source: row.source
        })
      }
    }

    const series: Record<
      string,
      {
        readonly meta: typeof watchSeriesMeta.$inferSelect | null
        readonly publicationLagDays: number
        readonly count: number
        readonly latest: {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        } | null
        readonly points: readonly {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        }[]
      }
    > = {}

    for (const id of input.ids) {
      const meta = metaById.get(id) ?? null
      const pts = Array.from(perSeriesByTs.get(id)?.values() ?? []).sort((a, b) =>
        a.ts.localeCompare(b.ts)
      )
      series[id] = {
        meta,
        publicationLagDays: defaultPublicationLagDays(meta?.freq),
        count: pts.length,
        latest: pts.length > 0 ? pts[pts.length - 1]! : null,
        points: pts
      }
    }

    return {
      asOf: input.asOf,
      truncated,
      maxRows: MAX_EXPORT_ROWS,
      series
    }
  }).pipe(Effect.withSpan("quant.v1.pit"))
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return ""
  const s = String(val)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`
  }
  return s
}

export function getQuantV1Export(input: {
  readonly ids: readonly string[]
  readonly format: "csv" | "jsonl" | "parquet"
  readonly from: string | null
  readonly to: string | null
  readonly vintage: "realtime" | "first"
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const conditions = [
      inArray(watchSeriesHistory.seriesId, [...input.ids]),
      eq(watchSeriesHistory.vintageTs, input.vintage)
    ]
    if (input.from) conditions.push(gte(watchSeriesHistory.ts, input.from))
    if (input.to) conditions.push(lte(watchSeriesHistory.ts, `${input.to}T23:59:59Z`))

    const rowsRaw = yield* dbService.query(
      (db) =>
        db
          .select({
            seriesId: watchSeriesHistory.seriesId,
            ts: watchSeriesHistory.ts,
            vintageTs: watchSeriesHistory.vintageTs,
            value: watchSeriesHistory.value,
            source: watchSeriesHistory.source,
            releaseTs: watchSeriesHistory.releaseTs
          })
          .from(watchSeriesHistory)
          .where(and(...conditions))
          .orderBy(asc(watchSeriesHistory.seriesId), asc(watchSeriesHistory.ts))
          .limit(MAX_EXPORT_ROWS + 1),
      "quantV1ExportHistory"
    )

    if (rowsRaw.length > MAX_EXPORT_ROWS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Export exceeds maximum limit of ${MAX_EXPORT_ROWS} rows; narrow date range or series count`
        })
      )
    }

    const rows = rowsRaw

    if (input.format === "csv") {
      const header = "series_id,ts,vintage_ts,value,source,release_ts"
      const lines = rows.map((r) =>
        [
          escapeCsvCell(r.seriesId),
          escapeCsvCell(r.ts),
          escapeCsvCell(r.vintageTs),
          escapeCsvCell(r.value),
          escapeCsvCell(r.source),
          escapeCsvCell(r.releaseTs ?? "")
        ].join(",")
      )
      return {
        contentType: "text/csv; charset=utf-8",
        filename: "phark-quant-export.csv",
        body: [header, ...lines].join("\r\n")
      }
    }

    if (input.format === "jsonl") {
      const lines = rows.map((r) =>
        JSON.stringify({
          series_id: r.seriesId,
          ts: r.ts,
          vintage_ts: r.vintageTs,
          value: r.value,
          source: r.source,
          release_ts: r.releaseTs ?? null
        })
      )
      return {
        contentType: "application/x-ndjson; charset=utf-8",
        filename: "phark-quant-export.jsonl",
        body: lines.join("\n")
      }
    }

    const parquetRows: ParquetSeriesRow[] = rows.map((r) => ({
      seriesId: r.seriesId,
      ts: r.ts,
      vintageTs: r.vintageTs,
      value: r.value,
      source: r.source,
      releaseTs: r.releaseTs ?? null
    }))
    return {
      contentType: "application/vnd.apache.parquet",
      filename: "phark-quant-export.parquet",
      body: writeSeriesParquet(parquetRows)
    }
  }).pipe(Effect.withSpan("quant.v1.export"))
}

import { Effect } from "effect"
import { eq, inArray } from "drizzle-orm"
import { DbService, watchSnapshots } from "@phark/db"
import {
  buildNetLiquiditySeries,
  buildSpreadSeries,
  classifyGoldSafeHavenParadox,
  computeCrossAssetQuant,
  computeLeadLagCrossCorrelation,
  computeRegimeAnalogues,
  QUANT_CORE_ASSETS,
  REGIME_ANALOGUE_VECTOR_DIM,
  ValidationError,
  type CrossAssetQuantResult,
  type GoldSafeHavenParadoxResult,
  type LeadLagCrossCorrelationResult,
  type PitArchivePoint,
  type RegimeAnalogueMetric,
  type SeriesPoint
} from "@phark/shared"
import { createSingleFlightTtlCache } from "./watchSql"
import {
  backfillAnalogueForwardReturns,
  normalizeAnalogueFwdRecord
} from "./watchQuantAnalogueHelpers"
import { loadRealtimeSeriesMap } from "./watchQuantWorkbench"

const CORRELATION_CACHE_TTL_MS = 60_000

const CORRELATION_SERIES_IDS: readonly string[] = [
  ...QUANT_CORE_ASSETS.map((s) => `PRICE:${s}`),
  "PRICE:TLT",
  "PRICE:XLE",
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
  "FRED:DCOILWTICO",
  "FRED:DBAA",
  "FRED:DAAA",
  "OFR:FSI_TOTAL",
  "OFR:REPO_DVP_RATE",
  "CBOE:VVIX",
  "CBOE:COR1M",
  "YAHOO:MOVE",
  "ECB:BTP_10Y",
  "ECB:BUND_10Y",
  "DERIBIT:BTC_DVOL",
  "DERIBIT:BTC_RR25_30D",
  "STABLE:FIAT_USD_B",
  "COMEX:GC_REG_PCT",
  "EIA:CRUDE_COMMERCIAL"
]

export interface EnrichedCrossAssetQuantResult extends CrossAssetQuantResult {
  readonly bsadf: unknown
  readonly fxHedgeRebalancing: unknown
  readonly sovereignGbond: unknown
  readonly institutionalStress: unknown
  readonly diagnostics2025AsOfUtc: string | null
}

const correlationCache = createSingleFlightTtlCache<EnrichedCrossAssetQuantResult>(
  CORRELATION_CACHE_TTL_MS,
  "watch_quant_correlation"
)

export function clearWatchQuantCorrelationCache(): void {
  correlationCache.clear()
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
      sovereignGbond: null,
      institutionalStress: null,
      diagnostics2025AsOfUtc: null
    }
  }

  const bsadfRaw = diagnosticsPayload.bsadf ?? diagnosticsPayload.bsadf_series ?? null
  const fxHedgeRaw =
    diagnosticsPayload.fxHedgeRebalancing ?? diagnosticsPayload.fx_hedge_rebalancing ?? null
  const sovereignGbondRaw =
    diagnosticsPayload.sovereignGbond ?? diagnosticsPayload.sovereign_gbond ?? null
  const institutionalStressRaw =
    diagnosticsPayload.institutionalStress ?? diagnosticsPayload.institutional_stress ?? null
  const diagParadox =
    asJsonRecord(diagnosticsPayload.goldEquityParadox) ??
    asJsonRecord(diagnosticsPayload.gold_equity_paradox) ??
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
    toFiniteNum(diagParadox?.corr60dXauEs1) ??
    toFiniteNum(diagParadox?.corr_60d_xau_es1) ??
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
    sovereignGbond: sovereignGbondRaw,
    institutionalStress: institutionalStressRaw,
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
  net_liquidity: ["NET_LIQ"],
  ofr_fsi: ["OFR:FSI_TOTAL"],
  repo_dvp: ["OFR:REPO_DVP_RATE"],
  vvix: ["CBOE:VVIX"],
  cor1m: ["CBOE:COR1M"],
  move: ["YAHOO:MOVE"],
  dbaa: ["FRED:DBAA"],
  daaa: ["FRED:DAAA"],
  baa_aaa: ["BAA_AAA"],
  btp_10y: ["ECB:BTP_10Y"],
  bund_10y: ["ECB:BUND_10Y"],
  btc_dvol: ["DERIBIT:BTC_DVOL"],
  btc_rr25_30d: ["DERIBIT:BTC_RR25_30D"],
  stable_fiat: ["STABLE:FIAT_USD_B"],
  comex_gc_reg_pct: ["COMEX:GC_REG_PCT"],
  eia_crude_commercial: ["EIA:CRUDE_COMMERCIAL"],
  tlt: ["PRICE:TLT"],
  xle: ["PRICE:XLE"]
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
    const needBaaAaa = candA.includes("BAA_AAA") || candB.includes("BAA_AAA")
    const idsToLoad = new Set<string>()
    for (const id of [...candA, ...candB]) {
      if (id !== "NET_LIQ" && id !== "BAA_AAA") idsToLoad.add(id)
    }
    if (needNetLiq) {
      idsToLoad.add("FRED:WALCL")
      idsToLoad.add("FISCAL:TGA_DAILY")
      idsToLoad.add("FRED:RRPONTSYD")
    }
    if (needBaaAaa) {
      idsToLoad.add("FRED:DBAA")
      idsToLoad.add("FRED:DAAA")
      idsToLoad.add("FRED:BAA10Y")
    }

    const seriesMap = yield* loadRealtimeSeriesMap(Array.from(idsToLoad), 3000)
    const netLiqPoints = needNetLiq ? buildNetLiquiditySeries(seriesMap) : []
    const baaAaaSpread = needBaaAaa
      ? buildSpreadSeries(seriesMap["FRED:DBAA"] ?? [], seriesMap["FRED:DAAA"] ?? [])
      : []
    const baaAaaPoints =
      baaAaaSpread.length > 0 ? baaAaaSpread : (seriesMap["FRED:BAA10Y"] ?? [])

    const pickSeries = (cands: readonly string[], fallback: string) => {
      for (const id of cands) {
        if (id === "NET_LIQ") {
          if (netLiqPoints.length > 0) return { id: "NET_LIQ", points: netLiqPoints }
          continue
        }
        if (id === "BAA_AAA") {
          if (baaAaaPoints.length > 0) return { id: "BAA_AAA", points: baaAaaPoints }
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

function extractPillarScore(entry: unknown): number | null {
  if (typeof entry === "number" && Number.isFinite(entry)) return entry
  const rec = asJsonRecord(entry)
  if (!rec) return null
  return toFiniteNum(rec.z) ?? toFiniteNum(rec.value) ?? toFiniteNum(rec.score)
}

function extractPillarVectorFromNode(pillars: unknown): number[] | null {
  const order = ["A", "B", "C", "D", "E", "F"]
  if (Array.isArray(pillars) && pillars.length > 0) {
    const byId = new Map<string, number>()
    for (const p of pillars) {
      const rec = asJsonRecord(p)
      if (!rec) continue
      const rawId = String(rec.id ?? rec.block ?? rec.pillar ?? "").trim().toUpperCase()
      const id = rawId.startsWith("PILLAR_") ? rawId.slice(7) : rawId
      const score = extractPillarScore(rec)
      if (id && score !== null) byId.set(id, score)
    }
    if (byId.size > 0) return order.map((id) => byId.get(id) ?? 0)
  }
  const rec = asJsonRecord(pillars)
  if (rec) {
    let found = false
    const vec = order.map((id) => {
      const entry = rec[id] ?? rec[id.toLowerCase()]
      const score = extractPillarScore(entry)
      if (score !== null) {
        found = true
        return score
      }
      return 0
    })
    if (found) return vec
  }
  return null
}

export function extractCurrentPillarVector(regimePayload: Record<string, unknown> | null): number[] {
  if (!regimePayload) return [0, 0, 0, 0, 0, 0]
  const nestedRegime = asJsonRecord(regimePayload.regime)
  return (
    extractPillarVectorFromNode(regimePayload.pillars) ??
    extractPillarVectorFromNode(nestedRegime?.pillars) ??
    [0, 0, 0, 0, 0, 0]
  )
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
      fwd5: normalizeAnalogueFwdRecord(rec.fwd5 ?? rec.fwd_5),
      fwd20: normalizeAnalogueFwdRecord(rec.fwd20 ?? rec.fwd_20),
      fwd60: normalizeAnalogueFwdRecord(rec.fwd60 ?? rec.fwd_60)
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

    const analogueOpts = {
      topK: input.topK ?? 10,
      minGapDays: input.minGapDays ?? 60,
      metric: metricRaw,
      assets
    }
    let result = computeRegimeAnalogues(archive, targetVector, analogueOpts)
    const enrichedArchive = yield* backfillAnalogueForwardReturns(
      archive,
      result.analogues,
      assets
    )
    if (enrichedArchive) {
      result = computeRegimeAnalogues(enrichedArchive, targetVector, analogueOpts)
    }

    return {
      archiveAvailable: archive.length > 0,
      archiveAsOfUtc: byKey["quant:pit_archive"]?.asOfUtc ?? null,
      ...result
    }
  }).pipe(Effect.withSpan("watch.quant.analogues"))
}

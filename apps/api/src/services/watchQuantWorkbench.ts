import { Effect } from "effect"
import { and, asc, eq, inArray, like, sql } from "drizzle-orm"
import {
  DbService,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import {
  buildFactorReturnMaps,
  computeBestLagCorrelation,
  computeMultivariateRidgeMacroBetas,
  computePortfolioStress,
  computeRollingCorrelation,
  evaluateFormulaDsl,
  extractFormulaSeriesIds,
  normalizeCrmSymbolWithSign,
  QUANT_CORE_ASSETS,
  toReturnMap,
  ValidationError,
  type PortfolioPositionInput,
  type SeriesMap,
  type SeriesPoint
} from "@phark/shared"
import { createSingleFlightTtlCache, extractSqlRows } from "./watchSql"

const WORKBENCH_CACHE_TTL_MS = 60_000
const MAX_FORMULA_SERIES = 15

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
      const corrOpts = {
        stationary: true,
        seriesIdA:
          evaluated.referencedSeries.length === 1 && expr === evaluated.referencedSeries[0]
            ? expr
            : undefined,
        seriesIdB: targetSeriesId
      }
      targetCorrelation = {
        targetSeriesId,
        window: w,
        rolling: computeRollingCorrelation(evaluated.points, seriesMap[targetSeriesId]!, w, corrOpts),
        bestLag: computeBestLagCorrelation(evaluated.points, seriesMap[targetSeriesId]!, 20, corrOpts)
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

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

export function normalizeEventIntelligencePayload(raw: unknown): Record<string, unknown> | null {
  const rec = asRecord(raw)
  if (!rec) return null
  const currentMacroRegime = rec.currentMacroRegime ?? rec.current_macro_regime ?? null
  const upcomingNowcasts = rec.upcomingNowcasts ?? rec.upcoming_nowcasts ?? null
  const impliedEventMoves = rec.impliedEventMoves ?? rec.implied_event_moves ?? null
  const conditionalMatrix = rec.conditionalMatrix ?? rec.conditional_matrix ?? null
  const latestSpots = rec.latestSpots ?? rec.latest_spots ?? null
  const asOf = rec.asOf ?? rec.as_of ?? null
  return {
    ...rec,
    asOf,
    currentMacroRegime,
    upcomingNowcasts,
    impliedEventMoves,
    conditionalMatrix,
    latestSpots
  }
}

function buildAssetPctReturnMaps(
  seriesMap: SeriesMap,
  assets: readonly string[]
): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>()
  for (const sym of assets) {
    const pts = seriesMap[`PRICE:${sym}`] ?? seriesMap[sym] ?? []
    out.set(sym, toReturnMap(pts, "pct", { weekdaysOnly: true }))
  }
  return out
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
                  "quant:event_intelligence",
                  "quant:global_event_studies",
                  "quant:news_catalyst_impact",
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
                AND vintage_ts = 'realtime'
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
      eventIntelligence: normalizeEventIntelligencePayload(byKey["quant:event_intelligence"]?.payloadJson ?? null),
      eventIntelligenceAsOfUtc: byKey["quant:event_intelligence"]?.asOfUtc ?? null,
      globalEventStudies: byKey["quant:global_event_studies"]?.payloadJson ?? null,
      globalEventStudiesAsOfUtc: byKey["quant:global_event_studies"]?.asOfUtc ?? null,
      newsCatalystImpact: byKey["quant:news_catalyst_impact"]?.payloadJson ?? null,
      newsCatalystImpactAsOfUtc: byKey["quant:news_catalyst_impact"]?.asOfUtc ?? null,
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
  WORKBENCH_CACHE_TTL_MS,
  "watch_quant_workbench"
)

export function clearWatchQuantWorkbenchCache(): void {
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

export function getWatchQuantEvents() {
  return getWatchQuantWorkbench().pipe(
    Effect.map((wb) => ({
      eventStudies: wb.eventStudies,
      eventStudiesAsOfUtc: wb.eventStudiesAsOfUtc,
      eventIntelligence: wb.eventIntelligence,
      eventIntelligenceAsOfUtc: wb.eventIntelligenceAsOfUtc,
      globalEventStudies: wb.globalEventStudies,
      globalEventStudiesAsOfUtc: wb.globalEventStudiesAsOfUtc,
      newsCatalystImpact: wb.newsCatalystImpact,
      newsCatalystImpactAsOfUtc: wb.newsCatalystImpactAsOfUtc
    })),
    Effect.withSpan("watch.quant.events")
  )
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

    const aggregatedWeights = new Map<string, number>()
    for (const pos of input.positions) {
      const rawSym = String(pos.symbol ?? "").trim().toUpperCase()
      const w = Number(pos.weight)
      if (!rawSym || !/^[A-Z0-9._!/-]{1,24}$/.test(rawSym) || !Number.isFinite(w)) {
        return yield* Effect.fail(
          new ValidationError({ message: `Invalid position entry: ${String(pos.symbol)}`, field: "positions" })
        )
      }
      if (Math.abs(w) > 1e-9) {
        const mapped = normalizeCrmSymbolWithSign(rawSym)
        aggregatedWeights.set(mapped.asset, (aggregatedWeights.get(mapped.asset) ?? 0) + w * mapped.sign)
      }
    }
    const cleaned: PortfolioPositionInput[] = []
    for (const [symbol, weight] of aggregatedWeights.entries()) {
      if (Math.abs(weight) > 1e-9) {
        cleaned.push({ symbol, weight })
      }
    }
    if (cleaned.length === 0) {
      return yield* Effect.fail(
        new ValidationError({ message: "At least one non-zero weight position is required", field: "positions" })
      )
    }

    const neededIds = Array.from(
      new Set([
        ...QUANT_CORE_ASSETS.map((sym) => `PRICE:${sym}`),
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
        "FRED:DTWEXBGS",
        "FRED:DBAA",
        "FRED:DAAA",
        "OFR:FSI_TOTAL",
        "CBOE:VVIX",
        "CBOE:COR1M",
        "YAHOO:MOVE",
        "DERIBIT:BTC_DVOL"
      ])
    )
    const seriesMap = yield* loadRealtimeSeriesMap(neededIds, 3000)
    const assetReturnMaps = buildAssetPctReturnMaps(seriesMap, QUANT_CORE_ASSETS)
    const factorReturnMaps = buildFactorReturnMaps(seriesMap)
    const multivariateMacroBetas = computeMultivariateRidgeMacroBetas(
      QUANT_CORE_ASSETS,
      assetReturnMaps,
      factorReturnMaps,
      { windowDays: 60, lambda: 1e-6 }
    )
    const stressResult = computePortfolioStress(cleaned, seriesMap, multivariateMacroBetas)
    return {
      ...stressResult,
      multivariateMacroBetas
    }
  }).pipe(Effect.withSpan("watch.quant.portfolioStress"))
}

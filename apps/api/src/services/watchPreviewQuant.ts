import { Effect } from "effect"
import { and, asc, eq, inArray, like, lte, sql } from "drizzle-orm"
import { DbService, watchSeriesHistory, watchSeriesMeta } from "@phark/db"
import { normalizeCrmSymbolWithSign, ValidationError } from "@phark/shared"
import { extractSqlRows } from "./watchSql"
import { normalizeEventIntelligencePayload } from "./watchQuantWorkbench"
import { computePreviewCutoffDate, loadPreviewSnapshotsByKeys } from "./watchPreview"

function asRecord(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

export function getPreviewDecisionSheet() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys([
      "quant:daily_action_sheet",
      "assets:impact",
      "regime"
    ])
    const sheetPayload = asRecord(byKey["quant:daily_action_sheet"]?.payloadJson ?? null)
    const impactPayload = asRecord(byKey["assets:impact"]?.payloadJson ?? null)
    const rawItems = Array.isArray(sheetPayload?.items)
      ? sheetPayload.items
      : Array.isArray(sheetPayload?.ranked)
        ? sheetPayload.ranked
        : Array.isArray(sheetPayload?.assets)
          ? sheetPayload.assets
          : Array.isArray(impactPayload?.assets)
            ? impactPayload.assets
            : []

    const flatConflict = {
      openDirection: "FLAT",
      conflictStatus: "FLAT",
      openNotionalUsd: 0,
      openRiskUsd: 0,
      openTradeCount: 0,
      openTradeIds: []
    }

    const items = rawItems
      .map((item) => {
        const rec = asRecord(item)
        if (!rec) return null
        const sym = normalizeCrmSymbolWithSign(String(rec.symbol ?? rec.asset ?? "")).asset
        if (!sym) return null
        return {
          ...rec,
          symbol: sym,
          crmConflict: flatConflict
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)

    return {
      available: Boolean(sheetPayload),
      asOfUtc: frozenAsOf,
      decisionSheet: sheetPayload ? { ...sheetPayload, items } : null,
      items,
      openBookSummary: {
        totalOpenTrades: 0,
        openAssetCount: 0,
        alignedCount: 0,
        conflictCount: 0,
        vetoConflictCount: 0,
        byAsset: {}
      }
    }
  }).pipe(Effect.withSpan("watch.preview.decisionSheet"))
}

export function getPreviewGexCta() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys(["quant:gex_cta_execution"])
    const payload = asRecord(byKey["quant:gex_cta_execution"]?.payloadJson ?? null)
    return {
      available: Boolean(payload),
      asOfUtc: frozenAsOf,
      gexCta: payload,
      gex: payload?.gex ?? payload?.dealerGex ?? payload?.dealer_gex ?? null,
      cta: payload?.cta ?? payload?.ctaExecution ?? payload?.cta_execution ?? null,
      executionLadder: payload?.executionLadder ?? payload?.execution_ladder ?? null,
      rvMatrix: payload?.rvMatrix ?? payload?.rv_matrix ?? null,
      deribitSummary: payload?.deribitSummary ?? payload?.deribit_summary ?? null
    }
  }).pipe(Effect.withSpan("watch.preview.gexCta"))
}

export function getPreviewFairValue() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys(["quant:macro_fair_value"])
    const payload = asRecord(byKey["quant:macro_fair_value"]?.payloadJson ?? null)
    return {
      available: Boolean(payload),
      asOfUtc: frozenAsOf,
      fairValue: payload,
      models: payload?.models ?? payload?.anchors ?? null,
      irp10y: payload?.irp10y ?? payload?.irp_10y ?? null,
      tipsLiq10yBp: payload?.tipsLiq10yBp ?? payload?.tips_liq_10y_bp ?? null
    }
  }).pipe(Effect.withSpan("watch.preview.fairValue"))
}

export function getPreviewMacroExpansion() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys(["macro:deep_bundles"])
    const payload = asRecord(byKey["macro:deep_bundles"]?.payloadJson ?? null)
    const i101PaidMacro =
      asRecord(payload?.i101_paid_macro) ?? asRecord(payload?.i101PaidMacro) ?? null
    const i101FreeCbGlobal =
      asRecord(payload?.i101_free_cb_global) ?? asRecord(payload?.i101FreeCbGlobal) ?? null
    return {
      available: Boolean(i101PaidMacro || i101FreeCbGlobal),
      asOfUtc: frozenAsOf,
      i101PaidMacro,
      i101FreeCbGlobal
    }
  }).pipe(Effect.withSpan("watch.preview.macroExpansion"))
}

export function getPreviewQuantWorkbench() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const cutoffDate = computePreviewCutoffDate()
    const [snapBundle, signalMetaRows, signalHistoryRaw] = yield* Effect.all(
      [
        loadPreviewSnapshotsByKeys([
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
        ]),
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
          "previewQuantSignalMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT DISTINCT series_id
              FROM watch_series_history
              WHERE series_id LIKE 'SIGNAL:%'
                AND vintage_ts = 'realtime'
                AND ts <= ${cutoffDate}
              ORDER BY series_id ASC
            `),
          "previewQuantSignalHistoryIds"
        )
      ],
      { concurrency: "unbounded" }
    )

    const { byKey, frozenAsOf } = snapBundle
    const historySignalIds = extractSqlRows<{ readonly series_id: string }>(signalHistoryRaw).map(
      (r) => String(r.series_id)
    )
    const signalSeriesIds = Array.from(
      new Set([...signalMetaRows.map((m) => m.seriesId), ...historySignalIds])
    ).sort()

    return {
      rollingShapley: byKey["quant:rolling_shapley"]?.payloadJson ?? null,
      rollingShapleyAsOfUtc: frozenAsOf,
      eventStudies: byKey["quant:event_studies"]?.payloadJson ?? null,
      eventStudiesAsOfUtc: frozenAsOf,
      eventIntelligence: normalizeEventIntelligencePayload(
        byKey["quant:event_intelligence"]?.payloadJson ?? null
      ),
      eventIntelligenceAsOfUtc: frozenAsOf,
      globalEventStudies: byKey["quant:global_event_studies"]?.payloadJson ?? null,
      globalEventStudiesAsOfUtc: frozenAsOf,
      newsCatalystImpact: byKey["quant:news_catalyst_impact"]?.payloadJson ?? null,
      newsCatalystImpactAsOfUtc: frozenAsOf,
      walkforwardAudit: byKey["quant:walkforward_audit"]?.payloadJson ?? null,
      walkforwardAuditAsOfUtc: frozenAsOf,
      alfredRevisions: byKey["quant:alfred_revisions"]?.payloadJson ?? null,
      alfredRevisionsAsOfUtc: frozenAsOf,
      seasonality: byKey["quant:seasonality"]?.payloadJson ?? null,
      seasonalityAsOfUtc: frozenAsOf,
      liquidityCycle: byKey["quant:liquidity_cycle"]?.payloadJson ?? null,
      liquidityCycleAsOfUtc: frozenAsOf,
      instRetailDivergence: byKey["quant:inst_retail_divergence"]?.payloadJson ?? null,
      instRetailDivergenceAsOfUtc: frozenAsOf,
      diagnostics2025: byKey["quant:diagnostics_2025"]?.payloadJson ?? null,
      diagnostics2025AsOfUtc: frozenAsOf,
      pitArchiveAvailable: Boolean(byKey["quant:pit_archive"]),
      pitArchiveAsOfUtc: frozenAsOf,
      signalSeriesIds,
      signalSeriesMeta: signalMetaRows
    }
  }).pipe(Effect.withSpan("watch.preview.quantWorkbench"))
}

export function getPreviewQuantEvents() {
  return getPreviewQuantWorkbench().pipe(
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
    Effect.withSpan("watch.preview.quantEvents")
  )
}

export function getPreviewQuantRevisions(seriesId: string) {
  return Effect.gen(function* () {
    const sid = seriesId.trim()
    if (!sid) {
      return yield* Effect.fail(new ValidationError({ message: "seriesId is required" }))
    }
    const dbService = yield* DbService
    const cutoffDate = computePreviewCutoffDate()
    const [metaRows, historyRows] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, sid)),
          "previewRevisionSeriesMeta"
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
                  inArray(watchSeriesHistory.vintageTs, ["first", "realtime"]),
                  lte(watchSeriesHistory.ts, cutoffDate)
                )
              )
              .orderBy(asc(watchSeriesHistory.ts)),
          "previewRevisionSeriesHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const byTs = new Map<
      string,
      { first: number | null; realtime: number | null; releaseTs: string | null }
    >()
    for (const row of historyRows) {
      const existing = byTs.get(row.ts) ?? { first: null, realtime: null, releaseTs: null }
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
  }).pipe(Effect.withSpan("watch.preview.quantRevisions"))
}

export function getPreviewQuantSnapshot(rawKey: string) {
  return Effect.gen(function* () {
    const cleaned = rawKey.trim()
    if (!cleaned || !/^[a-zA-Z0-9_:-]{1,80}$/.test(cleaned)) {
      return yield* Effect.fail(new ValidationError({ message: "Invalid quant snapshot key" }))
    }
    const snapKey = cleaned.startsWith("quant:") ? cleaned : `quant:${cleaned}`
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys([snapKey])
    return {
      key: snapKey,
      asOfUtc: frozenAsOf,
      frozenAsOf,
      payload: byKey[snapKey]?.payloadJson ?? null
    }
  }).pipe(Effect.withSpan("watch.preview.quantSnapshot"))
}

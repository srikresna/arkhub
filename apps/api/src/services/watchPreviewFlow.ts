import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, lt, lte, or, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchNewsIntel,
  watchSeriesHistory,
  watchSeriesMeta
} from "@phark/db"
import type { WatchDomainName } from "@phark/shared"
import { extractSqlRows } from "./watchSql"
import {
  clampSafeLimit,
  computeSeriesRangeStart,
  MAX_SERIES_BATCH_POINTS,
  nextIsoDate,
  toFiniteNumber,
  type WatchFinraDailyRollupPoint,
  type WatchSeriesBatchItem,
  type WatchSeriesBatchResponse,
  type WatchSeriesRange
} from "./watchReadHelpers"
import {
  curateFuturesFlowEntities,
  curateInsiderEntities,
  expandNewsAssetAliases,
  normalizeNewsAssetTags
} from "./watchReadFlow"
import {
  clampPreviewDateRange,
  computePreviewCutoffDate,
  loadPreviewSnapshotsByKeys
} from "./watchPreview"

const FLOW_SUMMARY_KEY_MAP: Partial<Record<WatchDomainName, string>> = {
  cot: "cot",
  futures_flow: "futures_flow:matrix",
  finra: "finra:summary",
  etf_flows: "etf_flows:summary",
  crypto_deriv: "crypto_deriv:summary",
  insider: "insider:recent"
}

export function getPreviewSeriesHistory(seriesId: string, limit: number, vintage: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 10, MAX_SERIES_BATCH_POINTS)
    const cutoffDate = computePreviewCutoffDate()
    const [[meta], rows, vintages] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, seriesId)),
          "previewSeriesMetaSingle"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, seriesId),
                  eq(watchSeriesHistory.vintageTs, vintage),
                  lte(watchSeriesHistory.ts, cutoffDate)
                )
              )
              .orderBy(desc(watchSeriesHistory.ts))
              .limit(safeLimit),
          "previewSeriesHistoryPoints"
        ),
        dbService.query(
          (db) =>
            db
              .selectDistinct({ vintageTs: watchSeriesHistory.vintageTs })
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, seriesId),
                  lte(watchSeriesHistory.ts, cutoffDate)
                )
              )
              .orderBy(desc(watchSeriesHistory.vintageTs))
              .limit(20),
          "previewSeriesVintages"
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
  }).pipe(Effect.withSpan("watch.preview.seriesHistory"))
}

export function getPreviewSeriesBatch(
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
    const cutoffDate = computePreviewCutoffDate()
    const rawFrom = options?.from ?? computeSeriesRangeStart(range)
    const clamped = clampPreviewDateRange(rawFrom, options?.to ?? null, cutoffDate)
    const toUpper = nextIsoDate(clamped.to)

    if (ids.length === 0) {
      return {
        range,
        from: clamped.from,
        to: clamped.to,
        vintage,
        series: {}
      } satisfies WatchSeriesBatchResponse
    }

    const [metaRows, historyRes] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(inArray(watchSeriesMeta.seriesId, [...ids])),
          "previewSeriesBatchMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT s.series_id, h.ts, h.value
              FROM unnest(ARRAY[${sql.join(ids.map((id) => sql`${id}`), sql`, `)}]::text[]) AS s(series_id)
              CROSS JOIN LATERAL (
                SELECT ts, value
                FROM watch_series_history
                WHERE vintage_ts = ${vintage}
                  AND series_id = s.series_id
                  AND ts <= ${cutoffDate}
                  ${clamped.from ? sql`AND ts >= ${clamped.from}` : sql``}
                  AND ts < ${toUpper}
                ORDER BY ts DESC
                LIMIT ${MAX_SERIES_BATCH_POINTS}
              ) h
              ORDER BY s.series_id ASC, h.ts ASC
            `),
          "previewSeriesBatchHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const rawRows = extractSqlRows<{ readonly series_id: string; readonly ts: string; readonly value: number }>(historyRes)
    const pointsById = new Map<string, [string, number][]>()
    for (const row of rawRows) {
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const sid = String(row.series_id)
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
      from: clamped.from,
      to: clamped.to,
      vintage,
      series
    } satisfies WatchSeriesBatchResponse
  }).pipe(Effect.withSpan("watch.preview.seriesBatch"))
}

export function getPreviewFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number,
  options?: { readonly from?: string | null; readonly to?: string | null }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 20, 2000)
    const cutoffDate = computePreviewCutoffDate()
    const clamped = clampPreviewDateRange(options?.from ?? null, options?.to ?? null, cutoffDate)
    const toUpper = nextIsoDate(clamped.to)
    const summaryKey = FLOW_SUMMARY_KEY_MAP[domain]

    const [snapBundle, entitiesRes] = yield* Effect.all(
      [
        loadPreviewSnapshotsByKeys(summaryKey ? [summaryKey] : []),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT DISTINCT entity_key
              FROM watch_domain_raw
              WHERE domain = ${domain}
                AND record_ts < ${toUpper}
              ORDER BY entity_key ASC
              LIMIT 200
            `),
          "previewFlowEntities"
        )
      ],
      { concurrency: "unbounded" }
    )

    const summarySnap = summaryKey ? snapBundle.byKey[summaryKey] : undefined
    const rawEntities = extractSqlRows<{ readonly entity_key?: unknown }>(entitiesRes)
      .map((r) => String(r.entity_key ?? "").trim())
      .filter(Boolean)

    const availableEntities =
      domain === "futures_flow"
        ? curateFuturesFlowEntities({
            summaryPayload: (summarySnap?.payloadJson as Record<string, unknown> | undefined) ?? null,
            dbEntities: rawEntities,
            requestedEntity: entityKey
          })
        : domain === "insider"
          ? curateInsiderEntities(rawEntities, entityKey)
          : rawEntities

    const effectiveEntity =
      entityKey?.trim() ||
      ((domain === "cot" || domain === "finra") && availableEntities.length > 0
        ? availableEntities[0]
        : undefined)

    const whereConds = [
      eq(watchDomainRaw.domain, domain),
      lt(watchDomainRaw.recordTs, toUpper)
    ]
    if (effectiveEntity) whereConds.push(eq(watchDomainRaw.entityKey, effectiveEntity))
    if (clamped.from) whereConds.push(gte(watchDomainRaw.recordTs, clamped.from))

    const rawRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchDomainRaw)
          .where(and(...whereConds))
          .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
          .limit(safeLimit),
      "previewFlowDomainRawRows"
    )

    let dailyRollup: readonly WatchFinraDailyRollupPoint[] | undefined
    if (domain === "finra") {
      const rollupRes = yield* dbService.query(
        (db) =>
          db.execute(sql`
            SELECT
              LEFT(record_ts, 10) AS trade_date,
              SUM(CASE WHEN (payload_json->>'short_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (payload_json->>'short_volume')::double precision ELSE 0 END) AS short_volume,
              SUM(CASE WHEN (payload_json->>'short_exempt_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (payload_json->>'short_exempt_volume')::double precision ELSE 0 END) AS short_exempt_volume,
              SUM(CASE WHEN (payload_json->>'total_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$' THEN (payload_json->>'total_volume')::double precision ELSE 0 END) AS total_volume,
              COUNT(DISTINCT NULLIF(sub_key, ''))::int AS venue_count,
              ARRAY_AGG(DISTINCT sub_key ORDER BY sub_key ASC) AS venues
            FROM watch_domain_raw
            WHERE domain = 'finra'
              AND record_ts < ${toUpper}
              ${effectiveEntity ? sql`AND entity_key = ${effectiveEntity}` : sql``}
              ${clamped.from ? sql`AND record_ts >= ${clamped.from}` : sql``}
            GROUP BY LEFT(record_ts, 10)
            ORDER BY trade_date ASC
          `),
        "previewFlowFinraRollup"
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
        const rawVenues = Array.isArray(row.venues) ? row.venues.map((v) => String(v)).filter(Boolean) : []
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
      from: clamped.from,
      to: clamped.to,
      availableEntities,
      summary: summarySnap?.payloadJson ?? null,
      summaryAsOfUtc: snapBundle.frozenAsOf,
      rawCount: rawRows.length,
      rawRows,
      ...(dailyRollup !== undefined ? { dailyRollup } : {})
    }
  }).pipe(Effect.withSpan("watch.preview.flowDomain"))
}

export function getPreviewNewsIntel(asset: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 80, 10, 300)
    const cutoffUpper = nextIsoDate(computePreviewCutoffDate())
    const assetUpper = asset?.trim().toUpperCase()
    const matchAssets = assetUpper ? expandNewsAssetAliases(assetUpper) : []

    const [snapBundle, articles] = yield* Effect.all(
      [
        loadPreviewSnapshotsByKeys(["sentiment:radars", "news:velocity"]),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchNewsIntel)
              .where(
                and(
                  lt(watchNewsIntel.publishedAt, cutoffUpper),
                  matchAssets.length > 0
                    ? or(...matchAssets.map((tok) => sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([tok])}::jsonb`))
                    : undefined
                )
              )
              .orderBy(desc(watchNewsIntel.publishedAt))
              .limit(safeLimit),
          "previewNewsIntelArticles"
        )
      ],
      { concurrency: "unbounded" }
    )

    const normalizedArticles = articles.map((art) => ({
      ...art,
      assetsJson: normalizeNewsAssetTags(Array.isArray(art.assetsJson) ? art.assetsJson : [])
    }))
    return {
      radars: snapBundle.byKey["sentiment:radars"]?.payloadJson ?? null,
      velocity: snapBundle.byKey["news:velocity"]?.payloadJson ?? null,
      asOfUtc: snapBundle.frozenAsOf,
      articles: normalizedArticles
    }
  }).pipe(Effect.withSpan("watch.preview.news"))
}

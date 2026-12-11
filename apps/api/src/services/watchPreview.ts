import { Effect } from "effect"
import { and, asc, desc, eq, inArray, lt, ne, notLike, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchPreviewSnapshots,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import {
  DEFAULT_WATCHLIST,
  WATCH_GLOSSARY,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { extractSqlRows } from "./watchSql"
import { nextIsoDate, toFiniteNumber } from "./watchReadHelpers"
import { assembleWatchCatalog } from "./watchReadCatalog"
import { MACRO_BUNDLE_SERIES } from "./watchReadMacroSeries"

export const PREVIEW_DELAY_DAYS = 45

const DEFAULT_PREVIEW_PREFERENCES: WatchUserPreferencesDto = {
  watchlist: [...DEFAULT_WATCHLIST],
  cfdOffsets: {},
  uiMode: "beginner",
  timezone: "WIB",
  layout: {}
}

export interface PreviewMeta {
  readonly isPreview: true
  readonly delayedDays: number
  readonly frozenAsOf: string
}

export function computePreviewCutoffDate(nowMs = Date.now()): string {
  return new Date(nowMs - PREVIEW_DELAY_DAYS * 86_400_000).toISOString().slice(0, 10)
}

export function clampPreviewDateRange(
  from: string | null,
  to: string | null,
  cutoffDate: string
): { readonly from: string | null; readonly to: string } {
  const effectiveTo = to && to <= cutoffDate ? to : cutoffDate
  const effectiveFrom = from && from <= effectiveTo ? from : from ? effectiveTo : null
  return { from: effectiveFrom, to: effectiveTo }
}

export async function ensurePreviewSnapshots(
  db: DbService["Type"]["db"]
): Promise<{ readonly seeded: boolean; readonly count: number; readonly frozenAsOf: string }> {
  const [existing] = await db
    .select({ frozenAsOf: watchPreviewSnapshots.frozenAsOf })
    .from(watchPreviewSnapshots)
    .limit(1)

  if (existing) {
    return { seeded: false, count: 0, frozenAsOf: existing.frozenAsOf }
  }

  const frozenAsOf = computePreviewCutoffDate()
  const sourceRows = await db
    .select({
      key: watchSnapshots.key,
      payloadJson: watchSnapshots.payloadJson
    })
    .from(watchSnapshots)

  if (sourceRows.length === 0) {
    return { seeded: false, count: 0, frozenAsOf }
  }

  const now = new Date()
  await db
    .insert(watchPreviewSnapshots)
    .values(
      sourceRows.map((row) => ({
        key: row.key,
        payloadJson: row.payloadJson,
        frozenAsOf,
        updatedAt: now
      }))
    )
    .onConflictDoNothing()

  return { seeded: true, count: sourceRows.length, frozenAsOf }
}

export async function refreshPreviewSnapshots(
  db: DbService["Type"]["db"]
): Promise<{ readonly count: number; readonly frozenAsOf: string }> {
  const frozenAsOf = computePreviewCutoffDate()
  const sourceRows = await db
    .select({
      key: watchSnapshots.key,
      payloadJson: watchSnapshots.payloadJson
    })
    .from(watchSnapshots)

  if (sourceRows.length === 0) {
    return { count: 0, frozenAsOf }
  }

  const now = new Date()
  for (const row of sourceRows) {
    await db
      .insert(watchPreviewSnapshots)
      .values({
        key: row.key,
        payloadJson: row.payloadJson,
        frozenAsOf,
        updatedAt: now
      })
      .onConflictDoUpdate({
        target: watchPreviewSnapshots.key,
        set: {
          payloadJson: row.payloadJson,
          frozenAsOf,
          updatedAt: now
        }
      })
  }

  return { count: sourceRows.length, frozenAsOf }
}

export function loadPreviewSnapshotsByKeys(keys: readonly string[]) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const seededInfo = yield* dbService.query(
      (db) => ensurePreviewSnapshots(db),
      "ensurePreviewSnapshots"
    )
    const rows =
      keys.length === 0
        ? []
        : yield* dbService.query(
            (db) =>
              db
                .select()
                .from(watchPreviewSnapshots)
                .where(inArray(watchPreviewSnapshots.key, [...keys])),
            "loadPreviewSnapshots"
          )
    const frozenAsOf = rows[0]?.frozenAsOf ?? seededInfo.frozenAsOf
    const byKey = Object.fromEntries(rows.map((r) => [r.key, r]))
    return { rows, byKey, frozenAsOf }
  })
}

export function getPreviewBootstrap() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys([
      "regime",
      "system:status",
      "sentiment:radars",
      "assets:impact",
      "macro:morning_digest"
    ])
    const previewMeta: PreviewMeta = {
      isPreview: true,
      delayedDays: PREVIEW_DELAY_DAYS,
      frozenAsOf
    }
    return {
      preferences: DEFAULT_PREVIEW_PREFERENCES,
      regime: byKey["regime"]?.payloadJson ?? null,
      regimeAsOfUtc: frozenAsOf,
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      impactAsOfUtc: frozenAsOf,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      morningDigestAsOfUtc: frozenAsOf,
      syncStates: [],
      glossary: WATCH_GLOSSARY,
      previewMeta
    }
  }).pipe(Effect.withSpan("watch.preview.bootstrap"))
}

export function getPreviewImpact() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys([
      "assets:impact",
      "regime",
      "sentiment:radars",
      "macro:morning_digest"
    ])
    return {
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      asOfUtc: frozenAsOf,
      regime: byKey["regime"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null
    }
  }).pipe(Effect.withSpan("watch.preview.impact"))
}

export function getPreviewAudit() {
  return Effect.gen(function* () {
    const { byKey } = yield* loadPreviewSnapshotsByKeys(["system:status", "alerts:recent"])
    return {
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      alerts: byKey["alerts:recent"]?.payloadJson ?? null,
      syncStates: []
    }
  }).pipe(Effect.withSpan("watch.preview.audit"))
}

export function getPreviewResearch() {
  return Effect.gen(function* () {
    const { byKey, frozenAsOf } = yield* loadPreviewSnapshotsByKeys([
      "research:models",
      "research:calibration",
      "research:governance"
    ])
    return {
      models: byKey["research:models"]?.payloadJson ?? null,
      calibration: byKey["research:calibration"]?.payloadJson ?? null,
      governance: byKey["research:governance"]?.payloadJson ?? null,
      asOfUtc: frozenAsOf,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.preview.research"))
}

export function getPreviewPillarLineage(block: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const normalized = block.trim().toUpperCase()
    const [{ byKey, frozenAsOf }, metaRows] = yield* Effect.all(
      [
        loadPreviewSnapshotsByKeys([`lineage:pillar:${normalized}`]),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .where(eq(watchSeriesMeta.block, normalized))
              .orderBy(asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "previewPillarBlockSeriesMeta"
        )
      ],
      { concurrency: "unbounded" }
    )
    return {
      block: normalized,
      asOfUtc: frozenAsOf,
      lineage: byKey[`lineage:pillar:${normalized}`]?.payloadJson ?? null,
      blockSeries: metaRows
    }
  }).pipe(Effect.withSpan("watch.preview.pillarLineage"))
}

export function getPreviewMacro() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const cutoffDate = computePreviewCutoffDate()
    const cutoffUpper = nextIsoDate(cutoffDate)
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
    const calendarConds = [
      eq(watchDomainRaw.domain, "calendar"),
      ne(watchDomainRaw.subKey, "earnings_calendar"),
      notLike(watchDomainRaw.subKey, "earnings_calendar:%"),
      ne(watchDomainRaw.source, "earnings_calendar"),
      ne(watchDomainRaw.subKey, "fedwatch_snapshots"),
      notLike(watchDomainRaw.subKey, "fedwatch_snapshots:%"),
      ne(watchDomainRaw.source, "fedwatch_snapshots"),
      lt(watchDomainRaw.recordTs, cutoffUpper)
    ]

    const [snapBundle, metaRows, somaRows, fiscalRows, calendarRows, bundleRows] = yield* Effect.all(
      [
        loadPreviewSnapshotsByKeys(keys),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "previewMacroSeriesMeta"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(and(eq(watchDomainRaw.domain, "soma"), lt(watchDomainRaw.recordTs, cutoffUpper)))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(120),
          "previewMacroSoma"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(and(eq(watchDomainRaw.domain, "fiscal"), lt(watchDomainRaw.recordTs, cutoffUpper)))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(120),
          "previewMacroFiscal"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(and(...calendarConds))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(120),
          "previewMacroCalendar"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT s.series_id, h.ts, h.value
              FROM unnest(ARRAY[${sql.join(
                MACRO_BUNDLE_SERIES.map((id) => sql`${id}`),
                sql`, `
              )}]::text[]) AS s(series_id)
              CROSS JOIN LATERAL (
                SELECT ts, value
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND series_id = s.series_id
                  AND ts <= ${cutoffDate}
                ORDER BY ts DESC
                LIMIT 120
              ) h
              ORDER BY s.series_id ASC, h.ts ASC
            `),
          "previewMacroSeriesBundles"
        )
      ],
      { concurrency: "unbounded" }
    )

    const { byKey, frozenAsOf } = snapBundle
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
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
      const sid = String(row.series_id)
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

    return {
      regime: byKey["regime"]?.payloadJson ?? null,
      curve: byKey["curve"]?.payloadJson ?? null,
      liquidity: byKey["liquidity"]?.payloadJson ?? null,
      volterm: byKey["volterm"]?.payloadJson ?? null,
      fedwatch: byKey["fedwatch"]?.payloadJson ?? null,
      deepBundles: byKey["macro:deep_bundles"]?.payloadJson ?? null,
      seriesBundles,
      calendar: byKey["calendar:upcoming"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      pillarLineage,
      seriesMeta: metaRows,
      raw: {
        soma: somaRows,
        fiscal: fiscalRows,
        calendar: calendarRows,
        earningsCalendar: []
      },
      asOfUtc: frozenAsOf
    }
  }).pipe(Effect.withSpan("watch.preview.macro"))
}

export function getPreviewCatalog() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const cutoffDate = computePreviewCutoffDate()
    const cutoffUpper = nextIsoDate(cutoffDate)

    const [metaRows, latestHistoryRes, snapBundle, domainRes, newsRes] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "previewCatalogSeriesMeta"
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
                  AND ts <= ${cutoffDate}
                ORDER BY series_id ASC, ts DESC
              ) h
              JOIN (
                SELECT series_id, COUNT(*)::int AS obs_count, MIN(ts) AS first_ts
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND ts <= ${cutoffDate}
                GROUP BY series_id
              ) agg ON agg.series_id = h.series_id
            `),
          "previewCatalogLatestHistory"
        ),
        loadPreviewSnapshotsByKeys(["assets:impact"]),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT
                domain,
                COUNT(*)::int AS row_count,
                COUNT(DISTINCT entity_key)::int AS entity_count,
                MAX(record_ts) AS latest_ts
              FROM watch_domain_raw
              WHERE record_ts < ${cutoffUpper}
              GROUP BY domain
              ORDER BY domain ASC
            `),
          "previewCatalogDomainStats"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT
                COUNT(*)::int AS row_count,
                MAX(published_at) AS latest_ts
              FROM watch_news_intel
              WHERE published_at < ${cutoffUpper}
            `),
          "previewCatalogNewsStats"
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
      latestBySeries.set(String(row.series_id), {
        latestTs: row.latest_ts ? String(row.latest_ts) : null,
        latestValue: toFiniteNumber(row.latest_value),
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

    return assembleWatchCatalog({
      asOfUtc: snapBundle.frozenAsOf,
      metaRows,
      latestBySeries,
      impactPayload: (snapBundle.byKey["assets:impact"]?.payloadJson ?? null) as Record<string, unknown> | null,
      domainStats,
      syncStates: []
    })
  }).pipe(Effect.withSpan("watch.preview.catalog"))
}

export {
  getPreviewFlowDomain,
  getPreviewNewsIntel,
  getPreviewSeriesBatch,
  getPreviewSeriesHistory
} from "./watchPreviewFlow"

import { Effect } from "effect"
import { inArray, sql } from "drizzle-orm"
import {
  DbService,
  watchPreviewSnapshots,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import { ValidationError, type WatchTransmissionTraceResponse } from "@phark/shared"
import { extractSqlRows } from "./watchSql"
import { subscribeWatchEvents } from "./watchBus"
import {
  asRec,
  assembleTransmissionTrace,
  collectTraceSeriesIds,
  resolveRawDomainTargets,
  type RawDomainRowLike,
  type RawSeriesRowLike,
  type SeriesMetaLike
} from "./watchTransmissionTraceHelpers"

const SYMBOL_RE = /^[A-Z0-9._-]{2,16}$/
const TRACE_CACHE_TTL_MS = 60_000
const MAX_CACHED_SYMBOLS = 48

const TRACE_SNAPSHOT_KEYS = [
  "assets:impact",
  "regime",
  "macro:deep_bundles",
  "quant:diagnostics_2025",
  "quant:daily_action_sheet",
  "quant:gex_cta_execution",
  "quant:wave_c_intel",
  "quant:inst_retail_divergence",
  "quant:news_catalyst_impact",
  "lineage:pillar:A",
  "lineage:pillar:B",
  "lineage:pillar:C",
  "lineage:pillar:D",
  "lineage:pillar:E",
  "lineage:pillar:F"
] as const

interface CachedTraceEntry {
  readonly storedAtMs: number
  readonly value: WatchTransmissionTraceResponse
}

const traceCache = new Map<string, CachedTraceEntry>()

subscribeWatchEvents((ev) => {
  if (ev.type === "ingest") {
    traceCache.clear()
  }
})

export function clearWatchTransmissionTraceCache(): void {
  traceCache.clear()
}

export function validateTraceSymbol(raw: string): Effect.Effect<string, ValidationError> {
  const sym = raw.trim().toUpperCase()
  if (!SYMBOL_RE.test(sym)) {
    return Effect.fail(
      new ValidationError({
        message: "Symbol must be 2 to 16 alphanumeric characters",
        field: "symbol"
      })
    )
  }
  return Effect.succeed(sym)
}

function loadTransmissionTraceUncached(symbol: string, previewMode: boolean) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = previewMode
      ? yield* dbService.query(
          (db) =>
            db
              .select()
              .from(watchPreviewSnapshots)
              .where(inArray(watchPreviewSnapshots.key, [...TRACE_SNAPSHOT_KEYS])),
          "tracePreviewSnapshots"
        )
      : yield* dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, [...TRACE_SNAPSHOT_KEYS])),
          "traceLiveSnapshots"
        )

    const snapshotMap: Record<string, unknown> = {}
    let asOfUtc: string | null = null
    for (const s of snaps) {
      snapshotMap[s.key] = s.payloadJson
      if (s.key === "assets:impact" || s.key === "regime") {
        const candidate = "frozenAsOf" in s ? String(s.frozenAsOf) : s.asOfUtc
        if (!asOfUtc && candidate) asOfUtc = candidate
      }
    }

    const impactRoot = asRec(snapshotMap["assets:impact"])
    const assetsList = Array.isArray(impactRoot?.assets) ? impactRoot!.assets : []
    const assetRec = assetsList.map(asRec).find((a) => String(a?.symbol ?? "").toUpperCase() === symbol) ?? null
    const seriesIds = collectTraceSeriesIds(assetRec, asRec(snapshotMap["regime"]))
    const domainTargets = resolveRawDomainTargets(symbol)

    const cutoffTs = previewMode && asOfUtc ? `${asOfUtc.slice(0, 10)}T23:59:59Z` : null

    const [seriesRes, metaRows, domainRes] = yield* Effect.all(
      [
        seriesIds.length > 0
          ? dbService.query(
              (db) =>
                db.execute(
                  cutoffTs
                    ? sql`
                        SELECT s.series_id, h.ts, h.value
                        FROM unnest(ARRAY[${sql.join(seriesIds.map((id) => sql`${id}`), sql`, `)}]::text[]) AS s(series_id)
                        CROSS JOIN LATERAL (
                          SELECT ts, value
                          FROM watch_series_history
                          WHERE vintage_ts = 'realtime'
                            AND series_id = s.series_id
                            AND ts <= ${cutoffTs}
                          ORDER BY ts DESC
                          LIMIT 22
                        ) h
                        ORDER BY s.series_id ASC, h.ts ASC
                      `
                    : sql`
                        SELECT s.series_id, h.ts, h.value
                        FROM unnest(ARRAY[${sql.join(seriesIds.map((id) => sql`${id}`), sql`, `)}]::text[]) AS s(series_id)
                        CROSS JOIN LATERAL (
                          SELECT ts, value
                          FROM watch_series_history
                          WHERE vintage_ts = 'realtime'
                            AND series_id = s.series_id
                          ORDER BY ts DESC
                          LIMIT 22
                        ) h
                        ORDER BY s.series_id ASC, h.ts ASC
                      `
                ),
              "traceSeriesObservations"
            )
          : Effect.succeed([]),
        seriesIds.length > 0
          ? dbService.query(
              (db) =>
                db
                  .select({
                    seriesId: watchSeriesMeta.seriesId,
                    label: watchSeriesMeta.name,
                    source: watchSeriesMeta.primarySource,
                    unit: watchSeriesMeta.unit,
                    frequency: watchSeriesMeta.freq
                  })
                  .from(watchSeriesMeta)
                  .where(inArray(watchSeriesMeta.seriesId, [...seriesIds])),
              "traceSeriesMeta"
            )
          : Effect.succeed([] as SeriesMetaLike[]),
        domainTargets.length > 0
          ? dbService.query(
              (db) =>
                db.execute(
                  cutoffTs
                    ? sql`
                        SELECT r.domain, r.entity_key, r.record_ts, r.sub_key, r.source, r.payload_json
                        FROM (VALUES ${sql.join(
                          domainTargets.map((t) => sql`(${t.domain}::text, ${t.entityKey}::text)`),
                          sql`, `
                        )}) AS tgt(domain, entity_key)
                        CROSS JOIN LATERAL (
                          SELECT domain, entity_key, record_ts, sub_key, source, payload_json
                          FROM watch_domain_raw
                          WHERE domain = tgt.domain
                            AND entity_key = tgt.entity_key
                            AND record_ts <= ${cutoffTs}
                          ORDER BY record_ts DESC
                          LIMIT 2
                        ) r
                        ORDER BY r.record_ts DESC
                        LIMIT 18
                      `
                    : sql`
                        SELECT r.domain, r.entity_key, r.record_ts, r.sub_key, r.source, r.payload_json
                        FROM (VALUES ${sql.join(
                          domainTargets.map((t) => sql`(${t.domain}::text, ${t.entityKey}::text)`),
                          sql`, `
                        )}) AS tgt(domain, entity_key)
                        CROSS JOIN LATERAL (
                          SELECT domain, entity_key, record_ts, sub_key, source, payload_json
                          FROM watch_domain_raw
                          WHERE domain = tgt.domain
                            AND entity_key = tgt.entity_key
                          ORDER BY record_ts DESC
                          LIMIT 2
                        ) r
                        ORDER BY r.record_ts DESC
                        LIMIT 18
                      `
                ),
              "traceDomainRawRows"
            )
          : Effect.succeed([])
      ],
      { concurrency: "unbounded" }
    )

    const metaMap = new Map<string, SeriesMetaLike>()
    for (const m of metaRows) metaMap.set(m.seriesId, m)

    return assembleTransmissionTrace({
      symbol,
      previewMode,
      asOfUtc,
      snapshots: snapshotMap,
      seriesRows: extractSqlRows<RawSeriesRowLike>(seriesRes),
      seriesMeta: metaMap,
      domainRows: extractSqlRows<RawDomainRowLike>(domainRes)
    })
  })
}

export function getWatchTransmissionTrace(rawSymbol: string) {
  return Effect.gen(function* () {
    const symbol = yield* validateTraceSymbol(rawSymbol)
    const cacheKey = `live:${symbol}`
    const hit = traceCache.get(cacheKey)
    if (hit && Date.now() - hit.storedAtMs < TRACE_CACHE_TTL_MS) {
      return hit.value
    }
    const result = yield* loadTransmissionTraceUncached(symbol, false)
    if (traceCache.size >= MAX_CACHED_SYMBOLS) {
      const oldest = traceCache.keys().next().value
      if (oldest) traceCache.delete(oldest)
    }
    traceCache.set(cacheKey, { storedAtMs: Date.now(), value: result })
    return result
  }).pipe(Effect.withSpan("watch.getTransmissionTrace"))
}

export function getPreviewWatchTransmissionTrace(rawSymbol: string) {
  return Effect.gen(function* () {
    const symbol = yield* validateTraceSymbol(rawSymbol)
    const cacheKey = `preview:${symbol}`
    const hit = traceCache.get(cacheKey)
    if (hit && Date.now() - hit.storedAtMs < TRACE_CACHE_TTL_MS) {
      return hit.value
    }
    const result = yield* loadTransmissionTraceUncached(symbol, true)
    if (traceCache.size >= MAX_CACHED_SYMBOLS) {
      const oldest = traceCache.keys().next().value
      if (oldest) traceCache.delete(oldest)
    }
    traceCache.set(cacheKey, { storedAtMs: Date.now(), value: result })
    return result
  }).pipe(Effect.withSpan("watch.getPreviewTransmissionTrace"))
}

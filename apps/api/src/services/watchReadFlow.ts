import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import { DbService, watchDomainRaw, watchNewsIntel, watchSeriesHistory, watchSeriesMeta, watchSnapshots } from "@phark/db"
import { DatabaseError, type WatchDomainName } from "@phark/shared"
import { recordCacheHit, recordCacheMiss } from "./observability"
import { subscribeWatchEvents } from "./watchBus"
import { extractSqlRows } from "./watchSql"
import {
  clampSafeLimit,
  computeSeriesRangeStart,
  MAX_SERIES_BATCH_POINTS,
  nextIsoDate,
  toFiniteNumber,
  WATCH_READ_CACHE_TTL_MS,
  type WatchFinraDailyRollupPoint,
  type WatchSeriesBatchItem,
  type WatchSeriesBatchResponse,
  type WatchSeriesRange
} from "./watchReadHelpers"

export const MAX_FUTURES_FLOW_ENTITIES = 40
const MAX_FLOW_CACHE_ENTRIES = 64

export const CANONICAL_CME_TRACKED_ENTITIES: readonly string[] = [
  "437", "458", "438", "446", "425", "424", "133", "146", "318",
  "58", "42", "69", "37", "48", "86", "39", "78", "8478", "8995", "305", "8462", "8463", "10247",
  "GC", "SI", "HG", "PL", "CL", "BZ", "NG", "ES", "NQ", "YM",
  "6E", "6B", "6J", "6A", "6C", "6S", "6N", "BTC", "ETH", "ZQ", "SR3", "SR1", "ESR",
  "OG", "SO", "HXE", "PO", "LO", "EUU", "JPU", "GBU", "ADU", "CAU", "CHU",
  "GCVL", "SIVL", "HGVL", "POVL", "CLVL", "ESVL", "NQVL",
  "EUVL", "GBVL", "JPVL", "ADVL", "CAVL", "SRVL", "TYVL", "USVL"
]

const CANONICAL_CME_ENTITY_SET = new Set<string>(CANONICAL_CME_TRACKED_ENTITIES)
const NUMERIC_ONLY_ENTITY_RE = /^\d+$/

const NEWS_ASSET_ALIAS_GROUPS: readonly (readonly string[])[] = [
  ["XAUUSD", "GC1"],
  ["XAGUSD", "SI1"],
  ["ES1", "US500", "SPX"],
  ["CL1", "WTI"],
  ["BZ1", "BRENT"]
]

const NEWS_ASSET_TO_CANONICAL: Readonly<Record<string, string>> = {
  GC1: "XAUUSD",
  SI1: "XAGUSD",
  US500: "ES1",
  SPX: "ES1",
  WTI: "CL1",
  BRENT: "BZ1"
}

const FLOW_SUMMARY_KEY_MAP: Partial<Record<WatchDomainName, string>> = {
  cot: "cot",
  futures_flow: "futures_flow:matrix",
  finra: "finra:summary",
  etf_flows: "etf_flows:summary",
  crypto_deriv: "crypto_deriv:summary",
  insider: "insider:recent"
}

export function expandNewsAssetAliases(asset: string): readonly string[] {
  const upper = asset.trim().toUpperCase()
  if (!upper) return []
  for (const group of NEWS_ASSET_ALIAS_GROUPS) {
    if (group.includes(upper)) return group
  }
  return [upper]
}

export function normalizeNewsAssetTags(assets: readonly string[]): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const raw of assets) {
    const upper = String(raw).trim().toUpperCase()
    if (!upper) continue
    const canonical = NEWS_ASSET_TO_CANONICAL[upper] ?? upper
    if (!seen.has(canonical)) {
      seen.add(canonical)
      out.push(canonical)
    }
  }
  return out
}

export function curateFuturesFlowEntities(input: {
  readonly summaryPayload?: Record<string, unknown> | null
  readonly dbEntities?: readonly string[]
  readonly requestedEntity?: string
}): string[] {
  const ordered: string[] = []
  const seen = new Set<string>()
  const addCanonical = (raw: unknown) => {
    if (typeof raw !== "string") return
    const key = raw.trim()
    if (!key) return
    const lookup = CANONICAL_CME_ENTITY_SET.has(key)
      ? key
      : CANONICAL_CME_ENTITY_SET.has(key.toUpperCase())
        ? key.toUpperCase()
        : null
    if (!lookup || seen.has(lookup)) return
    seen.add(lookup)
    ordered.push(lookup)
  }

  const req = input.requestedEntity?.trim()
  if (req) {
    seen.add(req)
    ordered.push(req)
  }

  const payload = input.summaryPayload
  if (payload && typeof payload === "object") {
    if (payload.roots && typeof payload.roots === "object" && !Array.isArray(payload.roots)) {
      for (const k of Object.keys(payload.roots)) addCanonical(k)
    }
    if (payload.term_structure && typeof payload.term_structure === "object" && !Array.isArray(payload.term_structure)) {
      for (const k of Object.keys(payload.term_structure)) addCanonical(k)
    }
    if (Array.isArray(payload.options_summary)) {
      for (const item of payload.options_summary) {
        if (item && typeof item === "object") addCanonical((item as { readonly product_code?: unknown }).product_code)
      }
    }
    if (Array.isArray(payload.cvol_surface)) {
      for (const item of payload.cvol_surface) {
        if (item && typeof item === "object") addCanonical((item as { readonly symbol?: unknown }).symbol)
      }
    }
  }

  const dbSet = new Set((input.dbEntities ?? []).map((e) => e.trim()).filter(Boolean))
  for (const canonical of CANONICAL_CME_TRACKED_ENTITIES) {
    if (dbSet.has(canonical)) addCanonical(canonical)
  }
  return ordered.slice(0, MAX_FUTURES_FLOW_ENTITIES)
}

export function curateInsiderEntities(entities: readonly string[], requestedEntity?: string): string[] {
  const cleaned = entities.map((e) => e.trim()).filter(Boolean)
  const tickers = cleaned.filter((e) => !NUMERIC_ONLY_ENTITY_RE.test(e))
  const base = tickers.length > 0 ? tickers : cleaned
  const req = requestedEntity?.trim()
  return req && !base.includes(req) ? [req, ...base] : base
}

export function buildFinraDailyRollup(
  rows: readonly { readonly recordTs: string; readonly subKey: string; readonly payloadJson: Record<string, unknown> }[]
): WatchFinraDailyRollupPoint[] {
  const byDay = new Map<string, { shortVolume: number; shortExemptVolume: number; totalVolume: number; venues: Set<string> }>()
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
      agg = { shortVolume: 0, shortExemptVolume: 0, totalVolume: 0, venues: new Set<string>() }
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
      const shortRatio = agg.totalVolume > 0 ? Math.round((agg.shortVolume / agg.totalVolume) * 10000) / 10000 : 0
      const shortExemptRatio = agg.totalVolume > 0 ? Math.round((agg.shortExemptVolume / agg.totalVolume) * 10000) / 10000 : 0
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

export function getWatchSeriesHistory(seriesId: string, limit: number, vintage: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 10, MAX_SERIES_BATCH_POINTS)
    const [[meta], rows, vintages] = yield* Effect.all(
      [
        dbService.query((db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, seriesId)), "seriesMetaSingle"),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesHistory)
              .where(and(eq(watchSeriesHistory.seriesId, seriesId), eq(watchSeriesHistory.vintageTs, vintage)))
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
    return { seriesId, vintage, availableVintages: vintages.map((v) => v.vintageTs), meta: meta ?? null, points: [...rows].reverse() }
  }).pipe(Effect.withSpan("watch.getSeriesHistory"))
}

export function getWatchSeriesBatch(
  ids: readonly string[],
  options?: { readonly range?: WatchSeriesRange; readonly from?: string | null; readonly to?: string | null; readonly vintage?: string }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const range: WatchSeriesRange = options?.range ?? "1Y"
    const vintage = options?.vintage?.trim() || "realtime"
    const effectiveFrom = options?.from ?? computeSeriesRangeStart(range)
    const effectiveTo = options?.to ?? null
    const toUpper = effectiveTo ? nextIsoDate(effectiveTo) : null
    if (ids.length === 0) {
      return { range, from: effectiveFrom, to: effectiveTo, vintage, series: {} } satisfies WatchSeriesBatchResponse
    }

    const [metaRows, historyRes] = yield* Effect.all(
      [
        dbService.query((db) => db.select().from(watchSeriesMeta).where(inArray(watchSeriesMeta.seriesId, [...ids])), "seriesBatchMeta"),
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
                  ${effectiveFrom ? sql`AND ts >= ${effectiveFrom}` : sql``}
                  ${toUpper ? sql`AND ts < ${toUpper}` : sql``}
                ORDER BY ts DESC
                LIMIT ${MAX_SERIES_BATCH_POINTS}
              ) h
              ORDER BY s.series_id ASC, h.ts ASC
            `),
          "seriesBatchHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const rawRows = extractSqlRows<{ readonly series_id: string; readonly ts: string; readonly value: number }>(historyRes)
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
      series[sid] = { meta: metaById.get(sid) ?? null, latest: last ? { ts: last[0], value: last[1] } : null, points: pts }
    }
    return { range, from: effectiveFrom, to: effectiveTo, vintage, series } satisfies WatchSeriesBatchResponse
  }).pipe(Effect.withSpan("watch.getSeriesBatch"))
}

function normalizeRawDomainRow(row: Record<string, unknown>): typeof watchDomainRaw.$inferSelect {
  if ("entityKey" in row && "recordTs" in row) return row as unknown as typeof watchDomainRaw.$inferSelect
  const updatedRaw = row.updated_at
  const updatedAt = updatedRaw instanceof Date ? updatedRaw : typeof updatedRaw === "string" ? new Date(updatedRaw) : new Date(0)
  return {
    domain: String(row.domain ?? "") as WatchDomainName,
    entityKey: String(row.entity_key ?? ""),
    recordTs: String(row.record_ts ?? ""),
    subKey: String(row.sub_key ?? ""),
    source: String(row.source ?? ""),
    fetchedAt: row.fetched_at ? String(row.fetched_at) : null,
    payloadJson: row.payload_json && typeof row.payload_json === "object" ? (row.payload_json as Record<string, unknown>) : {},
    updatedAt
  }
}

function queryDistinctDomainEntities(domain: WatchDomainName) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const res = yield* dbService.query(
      (db) =>
        domain === "futures_flow"
          ? db.execute(sql`
              SELECT e.entity_key
              FROM unnest(ARRAY[${sql.join(CANONICAL_CME_TRACKED_ENTITIES.map((id) => sql`${id}`), sql`, `)}]::text[]) AS e(entity_key)
              WHERE EXISTS (
                SELECT 1 FROM watch_domain_raw r
                WHERE r.domain = ${domain} AND r.entity_key = e.entity_key
                LIMIT 1
              )
              ORDER BY e.entity_key ASC
            `)
          : db.execute(sql`
              WITH RECURSIVE distinct_entities AS (
                (SELECT entity_key FROM watch_domain_raw WHERE domain = ${domain} ORDER BY entity_key ASC LIMIT 1)
                UNION ALL
                SELECT next_row.entity_key
                FROM distinct_entities d
                CROSS JOIN LATERAL (
                  SELECT r.entity_key FROM watch_domain_raw r
                  WHERE r.domain = ${domain} AND r.entity_key > d.entity_key
                  ORDER BY r.entity_key ASC LIMIT 1
                ) next_row
              )
              SELECT entity_key FROM distinct_entities ORDER BY entity_key ASC
            `),
      "flowDomainEntities"
    )
    return extractSqlRows<{ readonly entity_key?: unknown; readonly entityKey?: unknown }>(res)
      .map((r) => String(r.entity_key ?? r.entityKey ?? "").trim())
      .filter(Boolean)
  })
}

function loadWatchFlowDomainUncached(
  domain: WatchDomainName,
  entityKey: string | undefined,
  safeLimit: number,
  fromDate: string | null,
  toDate: string | null
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const toUpper = toDate ? nextIsoDate(toDate) : null
    const summaryKey = FLOW_SUMMARY_KEY_MAP[domain]
    const loadSummary = summaryKey
      ? dbService.query((db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, summaryKey)), "flowSummarySnap")
      : Effect.succeed([] as (typeof watchSnapshots.$inferSelect)[])

    let summaryRows: (typeof watchSnapshots.$inferSelect)[] = []
    let rawDomainEntities: string[] = []
    const rankedFinraSymbols: string[] = []

    if (domain === "finra") {
      summaryRows = yield* loadSummary
      const payload = summaryRows[0]?.payloadJson as { readonly rows?: readonly unknown[] } | null | undefined
      const seen = new Set<string>()
      for (const item of Array.isArray(payload?.rows) ? payload.rows : []) {
        if (item && typeof item === "object") {
          const sym = (item as { readonly symbol?: unknown }).symbol
          if (typeof sym === "string" && sym.trim() && !seen.has(sym)) {
            seen.add(sym)
            rankedFinraSymbols.push(sym)
          }
        }
      }
      if (rankedFinraSymbols.length === 0) rawDomainEntities = yield* queryDistinctDomainEntities(domain)
    } else {
      const [snaps, entities] = yield* Effect.all([loadSummary, queryDistinctDomainEntities(domain)], { concurrency: "unbounded" })
      summaryRows = snaps
      rawDomainEntities = entities
    }

    const useRankedFinra = domain === "finra" && rankedFinraSymbols.length > 0
    const availableEntities = useRankedFinra
      ? entityKey && !rankedFinraSymbols.includes(entityKey)
        ? [entityKey, ...rankedFinraSymbols]
        : rankedFinraSymbols
      : domain === "futures_flow"
        ? curateFuturesFlowEntities({
            summaryPayload: (summaryRows[0]?.payloadJson as Record<string, unknown> | null | undefined) ?? null,
            dbEntities: rawDomainEntities,
            requestedEntity: entityKey
          })
        : domain === "insider"
          ? curateInsiderEntities(rawDomainEntities, entityKey)
          : rawDomainEntities

    const effectiveEntity =
      entityKey ||
      (useRankedFinra
        ? rankedFinraSymbols[0]
        : (domain === "cot" || domain === "finra") && availableEntities.length > 0
          ? availableEntities[0]
          : undefined)

    const loadRawRows =
      domain === "futures_flow" && !effectiveEntity
        ? (() => {
            const targetEntities = availableEntities.length > 0 ? availableEntities : [...CANONICAL_CME_TRACKED_ENTITIES]
            const perEntityLimit = Math.min(safeLimit, Math.max(25, Math.ceil((safeLimit * 3) / Math.max(1, targetEntities.length))))
            return dbService
              .query(
                (db) =>
                  db.execute(sql`
                    SELECT r.domain, r.entity_key, r.record_ts, r.sub_key, r.source, r.fetched_at, r.payload_json, r.updated_at
                    FROM unnest(ARRAY[${sql.join(targetEntities.map((id) => sql`${id}`), sql`, `)}]::text[]) AS e(entity_key)
                    CROSS JOIN LATERAL (
                      SELECT domain, entity_key, record_ts, sub_key, source, fetched_at, payload_json, updated_at
                      FROM watch_domain_raw
                      WHERE domain = ${domain} AND entity_key = e.entity_key
                        ${fromDate ? sql`AND record_ts >= ${fromDate}` : sql``}
                        ${toUpper ? sql`AND record_ts < ${toUpper}` : sql``}
                      ORDER BY record_ts DESC, sub_key ASC
                      LIMIT ${perEntityLimit}
                    ) r
                    ORDER BY r.record_ts DESC, r.sub_key ASC
                    LIMIT ${safeLimit}
                  `),
                "flowDomainRawRows"
              )
              .pipe(Effect.map((res) => extractSqlRows<Record<string, unknown>>(res).map(normalizeRawDomainRow)))
          })()
        : (() => {
            const whereConds = [eq(watchDomainRaw.domain, domain)]
            if (effectiveEntity) whereConds.push(eq(watchDomainRaw.entityKey, effectiveEntity))
            if (fromDate) whereConds.push(gte(watchDomainRaw.recordTs, fromDate))
            if (toUpper) whereConds.push(lt(watchDomainRaw.recordTs, toUpper))
            return dbService.query(
              (db) =>
                db
                  .select()
                  .from(watchDomainRaw)
                  .where(and(...whereConds))
                  .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
                  .limit(safeLimit),
              "flowDomainRawRows"
            )
          })()

    const loadFinraRollup =
      domain === "finra"
        ? dbService
            .query(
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
                    ${effectiveEntity ? sql`AND entity_key = ${effectiveEntity}` : sql``}
                    ${fromDate ? sql`AND record_ts >= ${fromDate}` : sql``}
                    ${toUpper ? sql`AND record_ts < ${toUpper}` : sql``}
                  GROUP BY LEFT(record_ts, 10)
                  ORDER BY trade_date ASC
                `),
              "flowFinraDailyRollup"
            )
            .pipe(
              Effect.map((rollupRes) =>
                extractSqlRows<{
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
              )
            )
        : Effect.succeed(undefined as readonly WatchFinraDailyRollupPoint[] | undefined)

    const [rawRows, dailyRollup] = yield* Effect.all([loadRawRows, loadFinraRollup], { concurrency: "unbounded" })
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
  })
}

type WatchFlowDomainPayload = Effect.Effect.Success<ReturnType<typeof loadWatchFlowDomainUncached>>
const flowCacheEntries = new Map<string, { readonly storedAtMs: number; readonly value: WatchFlowDomainPayload }>()
const flowCacheInFlight = new Map<string, { readonly gen: number; readonly promise: Promise<WatchFlowDomainPayload> }>()
let flowCacheGen = 0

export function clearWatchFlowCache(): void {
  flowCacheGen += 1
  flowCacheEntries.clear()
  flowCacheInFlight.clear()
}

subscribeWatchEvents((ev) => {
  if (ev.type === "ingest") clearWatchFlowCache()
})

function wrapFlowCacheError(err: unknown): DatabaseError {
  return err instanceof DatabaseError
    ? err
    : new DatabaseError({ message: err instanceof Error ? err.message : "Failed to load flow domain", cause: err })
}

export function getWatchFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number,
  options?: { readonly from?: string | null; readonly to?: string | null }
) {
  return Effect.gen(function* () {
    const safeLimit = clampSafeLimit(limit, 400, 20, 2000)
    const cleanEntity = entityKey?.trim() || undefined
    const fromDate = options?.from ?? null
    const toDate = options?.to ?? null
    const cacheKey = `${domain}|${cleanEntity ?? ""}|${safeLimit}|${fromDate ?? ""}|${toDate ?? ""}`
    const cached = flowCacheEntries.get(cacheKey)
    if (cached && Date.now() - cached.storedAtMs < WATCH_READ_CACHE_TTL_MS) {
      recordCacheHit("watch_flow")
      return cached.value
    }

    const gen = flowCacheGen
    const pending = flowCacheInFlight.get(cacheKey)
    if (pending && pending.gen === gen) {
      recordCacheHit("watch_flow")
      return yield* Effect.tryPromise({ try: () => pending.promise, catch: wrapFlowCacheError })
    }

    recordCacheMiss("watch_flow")
    const runtime = yield* Effect.runtime<DbService>()
    const promise = Effect.runPromise(
      loadWatchFlowDomainUncached(domain, cleanEntity, safeLimit, fromDate, toDate).pipe(Effect.provide(runtime))
    )
      .then((value) => {
        if (flowCacheGen === gen) {
          if (flowCacheEntries.size >= MAX_FLOW_CACHE_ENTRIES) {
            const oldestKey = flowCacheEntries.keys().next().value
            if (oldestKey !== undefined) flowCacheEntries.delete(oldestKey)
          }
          flowCacheEntries.set(cacheKey, { storedAtMs: Date.now(), value })
        }
        if (flowCacheInFlight.get(cacheKey)?.promise === promise) flowCacheInFlight.delete(cacheKey)
        return value
      })
      .catch((err) => {
        if (flowCacheInFlight.get(cacheKey)?.promise === promise) flowCacheInFlight.delete(cacheKey)
        throw err
      })

    flowCacheInFlight.set(cacheKey, { gen, promise })
    return yield* Effect.tryPromise({ try: () => promise, catch: wrapFlowCacheError })
  }).pipe(Effect.withSpan("watch.getFlowDomain"))
}

export function getWatchNewsIntel(asset: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 80, 10, 300)
    const assetUpper = asset?.trim().toUpperCase()
    const matchAssets = assetUpper ? expandNewsAssetAliases(assetUpper) : []

    const [snaps, articles] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(inArray(watchSnapshots.key, ["sentiment:radars", "news:velocity"])),
          "newsSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchNewsIntel)
              .where(
                matchAssets.length > 0
                  ? or(...matchAssets.map((tok) => sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([tok])}::jsonb`))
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
    const normalizedArticles = articles.map((art) => ({
      ...art,
      assetsJson: normalizeNewsAssetTags(Array.isArray(art.assetsJson) ? art.assetsJson : [])
    }))
    return {
      radars: byKey["sentiment:radars"]?.payloadJson ?? null,
      velocity: byKey["news:velocity"]?.payloadJson ?? null,
      asOfUtc: byKey["sentiment:radars"]?.asOfUtc ?? null,
      articles: normalizedArticles
    }
  }).pipe(Effect.withSpan("watch.getNewsIntel"))
}

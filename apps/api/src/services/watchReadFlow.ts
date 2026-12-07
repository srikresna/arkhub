import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, lt, or, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchNewsIntel,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots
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

export const MAX_FUTURES_FLOW_ENTITIES = 40

export const CANONICAL_CME_TRACKED_ENTITIES: readonly string[] = [
  "437", "458", "438", "446", "425", "424",
  "133", "146", "318",
  "58", "42", "69", "37", "48", "86", "39",
  "8478", "8995", "305", "8462", "8463", "10247",
  "GC", "SI", "HG", "PL", "CL", "BZ", "NG",
  "ES", "NQ", "YM",
  "6E", "6B", "6J", "6A", "6C", "6S", "6N",
  "BTC", "ETH", "ZQ", "SR3", "SR1", "ESR",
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
    const roots = payload.roots
    if (roots && typeof roots === "object" && !Array.isArray(roots)) {
      for (const k of Object.keys(roots)) addCanonical(k)
    }
    const term = payload.term_structure
    if (term && typeof term === "object" && !Array.isArray(term)) {
      for (const k of Object.keys(term)) addCanonical(k)
    }
    if (Array.isArray(payload.options_summary)) {
      for (const item of payload.options_summary) {
        if (item && typeof item === "object") {
          addCanonical((item as { readonly product_code?: unknown }).product_code)
        }
      }
    }
    if (Array.isArray(payload.cvol_surface)) {
      for (const item of payload.cvol_surface) {
        if (item && typeof item === "object") {
          addCanonical((item as { readonly symbol?: unknown }).symbol)
        }
      }
    }
  }

  const dbSet = new Set((input.dbEntities ?? []).map((e) => e.trim()).filter(Boolean))
  for (const canonical of CANONICAL_CME_TRACKED_ENTITIES) {
    if (dbSet.has(canonical)) addCanonical(canonical)
  }

  return ordered.slice(0, MAX_FUTURES_FLOW_ENTITIES)
}

export function curateInsiderEntities(
  entities: readonly string[],
  requestedEntity?: string
): string[] {
  const cleaned = entities.map((e) => e.trim()).filter(Boolean)
  const tickers = cleaned.filter((e) => !NUMERIC_ONLY_ENTITY_RE.test(e))
  const base = tickers.length > 0 ? tickers : cleaned
  const req = requestedEntity?.trim()
  if (req && !base.includes(req)) {
    return [req, ...base]
  }
  return base
}

export function buildFinraDailyRollup(
  rows: readonly {
    readonly recordTs: string
    readonly subKey: string
    readonly payloadJson: Record<string, unknown>
  }[]
): WatchFinraDailyRollupPoint[] {
  const byDay = new Map<
    string,
    {
      shortVolume: number
      shortExemptVolume: number
      totalVolume: number
      venues: Set<string>
    }
  >()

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
      agg = {
        shortVolume: 0,
        shortExemptVolume: 0,
        totalVolume: 0,
        venues: new Set<string>()
      }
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
      const shortRatio =
        agg.totalVolume > 0 ? Math.round((agg.shortVolume / agg.totalVolume) * 10000) / 10000 : 0
      const shortExemptRatio =
        agg.totalVolume > 0
          ? Math.round((agg.shortExemptVolume / agg.totalVolume) * 10000) / 10000
          : 0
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
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(eq(watchSeriesMeta.seriesId, seriesId)),
          "seriesMetaSingle"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesHistory)
              .where(
                and(
                  eq(watchSeriesHistory.seriesId, seriesId),
                  eq(watchSeriesHistory.vintageTs, vintage)
                )
              )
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
    return {
      seriesId,
      vintage,
      availableVintages: vintages.map((v) => v.vintageTs),
      meta: meta ?? null,
      points: [...rows].reverse()
    }
  }).pipe(Effect.withSpan("watch.getSeriesHistory"))
}

export function getWatchSeriesBatch(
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
    const effectiveFrom = options?.from ?? computeSeriesRangeStart(range)
    const effectiveTo = options?.to ?? null
    const toUpper = effectiveTo ? nextIsoDate(effectiveTo) : null

    if (ids.length === 0) {
      return {
        range,
        from: effectiveFrom,
        to: effectiveTo,
        vintage,
        series: {}
      } satisfies WatchSeriesBatchResponse
    }

    const [metaRows, historyRes] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSeriesMeta).where(inArray(watchSeriesMeta.seriesId, [...ids])),
          "seriesBatchMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT series_id, ts, value
              FROM (
                SELECT series_id, ts, value,
                       ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = ${vintage}
                  AND series_id IN (${sql.join(
                    ids.map((id) => sql`${id}`),
                    sql`, `
                  )})
                  ${effectiveFrom ? sql`AND ts >= ${effectiveFrom}` : sql``}
                  ${toUpper ? sql`AND ts < ${toUpper}` : sql``}
              ) ranked
              WHERE rn <= ${MAX_SERIES_BATCH_POINTS}
              ORDER BY series_id ASC, ts ASC
            `),
          "seriesBatchHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const rawRows = extractSqlRows<{
      readonly series_id: string
      readonly ts: string
      readonly value: number
    }>(historyRes)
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
      series[sid] = {
        meta: metaById.get(sid) ?? null,
        latest: last ? { ts: last[0], value: last[1] } : null,
        points: pts
      }
    }

    return {
      range,
      from: effectiveFrom,
      to: effectiveTo,
      vintage,
      series
    } satisfies WatchSeriesBatchResponse
  }).pipe(Effect.withSpan("watch.getSeriesBatch"))
}

export function getWatchFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number,
  options?: {
    readonly from?: string | null
    readonly to?: string | null
  }
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = clampSafeLimit(limit, 400, 20, 2000)
    const fromDate = options?.from ?? null
    const toDate = options?.to ?? null
    const toUpper = toDate ? nextIsoDate(toDate) : null
    const summaryKeyMap: Partial<Record<WatchDomainName, string>> = {
      cot: "cot",
      futures_flow: "futures_flow:matrix",
      finra: "finra:summary",
      etf_flows: "etf_flows:summary",
      crypto_deriv: "crypto_deriv:summary",
      insider: "insider:recent"
    }
    const summaryKey = summaryKeyMap[domain]

    const summaryRows = summaryKey
      ? yield* dbService.query(
          (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, summaryKey)),
          "flowSummarySnap"
        )
      : []

    const rankedFinraSymbols: string[] = []
    if (domain === "finra") {
      const payload = summaryRows[0]?.payloadJson as { readonly rows?: readonly unknown[] } | null | undefined
      const rows = Array.isArray(payload?.rows) ? payload.rows : []
      const seen = new Set<string>()
      for (const item of rows) {
        if (item && typeof item === "object") {
          const sym = (item as { readonly symbol?: unknown }).symbol
          if (typeof sym === "string" && sym.trim() && !seen.has(sym)) {
            seen.add(sym)
            rankedFinraSymbols.push(sym)
          }
        }
      }
    }

    const useRankedFinra = domain === "finra" && rankedFinraSymbols.length > 0
    const rawDomainEntities = useRankedFinra
      ? []
      : (
          yield* dbService.query(
            (db) =>
              db
                .selectDistinct({ entityKey: watchDomainRaw.entityKey })
                .from(watchDomainRaw)
                .where(
                  domain === "futures_flow"
                    ? and(
                        eq(watchDomainRaw.domain, domain),
                        inArray(watchDomainRaw.entityKey, [...CANONICAL_CME_TRACKED_ENTITIES])
                      )
                    : eq(watchDomainRaw.domain, domain)
                )
                .orderBy(asc(watchDomainRaw.entityKey)),
            "flowDomainEntities"
          )
        ).map((e) => e.entityKey)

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
        : domain === "cot" && availableEntities.length > 0
          ? availableEntities[0]
          : undefined)

    const whereConds = [eq(watchDomainRaw.domain, domain)]
    if (effectiveEntity) {
      whereConds.push(eq(watchDomainRaw.entityKey, effectiveEntity))
    } else if (domain === "futures_flow") {
      whereConds.push(inArray(watchDomainRaw.entityKey, [...CANONICAL_CME_TRACKED_ENTITIES]))
    }
    if (fromDate) {
      whereConds.push(gte(watchDomainRaw.recordTs, fromDate))
    }
    if (toUpper) {
      whereConds.push(lt(watchDomainRaw.recordTs, toUpper))
    }

    const rawRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchDomainRaw)
          .where(and(...whereConds))
          .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
          .limit(safeLimit),
      "flowDomainRawRows"
    )

    let dailyRollup: readonly WatchFinraDailyRollupPoint[] | undefined
    if (domain === "finra") {
      const rollupRes = yield* dbService.query(
        (db) =>
          db.execute(sql`
            SELECT
              LEFT(record_ts, 10) AS trade_date,
              SUM(
                CASE WHEN (payload_json->>'short_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'short_volume')::double precision
                  ELSE 0
                END
              ) AS short_volume,
              SUM(
                CASE WHEN (payload_json->>'short_exempt_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'short_exempt_volume')::double precision
                  ELSE 0
                END
              ) AS short_exempt_volume,
              SUM(
                CASE WHEN (payload_json->>'total_volume') ~ '^-?[0-9]+(\\.[0-9]+)?$'
                  THEN (payload_json->>'total_volume')::double precision
                  ELSE 0
                END
              ) AS total_volume,
              COUNT(DISTINCT sub_key)::int AS venue_count,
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
        const rawVenues = Array.isArray(row.venues)
          ? row.venues.map((v) => String(v)).filter(Boolean)
          : []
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
      from: fromDate,
      to: toDate,
      availableEntities,
      summary: summaryRows[0]?.payloadJson ?? null,
      summaryAsOfUtc: summaryRows[0]?.asOfUtc ?? null,
      rawCount: rawRows.length,
      rawRows,
      ...(dailyRollup !== undefined ? { dailyRollup } : {})
    }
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
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["sentiment:radars", "news:velocity"])),
          "newsSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchNewsIntel)
              .where(
                matchAssets.length > 0
                  ? or(
                      ...matchAssets.map(
                        (tok) => sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([tok])}::jsonb`
                      )
                    )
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

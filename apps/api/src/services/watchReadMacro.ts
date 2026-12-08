import { Effect } from "effect"
import { and, asc, desc, eq, gte, inArray, like, lt, lte, ne, notLike, or, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchSeriesMeta,
  watchSnapshots
} from "@phark/db"
import { createSingleFlightTtlCache, extractSqlRows } from "./watchSql"
import { WATCH_READ_CACHE_TTL_MS } from "./watchReadHelpers"
import { MACRO_BUNDLE_SERIES } from "./watchReadMacroSeries"

export { MACRO_BUNDLE_SERIES }

export function orderMacroCalendarUpcomingFirst<
  T extends { readonly recordTs: string }
>(rows: readonly T[], nowIso: string): T[] {
  const nowMs = Date.parse(nowIso)
  const effectiveNowMs = Number.isFinite(nowMs) ? nowMs : Date.now()
  const upcoming: T[] = []
  const past: T[] = []
  for (const row of rows) {
    const tsMs = Date.parse(row.recordTs)
    const isUpcoming = Number.isFinite(tsMs) ? tsMs >= effectiveNowMs : row.recordTs >= nowIso.slice(0, 10)
    if (isUpcoming) {
      upcoming.push(row)
    } else {
      past.push(row)
    }
  }
  upcoming.sort((a, b) => a.recordTs.localeCompare(b.recordTs))
  past.sort((a, b) => b.recordTs.localeCompare(a.recordTs))
  return [...upcoming, ...past]
}

function normalizeDomainRawRows(rawResult: unknown): (typeof watchDomainRaw.$inferSelect)[] {
  return extractSqlRows<Record<string, unknown>>(rawResult).map((r) => ({
    domain: String(r.domain ?? "") as typeof watchDomainRaw.$inferSelect["domain"],
    entityKey: String(r.entity_key ?? r.entityKey ?? ""),
    recordTs: String(r.record_ts ?? r.recordTs ?? ""),
    subKey: String(r.sub_key ?? r.subKey ?? ""),
    source: String(r.source ?? ""),
    fetchedAt: r.fetched_at != null ? String(r.fetched_at) : (r.fetchedAt != null ? String(r.fetchedAt) : null),
    payloadJson: (r.payload_json ?? r.payloadJson ?? {}) as Record<string, unknown>,
    updatedAt: r.updated_at instanceof Date ? r.updated_at : new Date(String(r.updated_at ?? r.updatedAt ?? Date.now()))
  }))
}

function loadWatchMacroUncached() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const nowMs = Date.now()
    const nowIso = new Date(nowMs).toISOString()
    const calFloorIso = new Date(nowMs - 14 * 86_400_000).toISOString().slice(0, 10)
    const calCeilIso = `${new Date(nowMs + 45 * 86_400_000).toISOString().slice(0, 10)}T23:59:59Z`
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
    const calendarBaseConds = [
      eq(watchDomainRaw.domain, "calendar"),
      ne(watchDomainRaw.subKey, "earnings_calendar"),
      notLike(watchDomainRaw.subKey, "earnings_calendar:%"),
      ne(watchDomainRaw.source, "earnings_calendar"),
      ne(watchDomainRaw.subKey, "fedwatch_snapshots"),
      notLike(watchDomainRaw.subKey, "fedwatch_snapshots:%"),
      ne(watchDomainRaw.source, "fedwatch_snapshots"),
      sql`COALESCE(${watchDomainRaw.payloadJson}->>'kind', '') NOT IN ('earnings', 'fedwatch_snapshots')`
    ]
    const earningsBaseConds = [
      eq(watchDomainRaw.domain, "calendar"),
      or(
        eq(watchDomainRaw.subKey, "earnings_calendar"),
        like(watchDomainRaw.subKey, "earnings_calendar:%"),
        eq(watchDomainRaw.source, "earnings_calendar"),
        sql`COALESCE(${watchDomainRaw.payloadJson}->>'kind', '') = 'earnings'`
      )
    ]
    const [
      snaps,
      metaRows,
      somaRawRes,
      fiscalRawRes,
      calendarUpcoming,
      calendarPast,
      earningsUpcoming,
      earningsPast,
      bundleRows
    ] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(inArray(watchSnapshots.key, keys)),
          "macroSnapshots"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .orderBy(asc(watchSeriesMeta.block), asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
          "macroSeriesMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT r.domain, r.entity_key, r.record_ts, r.sub_key, r.source, r.fetched_at, r.payload_json, r.updated_at
              FROM (
                SELECT DISTINCT source, sub_key
                FROM watch_domain_raw
                WHERE domain = 'soma'
              ) p
              CROSS JOIN LATERAL (
                SELECT domain, entity_key, record_ts, sub_key, source, fetched_at, payload_json, updated_at
                FROM watch_domain_raw
                WHERE domain = 'soma'
                  AND source = p.source
                  AND sub_key = p.sub_key
                ORDER BY record_ts DESC
                LIMIT 40
              ) r
              ORDER BY r.record_ts DESC
              LIMIT 160
            `),
          "macroSomaRaw"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT r.domain, r.entity_key, r.record_ts, r.sub_key, r.source, r.fetched_at, r.payload_json, r.updated_at
              FROM (
                SELECT DISTINCT source, sub_key
                FROM watch_domain_raw
                WHERE domain = 'fiscal'
              ) p
              CROSS JOIN LATERAL (
                SELECT domain, entity_key, record_ts, sub_key, source, fetched_at, payload_json, updated_at
                FROM watch_domain_raw
                WHERE domain = 'fiscal'
                  AND source = p.source
                  AND sub_key = p.sub_key
                ORDER BY record_ts DESC
                LIMIT 40
              ) r
              ORDER BY r.record_ts DESC
              LIMIT 160
            `),
          "macroFiscalRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  ...calendarBaseConds,
                  gte(watchDomainRaw.recordTs, nowIso),
                  lte(watchDomainRaw.recordTs, calCeilIso)
                )
              )
              .orderBy(asc(watchDomainRaw.recordTs))
              .limit(160),
          "macroCalendarUpcomingRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  ...calendarBaseConds,
                  gte(watchDomainRaw.recordTs, calFloorIso),
                  lt(watchDomainRaw.recordTs, nowIso)
                )
              )
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(80),
          "macroCalendarPastRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  ...earningsBaseConds,
                  gte(watchDomainRaw.recordTs, nowIso),
                  lte(watchDomainRaw.recordTs, calCeilIso)
                )
              )
              .orderBy(asc(watchDomainRaw.recordTs))
              .limit(160),
          "macroEarningsUpcomingRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                and(
                  ...earningsBaseConds,
                  gte(watchDomainRaw.recordTs, calFloorIso),
                  lt(watchDomainRaw.recordTs, nowIso)
                )
              )
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(80),
          "macroEarningsPastRaw"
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
                ORDER BY ts DESC
                LIMIT 120
              ) h
              ORDER BY s.series_id ASC, h.ts ASC
            `),
          "macroSeriesBundles"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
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
      const sid = String(row.series_id)
      const val = Number(row.value)
      if (!Number.isFinite(val)) continue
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
    const baseDeep = (byKey["macro:deep_bundles"]?.payloadJson ?? null) as Record<string, unknown> | null
    const dailyPulseSnap = byKey["macro:daily_pulse"]
    const dailyPulsePayload = (dailyPulseSnap?.payloadJson ?? null) as Record<string, unknown> | null
    const deepSnap = byKey["macro:deep_bundles"]
    const pulseTs = dailyPulseSnap?.asOfUtc ? new Date(dailyPulseSnap.asOfUtc).getTime() : 0
    const deepTs = deepSnap?.asOfUtc ? new Date(deepSnap.asOfUtc).getTime() : 0
    const pulseIsNewer = Boolean(dailyPulseSnap && (!deepSnap || pulseTs >= deepTs))
    const mergedDeep =
      baseDeep || dailyPulsePayload
        ? {
            ...(baseDeep ?? {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_policy_pulse
              ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
              : baseDeep?.daily_policy_pulse
                ? {}
                : dailyPulsePayload?.daily_policy_pulse
                  ? { daily_policy_pulse: dailyPulsePayload.daily_policy_pulse }
                  : {}),
            ...(pulseIsNewer && dailyPulsePayload?.daily_liquidity_pulse
              ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
              : baseDeep?.daily_liquidity_pulse
                ? {}
                : dailyPulsePayload?.daily_liquidity_pulse
                  ? { daily_liquidity_pulse: dailyPulsePayload.daily_liquidity_pulse }
                  : {})
          }
        : null
    return {
      regime: byKey["regime"]?.payloadJson ?? null,
      curve: byKey["curve"]?.payloadJson ?? null,
      liquidity: byKey["liquidity"]?.payloadJson ?? null,
      volterm: byKey["volterm"]?.payloadJson ?? null,
      fedwatch: byKey["fedwatch"]?.payloadJson ?? null,
      deepBundles: mergedDeep,
      seriesBundles,
      calendar: byKey["calendar:upcoming"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      pillarLineage,
      seriesMeta: metaRows,
      raw: {
        soma: normalizeDomainRawRows(somaRawRes),
        fiscal: normalizeDomainRawRows(fiscalRawRes),
        calendar: orderMacroCalendarUpcomingFirst([...calendarUpcoming, ...calendarPast], nowIso),
        earningsCalendar: orderMacroCalendarUpcomingFirst([...earningsUpcoming, ...earningsPast], nowIso)
      },
      asOfUtc: byKey["regime"]?.asOfUtc ?? null
    }
  })
}

type WatchMacroPayload = Effect.Effect.Success<ReturnType<typeof loadWatchMacroUncached>>
const macroCache = createSingleFlightTtlCache<WatchMacroPayload>(WATCH_READ_CACHE_TTL_MS, "watch_macro")

export function clearWatchMacroCache(): void {
  macroCache.clear()
}

export function getWatchMacro() {
  return macroCache
    .getOrLoad(loadWatchMacroUncached)
    .pipe(
      Effect.map((entry) => entry.value),
      Effect.withSpan("watch.getMacro")
    )
}

export function getWatchPillarLineage(block: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const normalized = block.trim().toUpperCase()
    const [snap] = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(eq(watchSnapshots.key, `lineage:pillar:${normalized}`)),
      "pillarLineageSnap"
    )
    const metaRows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSeriesMeta)
          .where(eq(watchSeriesMeta.block, normalized))
          .orderBy(asc(watchSeriesMeta.tier), asc(watchSeriesMeta.seriesId)),
      "pillarBlockSeriesMeta"
    )
    return {
      block: normalized,
      asOfUtc: snap?.asOfUtc ?? null,
      lineage: snap?.payloadJson ?? null,
      blockSeries: metaRows
    }
  }).pipe(Effect.withSpan("watch.getPillarLineage"))
}

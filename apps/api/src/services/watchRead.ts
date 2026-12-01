import { Effect } from "effect"
import { and, asc, desc, eq, inArray, sql, type SQL } from "drizzle-orm"
import {
  DbService,
  watchCandles,
  watchDomainRaw,
  watchNewsIntel,
  watchPlaybookSignals,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots,
  watchSyncState,
  watchUserPreferences
} from "@phark/db"
import {
  WATCH_GLOSSARY,
  WATCH_REALTIME_SYMBOLS,
  type WatchCandleInterval,
  type WatchDomainName,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"

const REALTIME_SET = new Set<string>(WATCH_REALTIME_SYMBOLS)

const DEFAULT_PREFERENCES: WatchUserPreferencesDto = {
  watchlist: ["XAUUSD", "XAGUSD", "EURUSD", "BTCUSD", "ETHUSD", "CL1"],
  cfdOffsets: {},
  uiMode: "beginner",
  timezone: "WIB",
  layout: {}
}

export function isRealtimeSymbol(symbol: string): boolean {
  return REALTIME_SET.has(symbol.trim().toUpperCase())
}

export function roundPrice(value: number, reference: number): number {
  const decimals = Math.abs(reference) < 20 ? 5 : Math.abs(reference) < 500 ? 3 : 2
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function computeSignalAccountability(
  rows: readonly {
    readonly signalId: string
    readonly symbol: string
    readonly status: string
    readonly rMultiple: number | null
    readonly asOfUtc: string | null
  }[]
) {
  let wins = 0
  let losses = 0
  let active = 0
  let pending = 0
  let expired = 0
  let grossProfitR = 0
  let grossLossR = 0
  let cumulativeR = 0
  const equityCurve: { readonly ts: string; readonly signalId: string; readonly symbol: string; readonly r: number; readonly cumR: number }[] = []

  const chronological = [...rows].sort((a, b) => (a.asOfUtc ?? "").localeCompare(b.asOfUtc ?? ""))
  for (const r of chronological) {
    if (r.status === "HIT_TARGET_WIN") {
      wins += 1
      const val = r.rMultiple ?? 0
      grossProfitR += Math.max(0, val)
      cumulativeR += val
      equityCurve.push({
        ts: r.asOfUtc ?? "",
        signalId: r.signalId,
        symbol: r.symbol,
        r: Number(val.toFixed(3)),
        cumR: Number(cumulativeR.toFixed(3))
      })
    } else if (r.status === "HIT_STOP_LOSS") {
      losses += 1
      const val = r.rMultiple ?? -1
      grossLossR += Math.abs(Math.min(0, val))
      cumulativeR += val
      equityCurve.push({
        ts: r.asOfUtc ?? "",
        signalId: r.signalId,
        symbol: r.symbol,
        r: Number(val.toFixed(3)),
        cumR: Number(cumulativeR.toFixed(3))
      })
    } else if (r.status === "ACTIVE") {
      active += 1
    } else if (r.status === "PENDING_TRIGGER") {
      pending += 1
    } else {
      expired += 1
    }
  }

  const resolved = wins + losses
  const winratePct = resolved > 0 ? Number(((wins / resolved) * 100).toFixed(2)) : null
  const profitFactorR =
    grossLossR > 0 ? Number((grossProfitR / grossLossR).toFixed(3)) : grossProfitR > 0 ? null : 0
  const expectancyR = resolved > 0 ? Number((cumulativeR / resolved).toFixed(3)) : null

  return {
    total: rows.length,
    resolved,
    wins,
    losses,
    active,
    pending,
    expired,
    winratePct,
    profitFactorR,
    expectancyR,
    totalR: Number(cumulativeR.toFixed(3)),
    equityCurve
  }
}

export function getUserWatchPreferences(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [row] = yield* dbService.query(
      (db) => db.select().from(watchUserPreferences).where(eq(watchUserPreferences.userId, userId)),
      "getWatchUserPreferences"
    )
    if (!row) {
      return DEFAULT_PREFERENCES
    }
    return {
      watchlist: Array.isArray(row.watchlistJson) ? row.watchlistJson : DEFAULT_PREFERENCES.watchlist,
      cfdOffsets: row.cfdOffsetsJson ?? {},
      uiMode: row.uiMode ?? "beginner",
      timezone: row.timezone ?? "WIB",
      layout: row.layoutJson ?? {}
    } satisfies WatchUserPreferencesDto
  }).pipe(Effect.withSpan("watch.getUserPreferences"))
}

export function upsertUserWatchPreferences(
  userId: string,
  patch: Partial<{
    readonly watchlist: readonly string[]
    readonly cfdOffsets: Readonly<Record<string, number>>
    readonly uiMode: WatchUiMode
    readonly timezone: WatchTimezone
    readonly layout: Record<string, unknown>
  }>
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const current = yield* getUserWatchPreferences(userId)
    const next: WatchUserPreferencesDto = {
      watchlist: patch.watchlist
        ? Array.from(new Set(patch.watchlist.map((s) => s.trim().toUpperCase()).filter(Boolean)))
        : current.watchlist,
      cfdOffsets: patch.cfdOffsets ? { ...patch.cfdOffsets } : current.cfdOffsets,
      uiMode: patch.uiMode ?? current.uiMode,
      timezone: patch.timezone ?? current.timezone,
      layout: patch.layout ? { ...patch.layout } : current.layout
    }
    const now = new Date()
    yield* dbService.query(
      (db) =>
        db
          .insert(watchUserPreferences)
          .values({
            userId,
            watchlistJson: [...next.watchlist],
            cfdOffsetsJson: { ...next.cfdOffsets },
            uiMode: next.uiMode,
            timezone: next.timezone,
            layoutJson: next.layout,
            updatedAt: now
          })
          .onConflictDoUpdate({
            target: watchUserPreferences.userId,
            set: {
              watchlistJson: [...next.watchlist],
              cfdOffsetsJson: { ...next.cfdOffsets },
              uiMode: next.uiMode,
              timezone: next.timezone,
              layoutJson: next.layout,
              updatedAt: now
            }
          }),
      "upsertWatchUserPreferences"
    )
    return next
  }).pipe(Effect.withSpan("watch.upsertUserPreferences"))
}

export function getWatchBootstrap(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [preferences, snapshots, syncStates, candleSyms] = yield* Effect.all(
      [
        getUserWatchPreferences(userId),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["regime", "system:status", "sentiment:radars"])),
          "bootstrapWatchSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "bootstrapWatchSyncState"
        ),
        dbService.query(
          (db) =>
            db
              .selectDistinct({ symbol: watchCandles.symbol })
              .from(watchCandles)
              .orderBy(asc(watchCandles.symbol)),
          "bootstrapWatchSymbols"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snapshots.map((s) => [s.key, s]))
    return {
      preferences,
      realtimePlaybookSymbols: WATCH_REALTIME_SYMBOLS,
      availableSymbols: candleSyms.map((r) => ({
        symbol: r.symbol,
        isRealtimePlaybook: isRealtimeSymbol(r.symbol)
      })),
      regime: byKey["regime"]?.payloadJson ?? null,
      regimeAsOfUtc: byKey["regime"]?.asOfUtc ?? null,
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      syncStates,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getBootstrap"))
}

const MACRO_BUNDLE_SERIES: readonly string[] = [
  "FRED:DFF",
  "FRED:IORB",
  "FRED:SOFR",
  "FRED:ECBDFR",
  "EODHD:POLICY_BOE",
  "CAL:FOMC_DOT_2026",
  "CAL:FOMC_DOT_2027",
  "CAL:FOMC_DOT_2028",
  "CAL:FOMC_DOT_2029",
  "CAL:FOMC_LONGER",
  "NYFED:ACMTP01",
  "NYFED:ACMTP02",
  "NYFED:ACMTP05",
  "NYFED:ACMTP10",
  "NYFED:LW_RSTAR",
  "NYFED:HLW_RSTAR",
  "CLEVE:EXPINF_1Y",
  "CLEVE:EXPINF_10Y",
  "CLEVE:REALRATE_10Y",
  "CLEVE:IRP_10Y_MODEL",
  "FRED:CPIAUCSL",
  "FRED:CPILFESL",
  "FRED:PCEPILFE",
  "FRED:PPIFIS",
  "FRED:DALLAS_TRIM_12M",
  "NYFED:MCT",
  "FRED:CORESTICKM159SFRBATL",
  "FRED:MICH",
  "NYFED:GSCPI",
  "FRED:DCOILWTICO",
  "FRED:DCOILBRENTEU",
  "FRED:DHHNGSP",
  "FRED:GASREGW",
  "CLEVE:RECPROB",
  "PHILLY:ANXIOUS",
  "FRED:SAHMREALTIME",
  "FRED:ICSA",
  "FRED:CCSA",
  "FRED:UNRATE",
  "FRED:U6RATE",
  "FRED:GDPNOW",
  "FRED:INDPRO",
  "FRED:RSAFS",
  "FRED:HOUST",
  "FRED:PERMIT",
  "FRED:MORTGAGE30US",
  "NYFED:ESMS_HEADLINE",
  "NYFED:ESMS_NEW_ORDERS",
  "NYFED:ESMS_PRICES_PAID",
  "FRED:ANFCI",
  "FRED:WRESBAL",
  "FRED:M2SL",
  "FRED:DCPF3M",
  "NYFED:SOFR_P1",
  "NYFED:SOFR_P25",
  "NYFED:SOFR_P75",
  "NYFED:SOFR_P99",
  "NYFED:SRF_TOTAL",
  "FISCAL:DEBT_TOTAL",
  "FRED:BAMLH0A0HYM2",
  "FRED:BAMLC0A0CM",
  "NYFED:HHDC_DQ90_FLOW_CC",
  "NYFED:HHDC_DQ90_FLOW_AUTO",
  "NYFED:HHDC_DQ90_FLOW_MORTGAGE",
  "NYFED:HHDC_DQ90_FLOW_STUDENT",
  "GEO:GPR",
  "GEO:GPRD",
  "GEO:HARPEX",
  "EODHD:BDI",
  "LME:CA_STOCKS"
]

export function getWatchMacro() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const keys = [
      "regime",
      "curve",
      "liquidity",
      "volterm",
      "fedwatch",
      "macro:deep_bundles",
      "calendar:upcoming",
      "lineage:pillar:A",
      "lineage:pillar:B",
      "lineage:pillar:C",
      "lineage:pillar:D",
      "lineage:pillar:E",
      "lineage:pillar:F"
    ]
    const [snaps, metaRows, somaRaw, fiscalRaw, calendarRaw, bundleRows] = yield* Effect.all(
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
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "soma"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroSomaRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "fiscal"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroFiscalRaw"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(eq(watchDomainRaw.domain, "calendar"))
              .orderBy(desc(watchDomainRaw.recordTs))
              .limit(160),
          "macroCalendarRaw"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              SELECT series_id, ts, value
              FROM (
                SELECT series_id, ts, value,
                       ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE vintage_ts = 'realtime'
                  AND series_id IN (${sql.join(
                    MACRO_BUNDLE_SERIES.map((id) => sql`${id}`),
                    sql`, `
                  )})
              ) ranked
              WHERE rn <= 120
              ORDER BY series_id ASC, ts ASC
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
    const rawBundleList = Array.isArray(bundleRows)
      ? (bundleRows as unknown as readonly {
          readonly series_id: string
          readonly ts: string
          readonly value: number
        }[])
      : (((bundleRows as unknown as {
          readonly rows?: readonly {
            readonly series_id: string
            readonly ts: string
            readonly value: number
          }[]
        }).rows ?? []) as readonly {
          readonly series_id: string
          readonly ts: string
          readonly value: number
        }[])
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
    return {
      regime: byKey["regime"]?.payloadJson ?? null,
      curve: byKey["curve"]?.payloadJson ?? null,
      liquidity: byKey["liquidity"]?.payloadJson ?? null,
      volterm: byKey["volterm"]?.payloadJson ?? null,
      fedwatch: byKey["fedwatch"]?.payloadJson ?? null,
      deepBundles: byKey["macro:deep_bundles"]?.payloadJson ?? null,
      seriesBundles,
      calendar: byKey["calendar:upcoming"]?.payloadJson ?? null,
      pillarLineage,
      seriesMeta: metaRows,
      raw: {
        soma: somaRaw,
        fiscal: fiscalRaw,
        calendar: calendarRaw
      },
      asOfUtc: byKey["regime"]?.asOfUtc ?? null
    }
  }).pipe(Effect.withSpan("watch.getMacro"))
}

export function getWatchSeriesHistory(seriesId: string, limit: number, vintage: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(10, Math.min(2000, limit))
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

const RESAMPLE_SOURCE: Readonly<
  Record<WatchCandleInterval, { readonly base: "1m" | "5m" | "1d"; readonly multiplier: number; readonly bucketSec: number | "week" }>
> = {
  "1m": { base: "1m", multiplier: 1, bucketSec: 60 },
  "5m": { base: "5m", multiplier: 1, bucketSec: 300 },
  "15m": { base: "5m", multiplier: 3, bucketSec: 900 },
  "30m": { base: "5m", multiplier: 6, bucketSec: 1800 },
  "1h": { base: "5m", multiplier: 12, bucketSec: 3600 },
  "4h": { base: "5m", multiplier: 48, bucketSec: 14400 },
  "1d": { base: "1d", multiplier: 1, bucketSec: 86400 },
  "1w": { base: "1d", multiplier: 7, bucketSec: "week" }
}

interface ResampleableCandle {
  readonly symbol: string
  readonly interval: string
  readonly barTsUtc: string
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number | null
  readonly source: string
}

function weekStartIso(ms: number): string {
  const d = new Date(ms)
  const day = d.getUTCDay()
  const diffToMon = day === 0 ? 6 : day - 1
  const monday = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - diffToMon)
  return new Date(monday).toISOString()
}

export function resampleCandles<T extends ResampleableCandle>(
  ascRows: readonly T[],
  targetInterval: WatchCandleInterval
): ResampleableCandle[] {
  const spec = RESAMPLE_SOURCE[targetInterval]
  if (spec.multiplier === 1) {
    return ascRows.map((r) => ({ ...r, interval: targetInterval }))
  }
  const buckets = new Map<string, ResampleableCandle>()
  for (const r of ascRows) {
    const ms = new Date(r.barTsUtc).getTime()
    if (!Number.isFinite(ms)) continue
    const bucketIso =
      spec.bucketSec === "week"
        ? weekStartIso(ms)
        : new Date(Math.floor(ms / 1000 / spec.bucketSec) * spec.bucketSec * 1000).toISOString()
    const existing = buckets.get(bucketIso)
    if (!existing) {
      buckets.set(bucketIso, {
        symbol: r.symbol,
        interval: targetInterval,
        barTsUtc: bucketIso,
        open: r.open,
        high: r.high,
        low: r.low,
        close: r.close,
        volume: r.volume,
        source: r.source
      })
    } else {
      buckets.set(bucketIso, {
        ...existing,
        high: Math.max(existing.high, r.high),
        low: Math.min(existing.low, r.low),
        close: r.close,
        volume:
          existing.volume !== null || r.volume !== null
            ? (existing.volume ?? 0) + (r.volume ?? 0)
            : null
      })
    }
  }
  return Array.from(buckets.values()).sort((a, b) => a.barTsUtc.localeCompare(b.barTsUtc))
}

export function getWatchCandles(
  symbol: string,
  interval: WatchCandleInterval,
  limit: number,
  offset: number
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const sym = symbol.trim().toUpperCase()
    const safeLimit = Math.max(10, Math.min(1500, limit))
    const spec = RESAMPLE_SOURCE[interval] ?? RESAMPLE_SOURCE["5m"]
    const rawFetchLimit = Math.min(12000, safeLimit * spec.multiplier + spec.multiplier)

    const rows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchCandles)
          .where(and(eq(watchCandles.symbol, sym), eq(watchCandles.interval, spec.base)))
          .orderBy(desc(watchCandles.barTsUtc))
          .limit(rawFetchLimit),
      "getWatchCandles"
    )
    const ascBase = [...rows].reverse()
    const resampled = resampleCandles(ascBase, interval).slice(-safeLimit)
    const ascRows = resampled.map((r) => {
      if (offset === 0) return r
      return {
        ...r,
        open: roundPrice(r.open + offset, r.close),
        high: roundPrice(r.high + offset, r.close),
        low: roundPrice(r.low + offset, r.close),
        close: roundPrice(r.close + offset, r.close)
      }
    })
    return {
      symbol: sym,
      interval,
      isRealtimePlaybook: isRealtimeSymbol(sym),
      cfdOffset: offset,
      count: ascRows.length,
      candles: ascRows
    }
  }).pipe(Effect.withSpan("watch.getCandles"))
}

export function getWatchAssetDesk(symbol: string, userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const sym = symbol.trim().toUpperCase()
    const isRealtime = isRealtimeSymbol(sym)
    const prefs = yield* getUserWatchPreferences(userId)
    const cfdOffset = Number(prefs.cfdOffsets[sym] ?? 0)
    const snapKeys = isRealtime ? [`levels:${sym}`, `playbook:${sym}`] : [`levels:${sym}`]

    const [snaps, signals] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(watchSnapshots).where(inArray(watchSnapshots.key, snapKeys)),
          "assetDeskSnapshots"
        ),
        isRealtime
          ? dbService.query(
              (db) =>
                db
                  .select()
                  .from(watchPlaybookSignals)
                  .where(eq(watchPlaybookSignals.symbol, sym))
                  .orderBy(desc(watchPlaybookSignals.asOfUtc))
                  .limit(30),
              "assetDeskSignals"
            )
          : Effect.succeed([])
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      symbol: sym,
      isRealtimePlaybook: isRealtime,
      cfdOffset,
      levels: byKey[`levels:${sym}`]?.payloadJson ?? null,
      levelsAsOfUtc: byKey[`levels:${sym}`]?.asOfUtc ?? null,
      playbook: isRealtime ? (byKey[`playbook:${sym}`]?.payloadJson ?? null) : null,
      playbookAsOfUtc: isRealtime ? (byKey[`playbook:${sym}`]?.asOfUtc ?? null) : null,
      signals
    }
  }).pipe(Effect.withSpan("watch.getAssetDesk"))
}

export function getWatchFlowDomain(
  domain: WatchDomainName,
  entityKey: string | undefined,
  limit: number
) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(20, Math.min(2000, limit))
    const summaryKeyMap: Partial<Record<WatchDomainName, string>> = {
      cot: "cot",
      futures_flow: "futures_flow:matrix",
      finra: "finra:summary",
      etf_flows: "etf_flows:summary",
      crypto_deriv: "crypto_deriv:summary",
      insider: "insider:recent"
    }
    const summaryKey = summaryKeyMap[domain]

    const entities = yield* dbService.query(
      (db) =>
        db
          .selectDistinct({ entityKey: watchDomainRaw.entityKey })
          .from(watchDomainRaw)
          .where(eq(watchDomainRaw.domain, domain))
          .orderBy(asc(watchDomainRaw.entityKey)),
      "flowDomainEntities"
    )
    const effectiveEntity =
      entityKey || (domain === "cot" && entities.length > 0 ? entities[0].entityKey : undefined)

    const [summaryRows, rawRows] = yield* Effect.all(
      [
        summaryKey
          ? dbService.query(
              (db) => db.select().from(watchSnapshots).where(eq(watchSnapshots.key, summaryKey)),
              "flowSummarySnap"
            )
          : Effect.succeed([]),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchDomainRaw)
              .where(
                effectiveEntity
                  ? and(
                      eq(watchDomainRaw.domain, domain),
                      eq(watchDomainRaw.entityKey, effectiveEntity)
                    )
                  : eq(watchDomainRaw.domain, domain)
              )
              .orderBy(desc(watchDomainRaw.recordTs), asc(watchDomainRaw.subKey))
              .limit(safeLimit),
          "flowDomainRawRows"
        )
      ],
      { concurrency: "unbounded" }
    )

    return {
      domain,
      entityKey: effectiveEntity ?? null,
      availableEntities: entities.map((e) => e.entityKey),
      summary: summaryRows[0]?.payloadJson ?? null,
      summaryAsOfUtc: summaryRows[0]?.asOfUtc ?? null,
      rawCount: rawRows.length,
      rawRows
    }
  }).pipe(Effect.withSpan("watch.getFlowDomain"))
}

export function getWatchSignals(symbol: string | undefined, status: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(10, Math.min(500, limit))
    const conditions: SQL[] = []
    if (symbol) conditions.push(eq(watchPlaybookSignals.symbol, symbol.trim().toUpperCase()))
    if (status) conditions.push(eq(watchPlaybookSignals.status, status.trim().toUpperCase()))

    const rows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchPlaybookSignals)
          .where(conditions.length > 0 ? and(...conditions) : undefined)
          .orderBy(desc(watchPlaybookSignals.asOfUtc))
          .limit(safeLimit),
      "getWatchSignals"
    )

    return {
      realtimeSymbols: WATCH_REALTIME_SYMBOLS,
      accountability: computeSignalAccountability(rows),
      signals: rows
    }
  }).pipe(Effect.withSpan("watch.getSignals"))
}

export function getWatchNewsIntel(asset: string | undefined, limit: number) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const safeLimit = Math.max(10, Math.min(300, limit))
    const assetUpper = asset?.trim().toUpperCase()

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
                assetUpper
                  ? sql`${watchNewsIntel.assetsJson} @> ${JSON.stringify([assetUpper])}::jsonb`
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
    return {
      radars: byKey["sentiment:radars"]?.payloadJson ?? null,
      velocity: byKey["news:velocity"]?.payloadJson ?? null,
      asOfUtc: byKey["sentiment:radars"]?.asOfUtc ?? null,
      articles
    }
  }).pipe(Effect.withSpan("watch.getNewsIntel"))
}

export function getWatchAudit() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, syncStates, signals] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(inArray(watchSnapshots.key, ["system:status", "alerts:recent"])),
          "auditSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "auditSyncStates"
        ),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchPlaybookSignals)
              .orderBy(desc(watchPlaybookSignals.asOfUtc))
              .limit(500),
          "auditSignals"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      alerts: byKey["alerts:recent"]?.payloadJson ?? null,
      syncStates,
      accountability: computeSignalAccountability(signals)
    }
  }).pipe(Effect.withSpan("watch.getAudit"))
}

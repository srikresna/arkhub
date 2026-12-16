import { Effect } from "effect"
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm"
import { DbService, tradeJournals, watchSnapshots } from "@phark/db"
import {
  DAILY_DESK_IDS,
  ValidationError,
  aggregateDeskLedger,
  buildDeskTradeSnapshot,
  computeAbdiRanaldoSpread,
  normalizeJournalSymbolToDeskId,
  normalizeWaveCIntelBundle,
  resolveDeskTradeR,
  type DeskLedgerRow,
  type TradeDeskSnapshot,
  type WatchDeskContext,
  type WatchDeskLiveInstrument,
  type WatchIntradayBarPoint,
  type WatchIntradayBarsResponse,
  type WatchIntradayDeskContextResponse,
  type WaveCIntelBundle
} from "@phark/shared"
import { liveTapeHub } from "./liveTapeHub"
import { extractSqlRows } from "./watchSql"

export const DESK_CONTEXT_SNAPSHOT_KEY = "intraday:desk_context"
export const WAVE_C_SNAPSHOT_KEY = "quant:wave_c_intel"
export const DAILY_STATE_SNAPSHOT_KEY = "intraday:daily_state"
const DESK_TAPE_LOOKBACK_MS = 10 * 60_000
const DESK_LEDGER_START_UTC = new Date("2026-12-15T00:00:00.000Z")
const DESK_LEDGER_MAX_TRADES = 1000
const DESK_ID_SET: ReadonlySet<string> = new Set(DAILY_DESK_IDS)
const INTRADAY_BARS_DEFAULT_LIMIT = 180
const INTRADAY_BARS_MAX_LIMIT = 390
const SYMBOL_RE = /^[A-Z0-9._!/-]{1,24}$/

function toIsoString(value: unknown): string | null {
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value.toISOString() : null
  }
  if (typeof value === "string") {
    const ms = Date.parse(value)
    return Number.isFinite(ms) ? new Date(ms).toISOString() : null
  }
  return null
}

function toFiniteNumber(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value)
    return Number.isFinite(parsed) ? parsed : null
  }
  return null
}

function parseDeskContextPayload(raw: unknown): WatchDeskContext | null {
  let value = raw
  if (typeof value === "string") {
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as WatchDeskContext
}

export function getWatchIntradayDeskContext() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const result = yield* dbService
      .query(
        (db) =>
          db.execute(sql`
            SELECT observed_utc, payload_json
            FROM watch_intraday_snapshots
            WHERE snapshot_key = ${DESK_CONTEXT_SNAPSHOT_KEY}
            ORDER BY observed_utc DESC
            LIMIT 1
          `),
        "watchIntradayDeskContext"
      )
      .pipe(Effect.catchAll(() => Effect.succeed(null)))
    const row = extractSqlRows<{
      readonly observed_utc: unknown
      readonly payload_json: unknown
    }>(result)[0]
    if (!row) {
      const empty: WatchIntradayDeskContextResponse = { asOfUtc: null, context: null }
      return empty
    }
    const context = parseDeskContextPayload(row.payload_json)
    if (!context) {
      const empty: WatchIntradayDeskContextResponse = { asOfUtc: null, context: null }
      return empty
    }
    const asOfUtc =
      toIsoString(row.observed_utc) ??
      (typeof context.asOfUtc === "string" && Number.isFinite(Date.parse(context.asOfUtc))
        ? context.asOfUtc
        : null)
    const response: WatchIntradayDeskContextResponse = { asOfUtc, context }
    return response
  }).pipe(Effect.withSpan("watch.intraday.deskContext"))
}

function parseJsonObject(raw: unknown): Record<string, unknown> | null {
  let value = raw
  if (typeof value === "string") {
    try {
      value = JSON.parse(value)
    } catch {
      return null
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return null
  return value as Record<string, unknown>
}

export function lookupDeskTapeSnapshot(symbol: string, at: Date) {
  return Effect.gen(function* () {
    const deskId = normalizeJournalSymbolToDeskId(symbol)
    if (!DESK_ID_SET.has(deskId)) return null
    const from = new Date(at.getTime() - DESK_TAPE_LOOKBACK_MS)
    const dbService = yield* DbService
    const result = yield* dbService.query(
      (db) =>
        db.execute(sql`
          SELECT observed_utc, payload_json -> 'desk' -> 'instruments' -> ${deskId} AS inst
          FROM watch_intraday_snapshots
          WHERE snapshot_key = ${DAILY_STATE_SNAPSHOT_KEY}
            AND observed_utc <= ${at.toISOString()}::timestamptz
            AND observed_utc >= ${from.toISOString()}::timestamptz
          ORDER BY observed_utc DESC
          LIMIT 1
        `),
      "watchIntradayDeskTapeLookup"
    )
    const row = extractSqlRows<{ readonly observed_utc: unknown; readonly inst: unknown }>(result)[0]
    if (!row) return null
    const inst = parseJsonObject(row.inst)
    const observed = toIsoString(row.observed_utc)
    if (!inst || !observed) return null
    const snapshot: TradeDeskSnapshot = buildDeskTradeSnapshot({
      deskId,
      capturedAt: new Date(observed),
      live: inst as unknown as WatchDeskLiveInstrument,
      verdict: null,
      swing: null,
      riskGate: null,
      minutesToNextEvent: null
    })
    return snapshot
  })
}

function readStoredDeskSnapshot(metadata: unknown): TradeDeskSnapshot | null {
  const meta = parseJsonObject(metadata)
  const snap = meta ? parseJsonObject(meta.deskSnapshot) : null
  if (!snap || snap.v !== 1 || typeof snap.deskId !== "string") return null
  return snap as unknown as TradeDeskSnapshot
}

interface DeskTapeBatchLookupRequest {
  readonly idx: number
  readonly desk_id: string
  readonly opened_at: string
  readonly lookback_from: string
}

export function batchLookupDeskTapeSnapshots(requests: readonly DeskTapeBatchLookupRequest[]) {
  return Effect.gen(function* () {
    const byIdx = new Map<number, TradeDeskSnapshot>()
    if (requests.length === 0) return byIdx
    const dbService = yield* DbService
    const payload = JSON.stringify(requests)
    const result = yield* dbService.query(
      (db) =>
        db.execute(sql`
          SELECT req.idx, req.desk_id, snap.observed_utc, snap.inst
          FROM jsonb_to_recordset(${payload}::jsonb)
            AS req(idx integer, desk_id text, opened_at timestamptz, lookback_from timestamptz)
          LEFT JOIN LATERAL (
            SELECT
              s.observed_utc,
              s.payload_json -> 'desk' -> 'instruments' -> req.desk_id AS inst
            FROM watch_intraday_snapshots s
            WHERE s.snapshot_key = ${DAILY_STATE_SNAPSHOT_KEY}
              AND s.observed_utc <= req.opened_at
              AND s.observed_utc >= req.lookback_from
            ORDER BY s.observed_utc DESC
            LIMIT 1
          ) snap ON true
        `),
      "watchIntradayDeskTapeBatchLookup"
    )
    const rows = extractSqlRows<{
      readonly idx: unknown
      readonly desk_id: unknown
      readonly observed_utc: unknown
      readonly inst: unknown
    }>(result)
    for (const row of rows) {
      const idx = toFiniteNumber(row.idx)
      const deskId = typeof row.desk_id === "string" ? row.desk_id : null
      const observed = toIsoString(row.observed_utc)
      const inst = parseJsonObject(row.inst)
      if (idx === null || !deskId || !observed || !inst) continue
      byIdx.set(
        idx,
        buildDeskTradeSnapshot({
          deskId,
          capturedAt: new Date(observed),
          live: inst as unknown as WatchDeskLiveInstrument,
          verdict: null,
          swing: null,
          riskGate: null,
          minutesToNextEvent: null
        })
      )
    }
    return byIdx
  })
}

export function getWatchIntradayDeskLedger(userId: string, now: Date = new Date()) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const trades = yield* dbService.query(
      (db) =>
        db
          .select({
            symbol: tradeJournals.symbol,
            direction: tradeJournals.direction,
            entryPrice: tradeJournals.entryPrice,
            stopLoss: tradeJournals.stopLoss,
            exitPrice: tradeJournals.exitPrice,
            rMultiple: tradeJournals.rMultiple,
            riskAmount: tradeJournals.riskAmount,
            netPnl: tradeJournals.netPnl,
            openedAt: tradeJournals.openedAt,
            metadata: tradeJournals.metadata
          })
          .from(tradeJournals)
          .where(
            and(
              eq(tradeJournals.userId, userId),
              isNotNull(tradeJournals.closedAt),
              gte(tradeJournals.openedAt, DESK_LEDGER_START_UTC)
            )
          )
          .orderBy(desc(tradeJournals.openedAt))
          .limit(DESK_LEDGER_MAX_TRADES),
      "watchIntradayDeskLedgerTrades"
    )

    const prepared: {
      readonly r: number
      readonly direction: string | null
      readonly stored: TradeDeskSnapshot | null
    }[] = []
    const batchRequests: DeskTapeBatchLookupRequest[] = []

    for (let i = 0; i < trades.length; i += 1) {
      const trade = trades[i]!
      const r = resolveDeskTradeR({ ...trade, openedAt: trade.openedAt.toISOString() })
      if (r === null) continue
      const stored = readStoredDeskSnapshot(trade.metadata)
      const rowIndex = prepared.length
      prepared.push({ r, direction: trade.direction, stored })
      if (!stored) {
        const deskId = normalizeJournalSymbolToDeskId(trade.symbol)
        if (DESK_ID_SET.has(deskId)) {
          const openedAtMs = trade.openedAt.getTime()
          if (Number.isFinite(openedAtMs)) {
            batchRequests.push({
              idx: rowIndex,
              desk_id: deskId,
              opened_at: new Date(openedAtMs).toISOString(),
              lookback_from: new Date(openedAtMs - DESK_TAPE_LOOKBACK_MS).toISOString()
            })
          }
        }
      }
    }

    const lookedUpByIdx = yield* batchLookupDeskTapeSnapshots(batchRequests)
    const rows: DeskLedgerRow[] = prepared.map((item, idx) => ({
      r: item.r,
      direction: item.direction,
      snapshot: item.stored ?? lookedUpByIdx.get(idx) ?? null
    }))
    return aggregateDeskLedger(rows, now)
  }).pipe(Effect.withSpan("watch.intraday.deskLedger"))
}

export function normalizeIntradayBarsLimit(rawLimit: number | string | undefined): number {
  const parsed = typeof rawLimit === "string" ? Number(rawLimit) : rawLimit
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) {
    return INTRADAY_BARS_DEFAULT_LIMIT
  }
  return Math.max(1, Math.min(INTRADAY_BARS_MAX_LIMIT, Math.floor(parsed)))
}

export function validateIntradayBarsSymbol(rawSymbol: string | undefined): string | null {
  const sym = (rawSymbol ?? "").trim().toUpperCase()
  if (!sym || !SYMBOL_RE.test(sym)) return null
  return sym
}

export function getWatchIntradayBars(rawSymbol: string, rawLimit?: number | string) {
  return Effect.gen(function* () {
    const symbol = validateIntradayBarsSymbol(rawSymbol)
    if (!symbol) {
      return yield* Effect.fail(
        new ValidationError({
          message: "Query parameter 'symbol' must be a valid ticker",
          field: "symbol"
        })
      )
    }
    const limit = normalizeIntradayBarsLimit(rawLimit)
    const memoryBars = liveTapeHub.getBars(symbol)
    if (memoryBars.length > 0) {
      const sliced = memoryBars.slice(-limit)
      const bars: WatchIntradayBarPoint[] = sliced.map((b) => ({
        bucketUtc: b.bucketUtc,
        open: b.open,
        high: b.high,
        low: b.low,
        close: b.close,
        volume: b.volume
      }))
      const response: WatchIntradayBarsResponse = {
        symbol,
        asOfUtc: bars[bars.length - 1]?.bucketUtc ?? new Date().toISOString(),
        source: "MEMORY_RING",
        bars,
        spread: computeAbdiRanaldoSpread(bars)
      }
      return response
    }

    const dbService = yield* DbService
    const result = yield* dbService
      .query(
        (db) =>
          db.execute(sql`
            SELECT bucket_utc, open, high, low, close, volume
            FROM (
              SELECT DISTINCT ON (bucket_utc)
                bucket_utc, open, high, low, close, volume
              FROM watch_intraday_bars_1m
              WHERE symbol = ${symbol}
              ORDER BY bucket_utc DESC, ingested_at DESC
              LIMIT ${limit}
            ) sub
            ORDER BY bucket_utc ASC
          `),
        "watchIntradayBars1mFallback"
      )
      .pipe(Effect.catchAll(() => Effect.succeed(null)))

    const pgRows = extractSqlRows<{
      readonly bucket_utc: unknown
      readonly open: unknown
      readonly high: unknown
      readonly low: unknown
      readonly close: unknown
      readonly volume: unknown
    }>(result)

    const bars: WatchIntradayBarPoint[] = []
    for (const row of pgRows) {
      const bucketUtc = toIsoString(row.bucket_utc)
      const open = toFiniteNumber(row.open)
      const high = toFiniteNumber(row.high)
      const low = toFiniteNumber(row.low)
      const close = toFiniteNumber(row.close)
      const volume = toFiniteNumber(row.volume) ?? 0
      if (!bucketUtc || open === null || high === null || low === null || close === null) continue
      bars.push({ bucketUtc, open, high, low, close, volume })
    }

    const response: WatchIntradayBarsResponse = {
      symbol,
      asOfUtc: bars[bars.length - 1]?.bucketUtc ?? new Date().toISOString(),
      source: bars.length > 0 ? "PG_FALLBACK" : "EMPTY",
      bars,
      spread: computeAbdiRanaldoSpread(bars)
    }
    return response
  }).pipe(Effect.withSpan("watch.intraday.bars"))
}

export function getWatchQuantWaveC() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rows = yield* dbService
      .query(
        (db) =>
          db
            .select({
              asOfUtc: watchSnapshots.asOfUtc,
              payloadJson: watchSnapshots.payloadJson
            })
            .from(watchSnapshots)
            .where(eq(watchSnapshots.key, WAVE_C_SNAPSHOT_KEY))
            .limit(1),
        "watchQuantWaveC"
      )
      .pipe(Effect.catchAll(() => Effect.succeed([])))
    const snap = rows[0]
    const bundle: WaveCIntelBundle = normalizeWaveCIntelBundle(
      snap?.payloadJson ?? null,
      snap?.asOfUtc ?? null
    )
    return bundle
  }).pipe(Effect.withSpan("watch.quant.waveC"))
}

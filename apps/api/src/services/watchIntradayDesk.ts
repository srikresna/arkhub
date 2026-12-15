import { Effect } from "effect"
import { and, desc, eq, gte, isNotNull, sql } from "drizzle-orm"
import { DbService, tradeJournals } from "@phark/db"
import {
  DAILY_DESK_IDS,
  aggregateDeskLedger,
  buildDeskTradeSnapshot,
  normalizeJournalSymbolToDeskId,
  resolveDeskTradeR,
  type DeskLedgerRow,
  type TradeDeskSnapshot,
  type WatchDeskContext,
  type WatchDeskLiveInstrument,
  type WatchIntradayDeskContextResponse
} from "@phark/shared"
import { extractSqlRows } from "./watchSql"

export const DESK_CONTEXT_SNAPSHOT_KEY = "intraday:desk_context"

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

export const DAILY_STATE_SNAPSHOT_KEY = "intraday:daily_state"
const DESK_TAPE_LOOKBACK_MS = 10 * 60_000
const DESK_LEDGER_START_UTC = new Date("2026-12-15T00:00:00.000Z")
const DESK_LEDGER_MAX_TRADES = 1000
const DESK_ID_SET: ReadonlySet<string> = new Set(DAILY_DESK_IDS)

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
    const rows = yield* Effect.forEach(
      trades,
      (trade) =>
        Effect.gen(function* () {
          const r = resolveDeskTradeR({ ...trade, openedAt: trade.openedAt.toISOString() })
          if (r === null) return null
          const stored = readStoredDeskSnapshot(trade.metadata)
          const snapshot = stored ?? (yield* lookupDeskTapeSnapshot(trade.symbol, trade.openedAt))
          const row: DeskLedgerRow = { r, direction: trade.direction, snapshot }
          return row
        }),
      { concurrency: 4 }
    )
    return aggregateDeskLedger(
      rows.filter((row): row is DeskLedgerRow => row !== null),
      now
    )
  }).pipe(Effect.withSpan("watch.intraday.deskLedger"))
}

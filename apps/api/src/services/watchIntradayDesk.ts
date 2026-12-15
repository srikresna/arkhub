import { Effect } from "effect"
import { sql } from "drizzle-orm"
import { DbService } from "@phark/db"
import type { WatchDeskContext, WatchIntradayDeskContextResponse } from "@phark/shared"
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

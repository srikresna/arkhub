import { Effect } from "effect"
import { and, asc, eq, gte, inArray, lte, sql } from "drizzle-orm"
import {
  DbService,
  watchSeriesHistory,
  watchSeriesMeta
} from "@phark/db"
import { ValidationError } from "@phark/shared"
import { writeSeriesParquet, type ParquetSeriesRow } from "./parquetWriter"
import { extractSqlRows, parseSeriesIds } from "./watchSql"

const MAX_QUANT_V1_IDS = 50
export const MAX_EXPORT_ROWS = 50_000

export function parseQuantV1Ids(raw: string | undefined): string[] {
  return parseSeriesIds(raw)
}

export function getQuantV1Series(input: {
  readonly ids: readonly string[]
  readonly from: string | null
  readonly to: string | null
  readonly vintage: "realtime" | "first"
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const perSeriesLimit = Math.max(1, Math.floor(MAX_EXPORT_ROWS / input.ids.length))
    const idParams = input.ids.map((id) => sql`${id}`)
    const fromClause = input.from ? sql`AND ts >= ${input.from}` : sql``
    const toClause = input.to ? sql`AND ts <= ${`${input.to}T23:59:59Z`}` : sql``

    const [metaRows, historyRowsRaw] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .where(inArray(watchSeriesMeta.seriesId, [...input.ids])),
          "quantV1SeriesMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              WITH ranked AS (
                SELECT
                  series_id,
                  ts,
                  vintage_ts,
                  value,
                  source,
                  release_ts,
                  ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM watch_series_history
                WHERE series_id IN (${sql.join(idParams, sql`, `)})
                  AND vintage_ts = ${input.vintage}
                  ${fromClause}
                  ${toClause}
              )
              SELECT series_id, ts, vintage_ts, value, source, release_ts, rn
              FROM ranked
              WHERE rn <= ${perSeriesLimit + 1}
              ORDER BY series_id ASC, ts ASC
            `),
          "quantV1SeriesHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const rawList = extractSqlRows<Record<string, unknown>>(historyRowsRaw)
    let truncated = false
    const historyRows: {
      readonly seriesId: string
      readonly ts: string
      readonly value: number
      readonly releaseTs: string | null
      readonly source: string
    }[] = []
    for (const raw of rawList) {
      const rnRaw = raw.rn !== undefined && raw.rn !== null ? Number(raw.rn) : null
      if (rnRaw !== null && Number.isFinite(rnRaw) && rnRaw > perSeriesLimit) {
        truncated = true
        continue
      }
      const value = Number(raw.value)
      if (!Number.isFinite(value)) continue
      const releaseVal = raw.release_ts ?? raw.releaseTs
      historyRows.push({
        seriesId: String(raw.series_id ?? raw.seriesId ?? ""),
        ts: String(raw.ts ?? ""),
        value,
        releaseTs: typeof releaseVal === "string" && releaseVal.length > 0 ? releaseVal : null,
        source: String(raw.source ?? "")
      })
    }

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const grouped = new Map<
      string,
      { readonly ts: string; readonly value: number; readonly releaseTs: string | null; readonly source: string }[]
    >()
    for (const id of input.ids) grouped.set(id, [])

    for (const row of historyRows) {
      grouped.get(row.seriesId)?.push({
        ts: row.ts,
        value: row.value,
        releaseTs: row.releaseTs ?? null,
        source: row.source
      })
    }

    const series: Record<
      string,
      {
        readonly meta: typeof watchSeriesMeta.$inferSelect | null
        readonly count: number
        readonly points: readonly {
          readonly ts: string
          readonly value: number
          readonly releaseTs: string | null
          readonly source: string
        }[]
      }
    > = {}

    for (const id of input.ids) {
      const pts = grouped.get(id) ?? []
      series[id] = {
        meta: metaById.get(id) ?? null,
        count: pts.length,
        points: pts
      }
    }

    return {
      vintage: input.vintage,
      from: input.from,
      to: input.to,
      totalRows: historyRows.length,
      truncated,
      maxRows: MAX_EXPORT_ROWS,
      series
    }
  }).pipe(Effect.withSpan("quant.v1.series"))
}

function defaultPublicationLagDays(freq: string | null | undefined): number {
  const f = (freq ?? "").trim().toUpperCase()
  if (f === "Q" || f === "QUARTERLY") return 60
  if (f === "M" || f === "MONTHLY") return 35
  if (f === "W" || f === "WEEKLY") return 7
  return 0
}

function addDaysIso(dateIso: string, days: number): string {
  const ms = Date.parse(`${dateIso.slice(0, 10)}T00:00:00Z`)
  if (!Number.isFinite(ms)) return dateIso.slice(0, 10)
  return new Date(ms + days * 86_400_000).toISOString().slice(0, 10)
}

export function getQuantV1Pit(input: {
  readonly asOf: string
  readonly ids: readonly string[]
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const perSeriesLimit = Math.max(1, Math.floor(MAX_EXPORT_ROWS / input.ids.length))
    const idParams = input.ids.map((id) => sql`${id}`)
    const asOfUpper = `${input.asOf}T23:59:59Z`
    const [metaRows, historyRowsRaw] = yield* Effect.all(
      [
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSeriesMeta)
              .where(inArray(watchSeriesMeta.seriesId, [...input.ids])),
          "quantV1PitMeta"
        ),
        dbService.query(
          (db) =>
            db.execute(sql`
              WITH dedup AS (
                SELECT DISTINCT ON (series_id, ts)
                  series_id,
                  ts,
                  vintage_ts,
                  value,
                  source,
                  release_ts
                FROM watch_series_history
                WHERE series_id IN (${sql.join(idParams, sql`, `)})
                  AND (
                    vintage_ts IN ('first', 'realtime')
                    OR (vintage_ts ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' AND LEFT(vintage_ts, 10) <= ${input.asOf})
                  )
                  AND ts <= ${asOfUpper}
                ORDER BY
                  series_id ASC,
                  ts ASC,
                  CASE
                    WHEN vintage_ts ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}' THEN 0
                    WHEN vintage_ts = 'first' THEN 1
                    ELSE 2
                  END ASC,
                  vintage_ts DESC
              ),
              ranked AS (
                SELECT
                  series_id,
                  ts,
                  vintage_ts,
                  value,
                  source,
                  release_ts,
                  ROW_NUMBER() OVER (PARTITION BY series_id ORDER BY ts DESC) AS rn
                FROM dedup
              )
              SELECT series_id, ts, vintage_ts, value, source, release_ts, rn
              FROM ranked
              WHERE rn <= ${perSeriesLimit + 1}
              ORDER BY series_id ASC, ts ASC
            `),
          "quantV1PitHistory"
        )
      ],
      { concurrency: "unbounded" }
    )

    const rawList = extractSqlRows<Record<string, unknown>>(historyRowsRaw)
    const normalizedRows: {
      readonly seriesId: string
      readonly ts: string
      readonly vintageTs: string
      readonly value: number
      readonly source: string
      readonly releaseTs: string | null
      readonly rn: number | null
    }[] = []
    let truncated = false
    for (const raw of rawList) {
      const seriesId = String(raw.series_id ?? raw.seriesId ?? "")
      const ts = String(raw.ts ?? "")
      const vintageTs = String(raw.vintage_ts ?? raw.vintageTs ?? "realtime")
      const value = Number(raw.value)
      const source = String(raw.source ?? "")
      const releaseVal = raw.release_ts ?? raw.releaseTs
      const releaseTs = typeof releaseVal === "string" && releaseVal.length > 0 ? releaseVal : null
      const rnRaw = raw.rn !== undefined && raw.rn !== null ? Number(raw.rn) : null
      const rn = rnRaw !== null && Number.isFinite(rnRaw) ? rnRaw : null
      if (!seriesId || !ts || !Number.isFinite(value)) continue
      if (rn !== null && rn > perSeriesLimit) {
        truncated = true
        continue
      }
      normalizedRows.push({ seriesId, ts, vintageTs, value, source, releaseTs, rn })
    }
    if (!truncated && normalizedRows.length > MAX_EXPORT_ROWS) {
      truncated = true
    }
    const historyRows =
      normalizedRows.length > MAX_EXPORT_ROWS
        ? normalizedRows.slice(0, MAX_EXPORT_ROWS)
        : normalizedRows

    const metaById = new Map(metaRows.map((m) => [m.seriesId, m]))
    const perSeriesByTs = new Map<
      string,
      Map<
        string,
        {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        }
      >
    >()
    for (const id of input.ids) perSeriesByTs.set(id, new Map())

    for (const row of historyRows) {
      const obsDate = row.ts.slice(0, 10)
      if (obsDate > input.asOf) continue

      const meta = metaById.get(row.seriesId)
      const lagDays = defaultPublicationLagDays(meta?.freq)
      const effectiveRelease = row.releaseTs
        ? row.releaseTs.slice(0, 10)
        : addDaysIso(obsDate, lagDays)
      if (effectiveRelease > input.asOf) continue

      const map = perSeriesByTs.get(row.seriesId)!
      const existing = map.get(row.ts)
      if (!existing || (existing.vintage !== "first" && row.vintageTs === "first")) {
        map.set(row.ts, {
          ts: row.ts,
          value: row.value,
          vintage: row.vintageTs,
          releaseTs: row.releaseTs ?? null,
          source: row.source
        })
      }
    }

    const series: Record<
      string,
      {
        readonly meta: typeof watchSeriesMeta.$inferSelect | null
        readonly publicationLagDays: number
        readonly count: number
        readonly latest: {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        } | null
        readonly points: readonly {
          readonly ts: string
          readonly value: number
          readonly vintage: string
          readonly releaseTs: string | null
          readonly source: string
        }[]
      }
    > = {}

    for (const id of input.ids) {
      const meta = metaById.get(id) ?? null
      const pts = Array.from(perSeriesByTs.get(id)?.values() ?? []).sort((a, b) =>
        a.ts.localeCompare(b.ts)
      )
      series[id] = {
        meta,
        publicationLagDays: defaultPublicationLagDays(meta?.freq),
        count: pts.length,
        latest: pts.length > 0 ? pts[pts.length - 1]! : null,
        points: pts
      }
    }

    return {
      asOf: input.asOf,
      truncated,
      maxRows: MAX_EXPORT_ROWS,
      series
    }
  }).pipe(Effect.withSpan("quant.v1.pit"))
}

function escapeCsvCell(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return ""
  const s = String(val)
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`
  }
  return s
}

export function getQuantV1Export(input: {
  readonly ids: readonly string[]
  readonly format: "csv" | "jsonl" | "parquet"
  readonly from: string | null
  readonly to: string | null
  readonly vintage: "realtime" | "first"
}) {
  return Effect.gen(function* () {
    if (input.ids.length === 0 || input.ids.length > MAX_QUANT_V1_IDS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Query parameter 'ids' must contain 1 to ${MAX_QUANT_V1_IDS} series IDs`
        })
      )
    }

    const dbService = yield* DbService
    const conditions = [
      inArray(watchSeriesHistory.seriesId, [...input.ids]),
      eq(watchSeriesHistory.vintageTs, input.vintage)
    ]
    if (input.from) conditions.push(gte(watchSeriesHistory.ts, input.from))
    if (input.to) conditions.push(lte(watchSeriesHistory.ts, `${input.to}T23:59:59Z`))

    const rowsRaw = yield* dbService.query(
      (db) =>
        db
          .select({
            seriesId: watchSeriesHistory.seriesId,
            ts: watchSeriesHistory.ts,
            vintageTs: watchSeriesHistory.vintageTs,
            value: watchSeriesHistory.value,
            source: watchSeriesHistory.source,
            releaseTs: watchSeriesHistory.releaseTs
          })
          .from(watchSeriesHistory)
          .where(and(...conditions))
          .orderBy(asc(watchSeriesHistory.seriesId), asc(watchSeriesHistory.ts))
          .limit(MAX_EXPORT_ROWS + 1),
      "quantV1ExportHistory"
    )

    if (rowsRaw.length > MAX_EXPORT_ROWS) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Export exceeds maximum limit of ${MAX_EXPORT_ROWS} rows; narrow date range or series count`
        })
      )
    }

    const rows = rowsRaw

    if (input.format === "csv") {
      const header = "series_id,ts,vintage_ts,value,source,release_ts"
      const lines = rows.map((r) =>
        [
          escapeCsvCell(r.seriesId),
          escapeCsvCell(r.ts),
          escapeCsvCell(r.vintageTs),
          escapeCsvCell(r.value),
          escapeCsvCell(r.source),
          escapeCsvCell(r.releaseTs ?? "")
        ].join(",")
      )
      return {
        contentType: "text/csv; charset=utf-8",
        filename: "phark-quant-export.csv",
        body: [header, ...lines].join("\r\n")
      }
    }

    if (input.format === "jsonl") {
      const lines = rows.map((r) =>
        JSON.stringify({
          series_id: r.seriesId,
          ts: r.ts,
          vintage_ts: r.vintageTs,
          value: r.value,
          source: r.source,
          release_ts: r.releaseTs ?? null
        })
      )
      return {
        contentType: "application/x-ndjson; charset=utf-8",
        filename: "phark-quant-export.jsonl",
        body: lines.join("\n")
      }
    }

    const parquetRows: ParquetSeriesRow[] = rows.map((r) => ({
      seriesId: r.seriesId,
      ts: r.ts,
      vintageTs: r.vintageTs,
      value: r.value,
      source: r.source,
      releaseTs: r.releaseTs ?? null
    }))
    return {
      contentType: "application/vnd.apache.parquet",
      filename: "phark-quant-export.parquet",
      body: writeSeriesParquet(parquetRows)
    }
  }).pipe(Effect.withSpan("quant.v1.export"))
}

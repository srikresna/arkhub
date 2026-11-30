import { createHmac, timingSafeEqual } from "node:crypto"
import { Effect } from "effect"
import { sql } from "drizzle-orm"
import {
  DbService,
  watchCandles,
  watchDomainRaw,
  watchNewsIntel,
  watchPlaybookSignals,
  watchSeriesHistory,
  watchSeriesMeta,
  watchSnapshots,
  watchSyncState
} from "@phark/db"
import {
  UnauthorizedError,
  ValidationError,
  type WatchIngestBatch,
  type WatchIngestResult
} from "@phark/shared"
import { publishWatchEvent } from "./watchBus"

const CHUNK_SIZE = 400

function dedupByKey<T>(items: readonly T[], keyOf: (item: T) => string): T[] {
  const map = new Map<string, T>()
  for (const item of items) {
    map.set(keyOf(item), item)
  }
  return Array.from(map.values())
}

function chunked<T>(items: readonly T[], size = CHUNK_SIZE): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size) as T[])
  }
  return out
}

export function computeIngestSignature(
  rawBody: Uint8Array,
  timestampSec: string,
  secret: string
): string {
  const hmac = createHmac("sha256", secret)
  hmac.update(`${timestampSec}.`)
  hmac.update(rawBody)
  return hmac.digest("hex")
}

export function verifyIngestSignature(
  rawBody: Uint8Array,
  timestampHeader: string | null,
  signatureHeader: string | null,
  secret: string,
  nowMs: number = Date.now(),
  maxSkewSeconds: number = 300
): Effect.Effect<void, UnauthorizedError> {
  return Effect.suspend(() => {
    if (!timestampHeader || !signatureHeader) {
      return Effect.fail(new UnauthorizedError({ message: "Missing ingest signature headers" }))
    }
    const tsNum = Number(timestampHeader)
    if (!Number.isFinite(tsNum) || tsNum <= 0) {
      return Effect.fail(new UnauthorizedError({ message: "Invalid ingest timestamp" }))
    }
    const skewSec = Math.abs(Math.floor(nowMs / 1000) - tsNum)
    if (skewSec > maxSkewSeconds) {
      return Effect.fail(new UnauthorizedError({ message: "Ingest timestamp outside allowed skew" }))
    }
    const provided = signatureHeader.trim().toLowerCase().replace(/^sha256=/, "")
    if (!/^[0-9a-f]{64}$/.test(provided)) {
      return Effect.fail(new UnauthorizedError({ message: "Malformed ingest signature" }))
    }
    const expected = computeIngestSignature(rawBody, timestampHeader.trim(), secret)
    const a = Buffer.from(provided, "hex")
    const b = Buffer.from(expected, "hex")
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return Effect.fail(new UnauthorizedError({ message: "Invalid ingest signature" }))
    }
    return Effect.void
  })
}

export function decodeIngestPayload(
  rawBody: Uint8Array,
  contentEncoding: string | null
): Effect.Effect<WatchIngestBatch, ValidationError> {
  return Effect.try({
    try: () => {
      const encoding = (contentEncoding ?? "").toLowerCase()
      const decodedBytes = encoding.includes("gzip")
        ? Bun.gunzipSync(new Uint8Array(rawBody))
        : rawBody
      const text = new TextDecoder("utf-8").decode(decodedBytes)
      const parsed = JSON.parse(text) as unknown
      if (!parsed || typeof parsed !== "object") {
        throw new Error("Ingest body must be a JSON object")
      }
      const obj = parsed as Record<string, unknown>
      if (typeof obj.scope !== "string" || !obj.scope.trim()) {
        throw new Error("Missing or invalid scope")
      }
      if (typeof obj.publishedAtUtc !== "string" || !obj.publishedAtUtc.trim()) {
        throw new Error("Missing or invalid publishedAtUtc")
      }
      const arrayFields = [
        "snapshots",
        "seriesMeta",
        "seriesHistory",
        "domainRaw",
        "candles",
        "playbookSignals",
        "newsIntel",
        "syncStates"
      ] as const
      for (const field of arrayFields) {
        if (obj[field] !== undefined && !Array.isArray(obj[field])) {
          throw new Error(`Field ${field} must be an array`)
        }
      }
      return parsed as WatchIngestBatch
    },
    catch: (err) =>
      new ValidationError({
        message: err instanceof Error ? err.message : "Malformed ingest payload"
      })
  })
}

export function ingestWatchBatch(batch: WatchIngestBatch) {
  return Effect.gen(function* () {
    const started = performance.now()
    const dbService = yield* DbService
    const now = new Date()

    const snapshots = dedupByKey(batch.snapshots ?? [], (s) => s.key)
    const seriesMeta = dedupByKey(batch.seriesMeta ?? [], (s) => s.seriesId)
    const seriesHistory = dedupByKey(
      batch.seriesHistory ?? [],
      (s) => `${s.seriesId}\0${s.ts}\0${s.vintageTs || "realtime"}`
    )
    const domainRaw = dedupByKey(
      batch.domainRaw ?? [],
      (s) => `${s.domain}\0${s.entityKey}\0${s.recordTs}\0${s.subKey ?? ""}`
    )
    const candles = dedupByKey(
      batch.candles ?? [],
      (s) => `${s.symbol}\0${s.interval}\0${s.barTsUtc}`
    )
    const playbookSignals = dedupByKey(batch.playbookSignals ?? [], (s) => s.signalId)
    const newsIntel = dedupByKey(batch.newsIntel ?? [], (s) => s.newsId)
    const syncStates = dedupByKey(batch.syncStates ?? [], (s) => s.streamKey)

    yield* dbService.query(
      async (db) => {
        await db.transaction(async (tx) => {
          for (const part of chunked(snapshots)) {
            await tx
              .insert(watchSnapshots)
              .values(
                part.map((item) => ({
                  key: item.key,
                  category: item.category,
                  symbol: item.symbol ?? null,
                  asOfUtc: item.asOfUtc ?? null,
                  sourceTsUtc: item.sourceTsUtc ?? null,
                  payloadJson: item.payloadJson,
                  payloadHash: item.payloadHash,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: watchSnapshots.key,
                set: {
                  category: sql`excluded.category`,
                  symbol: sql`excluded.symbol`,
                  asOfUtc: sql`excluded.as_of_utc`,
                  sourceTsUtc: sql`excluded.source_ts_utc`,
                  payloadJson: sql`excluded.payload_json`,
                  payloadHash: sql`excluded.payload_hash`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(seriesMeta)) {
            await tx
              .insert(watchSeriesMeta)
              .values(
                part.map((item) => ({
                  seriesId: item.seriesId,
                  name: item.name,
                  block: item.block,
                  tier: item.tier,
                  unit: item.unit,
                  valueFormat: item.valueFormat,
                  freq: item.freq,
                  primarySource: item.primarySource,
                  expectedStart: item.expectedStart ?? null,
                  metaJson: item.metaJson ?? null,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: watchSeriesMeta.seriesId,
                set: {
                  name: sql`excluded.name`,
                  block: sql`excluded.block`,
                  tier: sql`excluded.tier`,
                  unit: sql`excluded.unit`,
                  valueFormat: sql`excluded.value_format`,
                  freq: sql`excluded.freq`,
                  primarySource: sql`excluded.primary_source`,
                  expectedStart: sql`excluded.expected_start`,
                  metaJson: sql`excluded.meta_json`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(seriesHistory)) {
            await tx
              .insert(watchSeriesHistory)
              .values(
                part.map((item) => ({
                  seriesId: item.seriesId,
                  ts: item.ts,
                  vintageTs: item.vintageTs || "realtime",
                  value: item.value,
                  source: item.source,
                  fetchedAt: item.fetchedAt ?? null,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: [
                  watchSeriesHistory.seriesId,
                  watchSeriesHistory.ts,
                  watchSeriesHistory.vintageTs
                ],
                set: {
                  value: sql`excluded.value`,
                  source: sql`excluded.source`,
                  fetchedAt: sql`excluded.fetched_at`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(domainRaw)) {
            await tx
              .insert(watchDomainRaw)
              .values(
                part.map((item) => ({
                  domain: item.domain,
                  entityKey: item.entityKey,
                  recordTs: item.recordTs,
                  subKey: item.subKey ?? "",
                  source: item.source,
                  fetchedAt: item.fetchedAt ?? null,
                  payloadJson: item.payloadJson,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: [
                  watchDomainRaw.domain,
                  watchDomainRaw.entityKey,
                  watchDomainRaw.recordTs,
                  watchDomainRaw.subKey
                ],
                set: {
                  source: sql`excluded.source`,
                  fetchedAt: sql`excluded.fetched_at`,
                  payloadJson: sql`excluded.payload_json`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(candles)) {
            await tx
              .insert(watchCandles)
              .values(
                part.map((item) => ({
                  symbol: item.symbol,
                  interval: item.interval,
                  barTsUtc: item.barTsUtc,
                  open: item.open,
                  high: item.high,
                  low: item.low,
                  close: item.close,
                  volume: item.volume ?? null,
                  source: item.source,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: [watchCandles.symbol, watchCandles.interval, watchCandles.barTsUtc],
                set: {
                  open: sql`excluded.open`,
                  high: sql`excluded.high`,
                  low: sql`excluded.low`,
                  close: sql`excluded.close`,
                  volume: sql`excluded.volume`,
                  source: sql`excluded.source`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(playbookSignals)) {
            await tx
              .insert(watchPlaybookSignals)
              .values(
                part.map((item) => ({
                  signalId: item.signalId,
                  symbol: item.symbol,
                  horizon: item.horizon,
                  scenarioName: item.scenarioName,
                  direction: item.direction,
                  status: item.status,
                  entryPrice: item.entryPrice ?? null,
                  stopLoss: item.stopLoss ?? null,
                  tp1: item.tp1 ?? null,
                  tp2: item.tp2 ?? null,
                  mfeR: item.mfeR ?? null,
                  maeR: item.maeR ?? null,
                  rMultiple: item.rMultiple ?? null,
                  asOfUtc: item.asOfUtc ?? null,
                  payloadJson: item.payloadJson,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: watchPlaybookSignals.signalId,
                set: {
                  symbol: sql`excluded.symbol`,
                  horizon: sql`excluded.horizon`,
                  scenarioName: sql`excluded.scenario_name`,
                  direction: sql`excluded.direction`,
                  status: sql`excluded.status`,
                  entryPrice: sql`excluded.entry_price`,
                  stopLoss: sql`excluded.stop_loss`,
                  tp1: sql`excluded.tp1`,
                  tp2: sql`excluded.tp2`,
                  mfeR: sql`excluded.mfe_r`,
                  maeR: sql`excluded.mae_r`,
                  rMultiple: sql`excluded.r_multiple`,
                  asOfUtc: sql`excluded.as_of_utc`,
                  payloadJson: sql`excluded.payload_json`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(newsIntel)) {
            await tx
              .insert(watchNewsIntel)
              .values(
                part.map((item) => ({
                  newsId: item.newsId,
                  publishedAt: item.publishedAt,
                  source: item.source,
                  title: item.title,
                  url: item.url ?? null,
                  assetsJson: [...item.assetsJson],
                  sentimentScore: item.sentimentScore ?? null,
                  impactLevel: item.impactLevel ?? null,
                  summary: item.summary ?? null,
                  dimensionsJson: item.dimensionsJson ?? null,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: watchNewsIntel.newsId,
                set: {
                  publishedAt: sql`excluded.published_at`,
                  source: sql`excluded.source`,
                  title: sql`excluded.title`,
                  url: sql`excluded.url`,
                  assetsJson: sql`excluded.assets_json`,
                  sentimentScore: sql`excluded.sentiment_score`,
                  impactLevel: sql`excluded.impact_level`,
                  summary: sql`excluded.summary`,
                  dimensionsJson: sql`excluded.dimensions_json`,
                  updatedAt: now
                }
              })
          }

          for (const part of chunked(syncStates)) {
            await tx
              .insert(watchSyncState)
              .values(
                part.map((item) => ({
                  streamKey: item.streamKey,
                  lastSyncUtc: item.lastSyncUtc,
                  sourceTsUtc: item.sourceTsUtc ?? null,
                  rowsUpserted: item.rowsUpserted,
                  status: item.status,
                  detail: item.detail ?? null,
                  updatedAt: now
                }))
              )
              .onConflictDoUpdate({
                target: watchSyncState.streamKey,
                set: {
                  lastSyncUtc: sql`excluded.last_sync_utc`,
                  sourceTsUtc: sql`excluded.source_ts_utc`,
                  rowsUpserted: sql`excluded.rows_upserted`,
                  status: sql`excluded.status`,
                  detail: sql`excluded.detail`,
                  updatedAt: now
                }
              })
          }
        })
      },
      "ingestWatchBatch"
    )

    const updatedSymbols = Array.from(
      new Set([
        ...candles.map((c) => c.symbol),
        ...playbookSignals.map((s) => s.symbol),
        ...snapshots.map((s) => s.symbol).filter((s): s is string => Boolean(s))
      ])
    )

    publishWatchEvent({
      type: "ingest",
      scope: batch.scope,
      publishedAtUtc: batch.publishedAtUtc,
      updatedSnapshotKeys: snapshots.map((s) => s.key),
      updatedSymbols,
      signalCount: playbookSignals.length,
      newsCount: newsIntel.length
    })

    return {
      ok: true,
      scope: batch.scope,
      counts: {
        snapshots: snapshots.length,
        seriesMeta: seriesMeta.length,
        seriesHistory: seriesHistory.length,
        domainRaw: domainRaw.length,
        candles: candles.length,
        playbookSignals: playbookSignals.length,
        newsIntel: newsIntel.length,
        syncStates: syncStates.length
      },
      durationMs: Math.round(performance.now() - started)
    } satisfies WatchIngestResult
  }).pipe(Effect.withSpan("watch.ingestBatch"))
}

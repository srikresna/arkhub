import { createHmac, timingSafeEqual } from "node:crypto"
import { gunzipSync } from "node:zlib"
import { Effect } from "effect"
import { and, eq, inArray, or, sql } from "drizzle-orm"
import {
  DbService,
  watchDomainRaw,
  watchNewsIntel,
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
import { evaluateAndLogBookAwareAlerts, evaluateAndLogIngestAlerts } from "./watchAlerts"
import { resolveConfiguredBroadcastChannel } from "./watchAlertsEvaluator"

const CHUNK_SIZE = 400
export const MAX_INGEST_DECOMPRESSED_BYTES = 32 * 1024 * 1024
const pendingIngestAlerts = new Set<Promise<void>>()

export function getPendingIngestAlertCount(): number {
  return pendingIngestAlerts.size
}

export async function awaitPendingIngestAlerts(timeoutMs = 5_000): Promise<void> {
  if (pendingIngestAlerts.size === 0) return
  const pending = Array.from(pendingIngestAlerts)
  let timer: ReturnType<typeof setTimeout> | null = null
  try {
    await Promise.race([
      Promise.allSettled(pending).then(() => undefined),
      new Promise<void>((resolve) => {
        timer = setTimeout(resolve, Math.max(50, timeoutMs))
      })
    ])
  } finally {
    if (timer) clearTimeout(timer)
  }
}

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
  contentEncoding: string | null,
  maxDecompressedBytes = MAX_INGEST_DECOMPRESSED_BYTES
): Effect.Effect<WatchIngestBatch, ValidationError> {
  return Effect.try({
    try: () => {
      const encoding = (contentEncoding ?? "").toLowerCase()
      let decodedBytes: Uint8Array
      if (encoding.includes("gzip")) {
        try {
          decodedBytes = gunzipSync(rawBody, { maxOutputLength: maxDecompressedBytes })
        } catch (err) {
          const code = (err as { readonly code?: string } | null)?.code
          if (code === "ERR_BUFFER_TOO_LARGE") {
            throw new Error(
              `Decompressed ingest payload exceeds maximum allowed size (${maxDecompressedBytes} bytes)`
            )
          }
          throw err
        }
      } else {
        if (rawBody.byteLength > maxDecompressedBytes) {
          throw new Error(
            `Ingest payload exceeds maximum allowed size (${maxDecompressedBytes} bytes)`
          )
        }
        decodedBytes = rawBody
      }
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
        "syncStates",
        "deletedHistoryKeys",
        "inactiveSeriesIds"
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
    const newsIntel = dedupByKey(batch.newsIntel ?? [], (s) => s.newsId)
    const syncStates = dedupByKey(batch.syncStates ?? [], (s) => s.streamKey)
    const deletedHistoryKeys = dedupByKey(
      (batch.deletedHistoryKeys ?? []).filter(
        (k) => typeof k?.seriesId === "string" && k.seriesId.trim() && typeof k?.ts === "string" && k.ts.trim()
      ),
      (k) => `${k.seriesId.trim()}\0${k.ts.trim()}\0${(k.vintageTs || "realtime").trim()}`
    )
    const inactiveSeriesIds = Array.from(
      new Set(
        (batch.inactiveSeriesIds ?? [])
          .filter((id): id is string => typeof id === "string" && id.trim().length > 0)
          .map((id) => id.trim())
      )
    )

    const alertSnapshotKeys = [
      "regime",
      "assets:impact",
      "macro:daily_pulse",
      "macro:deep_bundles",
      "macro:liquidity_pulse",
      "quant:daily_action_sheet",
      "quant:systemic_risk",
      "quant:cross_asset",
      "quant:event_intelligence",
      "quant:news_catalyst_impact"
    ]
    const incomingAlertKeys = snapshots
      .map((s) => s.key)
      .filter((k) => alertSnapshotKeys.includes(k))
    const updatedSeriesIds = Array.from(
      new Set(
        seriesHistory
          .filter((s) => (s.vintageTs || "realtime") === "realtime")
          .map((s) => s.seriesId)
      )
    )
    const previousSnapshots: Record<string, Record<string, unknown> | undefined> = {}
    if (incomingAlertKeys.length > 0) {
      const prevRows = yield* dbService.query(
        (db) =>
          db
            .select({ key: watchSnapshots.key, payloadJson: watchSnapshots.payloadJson })
            .from(watchSnapshots)
            .where(inArray(watchSnapshots.key, incomingAlertKeys)),
        "loadPreviousAlertSnapshots"
      )
      for (const row of prevRows) {
        previousSnapshots[row.key] = row.payloadJson
      }
    }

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
                  releaseTs: item.releaseTs ?? item.release_ts ?? null,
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
                  releaseTs: sql`COALESCE(excluded.release_ts, watch_series_history.release_ts)`,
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

          for (const part of chunked(deletedHistoryKeys, 100)) {
            const preds = part.map((k) =>
              and(
                eq(watchSeriesHistory.seriesId, k.seriesId.trim()),
                eq(watchSeriesHistory.ts, k.ts.trim()),
                eq(watchSeriesHistory.vintageTs, (k.vintageTs || "realtime").trim())
              )
            )
            if (preds.length > 0) {
              await tx.delete(watchSeriesHistory).where(or(...preds))
            }
          }

          for (const part of chunked(inactiveSeriesIds)) {
            await tx.delete(watchSeriesMeta).where(inArray(watchSeriesMeta.seriesId, part))
          }
        })
      },
      "ingestWatchBatch"
    )

    const updatedSymbols = Array.from(
      new Set(snapshots.map((s) => s.symbol).filter((s): s is string => Boolean(s)))
    )

    publishWatchEvent({
      type: "ingest",
      scope: batch.scope,
      publishedAtUtc: batch.publishedAtUtc,
      updatedSnapshotKeys: snapshots.map((s) => s.key),
      updatedSymbols,
      signalCount: 0,
      newsCount: newsIntel.length
    })

    if (incomingAlertKeys.length > 0 || updatedSeriesIds.length > 0) {
      const nextSnapshots: Record<string, Record<string, unknown> | undefined> = {}
      for (const s of snapshots) {
        if (alertSnapshotKeys.includes(s.key)) {
          nextSnapshots[s.key] = s.payloadJson
        }
      }
      const alertTask: Promise<void> = Effect.runPromise(
        Effect.gen(function* () {
          yield* evaluateAndLogIngestAlerts({ previousSnapshots, nextSnapshots, updatedSeriesIds }).pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Failed to evaluate watch ingest alerts", { error: String(err) })
            )
          )
          yield* evaluateAndLogBookAwareAlerts({
            previousSnapshots,
            nextSnapshots,
            broadcastChannel: resolveConfiguredBroadcastChannel()
          }).pipe(
            Effect.catchAll((err) =>
              Effect.logWarning("Failed to evaluate book-aware risk alerts", { error: String(err) })
            )
          )
        }).pipe(Effect.provideService(DbService, dbService))
      )
        .then(() => undefined)
        .catch((err) => {
          console.warn(
            JSON.stringify({
              level: "warn",
              event: "watch_ingest_alert_unhandled",
              error: err instanceof Error ? err.message : String(err)
            })
          )
        })
        .finally(() => {
          pendingIngestAlerts.delete(alertTask)
        })
      pendingIngestAlerts.add(alertTask)
    }

    return {
      ok: true,
      scope: batch.scope,
      counts: {
        snapshots: snapshots.length,
        seriesMeta: seriesMeta.length,
        seriesHistory: seriesHistory.length,
        domainRaw: domainRaw.length,
        candles: 0,
        playbookSignals: 0,
        newsIntel: newsIntel.length,
        syncStates: syncStates.length
      },
      durationMs: Math.round(performance.now() - started)
    } satisfies WatchIngestResult
  }).pipe(Effect.withSpan("watch.ingestBatch"))
}

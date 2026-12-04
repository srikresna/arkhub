import { Effect } from "effect"
import { asc, eq, inArray } from "drizzle-orm"
import {
  DbService,
  watchSnapshots,
  watchSyncState,
  watchUserPreferences
} from "@phark/db"
import {
  DEFAULT_WATCHLIST,
  WATCH_GLOSSARY,
  type WatchTimezone,
  type WatchUiMode,
  type WatchUserPreferencesDto
} from "@phark/shared"
import { validateWatchPreferencesPatch } from "./watchReadHelpers"

const DEFAULT_PREFERENCES: WatchUserPreferencesDto = {
  watchlist: [...DEFAULT_WATCHLIST],
  cfdOffsets: {},
  uiMode: "beginner",
  timezone: "WIB",
  layout: {}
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
    const validated = yield* validateWatchPreferencesPatch({
      watchlist: patch.watchlist,
      layout: patch.layout
    })
    const dbService = yield* DbService
    const current = yield* getUserWatchPreferences(userId)
    const next: WatchUserPreferencesDto = {
      watchlist: validated.watchlist ?? current.watchlist,
      cfdOffsets: patch.cfdOffsets ? { ...patch.cfdOffsets } : current.cfdOffsets,
      uiMode: patch.uiMode ?? current.uiMode,
      timezone: patch.timezone ?? current.timezone,
      layout: validated.layout ?? current.layout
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
    const [preferences, snapshots, syncStates] = yield* Effect.all(
      [
        getUserWatchPreferences(userId),
        dbService.query(
          (db) =>
            db
              .select()
              .from(watchSnapshots)
              .where(
                inArray(watchSnapshots.key, [
                  "regime",
                  "system:status",
                  "sentiment:radars",
                  "assets:impact",
                  "macro:morning_digest"
                ])
              ),
          "bootstrapWatchSnapshots"
        ),
        dbService.query(
          (db) => db.select().from(watchSyncState).orderBy(asc(watchSyncState.streamKey)),
          "bootstrapWatchSyncState"
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snapshots.map((s) => [s.key, s]))
    return {
      preferences,
      regime: byKey["regime"]?.payloadJson ?? null,
      regimeAsOfUtc: byKey["regime"]?.asOfUtc ?? null,
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      impactAsOfUtc: byKey["assets:impact"]?.asOfUtc ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null,
      morningDigestAsOfUtc: byKey["macro:morning_digest"]?.asOfUtc ?? null,
      syncStates,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getBootstrap"))
}

export function getWatchImpact() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "assets:impact",
              "regime",
              "sentiment:radars",
              "macro:morning_digest"
            ])
          ),
      "impactSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      impact: byKey["assets:impact"]?.payloadJson ?? null,
      asOfUtc: byKey["assets:impact"]?.asOfUtc ?? byKey["regime"]?.asOfUtc ?? null,
      regime: byKey["regime"]?.payloadJson ?? null,
      sentimentRadars: byKey["sentiment:radars"]?.payloadJson ?? null,
      morningDigest: byKey["macro:morning_digest"]?.payloadJson ?? null
    }
  }).pipe(Effect.withSpan("watch.getImpact"))
}

export function getWatchAudit() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const [snaps, syncStates] = yield* Effect.all(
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
        )
      ],
      { concurrency: "unbounded" }
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      systemStatus: byKey["system:status"]?.payloadJson ?? null,
      alerts: byKey["alerts:recent"]?.payloadJson ?? null,
      syncStates
    }
  }).pipe(Effect.withSpan("watch.getAudit"))
}

export function getWatchResearch() {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const snaps = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchSnapshots)
          .where(
            inArray(watchSnapshots.key, [
              "research:models",
              "research:calibration",
              "research:governance"
            ])
          ),
      "researchSnapshots"
    )
    const byKey = Object.fromEntries(snaps.map((s) => [s.key, s]))
    return {
      models: byKey["research:models"]?.payloadJson ?? null,
      calibration: byKey["research:calibration"]?.payloadJson ?? null,
      governance: byKey["research:governance"]?.payloadJson ?? null,
      asOfUtc:
        byKey["research:models"]?.asOfUtc ??
        byKey["research:calibration"]?.asOfUtc ??
        byKey["research:governance"]?.asOfUtc ??
        null,
      glossary: WATCH_GLOSSARY
    }
  }).pipe(Effect.withSpan("watch.getResearch"))
}

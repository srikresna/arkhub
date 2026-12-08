import { Effect } from "effect"
import { DatabaseError, ValidationError } from "@phark/shared"
import { recordCacheHit, recordCacheMiss } from "./observability"
import { subscribeWatchEvents } from "./watchBus"

export function extractSqlRows<T>(result: unknown): readonly T[] {
  if (Array.isArray(result)) {
    return result as readonly T[]
  }
  if (result && typeof result === "object" && "rows" in result) {
    const rows = (result as { readonly rows?: unknown }).rows
    if (Array.isArray(rows)) {
      return rows as readonly T[]
    }
  }
  return []
}

export function decodeSeriesIdStrict(raw: string): string {
  try {
    return decodeURIComponent(raw).trim()
  } catch {
    throw new ValidationError({
      message: "Malformed URL-encoded series identifier",
      field: "seriesId"
    })
  }
}

export function safeDecodeSeriesId(raw: string): Effect.Effect<string, ValidationError> {
  return Effect.try({
    try: () => decodeSeriesIdStrict(raw),
    catch: (err) =>
      err instanceof ValidationError
        ? err
        : new ValidationError({
            message: "Malformed URL-encoded series identifier",
            field: "seriesId"
          })
  })
}

export function parseSeriesIds(raw: string | undefined): string[] {
  if (!raw) return []
  const seen = new Set<string>()
  const out: string[] = []
  for (const part of raw.split(",")) {
    const trimmed = part.trim()
    if (!trimmed) continue
    let decoded = trimmed
    try {
      decoded = decodeURIComponent(trimmed).trim()
    } catch {
      decoded = trimmed
    }
    if (!decoded || seen.has(decoded)) continue
    seen.add(decoded)
    out.push(decoded)
  }
  return out
}

export interface SingleFlightTtlCache<T> {
  readonly getOrLoad: <E, R>(
    loader: () => Effect.Effect<T, E, R>
  ) => Effect.Effect<
    { readonly value: T; readonly cached: boolean; readonly storedAtMs: number },
    E | DatabaseError,
    R
  >
  readonly clear: () => void
}

function wrapCacheError(err: unknown): DatabaseError {
  if (err instanceof DatabaseError) return err
  return new DatabaseError({
    message: err instanceof Error ? err.message : "Failed to load cached watch resource",
    cause: err
  })
}

export function createSingleFlightTtlCache<T>(
  ttlMs = 60_000,
  cacheName = "watch_cache"
): SingleFlightTtlCache<T> {
  let cachedEntry: { readonly storedAtMs: number; readonly value: T } | null = null
  let inFlight: {
    readonly gen: number
    readonly promise: Promise<{ readonly value: T; readonly storedAtMs: number }>
  } | null = null
  let generation = 0

  const clear = (): void => {
    generation += 1
    cachedEntry = null
    inFlight = null
  }

  subscribeWatchEvents((ev) => {
    if (ev.type === "ingest") {
      clear()
    }
  })

  const getOrLoad = <E, R>(loader: () => Effect.Effect<T, E, R>) =>
    Effect.gen(function* () {
      const now = Date.now()
      if (cachedEntry && now - cachedEntry.storedAtMs < ttlMs) {
        recordCacheHit(cacheName)
        return {
          value: cachedEntry.value,
          cached: true,
          storedAtMs: cachedEntry.storedAtMs
        }
      }

      const gen = generation
      const flight = inFlight
      if (flight && flight.gen === gen) {
        recordCacheHit(cacheName)
        const loaded = yield* Effect.tryPromise({
          try: () => flight.promise,
          catch: wrapCacheError
        })
        return {
          value: loaded.value,
          cached: true,
          storedAtMs: loaded.storedAtMs
        }
      }

      recordCacheMiss(cacheName)
      const runtime = yield* Effect.runtime<R>()
      const runPromise = Effect.runPromise(
        loader().pipe(Effect.provide(runtime)) as Effect.Effect<T, E, never>
      )
      const promise = runPromise
        .then((value) => {
          const storedAtMs = Date.now()
          if (generation === gen) {
            cachedEntry = { storedAtMs, value }
          }
          if (inFlight?.promise === promise) {
            inFlight = null
          }
          return { value, storedAtMs }
        })
        .catch((err) => {
          if (inFlight?.promise === promise) {
            inFlight = null
          }
          throw err
        })

      inFlight = { gen, promise }
      const loaded = yield* Effect.tryPromise({
        try: () => promise,
        catch: wrapCacheError
      })
      return {
        value: loaded.value,
        cached: false,
        storedAtMs: loaded.storedAtMs
      }
    })

  return { getOrLoad, clear }
}

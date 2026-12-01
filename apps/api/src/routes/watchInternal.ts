import { Elysia } from "elysia"
import { Effect, Option, Redacted } from "effect"
import { UnauthorizedError, ValidationError, type WatchLiveQuote } from "@phark/shared"
import { AppConfigService } from "../services/config"
import {
  decodeIngestPayload,
  ingestWatchBatch,
  verifyIngestSignature
} from "../services/watchIngest"
import { updateLiveQuotes } from "../services/watchBus"
import { runEffect } from "../runtime"

export const watchInternalRoutes = new Elysia({ prefix: "/api/internal/watch" })
  .post(
    "/ingest",
    async ({ request, set }) => {
      const rawBuffer = new Uint8Array(await request.arrayBuffer())
      return runEffect(
        Effect.gen(function* () {
          const config = yield* AppConfigService
          if (Option.isNone(config.arkIngestSecret)) {
            return yield* Effect.fail(
              new UnauthorizedError({ message: "Watch ingest endpoint is not configured" })
            )
          }
          yield* verifyIngestSignature(
            rawBuffer,
            request.headers.get("x-watch-timestamp"),
            request.headers.get("x-watch-signature"),
            Redacted.value(config.arkIngestSecret.value),
            Date.now(),
            config.arkIngestSkewSeconds
          )
          const batch = yield* decodeIngestPayload(rawBuffer, request.headers.get("content-encoding"))
          return yield* ingestWatchBatch(batch)
        }),
        set
      )
    },
    { parse: "none" }
  )
  .post(
    "/quotes",
    async ({ request, set }) => {
      const rawBuffer = new Uint8Array(await request.arrayBuffer())
      return runEffect(
        Effect.gen(function* () {
          const config = yield* AppConfigService
          if (Option.isNone(config.arkIngestSecret)) {
            return yield* Effect.fail(
              new UnauthorizedError({ message: "Watch quotes endpoint is not configured" })
            )
          }
          yield* verifyIngestSignature(
            rawBuffer,
            request.headers.get("x-watch-timestamp"),
            request.headers.get("x-watch-signature"),
            Redacted.value(config.arkIngestSecret.value),
            Date.now(),
            config.arkIngestSkewSeconds
          )
          const text = new TextDecoder().decode(rawBuffer)
          const parsed = yield* Effect.try({
            try: () => JSON.parse(text) as { quotes?: WatchLiveQuote[] },
            catch: () => new ValidationError({ message: "Invalid JSON quotes payload" })
          })
          const quotes = Array.isArray(parsed.quotes) ? parsed.quotes : []
          const res = updateLiveQuotes(quotes)
          return { ok: true, ...res }
        }),
        set
      )
    },
    { parse: "none" }
  )

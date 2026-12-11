import { Elysia } from "elysia"
import { Effect, Option, Redacted } from "effect"
import { UnauthorizedError, ValidationError } from "@phark/shared"
import { AppConfigService } from "../services/config"
import {
  decodeIngestPayload,
  ingestWatchBatch,
  verifyIngestSignature
} from "../services/watchIngest"
import { liveTapeHub, type LiveTapePushPayload } from "../services/liveTapeHub"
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
    "/tape",
    async ({ request, set }) => {
      const rawBuffer = new Uint8Array(await request.arrayBuffer())
      return runEffect(
        Effect.gen(function* () {
          const config = yield* AppConfigService
          if (Option.isNone(config.arkIngestSecret)) {
            return yield* Effect.fail(
              new UnauthorizedError({ message: "Watch tape endpoint is not configured" })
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
          let parsed: LiveTapePushPayload
          try {
            parsed = JSON.parse(new TextDecoder().decode(rawBuffer)) as LiveTapePushPayload
          } catch {
            return yield* Effect.fail(new ValidationError({ message: "Invalid tape JSON payload" }))
          }
          const stats = liveTapeHub.ingest(parsed)
          return { ok: true, ...stats }
        }),
        set
      )
    },
    { parse: "none" }
  )

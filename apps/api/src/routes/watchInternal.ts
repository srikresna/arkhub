import { Elysia } from "elysia"
import { Effect, Option, Redacted } from "effect"
import { UnauthorizedError } from "@phark/shared"
import { AppConfigService } from "../services/config"
import {
  decodeIngestPayload,
  ingestWatchBatch,
  verifyIngestSignature
} from "../services/watchIngest"
import { runEffect } from "../runtime"

export const watchInternalRoutes = new Elysia({ prefix: "/api/internal/watch" }).post(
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

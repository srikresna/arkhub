import { Cause, Effect, Exit, Layer, ManagedRuntime, ParseResult, Schema } from "effect"
import { DbServiceLive } from "@phark/db"
import { ValidationError, type AppDomainError } from "@phark/shared"
import { AppConfigServiceLive } from "./services/config"
import { AuthServiceLive } from "./services/auth"
import { MediaServiceLive } from "./services/media"
import { JobQueueServiceLive } from "./services/jobs"

const BaseInfraLayer = Layer.mergeAll(AppConfigServiceLive, DbServiceLive)

const ServicesLayer = Layer.mergeAll(
  AuthServiceLive,
  MediaServiceLive,
  JobQueueServiceLive
).pipe(Layer.provide(BaseInfraLayer))

const MainLayer = Layer.mergeAll(BaseInfraLayer, ServicesLayer)

export const appRuntime = ManagedRuntime.make(MainLayer)

export function disposeRuntime() {
  return appRuntime.dispose()
}

export function decodeBody<A, I>(
  schema: Schema.Schema<A, I, never>,
  body: unknown
): Effect.Effect<A, ValidationError> {
  return Schema.decodeUnknown(schema)(body).pipe(
    Effect.mapError(
      (err) =>
        new ValidationError({
          message: ParseResult.TreeFormatter.formatErrorSync(err)
        })
    )
  )
}

export async function runEffect<A>(
  effect: Effect.Effect<A, AppDomainError, Layer.Layer.Success<typeof MainLayer>>,
  set: { status?: number | string }
): Promise<A | { error: string; code: string; field?: string }> {
  const exit = await appRuntime.runPromiseExit(effect)
  if (Exit.isSuccess(exit)) {
    return exit.value
  }

  const failure = Cause.failureOption(exit.cause)
  if (failure._tag === "Some") {
    const err = failure.value
    switch (err._tag) {
      case "UnauthorizedError":
        set.status = 401
        return { error: err.message, code: err._tag }
      case "ForbiddenError":
        set.status = 403
        return { error: err.message, code: err._tag }
      case "NotFoundError":
        set.status = 404
        return { error: `${err.resource} not found`, code: err._tag }
      case "ValidationError":
        set.status = 400
        return { error: err.message, code: err._tag, field: err.field }
      case "MediaProcessingError":
        set.status = 422
        return { error: err.message, code: err._tag }
      case "DatabaseError":
      case "DiscordSyncError":
      case "TelegramSyncError":
        await appRuntime.runPromise(
          Effect.logError("Domain infrastructure error", {
            code: err._tag,
            message: err.message
          })
        )
        set.status = 500
        return {
          error: process.env.NODE_ENV === "production" ? "Internal server error" : err.message,
          code: err._tag
        }
    }
  }

  await appRuntime.runPromise(
    Effect.logError("Unhandled Effect defect", {
      cause: Cause.pretty(exit.cause)
    })
  )
  set.status = 500
  return { error: "Unexpected internal error", code: "InternalDefect" }
}

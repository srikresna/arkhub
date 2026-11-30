import { Data } from "effect"

export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  readonly resource: string
  readonly id?: string
}> {}

export class UnauthorizedError extends Data.TaggedError("UnauthorizedError")<{
  readonly message: string
}> {}

export class ForbiddenError extends Data.TaggedError("ForbiddenError")<{
  readonly message: string
}> {}

export class ValidationError extends Data.TaggedError("ValidationError")<{
  readonly message: string
  readonly field?: string
}> {}

export class DatabaseError extends Data.TaggedError("DatabaseError")<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class MediaProcessingError extends Data.TaggedError("MediaProcessingError")<{
  readonly message: string
  readonly cause?: unknown
}> {}

export class DiscordSyncError extends Data.TaggedError("DiscordSyncError")<{
  readonly message: string
  readonly userId: string
  readonly retryable: boolean
  readonly cause?: unknown
}> {}

export class TelegramSyncError extends Data.TaggedError("TelegramSyncError")<{
  readonly message: string
  readonly userId: string
  readonly retryable: boolean
  readonly cause?: unknown
}> {}

export type AppDomainError =
  | NotFoundError
  | UnauthorizedError
  | ForbiddenError
  | ValidationError
  | DatabaseError
  | MediaProcessingError
  | DiscordSyncError
  | TelegramSyncError

import { createHash, randomBytes, randomUUID } from "node:crypto"
import { Effect } from "effect"
import { and, desc, eq, isNull } from "drizzle-orm"
import { DbService, watchApiTokens } from "@phark/db"
import {
  ForbiddenError,
  NotFoundError,
  QUANT_API_ALLOWED_SCOPES,
  UnauthorizedError,
  ValidationError,
  type QuantApiScope,
  type WatchApiTokenItem
} from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"

export const MAX_ACTIVE_API_TOKENS_PER_USER = 10
export const DEFAULT_QUANT_API_SCOPES: readonly QuantApiScope[] = ["quant:read", "quant:export"]
const ALLOWED_QUANT_SCOPE_SET = new Set<string>(QUANT_API_ALLOWED_SCOPES)

function hashApiToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex")
}

function toTokenDto(row: typeof watchApiTokens.$inferSelect): WatchApiTokenItem {
  return {
    id: row.id,
    userId: row.userId,
    name: row.name,
    prefix: row.prefix,
    scopes: Array.isArray(row.scopes) ? row.scopes : ["quant:read"],
    lastUsedAt: row.lastUsedAt ? row.lastUsedAt.toISOString() : null,
    revokedAt: row.revokedAt ? row.revokedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString()
  }
}

export interface QuantApiAuthContext {
  readonly authType: "token" | "session"
  readonly userId: string
  readonly scopes: readonly string[]
  readonly tokenId?: string
}

export function listWatchApiTokens(userId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const rows = yield* dbService.query(
      (db) =>
        db
          .select()
          .from(watchApiTokens)
          .where(eq(watchApiTokens.userId, userId))
          .orderBy(desc(watchApiTokens.createdAt)),
      "listWatchApiTokens"
    )
    return { tokens: rows.map(toTokenDto) }
  }).pipe(Effect.withSpan("watch.quant.listTokens"))
}

export function validateQuantApiScopes(
  rawScopes?: readonly string[]
): Effect.Effect<QuantApiScope[], ValidationError> {
  return Effect.suspend(() => {
    if (rawScopes === undefined || (Array.isArray(rawScopes) && rawScopes.length === 0)) {
      return Effect.succeed([...DEFAULT_QUANT_API_SCOPES])
    }
    if (!Array.isArray(rawScopes)) {
      return Effect.fail(
        new ValidationError({
          message: "Field 'scopes' must be an array of scope strings",
          field: "scopes"
        })
      )
    }
    const cleaned = Array.from(new Set(rawScopes.map((s) => s.trim()).filter(Boolean)))
    if (cleaned.length === 0) {
      return Effect.fail(
        new ValidationError({
          message: `At least one valid scope is required. Allowed scopes: ${QUANT_API_ALLOWED_SCOPES.join(", ")}`,
          field: "scopes"
        })
      )
    }
    for (const scope of cleaned) {
      if (!ALLOWED_QUANT_SCOPE_SET.has(scope)) {
        return Effect.fail(
          new ValidationError({
            message: `Unsupported scope '${scope}'. Allowed scopes: ${QUANT_API_ALLOWED_SCOPES.join(", ")}`,
            field: "scopes"
          })
        )
      }
    }
    return Effect.succeed(cleaned as QuantApiScope[])
  })
}

export function assertQuantApiScope(
  auth: QuantApiAuthContext,
  requiredScope: QuantApiScope
): Effect.Effect<void, ForbiddenError> {
  if (auth.scopes.includes(requiredScope)) {
    return Effect.void
  }
  return Effect.fail(
    new ForbiddenError({
      message: `API token missing required scope '${requiredScope}'`
    })
  )
}

export function createWatchApiToken(
  userId: string,
  input: { readonly name: string; readonly scopes?: readonly string[] }
) {
  return Effect.gen(function* () {
    const name = input.name.trim()
    if (!name || name.length > 80) {
      return yield* Effect.fail(
        new ValidationError({ message: "Token name must be 1 to 80 characters", field: "name" })
      )
    }

    const scopes = yield* validateQuantApiScopes(input.scopes)

    const dbService = yield* DbService
    const activeTokens = yield* dbService.query(
      (db) =>
        db
          .select({ id: watchApiTokens.id })
          .from(watchApiTokens)
          .where(and(eq(watchApiTokens.userId, userId), isNull(watchApiTokens.revokedAt))),
      "countActiveWatchApiTokens"
    )
    if (activeTokens.length >= MAX_ACTIVE_API_TOKENS_PER_USER) {
      return yield* Effect.fail(
        new ValidationError({
          message: `Maximum ${MAX_ACTIVE_API_TOKENS_PER_USER} active API tokens allowed per user`,
          field: "tokens"
        })
      )
    }

    const rawToken = `phark_q_${randomBytes(24).toString("hex")}`
    const prefix = rawToken.slice(0, 14)
    const tokenHash = hashApiToken(rawToken)
    const id = randomUUID()
    const now = new Date()

    const [inserted] = yield* dbService.query(
      (db) =>
        db
          .insert(watchApiTokens)
          .values({
            id,
            userId,
            name,
            tokenHash,
            prefix,
            scopes,
            lastUsedAt: null,
            revokedAt: null,
            createdAt: now
          })
          .returning(),
      "createWatchApiToken"
    )

    return {
      token: rawToken,
      item: toTokenDto(inserted!)
    }
  }).pipe(Effect.withSpan("watch.quant.createToken"))
}

export function revokeWatchApiToken(userId: string, tokenId: string) {
  return Effect.gen(function* () {
    const dbService = yield* DbService
    const now = new Date()
    const updated = yield* dbService.query(
      (db) =>
        db
          .update(watchApiTokens)
          .set({ revokedAt: now })
          .where(and(eq(watchApiTokens.id, tokenId), eq(watchApiTokens.userId, userId)))
          .returning({ id: watchApiTokens.id }),
      "revokeWatchApiToken"
    )
    if (updated.length === 0) {
      return yield* Effect.fail(new NotFoundError({ resource: "WatchApiToken", id: tokenId }))
    }
    return { ok: true as const }
  }).pipe(Effect.withSpan("watch.quant.revokeToken"))
}

export function resolveQuantApiAuth(headers: Headers) {
  return Effect.gen(function* () {
    const authHeader = headers.get("authorization")?.trim() ?? ""
    if (authHeader.toLowerCase().startsWith("bearer ")) {
      const rawToken = authHeader.slice(7).trim()
      if (!rawToken.startsWith("phark_q_") || rawToken.length < 24) {
        return yield* Effect.fail(new UnauthorizedError({ message: "Invalid Quant API token format" }))
      }
      const tokenHash = hashApiToken(rawToken)
      const dbService = yield* DbService
      const [row] = yield* dbService.query(
        (db) =>
          db
            .select()
            .from(watchApiTokens)
            .where(and(eq(watchApiTokens.tokenHash, tokenHash), isNull(watchApiTokens.revokedAt))),
        "verifyWatchApiToken"
      )
      if (!row) {
        return yield* Effect.fail(new UnauthorizedError({ message: "Invalid or revoked Quant API token" }))
      }
      yield* dbService
        .query(
          (db) =>
            db
              .update(watchApiTokens)
              .set({ lastUsedAt: new Date() })
              .where(eq(watchApiTokens.id, row.id)),
          "touchWatchApiToken"
        )
        .pipe(Effect.ignore)

      return {
        authType: "token",
        userId: row.userId,
        scopes: Array.isArray(row.scopes) ? row.scopes : ["quant:read"],
        tokenId: row.id
      } satisfies QuantApiAuthContext
    }

    const ctx = yield* resolveAuthContext(headers)
    return {
      authType: "session",
      userId: ctx.user.id,
      scopes: [...QUANT_API_ALLOWED_SCOPES]
    } satisfies QuantApiAuthContext
  }).pipe(Effect.withSpan("quant.resolveApiAuth"))
}

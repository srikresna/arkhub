import { Effect, Either } from "effect"
import { eq } from "drizzle-orm"
import { DbService, roles, userRoles, users } from "@phark/db"
import { DatabaseError, ForbiddenError, UnauthorizedError } from "@phark/shared"
import { AuthService } from "../services/auth"
import { recordCacheHit, recordCacheMiss } from "../services/observability"

export interface AuthContext {
  readonly user: typeof users.$inferSelect
  readonly roles: (typeof roles.$inferSelect)[]
  readonly roleIds: string[]
  readonly isAdmin: boolean
  readonly isMentor: boolean
}

const AUTH_CACHE_TTL_MS = 5_000
const MAX_AUTH_CACHE = 2_000

interface CachedAuthEntry {
  readonly value: AuthContext
  readonly expiresAt: number
}

type AuthLoadOutcome = Either.Either<AuthContext, UnauthorizedError | DatabaseError>

let requestAuthCache = new WeakMap<Headers, AuthContext>()
const authUserCache = new Map<string, CachedAuthEntry>()
const authInFlight = new Map<string, Promise<AuthLoadOutcome>>()

function getCachedAuthContext(userId: string, now: number): AuthContext | null {
  const entry = authUserCache.get(userId)
  if (!entry) return null
  if (entry.expiresAt <= now) {
    authUserCache.delete(userId)
    return null
  }
  authUserCache.delete(userId)
  authUserCache.set(userId, entry)
  return entry.value
}

function setCachedAuthContext(userId: string, value: AuthContext, now: number): void {
  authUserCache.delete(userId)
  while (authUserCache.size >= MAX_AUTH_CACHE) {
    const oldestKey = authUserCache.keys().next().value
    if (oldestKey === undefined) break
    authUserCache.delete(oldestKey)
  }
  authUserCache.set(userId, {
    value,
    expiresAt: now + AUTH_CACHE_TTL_MS
  })
}

export function invalidateAuthContextCache(userId?: string): void {
  requestAuthCache = new WeakMap<Headers, AuthContext>()
  if (userId !== undefined) {
    authUserCache.delete(userId)
    authInFlight.delete(userId)
    return
  }
  authUserCache.clear()
  authInFlight.clear()
}

export function resolveAuthContext(headers: Headers) {
  return Effect.gen(function* () {
    const requestCached = requestAuthCache.get(headers)
    if (requestCached) {
      return requestCached
    }

    const authService = yield* AuthService
    const session = yield* authService.getSession(headers)

    if (!session?.user) {
      return yield* Effect.fail(new UnauthorizedError({ message: "Authentication required" }))
    }

    const userId = session.user.id
    const cached = getCachedAuthContext(userId, Date.now())
    if (cached) {
      recordCacheHit("auth_context")
      requestAuthCache.set(headers, cached)
      return cached
    }

    const dbService = yield* DbService
    let pending = authInFlight.get(userId)
    if (!pending) {
      recordCacheMiss("auth_context")
      const loadEffect = Effect.gen(function* () {
        const rows = yield* dbService.query(
          (db) =>
            db
              .select({ user: users, role: roles })
              .from(users)
              .leftJoin(userRoles, eq(userRoles.userId, users.id))
              .leftJoin(roles, eq(userRoles.roleId, roles.id))
              .where(eq(users.id, userId)),
          "getAuthContext"
        )

        const firstRow = rows[0]
        if (!firstRow) {
          return yield* Effect.fail(new UnauthorizedError({ message: "User record missing" }))
        }

        const user = firstRow.user
        const resolvedRoles = rows
          .map((row) => row.role)
          .filter((role): role is typeof roles.$inferSelect => role !== null)
          .sort((a, b) => b.priority - a.priority)
        const isAdmin = resolvedRoles.some((r) => r.isAdmin)
        const isMentor = isAdmin || resolvedRoles.some((r) => r.isMentor)

        return {
          user,
          roles: resolvedRoles,
          roleIds: resolvedRoles.map((r) => r.id),
          isAdmin,
          isMentor
        } satisfies AuthContext
      })

      const task: Promise<AuthLoadOutcome> = Effect.runPromise(Effect.either(loadEffect))
        .then((outcome) => {
          if (Either.isRight(outcome) && authInFlight.get(userId) === task) {
            setCachedAuthContext(userId, outcome.right, Date.now())
          }
          return outcome
        })
        .finally(() => {
          if (authInFlight.get(userId) === task) {
            authInFlight.delete(userId)
          }
        })

      authInFlight.set(userId, task)
      pending = task
    }

    const outcome = yield* Effect.promise(() => pending)
    if (Either.isLeft(outcome)) {
      return yield* Effect.fail(outcome.left)
    }

    requestAuthCache.set(headers, outcome.right)
    return outcome.right
  }).pipe(Effect.withSpan("auth.resolveContext"))
}

export function requireAdmin(headers: Headers) {
  return Effect.gen(function* () {
    const ctx = yield* resolveAuthContext(headers)
    if (!ctx.isAdmin) {
      return yield* Effect.fail(new ForbiddenError({ message: "Admin permission required" }))
    }
    return ctx
  })
}

export function requireMentor(headers: Headers) {
  return Effect.gen(function* () {
    const ctx = yield* resolveAuthContext(headers)
    if (!ctx.isMentor) {
      return yield* Effect.fail(new ForbiddenError({ message: "Mentor permission required" }))
    }
    return ctx
  })
}

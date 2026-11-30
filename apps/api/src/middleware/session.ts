import { Effect } from "effect"
import { eq } from "drizzle-orm"
import { DbService, roles, userRoles, users } from "@phark/db"
import { ForbiddenError, UnauthorizedError } from "@phark/shared"
import { AuthService } from "../services/auth"

export interface AuthContext {
  readonly user: typeof users.$inferSelect
  readonly roles: (typeof roles.$inferSelect)[]
  readonly roleIds: string[]
  readonly isAdmin: boolean
  readonly isMentor: boolean
}

export function resolveAuthContext(headers: Headers) {
  return Effect.gen(function* () {
    const authService = yield* AuthService
    const session = yield* authService.getSession(headers)

    if (!session?.user) {
      return yield* Effect.fail(new UnauthorizedError({ message: "Authentication required" }))
    }

    const dbService = yield* DbService
    const [[user], assigned] = yield* Effect.all(
      [
        dbService.query(
          (db) => db.select().from(users).where(eq(users.id, session.user.id)),
          "getAuthUser"
        ),
        dbService.query(
          (db) =>
            db
              .select({ role: roles })
              .from(userRoles)
              .innerJoin(roles, eq(userRoles.roleId, roles.id))
              .where(eq(userRoles.userId, session.user.id)),
          "getAuthRoles"
        )
      ],
      { concurrency: "unbounded" }
    )

    if (!user) {
      return yield* Effect.fail(new UnauthorizedError({ message: "User record missing" }))
    }

    const resolvedRoles = assigned.map((row) => row.role).sort((a, b) => b.priority - a.priority)
    const isAdmin = resolvedRoles.some((r) => r.isAdmin)
    const isMentor = isAdmin || resolvedRoles.some((r) => r.isMentor)

    return {
      user,
      roles: resolvedRoles,
      roleIds: resolvedRoles.map((r) => r.id),
      isAdmin,
      isMentor
    } satisfies AuthContext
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

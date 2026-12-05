import { Elysia, status as elysiaStatus } from "elysia"
import { Cause, Effect, Exit } from "effect"
import { appRuntime } from "../runtime"
import {
  requireAdmin,
  requireMentor,
  resolveAuthContext,
  type AuthContext
} from "./session"

async function resolveGuard(
  effect:
    | ReturnType<typeof resolveAuthContext>
    | ReturnType<typeof requireMentor>
    | ReturnType<typeof requireAdmin>
) {
  const exit = await appRuntime.runPromiseExit(effect)
  if (Exit.isSuccess(exit)) {
    return { auth: exit.value satisfies AuthContext }
  }
  const failure = Cause.failureOption(exit.cause)
  if (failure._tag === "Some") {
    const err = failure.value
    if (err._tag === "UnauthorizedError") {
      return elysiaStatus(401, { error: err.message, code: "UnauthorizedError" })
    }
    if (err._tag === "ForbiddenError") {
      return elysiaStatus(403, { error: err.message, code: "ForbiddenError" })
    }
    await appRuntime
      .runPromise(
        Effect.logError("Auth guard infrastructure error", {
          code: err._tag,
          message: err.message
        })
      )
      .catch(() => undefined)
  } else {
    await appRuntime
      .runPromise(
        Effect.logError("Auth guard unhandled defect", {
          cause: Cause.pretty(exit.cause)
        })
      )
      .catch(() => undefined)
  }
  return elysiaStatus(500, { error: "Internal server error", code: "InternalError" })
}

export const elysiaAuthPlugin = new Elysia({ name: "phark.auth" }).macro({
  requireAuth: {
    resolve({ request }) {
      return resolveGuard(resolveAuthContext(request.headers))
    }
  },
  requireMentor: {
    resolve({ request }) {
      return resolveGuard(requireMentor(request.headers))
    }
  },
  requireAdmin: {
    resolve({ request }) {
      return resolveGuard(requireAdmin(request.headers))
    }
  }
})

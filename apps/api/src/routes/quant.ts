import { Elysia, t } from "elysia"
import { Cause, Effect, Exit } from "effect"
import { ValidationError } from "@phark/shared"
import { resolveAuthContext } from "../middleware/session"
import { appRuntime, runEffect } from "../runtime"
import { parseIsoDateParam } from "../services/watchRead"
import { safeDecodeSeriesId } from "../services/watchSql"
import {
  assertQuantApiScope,
  createWatchApiToken,
  getQuantV1Export,
  getQuantV1Pit,
  getQuantV1Series,
  getWatchQuantCorrelation,
  getWatchQuantLeadLag,
  getWatchQuantLedger,
  getWatchQuantRevisions,
  getWatchQuantWorkbench,
  listWatchApiTokens,
  parseQuantV1Ids,
  postWatchQuantAnalogues,
  postWatchQuantFormula,
  postWatchQuantPortfolioStress,
  resolveQuantApiAuth,
  revokeWatchApiToken
} from "../services/watchQuant"

function buildLedgerErrorResponse(
  cause: Cause.Cause<unknown>,
  set: { status?: number | string }
) {
  const failure = Cause.failureOption(cause)
  if (failure._tag === "Some") {
    const err = failure.value as { readonly _tag?: string; readonly message?: string }
    if (err._tag === "UnauthorizedError") {
      set.status = 401
      return { error: err.message ?? "Unauthorized", code: err._tag }
    }
    if (err._tag === "ForbiddenError") {
      set.status = 403
      return { error: err.message ?? "Forbidden", code: err._tag }
    }
    if (err._tag === "ValidationError") {
      set.status = 400
      return { error: err.message ?? "Validation error", code: err._tag }
    }
    set.status = 500
    return { error: err.message ?? "Internal error", code: err._tag ?? "InternalError" }
  }
  set.status = 500
  return { error: "Unexpected ledger export error", code: "InternalDefect" }
}

export const quantRoutes = new Elysia()
  .group("/api/watch/quant", (app) =>
    app
      .post(
        "/analogues",
        ({ request, body, set }) =>
          runEffect(
            Effect.gen(function* () {
              yield* resolveAuthContext(request.headers)
              return yield* postWatchQuantAnalogues({
                vector: body.vector,
                topK: body.topK,
                minGapDays: body.minGapDays,
                metric: body.metric,
                asset: body.asset ?? null
              })
            }),
            set
          ),
        {
          body: t.Object({
            vector: t.Optional(t.Array(t.Number(), { minItems: 6, maxItems: 6 })),
            topK: t.Optional(t.Number()),
            minGapDays: t.Optional(t.Number()),
            metric: t.Optional(t.String()),
            asset: t.Optional(t.Union([t.String(), t.Null()]))
          })
        }
      )
      .get("/correlation", ({ request, set }) =>
        runEffect(
          Effect.gen(function* () {
            yield* resolveAuthContext(request.headers)
            return yield* getWatchQuantCorrelation()
          }),
          set
        )
      )
      .get(
        "/lead-lag",
        ({ request, query, set }) =>
          runEffect(
            Effect.gen(function* () {
              yield* resolveAuthContext(request.headers)
              const seriesA = query.seriesA?.trim() ?? ""
              const seriesB = query.seriesB?.trim() ?? ""
              let maxLag = 20
              if (query.maxLag !== undefined && query.maxLag.trim() !== "") {
                const parsed = Number(query.maxLag)
                if (!Number.isFinite(parsed) || parsed < 1 || parsed > 60) {
                  return yield* Effect.fail(
                    new ValidationError({
                      message: "Query parameter 'maxLag' must be a number between 1 and 60",
                      field: "maxLag"
                    })
                  )
                }
                maxLag = Math.floor(parsed)
              }
              return yield* getWatchQuantLeadLag({ seriesA, seriesB, maxLag })
            }),
            set
          ),
        {
          query: t.Object({
            seriesA: t.Optional(t.String()),
            seriesB: t.Optional(t.String()),
            maxLag: t.Optional(t.String())
          })
        }
      )
      .post(
        "/portfolio-stress",
        ({ request, body, set }) =>
          runEffect(
            Effect.gen(function* () {
              yield* resolveAuthContext(request.headers)
              return yield* postWatchQuantPortfolioStress({
                positions: body.positions
              })
            }),
            set
          ),
        {
          body: t.Object({
            positions: t.Array(
              t.Object({
                symbol: t.String(),
                weight: t.Number()
              })
            )
          })
        }
      )
      .post(
        "/formula",
        ({ request, body, set }) =>
          runEffect(
            Effect.gen(function* () {
              yield* resolveAuthContext(request.headers)
              return yield* postWatchQuantFormula({
                expression: body.expression,
                targetSymbol: body.targetSymbol ?? null,
                corrWindow: body.corrWindow
              })
            }),
            set
          ),
        {
          body: t.Object({
            expression: t.String(),
            targetSymbol: t.Optional(t.Union([t.String(), t.Null()])),
            corrWindow: t.Optional(t.Number())
          })
        }
      )
      .get("/revisions/:seriesId", ({ request, params, set }) =>
        runEffect(
          Effect.gen(function* () {
            yield* resolveAuthContext(request.headers)
            const decodedId = yield* safeDecodeSeriesId(params.seriesId)
            return yield* getWatchQuantRevisions(decodedId)
          }),
          set
        )
      )
      .get("/workbench", ({ request, set }) =>
        runEffect(
          Effect.gen(function* () {
            yield* resolveAuthContext(request.headers)
            return yield* getWatchQuantWorkbench()
          }),
          set
        )
      )
      .get(
        "/ledger",
        async ({ request, query, set }) => {
          const eff = Effect.gen(function* () {
            yield* resolveAuthContext(request.headers)
            return yield* getWatchQuantLedger({
              kind: query.kind ?? "",
              format: query.format ?? "csv",
              symbol: query.symbol ?? null,
              eventType: query.eventType ?? query.event_type ?? null
            })
          })
          const exit = await appRuntime.runPromiseExit(eff)
          if (Exit.isSuccess(exit)) {
            const payload = exit.value
            return new Response(payload.body, {
              status: 200,
              headers: {
                "Content-Type": payload.contentType,
                "Content-Disposition": `attachment; filename="${payload.filename}"`,
                "Cache-Control": "no-store"
              }
            })
          }
          return buildLedgerErrorResponse(exit.cause, set)
        },
        {
          query: t.Object({
            kind: t.Optional(t.String()),
            format: t.Optional(t.String()),
            symbol: t.Optional(t.String()),
            eventType: t.Optional(t.String()),
            event_type: t.Optional(t.String())
          })
        }
      )
      .get("/tokens", ({ request, set }) =>
        runEffect(
          Effect.gen(function* () {
            const ctx = yield* resolveAuthContext(request.headers)
            return yield* listWatchApiTokens(ctx.user.id)
          }),
          set
        )
      )
      .post(
        "/tokens",
        ({ request, body, set }) =>
          runEffect(
            Effect.gen(function* () {
              const ctx = yield* resolveAuthContext(request.headers)
              return yield* createWatchApiToken(ctx.user.id, {
                name: body.name,
                scopes: body.scopes
              })
            }),
            set
          ),
        {
          body: t.Object({
            name: t.String(),
            scopes: t.Optional(t.Array(t.String()))
          })
        }
      )
      .delete("/tokens/:id", ({ request, params, set }) =>
        runEffect(
          Effect.gen(function* () {
            const ctx = yield* resolveAuthContext(request.headers)
            return yield* revokeWatchApiToken(ctx.user.id, params.id)
          }),
          set
        )
      )
  )
  .group("/api/quant/v1", (app) =>
    app
      .get(
        "/series",
        ({ request, query, set }) =>
          runEffect(
            Effect.gen(function* () {
              const auth = yield* resolveQuantApiAuth(request.headers)
              yield* assertQuantApiScope(auth, "quant:read")
              const ids = parseQuantV1Ids(query.ids)
              const from = query.from ? parseIsoDateParam(query.from) : null
              if (query.from && !from) {
                return yield* Effect.fail(
                  new ValidationError({ message: "Query parameter 'from' must be YYYY-MM-DD" })
                )
              }
              const to = query.to ? parseIsoDateParam(query.to) : null
              if (query.to && !to) {
                return yield* Effect.fail(
                  new ValidationError({ message: "Query parameter 'to' must be YYYY-MM-DD" })
                )
              }
              if (from && to && from > to) {
                return yield* Effect.fail(
                  new ValidationError({ message: "Query parameter 'from' must be <= 'to'" })
                )
              }
              const vintageRaw = (query.vintage?.trim().toLowerCase() || "realtime")
              if (vintageRaw !== "realtime" && vintageRaw !== "first") {
                return yield* Effect.fail(
                  new ValidationError({ message: "Query parameter 'vintage' must be 'realtime' or 'first'" })
                )
              }
              return yield* getQuantV1Series({
                ids,
                from,
                to,
                vintage: vintageRaw
              })
            }),
            set
          ),
        {
          query: t.Object({
            ids: t.Optional(t.String()),
            from: t.Optional(t.String()),
            to: t.Optional(t.String()),
            vintage: t.Optional(t.String())
          })
        }
      )
      .get(
        "/pit",
        ({ request, query, set }) =>
          runEffect(
            Effect.gen(function* () {
              const auth = yield* resolveQuantApiAuth(request.headers)
              yield* assertQuantApiScope(auth, "quant:read")
              const asOf = parseIsoDateParam(query.as_of)
              if (!asOf) {
                return yield* Effect.fail(
                  new ValidationError({ message: "Query parameter 'as_of' must be YYYY-MM-DD" })
                )
              }
              const ids = parseQuantV1Ids(query.ids)
              return yield* getQuantV1Pit({ asOf, ids })
            }),
            set
          ),
        {
          query: t.Object({
            as_of: t.Optional(t.String()),
            ids: t.Optional(t.String())
          })
        }
      )
      .get(
        "/export",
        async ({ request, query, set }) => {
          const eff = Effect.gen(function* () {
            const auth = yield* resolveQuantApiAuth(request.headers)
            yield* assertQuantApiScope(auth, "quant:export")
            const ids = parseQuantV1Ids(query.ids)
            const from = query.from ? parseIsoDateParam(query.from) : null
            if (query.from && !from) {
              return yield* Effect.fail(
                new ValidationError({ message: "Query parameter 'from' must be YYYY-MM-DD" })
              )
            }
            const to = query.to ? parseIsoDateParam(query.to) : null
            if (query.to && !to) {
              return yield* Effect.fail(
                new ValidationError({ message: "Query parameter 'to' must be YYYY-MM-DD" })
              )
            }
            if (from && to && from > to) {
              return yield* Effect.fail(
                new ValidationError({ message: "Query parameter 'from' must be <= 'to'" })
              )
            }
            const fmtRaw = (query.format?.trim().toLowerCase() || "csv")
            if (fmtRaw !== "csv" && fmtRaw !== "jsonl" && fmtRaw !== "parquet") {
              return yield* Effect.fail(
                new ValidationError({ message: "Query parameter 'format' must be 'csv', 'jsonl', or 'parquet'" })
              )
            }
            const vintageRaw = (query.vintage?.trim().toLowerCase() || "realtime")
            if (vintageRaw !== "realtime" && vintageRaw !== "first") {
              return yield* Effect.fail(
                new ValidationError({ message: "Query parameter 'vintage' must be 'realtime' or 'first'" })
              )
            }
            return yield* getQuantV1Export({
              ids,
              format: fmtRaw,
              from,
              to,
              vintage: vintageRaw
            })
          })

          const exit = await appRuntime.runPromiseExit(eff)
          if (Exit.isSuccess(exit)) {
            const payload = exit.value
            const body =
              payload.body instanceof Uint8Array ? Buffer.from(payload.body) : payload.body
            return new Response(body, {
              status: 200,
              headers: {
                "Content-Type": payload.contentType,
                "Content-Disposition": `attachment; filename="${payload.filename}"`,
                "Cache-Control": "no-store"
              }
            })
          }

          const failure = Cause.failureOption(exit.cause)
          if (failure._tag === "Some") {
            const err = failure.value
            if (err._tag === "UnauthorizedError") {
              set.status = 401
              return { error: err.message, code: err._tag }
            }
            if (err._tag === "ForbiddenError") {
              set.status = 403
              return { error: err.message, code: err._tag }
            }
            if (err._tag === "ValidationError") {
              set.status = 400
              return { error: err.message, code: err._tag }
            }
            set.status = 500
            return { error: err.message, code: err._tag }
          }
          set.status = 500
          return { error: "Unexpected export error", code: "InternalDefect" }
        },
        {
          query: t.Object({
            ids: t.Optional(t.String()),
            format: t.Optional(t.String()),
            from: t.Optional(t.String()),
            to: t.Optional(t.String()),
            vintage: t.Optional(t.String())
          })
        }
      )
      .get(
        "/ledger",
        async ({ request, query, set }) => {
          const eff = Effect.gen(function* () {
            const auth = yield* resolveQuantApiAuth(request.headers)
            yield* assertQuantApiScope(auth, "quant:export")
            return yield* getWatchQuantLedger({
              kind: query.kind ?? "",
              format: query.format ?? "csv",
              symbol: query.symbol ?? null,
              eventType: query.eventType ?? query.event_type ?? null
            })
          })
          const exit = await appRuntime.runPromiseExit(eff)
          if (Exit.isSuccess(exit)) {
            const payload = exit.value
            return new Response(payload.body, {
              status: 200,
              headers: {
                "Content-Type": payload.contentType,
                "Content-Disposition": `attachment; filename="${payload.filename}"`,
                "Cache-Control": "no-store"
              }
            })
          }
          return buildLedgerErrorResponse(exit.cause, set)
        },
        {
          query: t.Object({
            kind: t.Optional(t.String()),
            format: t.Optional(t.String()),
            symbol: t.Optional(t.String()),
            eventType: t.Optional(t.String()),
            event_type: t.Optional(t.String())
          })
        }
      )
  )

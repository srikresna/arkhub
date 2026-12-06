import { Elysia, t } from "elysia"
import { Effect } from "effect"
import { resolveAuthContext } from "../middleware/session"
import { runEffect } from "../runtime"
import {
  getWatchDecisionSheet,
  getWatchFairValue,
  getWatchGexCta,
  getWatchMacroExpansion,
  postWatchCroPortfolioRisk
} from "../services/watchQuantCro"

export const watchCroRoutes = new Elysia({ name: "phark.routes.watch.cro" })
  .get("/decision-sheet", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        const ctx = yield* resolveAuthContext(request.headers)
        return yield* getWatchDecisionSheet(ctx.user.id)
      }),
      set
    )
  )
  .get("/gex-cta", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchGexCta()
      }),
      set
    )
  )
  .get("/fair-value", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchFairValue()
      }),
      set
    )
  )
  .get("/macro-expansion", ({ request, set }) =>
    runEffect(
      Effect.gen(function* () {
        yield* resolveAuthContext(request.headers)
        return yield* getWatchMacroExpansion()
      }),
      set
    )
  )
  .post(
    "/cro/portfolio-risk",
    ({ request, body, set }) =>
      runEffect(
        Effect.gen(function* () {
          const ctx = yield* resolveAuthContext(request.headers)
          return yield* postWatchCroPortfolioRisk(ctx.user.id, {
            accountEquityUsd: body.accountEquityUsd ?? null,
            windowDays: body.windowDays,
            positions: body.positions ?? null,
            candidateTrade: body.candidateTrade ?? null
          })
        }),
        set
      ),
    {
      body: t.Object({
        accountEquityUsd: t.Optional(t.Union([t.Number(), t.Null()])),
        windowDays: t.Optional(t.Number()),
        positions: t.Optional(
          t.Union([
            t.Array(
              t.Object({
                tradeId: t.Optional(t.Union([t.String(), t.Null()])),
                symbol: t.String(),
                direction: t.Union([
                  t.Literal("LONG"),
                  t.Literal("SHORT"),
                  t.Literal("long"),
                  t.Literal("short")
                ]),
                notionalUsd: t.Number(),
                riskUsd: t.Optional(t.Union([t.Number(), t.Null()])),
                riskPct: t.Optional(t.Union([t.Number(), t.Null()]))
              })
            ),
            t.Null()
          ])
        ),
        candidateTrade: t.Optional(
          t.Union([
            t.Object({
              symbol: t.String(),
              direction: t.Union([
                t.Literal("LONG"),
                t.Literal("SHORT"),
                t.Literal("long"),
                t.Literal("short")
              ]),
              notionalUsd: t.Optional(t.Union([t.Number(), t.Null()])),
              riskUsd: t.Optional(t.Union([t.Number(), t.Null()])),
              riskPct: t.Optional(t.Union([t.Number(), t.Null()])),
              stopDistancePct: t.Optional(t.Union([t.Number(), t.Null()]))
            }),
            t.Null()
          ])
        )
      })
    }
  )

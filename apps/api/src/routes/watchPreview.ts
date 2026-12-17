import { Elysia, t } from "elysia"
import { Effect } from "effect"
import {
  ValidationError,
  WATCH_DOMAIN_NAMES,
  computeAbdiRanaldoSpread,
  normalizeWaveCIntelBundle,
  type WatchDomainName,
  type WatchIntradayBarsResponse
} from "@phark/shared"
import { runEffect } from "../runtime"
import {
  WAVE_C_SNAPSHOT_KEY,
  validateIntradayBarsSymbol
} from "../services/watchIntradayDesk"
import { getPreviewWatchTransmissionTrace } from "../services/watchTransmissionTrace"
import { safeDecodeSeriesId } from "../services/watchSql"
import {
  MAX_SERIES_BATCH_IDS,
  normalizeSeriesRange,
  parseBatchSeriesIds,
  parseIsoDateParam
} from "../services/watchRead"
import {
  getPreviewAudit,
  getPreviewBootstrap,
  getPreviewCatalog,
  getPreviewDeskContext,
  getPreviewFlowDomain,
  getPreviewImpact,
  getPreviewMacro,
  getPreviewNewsIntel,
  getPreviewPillarLineage,
  getPreviewResearch,
  getPreviewSeriesBatch,
  getPreviewSeriesHistory,
  loadPreviewSnapshotsByKeys
} from "../services/watchPreview"
import {
  getPreviewDecisionSheet,
  getPreviewFairValue,
  getPreviewGexCta,
  getPreviewMacroExpansion,
  getPreviewQuantEvents,
  getPreviewQuantRevisions,
  getPreviewQuantSnapshot,
  getPreviewQuantWorkbench
} from "../services/watchPreviewQuant"

const ALLOWED_DOMAINS = new Set<WatchDomainName>(WATCH_DOMAIN_NAMES)

const SERIES_BATCH_QUERY = t.Object({
  ids: t.Optional(t.String()),
  range: t.Optional(t.String()),
  from: t.Optional(t.String()),
  to: t.Optional(t.String()),
  vintage: t.Optional(t.String())
})

function handlePreviewSeriesBatch(
  query: {
    readonly ids?: string
    readonly range?: string
    readonly from?: string
    readonly to?: string
    readonly vintage?: string
  },
  set: { status?: number | string }
) {
  return runEffect(
    Effect.gen(function* () {
      const ids = parseBatchSeriesIds(query.ids)
      if (ids.length === 0) {
        return yield* Effect.fail(
          new ValidationError({ message: "Query parameter 'ids' must contain 1 to 20 series IDs" })
        )
      }
      if (ids.length > MAX_SERIES_BATCH_IDS) {
        return yield* Effect.fail(
          new ValidationError({
            message: `Maximum ${MAX_SERIES_BATCH_IDS} series IDs allowed per batch request`
          })
        )
      }
      const range = normalizeSeriesRange(query.range)
      if (!range) {
        return yield* Effect.fail(
          new ValidationError({ message: "Query parameter 'range' must be 1M, 3M, 1Y, 5Y, or MAX" })
        )
      }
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
      const vintage = query.vintage?.trim() || "realtime"
      return yield* getPreviewSeriesBatch(ids, { range, from, to, vintage })
    }),
    set
  )
}

export const watchPreviewRoutes = new Elysia({
  name: "phark.routes.watch.preview",
  prefix: "/api/watch/preview"
})
  .get("/bootstrap", ({ set }) => runEffect(getPreviewBootstrap(), set))
  .get("/impact", ({ set }) => runEffect(getPreviewImpact(), set))
  .get("/macro", ({ set }) => runEffect(getPreviewMacro(), set))
  .get("/lineage/pillar/:pillar", ({ params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const blk = params.pillar.trim().toUpperCase()
        if (!/^[A-F]$/.test(blk)) {
          return yield* Effect.fail(new ValidationError({ message: "Pillar block must be A-F" }))
        }
        return yield* getPreviewPillarLineage(blk)
      }),
      set
    )
  )
  .get("/transmission/trace/:symbol", ({ params, set }) =>
    runEffect(getPreviewWatchTransmissionTrace(params.symbol), set)
  )
  .get("/series/batch", ({ query, set }) => handlePreviewSeriesBatch(query, set), {
    query: SERIES_BATCH_QUERY
  })
  .get("/series-batch", ({ query, set }) => handlePreviewSeriesBatch(query, set), {
    query: SERIES_BATCH_QUERY
  })
  .get(
    "/series/:seriesId",
    ({ params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const decodedId = yield* safeDecodeSeriesId(params.seriesId)
          const limit = query.limit ? Number(query.limit) : 400
          const vintage = query.vintage?.trim() || "realtime"
          return yield* getPreviewSeriesHistory(decodedId, Number.isFinite(limit) ? limit : 400, vintage)
        }),
        set
      ),
    {
      query: t.Object({
        limit: t.Optional(t.String()),
        vintage: t.Optional(t.String())
      })
    }
  )
  .get(
    "/flow/:domain",
    ({ params, query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const dom = params.domain.trim().toLowerCase() as WatchDomainName
          if (!ALLOWED_DOMAINS.has(dom)) {
            return yield* Effect.fail(new ValidationError({ message: `Unknown domain: ${params.domain}` }))
          }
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
          const limit = query.limit ? Number(query.limit) : 400
          return yield* getPreviewFlowDomain(
            dom,
            query.entity?.trim() || undefined,
            Number.isFinite(limit) ? limit : 400,
            { from, to }
          )
        }),
        set
      ),
    {
      query: t.Object({
        entity: t.Optional(t.String()),
        limit: t.Optional(t.String()),
        from: t.Optional(t.String()),
        to: t.Optional(t.String())
      })
    }
  )
  .get("/catalog", ({ set }) => runEffect(getPreviewCatalog(), set))
  .get("/audit", ({ set }) => runEffect(getPreviewAudit(), set))
  .get("/research", ({ set }) => runEffect(getPreviewResearch(), set))
  .get(
    "/news",
    ({ query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const limit = query.limit ? Number(query.limit) : 80
          return yield* getPreviewNewsIntel(
            query.asset?.trim() || undefined,
            Number.isFinite(limit) ? limit : 80
          )
        }),
        set
      ),
    {
      query: t.Object({
        asset: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .get("/decision-sheet", ({ set }) => runEffect(getPreviewDecisionSheet(), set))
  .get("/desk-context", ({ set }) => runEffect(getPreviewDeskContext(), set))
  .get(
    "/intraday/bars",
    ({ query, set }) =>
      runEffect(
        Effect.gen(function* () {
          const symbol = validateIntradayBarsSymbol(query.symbol)
          if (!symbol) {
            return yield* Effect.fail(
              new ValidationError({
                message: "Query parameter 'symbol' must be a valid ticker",
                field: "symbol"
              })
            )
          }
          const empty: WatchIntradayBarsResponse = {
            symbol,
            asOfUtc: new Date().toISOString(),
            source: "EMPTY",
            bars: [],
            spread: computeAbdiRanaldoSpread([])
          }
          return empty
        }),
        set
      ),
    {
      query: t.Object({
        symbol: t.Optional(t.String()),
        limit: t.Optional(t.String())
      })
    }
  )
  .get("/gex-cta", ({ set }) => runEffect(getPreviewGexCta(), set))
  .get("/fair-value", ({ set }) => runEffect(getPreviewFairValue(), set))
  .get("/macro-expansion", ({ set }) => runEffect(getPreviewMacroExpansion(), set))
  .get("/quant/workbench", ({ set }) => runEffect(getPreviewQuantWorkbench(), set))
  .get("/quant/events", ({ set }) => runEffect(getPreviewQuantEvents(), set))
  .get("/quant/wave-c", ({ set }) =>
    runEffect(
      Effect.gen(function* () {
        const loaded = yield* loadPreviewSnapshotsByKeys([WAVE_C_SNAPSHOT_KEY]).pipe(
          Effect.catchAll(() =>
            Effect.succeed({
              rows: [],
              byKey: {} as Record<string, { readonly payloadJson: Record<string, unknown> }>,
              frozenAsOf: null as string | null
            })
          )
        )
        return normalizeWaveCIntelBundle(
          loaded.byKey[WAVE_C_SNAPSHOT_KEY]?.payloadJson ?? null,
          loaded.frozenAsOf
        )
      }),
      set
    )
  )
  .get("/quant/revisions/:seriesId", ({ params, set }) =>
    runEffect(
      Effect.gen(function* () {
        const decodedId = yield* safeDecodeSeriesId(params.seriesId)
        return yield* getPreviewQuantRevisions(decodedId)
      }),
      set
    )
  )
  .get("/quant/:key", ({ params, set }) => runEffect(getPreviewQuantSnapshot(params.key), set))

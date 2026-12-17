import type {
  CalcParams,
  PortfolioPositionInput,
  PortfolioStressResult,
  WatchDomainName,
  WatchIntradayBarsResponse,
  WatchIntradayDailyState,
  WatchDeskLedgerResponse,
  WatchIntradayDeskContextResponse,
  WatchIntradayHealthResponse,
  WatchLiveQuote,
  WatchTimezone,
  WatchTransmissionTraceResponse,
  WatchUiMode,
  WatchUserPreferencesDto,
  WaveCIntelBundle
} from "@phark/shared"
import { aggregateDeskLedger } from "@phark/shared"
import type {
  CreateCrmPlanPayload,
  CreateCrmTradePayload,
  CreateWatchAlertRulePayload,
  UpdateWatchAlertRulePayload,
  CrmJournalListResponse,
  CrmPlansMineResponse,
  CrmTradeJournalItem,
  CrmTradingPlanItem,
  WatchAlertDeliveryStatusResponse,
  WatchAlertHistoryResponse,
  WatchAlertRuleItem,
  WatchAlertRulesResponse,
  WatchAlertTestResponse,
  WatchAuditResponse,
  WatchBootstrapResponse,
  WatchCatalogResponse,
  WatchComputeResponse,
  WatchFlowDomainResponse,
  WatchImpactResponse,
  MarketNewsImpactFilter,
  MarketNewsResponse,
  MarketNewsWeek,
  WatchMacroResponse,
  WatchNewsResponse,
  WatchPillarLineageResponse,
  WatchSeriesBatchResponse,
  WatchSeriesHistoryResponse,
  WatchSeriesRange
} from "./apiTypes"
import type {
  QuantV1PitResponse,
  QuantV1SeriesResponse,
  WatchQuantAnaloguesRequest,
  WatchQuantAnaloguesResponse,
  WatchQuantCorrelationResponse,
  WatchQuantCreateTokenResponse,
  WatchQuantFormulaResponse,
  WatchQuantLeadLagResponse,
  WatchQuantRevisionsResponse,
  WatchQuantTokensResponse,
  WatchQuantWorkbenchResponse
} from "./apiQuantTypes"
import {
  isTerminalPreviewMode,
  PreviewModeError,
  rewriteWatchUrlForPreview
} from "./previewMode"

export { PreviewModeError, isTerminalPreviewMode, rewriteWatchUrlForPreview }

export const DEFAULT_FETCH_TIMEOUT_MS = 25_000
export const ALERT_POLL_BASE_MS = 60_000
export const ALERT_POLL_MAX_BACKOFF_MS = 480_000

export const WATCH_ALERTS_HISTORY_QUERY_KEY = ["watch", "alerts", "history", "ALL"] as const
export const WATCH_ALERTS_STATUS_QUERY_KEY = ["watch", "alerts", "delivery-status"] as const

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfterMs: number | null

  constructor(status: number, code: string, message: string, retryAfterMs: number | null = null) {
    super(message)
    this.status = status
    this.code = code
    this.retryAfterMs = retryAfterMs
  }
}

export function parseRetryAfterMs(headerVal: string | null): number | null {
  if (!headerVal) return null
  const trimmed = headerVal.trim()
  if (!trimmed) return null
  const seconds = Number(trimmed)
  if (Number.isFinite(seconds) && seconds > 0) {
    return Math.min(ALERT_POLL_MAX_BACKOFF_MS, Math.max(1_000, Math.round(seconds * 1_000)))
  }
  const dateMs = Date.parse(trimmed)
  if (!Number.isNaN(dateMs)) {
    const delta = dateMs - Date.now()
    if (delta > 0) {
      return Math.min(ALERT_POLL_MAX_BACKOFF_MS, Math.max(1_000, delta))
    }
  }
  return null
}

export function computeAlertBackoffDelayMs(attempt: number, error?: unknown): number {
  const safeAttempt = Math.max(0, Math.min(4, Math.floor(attempt)))
  const expDelay = Math.min(ALERT_POLL_MAX_BACKOFF_MS, ALERT_POLL_BASE_MS * 2 ** safeAttempt)
  if (error instanceof ApiError && typeof error.retryAfterMs === "number" && error.retryAfterMs > 0) {
    return Math.min(ALERT_POLL_MAX_BACKOFF_MS, Math.max(expDelay, error.retryAfterMs))
  }
  return expDelay
}

export function resolveAlertPollIntervalMs(error: unknown, failureCount: number): number | false {
  if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
    return false
  }
  if (error instanceof ApiError && error.status === 429) {
    return computeAlertBackoffDelayMs(Math.max(1, failureCount), error)
  }
  return ALERT_POLL_BASE_MS
}

export function isAuthGatedEndpointAllowed(url: string, isAuthenticated: boolean): boolean {
  if (url.startsWith("/api/notifications")) {
    return isAuthenticated === true
  }
  return true
}

export type SignalArg = AbortSignal | { readonly signal?: AbortSignal }

function extractSignal(arg?: SignalArg): AbortSignal | undefined {
  if (!arg) return undefined
  if (arg instanceof AbortSignal) return arg
  return arg.signal
}

export async function fetchJson<T>(
  url: string,
  init?: RequestInit,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<T> {
  const parentSignal = init?.signal ?? undefined
  if (parentSignal?.aborted) {
    throw parentSignal.reason instanceof Error
      ? parentSignal.reason
      : new DOMException("Aborted", "AbortError")
  }
  const controller = new AbortController()
  let timedOut = false
  const onParentAbort = () => controller.abort(parentSignal?.reason)
  parentSignal?.addEventListener("abort", onParentAbort, { once: true })
  const timer =
    timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true
          controller.abort()
        }, timeoutMs)
      : null
  try {
    const res = await fetch(url, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {})
      },
      ...init,
      signal: controller.signal
    })
    if (!res.ok) {
      let code = "HttpError"
      let message = `HTTP ${res.status}`
      const retryAfterMs =
        res.status === 429 ? parseRetryAfterMs(res.headers?.get?.("retry-after") ?? null) : null
      try {
        const body = (await res.json()) as { error?: string; code?: string }
        if (body.code) code = body.code
        if (body.error) message = body.error
      } catch {
        message = res.statusText || message
      }
      throw new ApiError(res.status, code, message, retryAfterMs)
    }
    return (await res.json()) as T
  } catch (err) {
    if (timedOut) {
      throw new ApiError(408, "RequestTimeout", `Request timed out after ${timeoutMs}ms`)
    }
    throw err
  } finally {
    if (timer !== null) clearTimeout(timer)
    parentSignal?.removeEventListener("abort", onParentAbort)
  }
}

function getJson<T>(url: string, signal?: SignalArg): Promise<T> {
  const resolved = extractSignal(signal)
  const resolvedUrl = rewriteWatchUrlForPreview(url)
  return fetchJson<T>(resolvedUrl, resolved ? { signal: resolved } : undefined)
}

function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return fetchJson<T>(url, {
    method: "POST",
    body: JSON.stringify(body),
    ...(signal ? { signal } : {})
  })
}

export const watchApi = {
  bootstrap: (signal?: SignalArg) => getJson<WatchBootstrapResponse>("/api/watch/bootstrap", signal),
  impact: (signal?: SignalArg) => getJson<WatchImpactResponse>("/api/watch/impact", signal),
  macro: (signal?: SignalArg) => getJson<WatchMacroResponse>("/api/watch/macro", signal),
  pillarLineage: (block: string, signal?: AbortSignal) =>
    getJson<WatchPillarLineageResponse>(
      `/api/watch/lineage/pillar/${encodeURIComponent(block)}`,
      signal
    ),
  seriesHistory: (seriesId: string, limit = 400, vintage = "realtime", signal?: AbortSignal) =>
    getJson<WatchSeriesHistoryResponse>(
      `/api/watch/series/${encodeURIComponent(seriesId)}?limit=${limit}&vintage=${encodeURIComponent(vintage)}`,
      signal
    ),
  seriesBatch: (
    ids: readonly string[],
    range: WatchSeriesRange = "1Y",
    opts?: {
      readonly from?: string
      readonly to?: string
      readonly vintage?: string
      readonly signal?: AbortSignal
    }
  ) => {
    const sp = new URLSearchParams()
    sp.set("ids", ids.join(","))
    sp.set("range", range)
    if (opts?.from) sp.set("from", opts.from)
    if (opts?.to) sp.set("to", opts.to)
    if (opts?.vintage) sp.set("vintage", opts.vintage)
    return getJson<WatchSeriesBatchResponse>(`/api/watch/series/batch?${sp.toString()}`, opts?.signal)
  },
  catalog: (signal?: SignalArg) => getJson<WatchCatalogResponse>("/api/watch/catalog", signal),
  flowDomain: (
    domain: WatchDomainName | string,
    entity?: string,
    limit = 400,
    opts?: { readonly from?: string; readonly to?: string; readonly signal?: AbortSignal }
  ) => {
    const sp = new URLSearchParams()
    sp.set("limit", String(limit))
    if (entity) sp.set("entity", entity)
    if (opts?.from) sp.set("from", opts.from)
    if (opts?.to) sp.set("to", opts.to)
    return getJson<WatchFlowDomainResponse>(
      `/api/watch/flow/${encodeURIComponent(domain)}?${sp.toString()}`,
      opts?.signal
    )
  },
  news: (asset?: string, limit = 80, signal?: AbortSignal) =>
    getJson<WatchNewsResponse>(
      `/api/watch/news?limit=${limit}${asset ? `&asset=${encodeURIComponent(asset)}` : ""}`,
      signal
    ),
  audit: (signal?: SignalArg) => getJson<WatchAuditResponse>("/api/watch/audit", signal),
  intradayHealth: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchIntradayHealthResponse>({
        asOfUtc: new Date().toISOString(),
        hubSymbolsCount: 0,
        maxSymbols: 100,
        ringCapacityPerSymbol: 390,
        lastTapePushUtc: null,
        feeds: []
      })
    }
    return getJson<WatchIntradayHealthResponse>("/api/watch/intraday/health", signal)
  },
  intradayTape: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<{
        readonly asOfUtc: string
        readonly ticks: readonly WatchLiveQuote[]
        readonly dailyState: WatchIntradayDailyState | null
      }>({
        asOfUtc: new Date().toISOString(),
        ticks: [],
        dailyState: null
      })
    }
    return getJson<{
      readonly asOfUtc: string
      readonly ticks: readonly WatchLiveQuote[]
      readonly dailyState: WatchIntradayDailyState | null
    }>("/api/watch/intraday/tape", signal)
  },
  intradayDeskContext: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchIntradayDeskContextResponse>({
        asOfUtc: null,
        context: null
      })
    }
    return getJson<WatchIntradayDeskContextResponse>("/api/watch/intraday/desk-context", signal)
  },
  intradayDeskLedger: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) return Promise.resolve(aggregateDeskLedger([], new Date()))
    return getJson<WatchDeskLedgerResponse>("/api/watch/intraday/desk-ledger", signal)
  },
  intradayBars: (symbol: string, limit = 180, signal?: SignalArg) => {
    const sp = new URLSearchParams()
    sp.set("symbol", symbol.trim().toUpperCase())
    sp.set("limit", String(limit))
    return getJson<WatchIntradayBarsResponse>(`/api/watch/intraday/bars?${sp.toString()}`, signal)
  },
  compute: (
    payload: { readonly params?: Partial<CalcParams>; readonly symbol?: string | null },
    signal?: AbortSignal
  ) => postJson<WatchComputeResponse>("/api/watch/compute", payload, signal),
  updatePreferences: (patch: {
    readonly watchlist?: readonly string[]
    readonly cfdOffsets?: Readonly<Record<string, number | null>>
    readonly uiMode?: WatchUiMode
    readonly timezone?: WatchTimezone
    readonly layout?: Record<string, unknown>
  }) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchUserPreferencesDto>({
        watchlist: patch.watchlist ? [...patch.watchlist] : [],
        cfdOffsets: {},
        uiMode: patch.uiMode ?? "quant",
        timezone: patch.timezone ?? "WIB",
        layout: patch.layout ?? {}
      })
    }
    return fetchJson<WatchUserPreferencesDto>("/api/watch/preferences", {
      method: "PUT",
      body: JSON.stringify(patch)
    })
  },
  alertsHistory: (
    opts?: { readonly limit?: number; readonly type?: string },
    signal?: AbortSignal
  ) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchAlertHistoryResponse>({ items: [], unreadCount: 0 })
    }
    const sp = new URLSearchParams()
    sp.set("limit", String(opts?.limit ?? 50))
    if (opts?.type && opts.type !== "ALL") sp.set("type", opts.type)
    return getJson<WatchAlertHistoryResponse>(`/api/watch/alerts/history?${sp.toString()}`, signal)
  },
  markAlertsRead: (payload: { readonly ids?: readonly string[]; readonly all?: boolean }) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return postJson<{ readonly ok: boolean }>("/api/watch/alerts/read", payload)
  },
  alertRules: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchAlertRulesResponse>({ rules: [] })
    }
    return getJson<WatchAlertRulesResponse>("/api/watch/alerts/rules", signal)
  },
  createAlertRule: (payload: CreateWatchAlertRulePayload) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return postJson<{ readonly rule: WatchAlertRuleItem }>("/api/watch/alerts/rules", payload)
  },
  updateAlertRule: (id: string, payload: UpdateWatchAlertRulePayload) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchJson<{ readonly rule: WatchAlertRuleItem }>(
      `/api/watch/alerts/rules/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload)
      }
    )
  },
  deleteAlertRule: (id: string) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchJson<{ readonly ok: boolean }>(`/api/watch/alerts/rules/${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
  },
  alertDeliveryStatus: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchAlertDeliveryStatusResponse>({
        telegramConfigured: false,
        discordConfigured: false,
        channels: []
      })
    }
    return getJson<WatchAlertDeliveryStatusResponse>("/api/watch/alerts/status", signal)
  },
  testAlertDelivery: (channel: "telegram" | "discord" | "all") => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return postJson<WatchAlertTestResponse>("/api/watch/alerts/test", { channel })
  },
  quantWorkbench: (signal?: SignalArg) =>
    getJson<WatchQuantWorkbenchResponse>("/api/watch/quant/workbench", signal),
  quantWaveC: (signal?: SignalArg) =>
    getJson<WaveCIntelBundle>("/api/watch/quant/wave-c", signal),
  quantAnalogues: (payload: WatchQuantAnaloguesRequest, signal?: AbortSignal) =>
    postJson<WatchQuantAnaloguesResponse>("/api/watch/quant/analogues", payload, signal),
  quantCorrelation: (signal?: SignalArg) =>
    getJson<WatchQuantCorrelationResponse>("/api/watch/quant/correlation", signal),
  quantLeadLag: (seriesA: string, seriesB: string, maxLag = 20, signal?: AbortSignal) => {
    const sp = new URLSearchParams()
    sp.set("seriesA", seriesA)
    sp.set("seriesB", seriesB)
    sp.set("maxLag", String(maxLag))
    return getJson<WatchQuantLeadLagResponse>(`/api/watch/quant/lead-lag?${sp.toString()}`, signal)
  },
  quantPortfolioStress: (positions: readonly PortfolioPositionInput[], signal?: AbortSignal) =>
    postJson<PortfolioStressResult>("/api/watch/quant/portfolio-stress", { positions }, signal),
  quantFormula: (
    payload: {
      readonly expression: string
      readonly targetSymbol?: string | null
      readonly corrWindow?: number
    },
    signal?: AbortSignal
  ) => postJson<WatchQuantFormulaResponse>("/api/watch/quant/formula", payload, signal),
  quantRevisions: (seriesId: string, signal?: AbortSignal) =>
    getJson<WatchQuantRevisionsResponse>(
      `/api/watch/quant/revisions/${encodeURIComponent(seriesId)}`,
      signal
    ),
  quantTokens: (signal?: SignalArg) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<WatchQuantTokensResponse>({ tokens: [] })
    }
    return getJson<WatchQuantTokensResponse>("/api/watch/quant/tokens", signal)
  },
  createQuantToken: (payload: { readonly name: string; readonly scopes?: readonly string[] }) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return postJson<WatchQuantCreateTokenResponse>("/api/watch/quant/tokens", payload)
  },
  revokeQuantToken: (id: string) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchJson<{ readonly ok: true }>(`/api/watch/quant/tokens/${encodeURIComponent(id)}`, {
      method: "DELETE"
    })
  },
  quantV1Series: (
    opts: {
      readonly ids: readonly string[]
      readonly from?: string
      readonly to?: string
      readonly vintage?: "realtime" | "first"
    },
    signal?: AbortSignal
  ) => {
    const sp = new URLSearchParams()
    sp.set("ids", opts.ids.join(","))
    if (opts.from) sp.set("from", opts.from)
    if (opts.to) sp.set("to", opts.to)
    if (opts.vintage) sp.set("vintage", opts.vintage)
    return getJson<QuantV1SeriesResponse>(`/api/quant/v1/series?${sp.toString()}`, signal)
  },
  quantV1Pit: (
    opts: { readonly asOf: string; readonly ids: readonly string[] },
    signal?: AbortSignal
  ) => {
    const sp = new URLSearchParams()
    sp.set("as_of", opts.asOf)
    sp.set("ids", opts.ids.join(","))
    return getJson<QuantV1PitResponse>(`/api/quant/v1/pit?${sp.toString()}`, signal)
  },
  buildQuantExportUrl: (opts: {
    readonly ids: readonly string[]
    readonly format: "csv" | "jsonl" | "parquet"
    readonly from?: string
    readonly to?: string
    readonly vintage?: "realtime" | "first"
  }) => {
    const sp = new URLSearchParams()
    sp.set("ids", opts.ids.join(","))
    sp.set("format", opts.format)
    if (opts.from) sp.set("from", opts.from)
    if (opts.to) sp.set("to", opts.to)
    if (opts.vintage) sp.set("vintage", opts.vintage)
    return `/api/quant/v1/export?${sp.toString()}`
  },
  buildQuantLedgerUrl: (opts: {
    readonly kind: "walkforward" | "events" | "divergence" | "xccy"
    readonly format?: "csv" | "jsonl" | "json"
    readonly symbol?: string
    readonly eventType?: string
  }) => {
    const sp = new URLSearchParams()
    sp.set("kind", opts.kind)
    sp.set("format", opts.format ?? "csv")
    if (opts.symbol) sp.set("symbol", opts.symbol)
    if (opts.eventType) sp.set("eventType", opts.eventType)
    return `/api/watch/quant/ledger?${sp.toString()}`
  },
  transmissionTrace: (symbol: string, signal?: AbortSignal) =>
    getJson<WatchTransmissionTraceResponse>(
      `/api/watch/transmission/trace/${encodeURIComponent(symbol.trim().toUpperCase())}`,
      signal
    )
}

export const getWatchAlertDeliveryStatus = watchApi.alertDeliveryStatus
export const testWatchAlertDelivery = watchApi.testAlertDelivery
export const getWatchQuantLeadLag = watchApi.quantLeadLag

export const marketApi = {
  news: (
    opts?: {
      readonly week?: MarketNewsWeek
      readonly impact?: MarketNewsImpactFilter
      readonly signal?: AbortSignal
    }
  ) => {
    const week = opts?.week ?? "this"
    const impact = opts?.impact ?? "high_medium"
    if (isTerminalPreviewMode()) {
      return Promise.resolve<MarketNewsResponse>({
        source: "preview",
        week,
        cachedAt: new Date().toISOString(),
        stale: true,
        actualCount: 0,
        highImpactTodayCount: 0,
        highImpactToday: [],
        availableCountries: [],
        events: []
      })
    }
    const sp = new URLSearchParams()
    sp.set("week", week)
    sp.set("impact", impact)
    return getJson<MarketNewsResponse>(`/api/market/news?${sp.toString()}`, opts?.signal)
  }
}

export const crmApi = {
  listMyPlans: (opts?: { readonly periodType?: string; readonly symbol?: string }) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<CrmPlansMineResponse>({
        currentPeriods: { daily: "", weekly: "", monthly: "" },
        plans: []
      })
    }
    const sp = new URLSearchParams()
    if (opts?.periodType) sp.set("periodType", opts.periodType)
    if (opts?.symbol) sp.set("symbol", opts.symbol)
    const qs = sp.toString()
    return fetchJson<CrmPlansMineResponse>(`/api/plans/mine${qs ? `?${qs}` : ""}`)
  },
  createPlan: (payload: CreateCrmPlanPayload) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchJson<{ readonly plan: CrmTradingPlanItem }>("/api/plans", {
      method: "POST",
      body: JSON.stringify(payload)
    })
  },
  listJournal: (opts?: { readonly q?: string }) => {
    if (isTerminalPreviewMode()) {
      return Promise.resolve<CrmJournalListResponse>({ trades: [] })
    }
    const sp = new URLSearchParams()
    if (opts?.q) sp.set("q", opts.q)
    const qs = sp.toString()
    return fetchJson<CrmJournalListResponse>(`/api/journal${qs ? `?${qs}` : ""}`)
  },
  createTrade: (payload: CreateCrmTradePayload) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchJson<{ readonly trade: CrmTradeJournalItem }>("/api/journal", {
      method: "POST",
      body: JSON.stringify(payload)
    })
  }
}

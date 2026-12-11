import type { CroCandidateTradeInput, CroPortfolioRiskResult } from "@phark/shared"
import { ApiError } from "./apiClient"
import {
  isTerminalPreviewMode,
  PreviewModeError,
  rewriteWatchUrlForPreview
} from "./previewMode"

type Rec = Record<string, unknown>

export interface WatchDecisionSheetResponse {
  available: boolean
  asOfUtc: string | null
  decisionSheet: Rec | null
  items: Rec[]
  openBookSummary: Rec | null
}

export interface WatchGexCtaResponse {
  available: boolean
  asOfUtc: string | null
  gexCta: Rec | null
  gex: Rec | null
  cta: Rec | null
  executionLadder: Rec | null
  rvMatrix: Rec | null
  deribitSummary: Rec | null
}

export interface WatchFairValueResponse {
  available: boolean
  asOfUtc: string | null
  fairValue: Rec | null
  models: Rec | null
  irp10y: number | null
  tipsLiq10yBp: number | null
}

export interface WatchMacroExpansionResponse {
  available: boolean
  asOfUtc: string | null
  i101PaidMacro: Rec | null
  i101FreeCbGlobal: Rec | null
}

export interface WatchCroPortfolioRiskRequest {
  accountEquityUsd?: number | null
  windowDays?: number
  positions?: Array<{
    tradeId?: string | null
    symbol: string
    direction: "LONG" | "SHORT"
    notionalUsd: number
    riskUsd?: number | null
    riskPct?: number | null
  }> | null
  candidateTrade?: CroCandidateTradeInput | null
}

export interface WatchCroPortfolioRiskResponse extends CroPortfolioRiskResult {
  asOfUtc: string | null
  eventIntelligenceAsOfUtc: string | null
  equitySource: string
  sourceMode: string
  openTradeCount: number
  fallbackNotionalCount: number
}

async function fetchI101Json<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {})
    },
    ...init
  })
  if (!res.ok) {
    let code = "HttpError"
    let message = `HTTP ${res.status}`
    try {
      const body = (await res.json()) as { error?: string; code?: string }
      if (body.code) code = body.code
      if (body.error) message = body.error
    } catch {
      message = res.statusText || message
    }
    throw new ApiError(res.status, code, message)
  }
  return (await res.json()) as T
}

export const watchI101Api = {
  decisionSheet: (signal?: AbortSignal) =>
    fetchI101Json<WatchDecisionSheetResponse>(
      rewriteWatchUrlForPreview("/api/watch/decision-sheet"),
      signal ? { signal } : undefined
    ),
  gexCta: (signal?: AbortSignal) =>
    fetchI101Json<WatchGexCtaResponse>(
      rewriteWatchUrlForPreview("/api/watch/gex-cta"),
      signal ? { signal } : undefined
    ),
  fairValue: (signal?: AbortSignal) =>
    fetchI101Json<WatchFairValueResponse>(
      rewriteWatchUrlForPreview("/api/watch/fair-value"),
      signal ? { signal } : undefined
    ),
  macroExpansion: (signal?: AbortSignal) =>
    fetchI101Json<WatchMacroExpansionResponse>(
      rewriteWatchUrlForPreview("/api/watch/macro-expansion"),
      signal ? { signal } : undefined
    ),
  croPortfolioRisk: (body: WatchCroPortfolioRiskRequest, signal?: AbortSignal) => {
    if (isTerminalPreviewMode()) {
      return Promise.reject(new PreviewModeError("Live Desk Access Required"))
    }
    return fetchI101Json<WatchCroPortfolioRiskResponse>("/api/watch/cro/portfolio-risk", {
      method: "POST",
      body: JSON.stringify(body),
      ...(signal ? { signal } : {})
    })
  }
}

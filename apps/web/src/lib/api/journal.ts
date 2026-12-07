import type {
  AssetClass,
  CreateTradeInput,
  JournalAnalyticsSummary,
  ResourceType,
  TradeShareConfig
} from "@phark/shared"
import { request } from "./http"
import type {
  JournalLinkedPlan,
  JournalLinkedPlaybook,
  LiveSessionItem,
  PublicJournalResponse,
  ResourceListItem,
  TradeChartRecord,
  TradeRecord,
  TradeReviewRecord
} from "./types"

export const journalApi = {
  list: (params?: { assetClass?: string; reviewStatus?: string; q?: string }) => {
    const qs = new URLSearchParams()
    if (params?.assetClass) qs.set("assetClass", params.assetClass)
    if (params?.reviewStatus) qs.set("reviewStatus", params.reviewStatus)
    if (params?.q) qs.set("q", params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{ trades: TradeRecord[] }>(`/api/journal${suffix}`)
  },
  analytics: (assetClass?: string) => {
    const suffix = assetClass ? `?assetClass=${encodeURIComponent(assetClass)}` : ""
    return request<{ analytics: JournalAnalyticsSummary }>(`/api/journal/analytics${suffix}`)
  },
  get: (id: string) =>
    request<{
      trade: TradeRecord
      charts: TradeChartRecord[]
      reviews: TradeReviewRecord[]
      linkedPlan: JournalLinkedPlan | null
      linkedPlaybook: JournalLinkedPlaybook | null
    }>(`/api/journal/${id}`),
  create: (payload: CreateTradeInput) =>
    request<{ trade: TradeRecord }>("/api/journal", {
      method: "POST",
      body: JSON.stringify(payload)
    }),
  update: (id: string, payload: CreateTradeInput) =>
    request<{ trade: TradeRecord }>(`/api/journal/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
  submitReview: (id: string) =>
    request<{ trade: TradeRecord }>(`/api/journal/${id}/submit-review`, { method: "POST" }),
  updateShare: (
    id: string,
    payload: {
      enabled: boolean
      showPnl?: boolean
      showPsychology?: boolean
      showMentorReview?: boolean
      displayHandle?: string
    }
  ) =>
    request<{ share: TradeShareConfig; trade: TradeRecord }>(`/api/journal/${id}/share`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    }),
  getPublic: (slug: string) =>
    request<PublicJournalResponse>(`/api/public/journal/${encodeURIComponent(slug)}`),
  delete: (id: string) => request(`/api/journal/${id}`, { method: "DELETE" })
}

export const libraryApi = {
  listResources: (params?: { type?: string; assetClass?: string; q?: string }) => {
    const qs = new URLSearchParams()
    if (params?.type) qs.set("type", params.type)
    if (params?.assetClass) qs.set("assetClass", params.assetClass)
    if (params?.q) qs.set("q", params.q)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<{ resources: ResourceListItem[] }>(`/api/resources${suffix}`)
  },
  getResource: (id: string) =>
    request<{
      resource: {
        id: string
        title: string
        summary: string | null
        type: ResourceType
        category: string
        assetClass: AssetClass | null
        contentMarkdown: string | null
        externalUrl: string | null
        pdfEndpoint: string | null
        createdAt: string
      }
    }>(`/api/resources/${id}`),
  schedule: () =>
    request<{
      sessions: LiveSessionItem[]
      upcoming: LiveSessionItem[]
      recordings: LiveSessionItem[]
    }>("/api/schedule")
}

import { request } from "./http"
import type { EconomicNewsHistoryResponse, EconomicNewsResponse } from "./types"

export const marketApi = {
  news: (params?: {
    week?: "this" | "next"
    impact?: "all" | "high" | "high_medium"
    country?: string
  }) => {
    const qs = new URLSearchParams()
    if (params?.week) qs.set("week", params.week)
    if (params?.impact) qs.set("impact", params.impact)
    if (params?.country) qs.set("country", params.country)
    const suffix = qs.toString() ? `?${qs.toString()}` : ""
    return request<EconomicNewsResponse>(`/api/market/news${suffix}`)
  },
  newsHistory: (params: {
    title: string
    country: string
    timestampMs?: number
    forecast?: string | null
    previous?: string | null
  }) => {
    const qs = new URLSearchParams()
    qs.set("title", params.title)
    qs.set("country", params.country)
    if (typeof params.timestampMs === "number" && Number.isFinite(params.timestampMs)) {
      qs.set("timestampMs", String(params.timestampMs))
    }
    if (params.forecast) qs.set("forecast", params.forecast)
    if (params.previous) qs.set("previous", params.previous)
    return request<EconomicNewsHistoryResponse>(`/api/market/news/history?${qs.toString()}`)
  }
}

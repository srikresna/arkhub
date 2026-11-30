import { request } from "./http"
import type { EconomicNewsResponse } from "./types"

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
  }
}

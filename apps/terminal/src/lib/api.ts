import type {
  WatchDomainName,
  WatchGlossaryEntry,
  WatchTimezone,
  WatchUiMode,
  WatchUserPreferencesDto
} from "@phark/shared"
import type { WatchResearchResponse } from "@/workspaces/research/researchTypes"

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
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

export interface WatchSyncRow {
  readonly streamKey: string
  readonly lastSyncUtc: string
  readonly sourceTsUtc: string | null
  readonly rowsUpserted: number
  readonly status: string
  readonly detail: string | null
}

export interface AssetImpactDriver {
  readonly id: string
  readonly domain: "MACRO" | "FLOW" | "INTEL"
  readonly label: string
  readonly reading: string
  readonly impact: number
  readonly weight: number
  readonly reason_id: string
  readonly reason_en: string
  readonly link_series?: string | null
  readonly link_workspace?: "MACRO" | "FLOW" | "INTEL" | null
}

export interface AssetImpactItem {
  readonly symbol: string
  readonly name: string
  readonly group: "METALS" | "ENERGY" | "INDICES" | "FX" | "CRYPTO"
  readonly score: number
  readonly verdict: "TAILWIND" | "MIXED" | "HEADWIND"
  readonly tailwind_count: number
  readonly headwind_count: number
  readonly verdict_id: string
  readonly verdict_en: string
  readonly price_eod?: {
    readonly source_symbol: string
    readonly as_of: string
    readonly close: number
    readonly chg_1d_pct: number | null
    readonly chg_5d_pct: number | null
    readonly chg_20d_pct: number | null
    readonly range_52w_pos_pct: number
    readonly sparkline_30d: readonly (readonly [string, number])[]
  } | null
  readonly drivers: readonly AssetImpactDriver[]
}

export interface AssetImpactPayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly macro_backdrop: {
    readonly regime_score: number | null
    readonly quadrant: string
    readonly real_yield_10y: number | null
    readonly broad_usd: number | null
    readonly hy_oas: number | null
    readonly vix_state: string
  }
  readonly summary: {
    readonly total: number
    readonly tailwind: number
    readonly mixed: number
    readonly headwind: number
  }
  readonly assets: readonly AssetImpactItem[]
}

export interface WatchBootstrapResponse {
  readonly preferences: WatchUserPreferencesDto
  readonly regime: Record<string, unknown> | null
  readonly regimeAsOfUtc: string | null
  readonly systemStatus: Record<string, unknown> | null
  readonly sentimentRadars: Record<string, unknown> | null
  readonly impact: AssetImpactPayload | null
  readonly impactAsOfUtc: string | null
  readonly syncStates: readonly WatchSyncRow[]
  readonly glossary: Readonly<Record<string, WatchGlossaryEntry>>
}

export interface WatchImpactResponse {
  readonly impact: AssetImpactPayload | null
  readonly asOfUtc: string | null
  readonly regime: Record<string, unknown> | null
  readonly sentimentRadars: Record<string, unknown> | null
}

export interface WatchSeriesMetaRow {
  readonly seriesId: string
  readonly name: string
  readonly block: string
  readonly tier: number
  readonly unit: string
  readonly valueFormat: string
  readonly freq: string
  readonly primarySource: string
  readonly expectedStart: string | null
  readonly metaJson: Record<string, unknown> | null
}

export interface WatchDomainRawRow {
  readonly domain: WatchDomainName
  readonly entityKey: string
  readonly recordTs: string
  readonly subKey: string
  readonly source: string
  readonly fetchedAt: string | null
  readonly payloadJson: Record<string, unknown>
}

export interface WatchSeriesBundleEntry {
  readonly latest: { readonly ts: string; readonly value: number } | null
  readonly points: readonly (readonly [string, number])[]
}

export interface WatchMacroResponse {
  readonly regime: Record<string, unknown> | null
  readonly curve: Record<string, unknown> | null
  readonly liquidity: Record<string, unknown> | null
  readonly volterm: Record<string, unknown> | null
  readonly fedwatch: Record<string, unknown> | null
  readonly deepBundles?: Record<string, unknown> | null
  readonly seriesBundles?: Readonly<Record<string, WatchSeriesBundleEntry>>
  readonly calendar: Record<string, unknown> | null
  readonly pillarLineage: Readonly<Record<string, Record<string, unknown> | null>>
  readonly seriesMeta: readonly WatchSeriesMetaRow[]
  readonly raw: {
    readonly soma: readonly WatchDomainRawRow[]
    readonly fiscal: readonly WatchDomainRawRow[]
    readonly calendar: readonly WatchDomainRawRow[]
  }
  readonly asOfUtc: string | null
}

export interface WatchPillarLineageResponse {
  readonly block: string
  readonly asOfUtc: string | null
  readonly lineage: Record<string, unknown> | null
  readonly blockSeries: readonly WatchSeriesMetaRow[]
}

export interface WatchSeriesHistoryResponse {
  readonly seriesId: string
  readonly vintage: string
  readonly availableVintages: readonly string[]
  readonly meta: WatchSeriesMetaRow | null
  readonly points: readonly {
    readonly seriesId: string
    readonly ts: string
    readonly vintageTs: string
    readonly value: number
    readonly source: string
    readonly fetchedAt: string | null
  }[]
}

export interface WatchFlowDomainResponse {
  readonly domain: WatchDomainName
  readonly entityKey: string | null
  readonly availableEntities: readonly string[]
  readonly summary: Record<string, unknown> | null
  readonly summaryAsOfUtc: string | null
  readonly rawCount: number
  readonly rawRows: readonly WatchDomainRawRow[]
}

export interface WatchNewsArticleRow {
  readonly newsId: string
  readonly publishedAt: string
  readonly source: string
  readonly title: string
  readonly url: string | null
  readonly assetsJson: readonly string[]
  readonly sentimentScore: number | null
  readonly impactLevel: string | null
  readonly summary: string | null
  readonly dimensionsJson: {
    readonly perAsset?: readonly {
      readonly asset: string
      readonly stance: string
      readonly macroChannel: string
      readonly rationale: string
      readonly evidenceQuote: string
      readonly evidenceLevel: string
    }[]
  } | null
}

export interface WatchNewsResponse {
  readonly radars: Record<string, unknown> | null
  readonly velocity: Record<string, unknown> | null
  readonly asOfUtc: string | null
  readonly articles: readonly WatchNewsArticleRow[]
}

export interface WatchAuditResponse {
  readonly systemStatus: Record<string, unknown> | null
  readonly alerts: Record<string, unknown> | null
  readonly syncStates: readonly WatchSyncRow[]
}

export const watchApi = {
  bootstrap: () => fetchJson<WatchBootstrapResponse>("/api/watch/bootstrap"),
  impact: () => fetchJson<WatchImpactResponse>("/api/watch/impact"),
  macro: () => fetchJson<WatchMacroResponse>("/api/watch/macro"),
  pillarLineage: (block: string) =>
    fetchJson<WatchPillarLineageResponse>(`/api/watch/lineage/pillar/${encodeURIComponent(block)}`),
  seriesHistory: (seriesId: string, limit = 400, vintage = "realtime") =>
    fetchJson<WatchSeriesHistoryResponse>(
      `/api/watch/series/${encodeURIComponent(seriesId)}?limit=${limit}&vintage=${encodeURIComponent(vintage)}`
    ),
  flowDomain: (domain: WatchDomainName, entity?: string, limit = 400) =>
    fetchJson<WatchFlowDomainResponse>(
      `/api/watch/flow/${encodeURIComponent(domain)}?limit=${limit}${entity ? `&entity=${encodeURIComponent(entity)}` : ""}`
    ),
  news: (asset?: string, limit = 80) =>
    fetchJson<WatchNewsResponse>(
      `/api/watch/news?limit=${limit}${asset ? `&asset=${encodeURIComponent(asset)}` : ""}`
    ),
  audit: () => fetchJson<WatchAuditResponse>("/api/watch/audit"),
  research: () => fetchJson<WatchResearchResponse>("/api/watch/research"),
  updatePreferences: (patch: {
    readonly watchlist?: readonly string[]
    readonly uiMode?: WatchUiMode
    readonly timezone?: WatchTimezone
    readonly layout?: Record<string, unknown>
  }) =>
    fetchJson<WatchUserPreferencesDto>("/api/watch/preferences", {
      method: "PUT",
      body: JSON.stringify(patch)
    })
}

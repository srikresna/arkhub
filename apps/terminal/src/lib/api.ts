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

export interface CryptoRiskContext {
  readonly study_id: string
  readonly annualization_days: number
  readonly target_vol_pct: number
  readonly realized_vol_20d_pct: number | null
  readonly vol_scale: number | null
  readonly pillar_f_z: number | null
  readonly pillar_f_threshold: number
  readonly pillar_f_veto: boolean
  readonly g3_delta_13w_b: number | null
  readonly g3_threshold_b: number
  readonly g3_veto: boolean
  readonly veto_active: boolean
  readonly veto_reasons: readonly string[]
  readonly posture: string
  readonly effective_long_scale: number | null
  readonly headwind_policy: string
  readonly headwind_max_short_scale: number
  readonly headwind_vol_scaled_short_cap: number
  readonly summary_id: string
  readonly summary_en: string
  readonly headwind_note_id: string
  readonly headwind_note_en: string
}

export interface MetalsRegimeContext {
  readonly study_id: string
  readonly bias: string
  readonly defensive_long_overlay_active: boolean
  readonly quadrant: string
  readonly deflation_active: boolean
  readonly ebp_pp: number | null
  readonly ebp_threshold_pp: number
  readonly ebp_stress_active: boolean
  readonly triggers: readonly string[]
  readonly pillars_weights_modified: boolean
  readonly held_drivers: readonly string[]
  readonly sample_maturity_gate_months: number
  readonly summary_id: string
  readonly summary_en: string
  readonly hold_note_id: string
  readonly hold_note_en: string
}

export interface ActiveDriverFactor {
  readonly id: string
  readonly label: string
  readonly shapley_r2: number
  readonly shapley_r2_pct: number
  readonly share_pct: number
  readonly ewma_beta: number
  readonly ewma_corr: number
  readonly rank: "ACTIVE_DOMINANT" | "SECONDARY" | "DORMANT"
}

export interface ActiveDriversNow {
  readonly window_days: number
  readonly half_life_days: number
  readonly total_r2: number
  readonly total_r2_pct: number
  readonly as_of: string
  readonly excluded_own_vol: readonly string[]
  readonly dxy_source: string
  readonly factors: readonly ActiveDriverFactor[]
}

export interface FastDailyBiasDriver {
  readonly id: string
  readonly label: string
  readonly value: string
  readonly impact: -1 | 0 | 1
  readonly weight: number
  readonly note_id: string
  readonly note_en: string
}

export interface FastDailyBias {
  readonly horizon: string
  readonly score: number
  readonly verdict: "BULLISH_1_5D" | "BEARISH_1_5D" | "NEUTRAL_1_5D"
  readonly active_signals: number
  readonly drivers: readonly FastDailyBiasDriver[]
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
  readonly crypto_risk_context?: CryptoRiskContext | null
  readonly metals_regime_context?: MetalsRegimeContext | null
  readonly active_drivers_now?: ActiveDriversNow | null
  readonly fast_daily_bias?: FastDailyBias | null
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

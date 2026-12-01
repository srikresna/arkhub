import type {
  WatchCandleInterval,
  WatchDomainName,
  WatchGlossaryEntry,
  WatchTimezone,
  WatchUiMode,
  WatchUserPreferencesDto
} from "@phark/shared"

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

export interface WatchBootstrapResponse {
  readonly preferences: WatchUserPreferencesDto
  readonly realtimePlaybookSymbols: readonly string[]
  readonly availableSymbols: readonly { readonly symbol: string; readonly isRealtimePlaybook: boolean }[]
  readonly regime: Record<string, unknown> | null
  readonly regimeAsOfUtc: string | null
  readonly systemStatus: Record<string, unknown> | null
  readonly sentimentRadars: Record<string, unknown> | null
  readonly syncStates: readonly WatchSyncRow[]
  readonly glossary: Readonly<Record<string, WatchGlossaryEntry>>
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

export interface WatchCandleRow {
  readonly symbol: string
  readonly interval: WatchCandleInterval
  readonly barTsUtc: string
  readonly open: number
  readonly high: number
  readonly low: number
  readonly close: number
  readonly volume: number | null
  readonly source: string
}

export interface WatchCandlesResponse {
  readonly symbol: string
  readonly interval: WatchCandleInterval
  readonly isRealtimePlaybook: boolean
  readonly cfdOffset: number
  readonly count: number
  readonly candles: readonly WatchCandleRow[]
}

export interface WatchSignalRow {
  readonly signalId: string
  readonly symbol: string
  readonly horizon: string
  readonly scenarioName: string
  readonly direction: string
  readonly status: string
  readonly entryPrice: number | null
  readonly stopLoss: number | null
  readonly tp1: number | null
  readonly tp2: number | null
  readonly mfeR: number | null
  readonly maeR: number | null
  readonly rMultiple: number | null
  readonly asOfUtc: string | null
  readonly payloadJson: Record<string, unknown>
}

export interface WatchAssetDeskResponse {
  readonly symbol: string
  readonly isRealtimePlaybook: boolean
  readonly cfdOffset: number
  readonly levels: Record<string, unknown> | null
  readonly levelsAsOfUtc: string | null
  readonly playbook: Record<string, unknown> | null
  readonly playbookAsOfUtc: string | null
  readonly signals: readonly WatchSignalRow[]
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

export interface WatchAccountability {
  readonly total: number
  readonly resolved: number
  readonly wins: number
  readonly losses: number
  readonly active: number
  readonly pending: number
  readonly expired: number
  readonly winratePct: number | null
  readonly profitFactorR: number | null
  readonly expectancyR: number | null
  readonly totalR: number
  readonly equityCurve: readonly {
    readonly ts: string
    readonly signalId: string
    readonly symbol: string
    readonly r: number
    readonly cumR: number
  }[]
}

export interface WatchSignalsResponse {
  readonly realtimeSymbols: readonly string[]
  readonly accountability: WatchAccountability
  readonly signals: readonly WatchSignalRow[]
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
      readonly magnitude: number
      readonly confidence: number
      readonly macroChannel: string
      readonly impactHorizon: string
      readonly evidenceLevel: string
      readonly evidenceQuote: string
      readonly rationale: string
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
  readonly accountability: WatchAccountability
}

export const watchApi = {
  bootstrap: () => fetchJson<WatchBootstrapResponse>("/api/watch/bootstrap"),
  macro: () => fetchJson<WatchMacroResponse>("/api/watch/macro"),
  pillarLineage: (block: string) =>
    fetchJson<WatchPillarLineageResponse>(`/api/watch/lineage/pillar/${encodeURIComponent(block)}`),
  seriesHistory: (seriesId: string, limit = 360, vintage = "realtime") =>
    fetchJson<WatchSeriesHistoryResponse>(
      `/api/watch/series/${encodeURIComponent(seriesId)}?limit=${limit}&vintage=${encodeURIComponent(vintage)}`
    ),
  candles: (symbol: string, interval: WatchCandleInterval, limit = 500, offset = 0) =>
    fetchJson<WatchCandlesResponse>(
      `/api/watch/candles?symbol=${encodeURIComponent(symbol)}&interval=${interval}&limit=${limit}&offset=${offset}`
    ),
  assetDesk: (symbol: string) =>
    fetchJson<WatchAssetDeskResponse>(`/api/watch/asset/${encodeURIComponent(symbol)}`),
  flowDomain: (domain: WatchDomainName, entity?: string, limit = 400) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (entity) qs.set("entity", entity)
    return fetchJson<WatchFlowDomainResponse>(`/api/watch/flow/${domain}?${qs.toString()}`)
  },
  signals: (symbol?: string, status?: string, limit = 200) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (symbol) qs.set("symbol", symbol)
    if (status) qs.set("status", status)
    return fetchJson<WatchSignalsResponse>(`/api/watch/signals?${qs.toString()}`)
  },
  news: (asset?: string, limit = 80) => {
    const qs = new URLSearchParams({ limit: String(limit) })
    if (asset) qs.set("asset", asset)
    return fetchJson<WatchNewsResponse>(`/api/watch/news?${qs.toString()}`)
  },
  audit: () => fetchJson<WatchAuditResponse>("/api/watch/audit"),
  updatePreferences: (patch: {
    watchlist?: readonly string[]
    cfdOffsets?: Readonly<Record<string, number>>
    uiMode?: WatchUiMode
    timezone?: WatchTimezone
    layout?: Record<string, unknown>
  }) =>
    fetchJson<WatchUserPreferencesDto>("/api/watch/preferences", {
      method: "PUT",
      body: JSON.stringify(patch)
    })
}

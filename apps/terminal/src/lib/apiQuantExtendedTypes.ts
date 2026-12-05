export interface QuantBsadfHistoryPoint {
  readonly ts: string
  readonly stat: number
  readonly cv95: number
  readonly price?: number | null
}

export interface QuantBsadfAssetEntry {
  readonly symbol: string
  readonly asOf: string | null
  readonly bsadfStat: number | null
  readonly criticalValue95: number | null
  readonly explosive: boolean
  readonly gsadfStat?: number | null
  readonly gsadfCv95?: number | null
  readonly gsadfExplosive?: boolean
  readonly peakDate: string | null
  readonly peakStat: number | null
  readonly nWeeks?: number
  readonly r0?: number
  readonly history: readonly QuantBsadfHistoryPoint[]
}

export interface QuantFxHedgeHistoryPoint {
  readonly ts: string
  readonly dxy: number | null
  readonly dxyRet20dPct: number | null
  readonly spread2yBp: number | null
  readonly spread2yChg20dBp: number | null
  readonly vix: number | null
  readonly state: string
}

export interface QuantFxHedgeRebalancing {
  readonly asOf: string | null
  readonly state: "HEDGE_REBALANCING" | "RATE_DRIVEN" | "NEUTRAL" | string
  readonly dxyClose: number | null
  readonly dxyRet20dPct: number | null
  readonly dxyRet60dPct: number | null
  readonly spread2yBp: number | null
  readonly spread2yChg20dBp: number | null
  readonly spread2yChg60dBp: number | null
  readonly vixLevel: number | null
  readonly vixChg20d: number | null
  readonly xccyEurUsdBp: number | null
  readonly usAu2yCarryBp?: number | null
  readonly usCa2yCarryBp?: number | null
  readonly btpBund10yBp?: number | null
  readonly weights?: Readonly<Record<string, number>>
  readonly history: readonly QuantFxHedgeHistoryPoint[]
  readonly summaryEn: string
  readonly summaryId: string
}

export interface QuantSovereignYieldEntry {
  readonly y10: number | null
  readonly ts10y: string | null
  readonly chg20d10yBp: number | null
  readonly y2: number | null
  readonly ts2y: string | null
  readonly chg20d2yBp: number | null
  readonly slope2s10sBp: number | null
}

export interface QuantSovereignSpreadEntry {
  readonly asOf: string | null
  readonly valueBp: number
  readonly chg20dBp: number | null
  readonly z60d: number | null
  readonly state: string
  readonly nObs: number
}

export interface QuantSovereignGbondHistoryPoint {
  readonly ts: string
  readonly btpBund10yBp: number | null
  readonly usAu2yBp: number | null
  readonly usCa2yBp: number | null
  readonly de10y: number | null
  readonly it10y: number | null
  readonly jp10y: number | null
  readonly uk10y: number | null
  readonly au10y: number | null
  readonly ca10y: number | null
  readonly ch10y: number | null
  readonly fr10y: number | null
}

export interface QuantSovereignGbond {
  readonly asOf: string | null
  readonly seriesCount: number
  readonly yields: Readonly<Record<string, QuantSovereignYieldEntry>>
  readonly spreads: {
    readonly btpBund10y: QuantSovereignSpreadEntry | null
    readonly oatBund10y: QuantSovereignSpreadEntry | null
    readonly usAu2yCarry: QuantSovereignSpreadEntry | null
    readonly usCa2yCarry: QuantSovereignSpreadEntry | null
    readonly usDe10y: QuantSovereignSpreadEntry | null
    readonly usJp10y: QuantSovereignSpreadEntry | null
    readonly usUk10y: QuantSovereignSpreadEntry | null
    readonly usCh10y: QuantSovereignSpreadEntry | null
  }
  readonly history: readonly QuantSovereignGbondHistoryPoint[]
  readonly summaryEn: string
  readonly summaryId: string
}

export interface QuantInstitutionalStressRegime {
  readonly id?: string
  readonly key?: string
  readonly labelEn?: string
  readonly labelId?: string
  readonly state: string
  readonly score?: number | null
  readonly zScore?: number | null
  readonly value?: number | null
  readonly unit?: string | null
  readonly seriesId?: string | null
  readonly severity?: string | null
  readonly summaryEn?: string | null
  readonly summaryId?: string | null
  readonly metrics?: Readonly<Record<string, number | string | boolean | null | undefined>> | null
  readonly asOf?: string | null
}

export interface QuantInstitutionalStressBundle {
  readonly asOf?: string | null
  readonly overallState?: string | null
  readonly compositeState?: string | null
  readonly compositeScore?: number | null
  readonly repoPlumbingStress?: QuantInstitutionalStressRegime | null
  readonly volSurfaceRegime?: QuantInstitutionalStressRegime | null
  readonly basisTradeFragility?: QuantInstitutionalStressRegime | null
  readonly cryptoLeverageStress?: QuantInstitutionalStressRegime | null
  readonly physicalScarcity?: QuantInstitutionalStressRegime | null
}

export interface QuantDiagnostics2025Bundle {
  readonly asOf: string | null
  readonly bsadf: Readonly<Record<string, QuantBsadfAssetEntry>>
  readonly goldEquityParadox: Record<string, unknown> | null
  readonly fxHedgeRebalancing: QuantFxHedgeRebalancing | null
  readonly sovereignGbond?: QuantSovereignGbond | null
  readonly institutionalStress?: QuantInstitutionalStressBundle | null
}

export interface QuantF13EtfCrowdingEntry {
  readonly asOf: string
  readonly symbol: string
  readonly putCallRatio: number
  readonly putCallRatioChange: number | null
  readonly putCallZ: number | null
  readonly investorsHolding: number | null
  readonly investorsChange: number | null
  readonly shares13f: number | null
  readonly totalInvestedUsd: number | null
  readonly nQuarters: number
  readonly state: "BEARISH_HEDGED" | "BULLISH_CROWDED" | "BALANCED" | string
  readonly score: number
}

export interface QuantInsiderOpenBuySellSignal {
  readonly asOf: string
  readonly source: string
  readonly ratio: number
  readonly sampleSize?: number | null
  readonly buyCount?: number | null
  readonly sellCount?: number | null
  readonly buyUsd?: number | null
  readonly sellUsd?: number | null
  readonly windowDays?: number | null
  readonly state: "ACCUMULATION" | "DISTRIBUTION" | "NEUTRAL" | string
  readonly score: number
}

export interface QuantBreadthDivergenceSignal {
  readonly asOf: string
  readonly sp500PctAdvancing: number
  readonly ndx100PctAdvancing: number
  readonly pctAdvancingSpreadPp: number
  readonly sp500PctAboveMa50: number | null
  readonly ndx100PctAboveMa50: number | null
  readonly pctAboveMa50SpreadPp: number | null
  readonly state: "BROAD_ROTATION" | "MEGACAP_NARROW" | "BALANCED" | string
  readonly score: number
}

export interface QuantDivergenceMarketOverlays {
  readonly f13EtfCrowding?: Readonly<Record<string, QuantF13EtfCrowdingEntry>> | null
  readonly insiderOpenBuySell?: QuantInsiderOpenBuySellSignal | null
  readonly breadthDivergence?: QuantBreadthDivergenceSignal | null
}

export interface QuantIntradayExtendedAsset {
  readonly symbol: string
  readonly pre_price: number | null
  readonly car_5m_pct: number | null
  readonly car_15m_pct: number | null
  readonly car_30m_pct: number | null
  readonly car_60m_pct: number | null
  readonly max_up_pct: number | null
  readonly max_down_pct: number | null
  readonly bars_count: number
  readonly status: string
}

export interface QuantIntradayExtendedEvent {
  readonly event_type: string
  readonly release_date: string
  readonly actual: number | null
  readonly consensus: number | null
  readonly surprise: number | null
  readonly assets: readonly QuantIntradayExtendedAsset[]
}

export interface QuantIntradayExtendedBundle {
  readonly as_of_utc: string | null
  readonly status: string
  readonly events: readonly QuantIntradayExtendedEvent[]
}

export interface MacroEtfTotalReturnRatioPoint {
  readonly ts: string
  readonly ratio: number | null
  readonly z252: number | null
}

export interface MacroEtfTotalReturnRatioEntry {
  readonly id: string
  readonly label_en: string
  readonly label_id: string
  readonly numerator: string
  readonly denominator: string
  readonly category: string
  readonly as_of: string | null
  readonly latest: number | null
  readonly change_5d_pct: number | null
  readonly change_20d_pct: number | null
  readonly z_60d: number | null
  readonly z_252d: number | null
  readonly pct_252d: number | null
  readonly n_obs: number
  readonly state: "RISK_ON" | "RISK_OFF" | "NEUTRAL" | string
  readonly history: readonly MacroEtfTotalReturnRatioPoint[]
}

export interface MacroEtfTotalReturnRatiosBundle {
  readonly as_of: string | null
  readonly ratios: readonly MacroEtfTotalReturnRatioEntry[]
}

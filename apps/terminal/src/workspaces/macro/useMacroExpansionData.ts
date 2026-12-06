import { useQuery } from "@tanstack/react-query"
import { watchI101Api } from "@/lib/apiI101"

export interface G7CbMeetingStep {
  readonly meetingDate: string
  readonly effectiveDate?: string | null
  readonly impliedRate?: number | null
  readonly stepBp?: number | null
  readonly cumulativeBp?: number | null
  readonly probEase?: number | null
  readonly probHold?: number | null
  readonly probHike?: number | null
}

export interface G7CbBankRow {
  readonly bank: string
  readonly currency: string
  readonly asOf?: string | null
  readonly currentRate?: number | null
  readonly method?: string | null
  readonly nextMeetingDate?: string | null
  readonly nextMeetingImpliedBp?: number | null
  readonly pricedBp12m?: number | null
  readonly terminalRate?: number | null
  readonly terminalDate?: string | null
  readonly policyDivergenceVsFedBp?: number | null
  readonly methodologyCaveat?: string | null
  readonly meetings?: readonly G7CbMeetingStep[]
  readonly marketMinusDotPlotBp?: number | null
  readonly dotPlotTargetYear?: string | null
  readonly dotPlotByYear?: Readonly<Record<string, number>> | null
  readonly gcRepoBasisBp?: number | null
  readonly gcRepoSpecialnessFlag?: boolean | null
  readonly corraTargetBasisBp?: number | null
  readonly diagnostics?: {
    readonly status?: string
    readonly knotCount?: number
    readonly rank?: number
    readonly rmsBp?: number | null
    readonly basisDays?: number
    readonly anchorBasisBp?: number | null
  } | null
}

export interface G7CbMatrixPayload {
  readonly asOf?: string | null
  readonly bankCount?: number
  readonly populatedCount?: number
  readonly banks?: readonly G7CbBankRow[]
  readonly byBank?: Readonly<Record<string, G7CbBankRow>>
}

export interface ChinaCreditImpulsePayload {
  readonly asOf?: string | null
  readonly unit?: string
  readonly method?: string
  readonly latest?: {
    readonly ts: string
    readonly value: number
    readonly exactImpulsePctGdp?: number | null
    readonly ratioProxyPp?: number | null
    readonly creditFlow4qPctGdp?: number | null
    readonly creditToGdpPct?: number | null
    readonly creditStockXdc?: number | null
    readonly impliedGdp4qXdc?: number | null
    readonly method?: string | null
  } | null
  readonly history?: readonly {
    readonly ts: string
    readonly value: number
    readonly exactImpulsePctGdp?: number | null
    readonly ratioProxyPp?: number | null
    readonly creditFlow4qPctGdp?: number | null
    readonly method?: string | null
  }[]
}

export interface OecdCliDiffusionPayload {
  readonly asOf?: string | null
  readonly unit?: string
  readonly latestDiffusionPct?: number | null
  readonly risingCount?: number
  readonly totalCount?: number
  readonly above100Pct?: number | null
  readonly economies?: Readonly<
    Record<
      string,
      {
        readonly value: number
        readonly chg3m: number
        readonly rising3m: boolean
        readonly above100: boolean
      }
    >
  >
  readonly history?: readonly {
    readonly ts: string
    readonly diffusionPct: number
    readonly risingCount: number
    readonly totalCount: number
    readonly above100Pct?: number | null
  }[]
}

export interface CfetsCnyFixPayload {
  readonly asOf?: string | null
  readonly latestFix?: number | null
  readonly latestUsdcnySpot?: number | null
  readonly latestUsdcnhSpot?: number | null
  readonly fixSpotDivPips?: number | null
  readonly cnhCnyBasisPips?: number | null
  readonly unit?: string
  readonly tierNote?: string | null
  readonly history?: readonly {
    readonly ts: string
    readonly fix?: number | null
    readonly usdcnySpot?: number | null
    readonly usdcnhSpot?: number | null
    readonly fixSpotDivPips?: number | null
    readonly cnhCnyBasisPips?: number | null
  }[]
}

export interface RegionalFedMfg5Payload {
  readonly asOf?: string | null
  readonly latestComposite?: number | null
  readonly districtCount?: number
  readonly districts?: Readonly<
    Record<string, { readonly seriesId: string; readonly ts: string; readonly value: number }>
  >
  readonly subcomponents?: Readonly<Record<string, { readonly ts: string; readonly value: number }>>
  readonly history?: readonly {
    readonly ts: string
    readonly value: number
    readonly district_count?: number
  }[]
}

export interface FredMacroAdditionsPayload {
  readonly asOf?: string | null
  readonly series?: readonly {
    readonly seriesId: string
    readonly label: string
    readonly ts: string
    readonly value: number
    readonly unit: string
  }[]
  readonly cccMinusBbOas?: {
    readonly seriesId?: string
    readonly asOf?: string | null
    readonly valuePct?: number | null
    readonly z252d?: number | null
    readonly zWindowDays?: number | null
    readonly licenseNote?: string | null
    readonly history?: readonly { readonly ts: string; readonly value: number }[]
  } | null
}

export interface ZillowZoriPayload {
  readonly asOf?: string | null
  readonly latestUsd?: number | null
  readonly yoyPct?: number | null
  readonly ann3mPct?: number | null
  readonly unit?: string
  readonly shelterLeadNote?: string | null
  readonly history?: readonly {
    readonly ts: string
    readonly zoriUsd?: number | null
    readonly yoyPct?: number | null
    readonly ann3mPct?: number | null
  }[]
}

export interface EcbWageTrackerPayload {
  readonly asOf?: string | null
  readonly unit?: string
  readonly pitSplitEnforced?: boolean
  readonly realizedLatest?: {
    readonly ts: string
    readonly inws?: number | null
    readonly inwx?: number | null
    readonly inwr?: number | null
  } | null
  readonly realizedHistory?: readonly {
    readonly ts: string
    readonly inws?: number | null
    readonly inwx?: number | null
    readonly inwr?: number | null
  }[]
  readonly forwardGuidance?: readonly {
    readonly ts: string
    readonly inws?: number | null
    readonly inwx?: number | null
    readonly inwr?: number | null
    readonly coveragePct?: number | null
  }[]
}

export interface IciWeeklyFlowsPayload {
  readonly asOf?: string | null
  readonly unit?: string
  readonly categories?: Readonly<
    Record<
      string,
      {
        readonly seriesId: string
        readonly label: string
        readonly ts: string
        readonly latestM: number
        readonly sum4wM?: number | null
      }
    >
  >
  readonly history?: readonly {
    readonly ts: string
    readonly total?: number | null
    readonly eqDom?: number | null
    readonly eqWorld?: number | null
    readonly bondTaxable?: number | null
    readonly bondMuni?: number | null
    readonly hybrid?: number | null
    readonly commodity?: number | null
  }[]
}

export interface I101FreeCbGlobalPayload {
  readonly asOf?: string | null
  readonly g7CbMatrix?: G7CbMatrixPayload | null
  readonly chinaCreditImpulse?: ChinaCreditImpulsePayload | null
  readonly oecdCliDiffusion?: OecdCliDiffusionPayload | null
  readonly cfetsCnyFix?: CfetsCnyFixPayload | null
  readonly regionalFedMfg5?: RegionalFedMfg5Payload | null
  readonly fredMacroAdditions?: FredMacroAdditionsPayload | null
  readonly zillowZori?: ZillowZoriPayload | null
  readonly ecbWageTracker?: EcbWageTrackerPayload | null
  readonly iciWeeklyFlows?: IciWeeklyFlowsPayload | null
}

export interface ForwardErpPayload {
  readonly asOf?: string | null
  readonly universe?: string | null
  readonly sampleSize?: number
  readonly forwardNtmPe?: number | null
  readonly forwardNtmEyPct?: number | null
  readonly ttmEyPct?: number | null
  readonly erpVs10yPct?: number | null
  readonly erpVsDfii10Pct?: number | null
  readonly ttmErpVs10yPct?: number | null
  readonly epsDispersion?: number | null
  readonly dgs10Pct?: number | null
  readonly dfii10Pct?: number | null
  readonly earningsYieldBasis?: string | null
  readonly state?: string | null
}

export interface SellsideConsensusPayload {
  readonly asOf?: string | null
  readonly sampleSize?: number
  readonly upgradeDiffusionPct?: number | null
  readonly upgradeState?: string | null
  readonly buySharePct?: number | null
  readonly holdSharePct?: number | null
  readonly sellSharePct?: number | null
  readonly impliedUpsidePct?: number | null
  readonly medianUpsidePct?: number | null
  readonly pctPositiveUpside?: number | null
  readonly upsideState?: string | null
  readonly topUpside?: readonly {
    readonly symbol: string
    readonly spot?: number | null
    readonly target?: number | null
    readonly upside_pct?: number | null
    readonly weight_pct?: number | null
  }[]
  readonly bottomUpside?: readonly {
    readonly symbol: string
    readonly spot?: number | null
    readonly target?: number | null
    readonly upside_pct?: number | null
    readonly weight_pct?: number | null
  }[]
}

export interface SectorEpsRevisionsPayload {
  readonly asOf?: string | null
  readonly sampleSize?: number
  readonly marketBreadth30d?: number | null
  readonly marketMomentum30dPct?: number | null
  readonly marketMomentum90dPct?: number | null
  readonly sectorsUpgrading?: number
  readonly sectorsDowngrading?: number
  readonly state?: string | null
  readonly sectors?: readonly {
    readonly etf: string
    readonly sector: string
    readonly sampleSize: number
    readonly up30?: number | null
    readonly down30?: number | null
    readonly breadth30d?: number | null
    readonly netBreadthPct?: number | null
    readonly momentum30dPct?: number | null
    readonly momentum90dPct?: number | null
    readonly state?: string | null
  }[]
}

export interface MultiCountryEsiPayload {
  readonly asOf?: string | null
  readonly countries?: Readonly<
    Record<
      string,
      {
        readonly value: number
        readonly state?: string | null
        readonly asOf?: string | null
        readonly confidence?: string | null
        readonly nReleases?: number | null
        readonly history?: readonly { readonly ts: string; readonly value: number }[]
      }
    >
  >
  readonly spreads?: Readonly<
    Record<
      string,
      {
        readonly value: number
        readonly state?: string | null
        readonly asOf?: string | null
      }
    >
  >
}

export interface ChinaPmiTsfIndicator {
  readonly seriesId: string
  readonly country: string
  readonly label: string
  readonly releaseDate?: string | null
  readonly actual?: number | null
  readonly consensus?: number | null
  readonly previous?: number | null
  readonly surprise?: number | null
  readonly surpriseZ?: number | null
  readonly state?: string | null
  readonly history?: readonly { readonly ts: string; readonly value: number }[]
}

export interface ChinaPmiTsfPayload {
  readonly asOf?: string | null
  readonly indicators?: readonly ChinaPmiTsfIndicator[]
  readonly tokyoCoreCpi?: ChinaPmiTsfIndicator | null
}

export interface SovereignCdsPayload {
  readonly asOf?: string | null
  readonly sovereigns?: readonly {
    readonly country: string
    readonly iso3: string
    readonly cdsSpreadBps?: number | null
    readonly cdsSpreadNetChBps?: number | null
    readonly riskPremiumPct?: number | null
    readonly equityRiskPremiumPct?: number | null
    readonly rating?: string | null
    readonly asOf?: string | null
  }[]
  readonly spreads?: {
    readonly itMinusDeCdsBps?: number | null
    readonly frMinusDeCdsBps?: number | null
    readonly cnMinusUsCdsBps?: number | null
  } | null
}

export interface GbondExtendedPayload {
  readonly asOf?: string | null
  readonly yields?: Readonly<
    Record<
      string,
      {
        readonly value: number
        readonly asOf?: string | null
        readonly delta5dBp?: number | null
      }
    >
  >
  readonly slopes?: Readonly<Record<string, number | null>>
  readonly fxCrosses?: Readonly<
    Record<
      string,
      {
        readonly close: number
        readonly asOf?: string | null
        readonly source?: string | null
        readonly change1dPct?: number | null
        readonly change5dPct?: number | null
      }
    >
  >
  readonly cnhCnyBasisPips?: number | null
}

export interface GlobalEmEtfFlowsPayload {
  readonly asOf?: string | null
  readonly byCategory?: Readonly<
    Record<
      string,
      {
        readonly count: number
        readonly flow1dMusd?: number | null
        readonly flow5dMusd?: number | null
        readonly totalAumB?: number | null
      }
    >
  >
  readonly etfs?: readonly {
    readonly symbol: string
    readonly name: string
    readonly category: string
    readonly region: string
    readonly aumB?: number | null
    readonly nav?: number | null
    readonly flow1dMusd?: number | null
    readonly flow5dMusd?: number | null
    readonly asOf?: string | null
  }[]
}

export interface IntradayJumpEventAsset {
  readonly symbol: string
  readonly pre_price?: number | null
  readonly car_5m_pct?: number | null
  readonly car_15m_pct?: number | null
  readonly car_30m_pct?: number | null
  readonly car_60m_pct?: number | null
  readonly car_120m_pct?: number | null
  readonly pre_drift_pct?: number | null
  readonly jump_15m_pct?: number | null
  readonly post_move_pct?: number | null
  readonly jump_share_pct?: number | null
  readonly fade_ratio?: number | null
  readonly post_behavior?: string | null
  readonly status?: string | null
}

export interface IntradayJumpStatsPayload {
  readonly asOf?: string | null
  readonly status?: string | null
  readonly summary?: {
    readonly n_decomposed?: number | null
    readonly median_abs_jump_15m_pct?: number | null
    readonly median_jump_share_pct?: number | null
    readonly follow_through_pct?: number | null
    readonly fade_pct?: number | null
  } | null
  readonly events?: readonly {
    readonly event_type: string
    readonly release_date: string
    readonly release_time_et?: string | null
    readonly actual?: number | null
    readonly consensus?: number | null
    readonly surprise?: number | null
    readonly assets?: readonly IntradayJumpEventAsset[]
  }[]
}

export interface I101PaidMacroPayload {
  readonly asOf?: string | null
  readonly forwardErp?: ForwardErpPayload | null
  readonly sellsideConsensus?: SellsideConsensusPayload | null
  readonly sectorEpsRevisions?: SectorEpsRevisionsPayload | null
  readonly multiCountryEsi?: MultiCountryEsiPayload | null
  readonly chinaPmiTsf?: ChinaPmiTsfPayload | null
  readonly sovereignCds?: SovereignCdsPayload | null
  readonly gbondExtended?: GbondExtendedPayload | null
  readonly globalEmEtfFlows?: GlobalEmEtfFlowsPayload | null
  readonly intradayJumpStats?: IntradayJumpStatsPayload | null
}

function asRec(v: unknown): Record<string, unknown> | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null
}

export function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v)
}

export function fmtSigned(v: number | null | undefined, digits = 1, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v > 0 ? "+" : ""}${v.toFixed(digits)}${suffix}`
}

export function fmtFixed(v: number | null | undefined, digits = 2, suffix = ""): string {
  if (!isNum(v)) return "—"
  return `${v.toFixed(digits)}${suffix}`
}

export function humanizeCode(raw: string | null | undefined): string {
  if (!raw) return "—"
  return raw
    .trim()
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(" ")
}

export function useMacroExpansionData(
  deepBundles: Record<string, unknown> | null | undefined
): {
  readonly paid: I101PaidMacroPayload | null
  readonly free: I101FreeCbGlobalPayload | null
  readonly asOfUtc: string | null
  readonly isLoading: boolean
} {
  const paidFromDeep = (asRec(deepBundles?.i101_paid_macro) ??
    asRec(deepBundles?.i101PaidMacro)) as I101PaidMacroPayload | null
  const freeFromDeep = (asRec(deepBundles?.i101_free_cb_global) ??
    asRec(deepBundles?.i101FreeCbGlobal)) as I101FreeCbGlobalPayload | null

  const needsFetch = !paidFromDeep || !freeFromDeep

  const query = useQuery({
    queryKey: ["watch", "i101", "macro-expansion"],
    queryFn: ({ signal }) => watchI101Api.macroExpansion(signal),
    enabled: needsFetch,
    staleTime: 60_000,
    retry: 1
  })

  const paid = (paidFromDeep ??
    (asRec(query.data?.i101PaidMacro) as I101PaidMacroPayload | null)) ?? null
  const free = (freeFromDeep ??
    (asRec(query.data?.i101FreeCbGlobal) as I101FreeCbGlobalPayload | null)) ?? null

  return {
    paid,
    free,
    asOfUtc: query.data?.asOfUtc ?? paid?.asOf ?? free?.asOf ?? null,
    isLoading: needsFetch && query.isLoading && !paid && !free
  }
}

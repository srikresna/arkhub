export const QUANT_EVENT_STUDY_V2_TYPES = [
  "CPI",
  "NFP",
  "FOMC",
  "PCE",
  "GDP",
  "ISM_MFG",
  "RETAIL_SALES",
  "EIA_WEEKLY",
  "UST_AUCTION_DEMAND"
] as const

export type QuantEventStudyV2Type = (typeof QUANT_EVENT_STUDY_V2_TYPES)[number]

export interface QuantEventBucketLabelSet {
  readonly lowEn: string
  readonly midEn: string
  readonly highEn: string
  readonly lowId: string
  readonly midId: string
  readonly highId: string
}

export const QUANT_EVENT_STUDY_V2_BUCKET_LABELS: Readonly<
  Record<"EIA_WEEKLY" | "UST_AUCTION_DEMAND", QuantEventBucketLabelSet>
> = {
  EIA_WEEKLY: {
    lowEn: "Heavy Draw",
    midEn: "In-Line",
    highEn: "Heavy Build",
    lowId: "Penarikan Berat",
    midId: "Sesuai Ekspektasi",
    highId: "Penambahan Berat"
  },
  UST_AUCTION_DEMAND: {
    lowEn: "Tail Shock",
    midEn: "Normal",
    highEn: "Strong Indirect",
    lowId: "Tail Shock",
    midId: "Normal",
    highId: "Indirect Kuat"
  }
}

export interface QuantGliV2SubPillars {
  readonly cbBalanceSheet: number | null
  readonly repoPlumbing: number | null
  readonly privateCredit: number | null
  readonly components?: Readonly<Record<string, number | null>>
}

export interface QuantGliV2Bundle {
  readonly asOf: string | null
  readonly version?: 1 | 2
  readonly index: number | null
  readonly v1Index?: number | null
  readonly deltaVsV1?: number | null
  readonly momentum13w: number | null
  readonly phase: "REBOUND" | "CALM" | "SPECULATION" | "TURBULENCE"
  readonly subPillars: QuantGliV2SubPillars
  readonly weights: {
    readonly cbBalanceSheet: number
    readonly repoPlumbing: number
    readonly privateCredit: number
  }
  readonly history: readonly {
    readonly ts: string
    readonly index: number
    readonly v1Index?: number | null
    readonly momentum13w: number
    readonly phase: string
    readonly cb: number | null
    readonly plumbing: number | null
    readonly credit: number | null
  }[]
}

export interface QuantDivergenceV2Extensions {
  readonly extendedSymbols?: readonly string[]
  readonly deribitSkewVrp?: Readonly<Record<string, number | null>> | null
  readonly coinmetricsOnchain?: Readonly<Record<string, number | null>> | null
  readonly cmeRnskOverlay?: Readonly<Record<string, number | null>> | null
}

export interface QuantInstStressRegimeEntry {
  readonly key?: string
  readonly state: string
  readonly severity?: "NORMAL" | "WATCH" | "ELEVATED" | "CRITICAL" | string
  readonly score?: number | null
  readonly zScore?: number | null
  readonly value?: number | null
  readonly unit?: string | null
  readonly seriesId?: string | null
  readonly asOf?: string | null
  readonly summaryEn?: string
  readonly summaryId?: string
  readonly metrics?: Readonly<Record<string, number | string | boolean | null>>
}

export interface QuantInstitutionalStressDiagnostics {
  readonly asOf?: string | null
  readonly compositeState?: string
  readonly compositeScore?: number | null
  readonly repoPlumbingStress?: QuantInstStressRegimeEntry | null
  readonly volSurfaceRegime?: QuantInstStressRegimeEntry | null
  readonly basisTradeFragility?: QuantInstStressRegimeEntry | null
  readonly cryptoLeverageStress?: QuantInstStressRegimeEntry | null
  readonly physicalScarcity?: QuantInstStressRegimeEntry | null
}

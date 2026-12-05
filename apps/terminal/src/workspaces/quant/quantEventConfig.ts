import type { QuantEventPolarity } from "@/lib/api"

export type EventTypeKey =
  | "CPI"
  | "NFP"
  | "CORE_PCE"
  | "FOMC"
  | "ISM_MFG"
  | "ISM_SVC"
  | "RETAIL_SALES"
  | "JOBLESS_CLAIMS"
  | "GDP"
  | "UST_AUCTION"
  | "EIA_WEEKLY"
  | "UST_AUCTION_DEMAND"

export type SurpriseBucketKey = "ALL" | "BELOW_1SIGMA" | "IN_LINE" | "ABOVE_1SIGMA"

export type SliceConditionKey =
  | "ALL"
  | "Q:GOLDILOCKS"
  | "Q:REFLATION"
  | "Q:STAGFLATION"
  | "Q:DEFLATION"
  | "JK:PURE_MONETARY"
  | "JK:CB_INFO"

export type EventHorizonKey = "D0" | "D+1" | "D+5"

export const EVENT_TYPE_OPTIONS: readonly {
  readonly id: EventTypeKey
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "CPI", labelId: "CPI (Inflasi)", labelEn: "CPI Inflation" },
  { id: "NFP", labelId: "NFP (Tenaga Kerja)", labelEn: "NFP Payrolls" },
  { id: "CORE_PCE", labelId: "Core PCE", labelEn: "Core PCE" },
  { id: "FOMC", labelId: "Keputusan FOMC", labelEn: "FOMC Decision" },
  { id: "ISM_MFG", labelId: "ISM Manufaktur", labelEn: "ISM Manufacturing" },
  { id: "ISM_SVC", labelId: "ISM Jasa", labelEn: "ISM Services" },
  { id: "RETAIL_SALES", labelId: "Penjualan Ritel AS", labelEn: "US Retail Sales" },
  { id: "JOBLESS_CLAIMS", labelId: "Klaim Pengangguran", labelEn: "Jobless Claims" },
  { id: "GDP", labelId: "PDB AS (GDP)", labelEn: "US GDP" },
  { id: "UST_AUCTION", labelId: "Lelang Obligasi AS", labelEn: "UST Auction" },
  { id: "EIA_WEEKLY", labelId: "EIA Mingguan", labelEn: "EIA Weekly" },
  { id: "UST_AUCTION_DEMAND", labelId: "Permintaan Lelang UST", labelEn: "UST Auction Demand" }
]

export interface BucketOptionItem {
  readonly id: SurpriseBucketKey
  readonly labelId: string
  readonly labelEn: string
}

const DEFAULT_BUCKET_OPTIONS: readonly BucketOptionItem[] = [
  { id: "ALL", labelId: "Semua Kejutan", labelEn: "All Prints" },
  { id: "BELOW_1SIGMA", labelId: "Di Bawah −1σ (Miss)", labelEn: "Below −1σ (Miss)" },
  { id: "IN_LINE", labelId: "Sesuai Konsensus", labelEn: "In-Line" },
  { id: "ABOVE_1SIGMA", labelId: "Di Atas +1σ (Beat)", labelEn: "Above +1σ (Beat)" }
]

const AUCTION_BUCKET_OPTIONS: readonly BucketOptionItem[] = [
  { id: "ALL", labelId: "Semua Lelang", labelEn: "All Auctions" },
  { id: "BELOW_1SIGMA", labelId: "Permintaan Lemah (Hawkish)", labelEn: "Weak Demand (Hawkish)" },
  { id: "IN_LINE", labelId: "Permintaan Normal", labelEn: "In-Line Demand" },
  { id: "ABOVE_1SIGMA", labelId: "Permintaan Kuat (Dovish)", labelEn: "Strong Demand (Dovish)" }
]

const EIA_BUCKET_OPTIONS: readonly BucketOptionItem[] = [
  { id: "ALL", labelId: "Semua Rilis EIA", labelEn: "All EIA Releases" },
  { id: "BELOW_1SIGMA", labelId: "Heavy Draw (−1σ · Bullish)", labelEn: "Heavy Draw (−1σ · Bullish)" },
  { id: "IN_LINE", labelId: "In-Line (Sesuai Musiman 5Y)", labelEn: "In-Line (vs 5Y Seasonal)" },
  { id: "ABOVE_1SIGMA", labelId: "Heavy Build (+1σ · Bearish)", labelEn: "Heavy Build (+1σ · Bearish)" }
]

const AUCTION_DEMAND_BUCKET_OPTIONS: readonly BucketOptionItem[] = [
  { id: "ALL", labelId: "Semua Lelang 10Y/30Y", labelEn: "All 10Y/30Y Auctions" },
  { id: "BELOW_1SIGMA", labelId: "Tail Shock (Dealer Tinggi)", labelEn: "Tail Shock (High Dealer)" },
  { id: "IN_LINE", labelId: "Normal", labelEn: "Normal" },
  { id: "ABOVE_1SIGMA", labelId: "Strong Indirect (Asing Kuat)", labelEn: "Strong Indirect" }
]

export function getEventBucketOptions(
  eventType: EventTypeKey,
  polarity?: QuantEventPolarity
): readonly BucketOptionItem[] {
  if (eventType === "EIA_WEEKLY" || polarity === "BEARISH_ON_BUILD") {
    return EIA_BUCKET_OPTIONS
  }
  if (eventType === "UST_AUCTION_DEMAND") {
    return AUCTION_DEMAND_BUCKET_OPTIONS
  }
  if (eventType === "UST_AUCTION" || polarity === "DOVISH_ON_BEAT") {
    return AUCTION_BUCKET_OPTIONS
  }
  return DEFAULT_BUCKET_OPTIONS
}

export const CONDITION_OPTIONS: readonly {
  readonly id: SliceConditionKey
  readonly labelId: string
  readonly labelEn: string
}[] = [
  { id: "ALL", labelId: "Semua Rezim / Shock", labelEn: "All Regimes / Shocks" },
  { id: "Q:GOLDILOCKS", labelId: "Kuadran: Goldilocks", labelEn: "Quadrant: Goldilocks" },
  { id: "Q:REFLATION", labelId: "Kuadran: Reflation", labelEn: "Quadrant: Reflation" },
  { id: "Q:STAGFLATION", labelId: "Kuadran: Stagflation", labelEn: "Quadrant: Stagflation" },
  { id: "Q:DEFLATION", labelId: "Kuadran: Deflation", labelEn: "Quadrant: Deflation" },
  { id: "JK:PURE_MONETARY", labelId: "JK Shock: Moneter Murni", labelEn: "JK Shock: Pure Monetary" },
  { id: "JK:CB_INFO", labelId: "JK Shock: Info Bank Sentral", labelEn: "JK Shock: Central Bank Info" }
]

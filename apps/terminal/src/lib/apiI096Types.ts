type Num = number | null
type Str = string | null

export type I096CotAssetGroupKey =
  | "rates"
  | "equities_vol"
  | "fx"
  | "metals"
  | "energy"
  | "crypto"

export interface I096CotContractRow {
  readonly code: string
  readonly name: string
  readonly instrument: string
  readonly report_type: string
  readonly ts: Str
  readonly release_ts: Str
  readonly net: Num
  readonly pct_oi: Num
  readonly z_3y: Num
  readonly crowded: boolean | Str
  readonly conc_top4: Num
}

export interface I096CotMatrixGroups {
  readonly rates?: readonly I096CotContractRow[]
  readonly equities_vol?: readonly I096CotContractRow[]
  readonly fx?: readonly I096CotContractRow[]
  readonly metals?: readonly I096CotContractRow[]
  readonly energy?: readonly I096CotContractRow[]
  readonly crypto?: readonly I096CotContractRow[]
}

export interface I096CotMatrix30Bundle {
  readonly as_of?: Str
  readonly total_contracts?: number
  readonly crowded_count?: number
  readonly basis_trade_squeeze?: boolean
  readonly groups?: I096CotMatrixGroups
}

export interface I096DvolHistoryPoint {
  readonly ts: string
  readonly btc_dvol: Num
  readonly eth_dvol: Num
}

export interface I096MvrvHistoryPoint {
  readonly ts: string
  readonly btc_mvrv: Num
  readonly btc_z365: Num
  readonly eth_mvrv: Num
  readonly eth_z365: Num
}

export interface I096StablecoinHistoryPoint {
  readonly ts: string
  readonly usdt_b: Num
  readonly usdc_b: Num
  readonly usde_b: Num
  readonly dai_b: Num
  readonly total_b: Num
}

export interface I096CryptoChartsBundle {
  readonly as_of?: Str
  readonly dvol_history?: readonly I096DvolHistoryPoint[]
  readonly mvrv_history?: readonly I096MvrvHistoryPoint[]
  readonly stablecoin_history?: readonly I096StablecoinHistoryPoint[]
}

export interface I096SovereignCurvePoint {
  readonly tenor: string
  readonly us: Num
  readonly de: Num
  readonly uk: Num
  readonly jp: Num
}

export interface I096MofWeeklyPoint {
  readonly ts: string
  readonly outward_bonds_b_jpy: Num
  readonly outward_equities_b_jpy: Num
  readonly inward_bonds_b_jpy: Num
  readonly inward_equities_b_jpy: Num
}

export interface I096TicNetPoint {
  readonly ts: string
  readonly net_official_b: Num
  readonly net_private_b: Num
  readonly net_total_b: Num
}

export interface I096GlobalCurvesFlowsBundle {
  readonly as_of?: Str
  readonly sovereign_curves?: readonly I096SovereignCurvePoint[]
  readonly mof_weekly_history?: readonly I096MofWeeklyPoint[]
  readonly tic_net_history?: readonly I096TicNetPoint[]
}

export interface I096OfrRepoHistoryPoint {
  readonly ts: string
  readonly dvp_rate: Num
  readonly gcf_rate: Num
  readonly tri_rate: Num
  readonly sofr_rate: Num
  readonly dvp_minus_sofr_bp?: Num
}

export interface I096EiaSeasonalSummaryItem {
  readonly ts?: Str
  readonly seasonal_5y_z?: Num
  readonly seasonal_5y_pctile?: Num
}

export interface I096AuctionHistoryPoint {
  readonly ts: string
  readonly tenor: string
  readonly indirect_pct: Num
  readonly direct_pct: Num
  readonly dealer_pct: Num
}

export interface I096EiaWeeklyPoint {
  readonly ts: string
  readonly value: Num
  readonly wow_change: Num
  readonly seasonal_p25?: Num
  readonly seasonal_median?: Num
  readonly seasonal_p75?: Num
  readonly seasonal_min?: Num
  readonly seasonal_max?: Num
  readonly pctile_5y?: Num
  readonly z_seasonal_5y?: Num
}

export interface I096PlumbingEnergyChartsBundle {
  readonly as_of?: Str
  readonly ofr_repo_history?: readonly I096OfrRepoHistoryPoint[]
  readonly auction_allotments_history?: readonly I096AuctionHistoryPoint[]
  readonly eia_weekly_history?: Readonly<Record<string, readonly I096EiaWeeklyPoint[]>>
  readonly eia_seasonal_summary?: Readonly<Record<string, I096EiaSeasonalSummaryItem>>
}

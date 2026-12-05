type Num = number | null
type Str = string | null

export interface I095CboeVolItem {
  readonly series_id: string; readonly symbol: string; readonly value: Num; readonly delta_5d: Num; readonly ts: Str
}
export interface I095OfrRepoItem {
  readonly series_id: string; readonly label: string; readonly rate_or_val: Num; readonly unit: Str; readonly ts: Str
}
export interface I095OfrMmfItem {
  readonly series_id: string; readonly label: string; readonly value_usd_b: Num; readonly ts: Str
}
export interface I095AuctionAllotmentItem {
  readonly tenor: string; readonly ts: Str; readonly direct_pct: Num; readonly indirect_pct: Num; readonly dealer_pct: Num
}
export interface I095VolPlumbingBundle {
  readonly as_of?: Str
  readonly cboe_vol?: readonly I095CboeVolItem[]
  readonly ofr_repo?: readonly I095OfrRepoItem[]
  readonly ofr_fsi?: {
    readonly as_of: Str; readonly total: Num; readonly us: Num; readonly credit: Num
    readonly equity: Num; readonly safe_assets: Num; readonly funding: Num; readonly volatility: Num
  } | null
  readonly ofr_mmf?: readonly I095OfrMmfItem[]
  readonly primary_dealer?: {
    readonly as_of: Str; readonly ust_total_m: Num; readonly ust_bills_m: Num; readonly ust_coupons_m: Num
    readonly tips_total_m: Num; readonly ust_frns_m?: Num; readonly ust_repo_m: Num; readonly ust_rev_repo_m: Num
    readonly fails_deliver_m: Num; readonly fails_receive_m: Num
  } | null
  readonly fiscal_mts?: {
    readonly as_of: Str; readonly receipts_b: Num; readonly outlays_b: Num; readonly balance_b: Num; readonly fytd_balance_b: Num
  } | null
  readonly auction_allotments?: readonly I095AuctionAllotmentItem[]
  readonly cleveland_nowcast?: {
    readonly as_of: Str; readonly cpi_ts?: Str; readonly cpi_mom: Num; readonly core_cpi_mom: Num; readonly pce_mom: Num; readonly core_pce_mom: Num
  } | null
  readonly fred_credit_labor?: {
    readonly dbaa: Num; readonly daaa: Num; readonly baa_aaa_spread: Num; readonly jtsqur: Num
    readonly jtshir: Num; readonly jtsldr: Num; readonly eciwag: Num
    readonly wlrral_b: Num; readonly wlcflpcl_b: Num; readonly stlfsi4: Num
  } | null
}
export interface I095FxXccyPairRow {
  readonly pair: string; readonly status: string; readonly front_3m_bp: Num; readonly tenor_1y_bp: Num
  readonly slope_1y_3m_bp: Num; readonly state: Str; readonly rate_source: Str; readonly rate_quality?: Str
}
export interface I095FxXccyTermStructure {
  readonly as_of: Str
  readonly method?: Str
  readonly pairs?: readonly I095FxXccyPairRow[]
}
export interface I095ImfGoldReserveItem {
  readonly country: string; readonly ts: Str; readonly gold_tonnes: Num
  readonly gold_usd_bn: Num; readonly reserves_usd_bn: Num; readonly gold_share_pct: Num
  readonly valuation_basis?: Str; readonly implied_usd_per_oz?: Num; readonly gold_share_mtm_pct?: Num
}
export interface I095GlobalFxFlowsBundle {
  readonly as_of?: Str
  readonly ecb?: {
    readonly excess_liq_eur_b: Num; readonly yc_2y_aaa: Num; readonly yc_10y_aaa: Num; readonly btp_10y: Num
    readonly bund_10y: Num; readonly btp_bund_bp: Num; readonly btp_bund_ts?: Str; readonly m3_yoy: Num
    readonly hicp_yoy: Num; readonly hicp_core_yoy: Num; readonly ts: Str
  } | null
  readonly boe_gilt?: {
    readonly sonia: Num; readonly y5: Num; readonly y10: Num; readonly y20: Num; readonly real_10y: Num; readonly ts: Str
  } | null
  readonly mof_jgb?: {
    readonly y5: Num; readonly y10: Num; readonly y20: Num; readonly y30: Num; readonly ts: Str
  } | null
  readonly mof_weekly_flows?: {
    readonly ts: Str; readonly outward_bonds_100m_jpy: Num; readonly outward_equities_100m_jpy: Num
    readonly outward_total_100m_jpy: Num; readonly inward_bonds_100m_jpy: Num; readonly inward_equities_100m_jpy: Num
    readonly history?: readonly { readonly ts: string; readonly outward_bonds: Num; readonly outward_equities: Num }[]
  } | null
  readonly boj?: {
    readonly call_rate: Num; readonly discount_rate: Num; readonly monetary_base_tril_jpy: Num
    readonly current_account_tril_jpy: Num; readonly monetary_base_yoy: Num; readonly ts: Str
  } | null
  readonly bis?: {
    readonly gli_usd_tril: Num; readonly reer_us: Num; readonly reer_eu: Num; readonly reer_jp: Num; readonly reer_cn: Num
    readonly credit_gap_cn: Num; readonly credit_gap_eu: Num; readonly credit_gap_jp: Num
    readonly dsr_us: Num; readonly dsr_cn: Num
    readonly policy_rba: Num; readonly policy_boc: Num; readonly policy_snb: Num; readonly policy_pboc: Num
  } | null
  readonly tic?: {
    readonly as_of: Str; readonly holdings_total_b: Num; readonly holdings_official_b: Num
    readonly holdings_japan_b: Num; readonly holdings_china_b: Num; readonly holdings_uk_b: Num
    readonly net_total_m: Num; readonly net_official_m: Num; readonly net_private_m: Num
  } | null
  readonly imf_cofer?: {
    readonly as_of: Str; readonly usd_pct: Num; readonly eur_pct: Num; readonly jpy_pct: Num; readonly gbp_pct: Num; readonly cny_pct: Num
    readonly imputation_note?: Str
  } | null
  readonly imf_gold_reserves?: readonly I095ImfGoldReserveItem[]
  readonly fx_xccy_term_structure?: I095FxXccyTermStructure | null
}
export interface I095DeribitSurfaceRow {
  readonly currency: string; readonly ts: Str; readonly status: Str; readonly underlying_price: Num
  readonly dvol_close: Num; readonly atm_iv_7d: Num; readonly atm_iv_30d: Num; readonly atm_iv_90d: Num
  readonly iv_term_slope_30_7: Num; readonly iv_term_slope_90_30: Num
  readonly rr25_7d: Num; readonly rr25_30d: Num; readonly rr25_90d: Num; readonly bf25_30d: Num
  readonly total_oi_usd: Num; readonly put_call_oi_ratio: Num; readonly max_pain_near_expiry: Num; readonly vrp_30d: Num
}
export interface I095CryptoInstBundle {
  readonly as_of?: Str
  readonly deribit?: readonly I095DeribitSurfaceRow[]
  readonly stablecoins?: readonly {
    readonly symbol: string; readonly ts: Str; readonly circulating_usd_b: Num; readonly peg_price: Num
    readonly peg_dev_bp: Num; readonly change_7d_usd_b: Num; readonly change_30d_usd_b: Num; readonly change_30d_pct: Num
  }[]
  readonly onchain?: readonly {
    readonly asset: string; readonly ts: Str; readonly mvrv: Num; readonly mvrv_z_365d: Num; readonly mvrv_pct_365d: Num
    readonly active_addresses: Num; readonly adr_act_30d_growth_pct: Num
    readonly exchange_netflow_usd_m: Num; readonly supply_ex_usd_b: Num; readonly market_cap_usd_b: Num
  }[]
}
export interface I095OptionsRnskRow {
  readonly symbol: string; readonly ts: Str; readonly rnsk: Num; readonly skew_25d: Num
  readonly curve_regime: Str; readonly iv_atm: Num; readonly status: Str
}
export interface I095BasisMomentumRow {
  readonly symbol: string; readonly ts: Str; readonly front_price: Num; readonly next_price: Num
  readonly ann_basis_pct: Num; readonly slope_pct: Num; readonly basis_mom_20d: Num; readonly basis_mom_60d: Num
  readonly regime: Str; readonly status: Str
}
export interface I095MetalsEnergyBundle {
  readonly as_of?: Str
  readonly options_rnsk?: readonly I095OptionsRnskRow[]
  readonly basis_momentum?: readonly I095BasisMomentumRow[]
  readonly comex_stocks?: readonly {
    readonly metal: string; readonly ts: Str; readonly registered: Num; readonly eligible: Num
    readonly total: Num; readonly daily_change: Num; readonly registered_pct: Num; readonly unit: Str
  }[]
  readonly eia_weekly?: {
    readonly status: Str; readonly reason: Str; readonly as_of: Str
    readonly rows?: readonly {
      readonly series_id: string; readonly category: Str; readonly name: Str
      readonly value: Num; readonly wow_change: Num; readonly unit: Str; readonly ts: Str
      readonly seasonal_p25?: Num; readonly seasonal_median?: Num; readonly seasonal_p75?: Num
      readonly seasonal_min?: Num; readonly seasonal_max?: Num
      readonly pctile_5y?: Num; readonly z_seasonal_5y?: Num
    }[]
  } | null
}

export interface FxG8CbScorecardBank {
  readonly bank_code: string
  readonly currency: string
  readonly policy_rate: number | null
  readonly y2_yield: number | null
  readonly y10_yield: number | null
  readonly slope_2s10s_bp: number | null
  readonly implied_rate_path_bp: number | null
  readonly pricing_stance: "HIKES_PRICED" | "CUTS_PRICED" | "HOLD_PRICED" | string
  readonly core_inflation_yoy: number | null
  readonly real_policy_rate: number | null
  readonly balance_sheet_delta_13w_pct: number | null
  readonly tone_score: number
  readonly tone_stance: "HAWKISH" | "DOVISH" | "NEUTRAL" | string
  readonly verbal_intervention_active: boolean
  readonly next_meeting_date: string | null
  readonly g8_cb_watch_next_step_bp: number | null
  readonly g8_cb_watch_priced_12m_bp: number | null
}

export interface FxG8PolicyDiffusion {
  readonly hiking_count: number
  readonly holding_count: number
  readonly cutting_count: number
  readonly net_diffusion_pct: number
}

export interface FxG8CbScorecard {
  readonly as_of: string
  readonly banks: readonly FxG8CbScorecardBank[]
  readonly by_bank: Readonly<Record<string, FxG8CbScorecardBank>>
  readonly policy_diffusion: FxG8PolicyDiffusion
  readonly g8_liquidity_impulse_13w_pct: number | null
  readonly g8_liquidity_banks_included: number
}

export interface FxG8CurrencyComponents {
  readonly rate_diff: number | null
  readonly curve_slope: number | null
  readonly tot_commodity: number | null
  readonly reer_valuation: number | null
  readonly cot_positioning: number | null
  readonly cb_tone: number
}

export interface FxG8CurrencySummary {
  readonly currency: string
  readonly bank_code: string
  readonly strength_score: number
  readonly components: FxG8CurrencyComponents
  readonly policy_rate: number | null
  readonly y2_yield: number | null
  readonly y10_yield: number | null
  readonly slope_2s10s_bp: number | null
}

export interface FxG8CorrPeer {
  readonly symbol: string
  readonly corr_60d: number
  readonly sign: "SAME" | "INVERSE" | string
}

export interface FxG8PairMatrixEntry {
  readonly pair: string
  readonly base: string
  readonly quote: string
  readonly is_major: boolean
  readonly macro_score: number
  readonly yield_2y_spread_bp: number | null
  readonly yield_2y_spread_chg_20d_bp: number | null
  readonly ret_today_live_pct: number | null
  readonly today_source: string
  readonly ret_4h_pct: number | null
  readonly ret_1d_pct: number | null
  readonly ret_5d_pct: number | null
  readonly ret_20d_pct: number | null
  readonly rv_20d_ann_pct: number | null
  readonly carry_to_vol: number | null
  readonly high_corr_peers: readonly FxG8CorrPeer[]
}

export interface FxG8HighCorrOverlap {
  readonly pair_a: string
  readonly pair_b: string
  readonly corr_60d: number
  readonly abs_corr: number
  readonly sign: "SAME" | "INVERSE" | string
  readonly n_obs: number
}

export interface FxG8TopDivergence {
  readonly pair: string
  readonly base: string
  readonly quote: string
  readonly macro_score: number
  readonly direction: "BULLISH" | "BEARISH" | "NEUTRAL" | string
  readonly yield_2y_spread_bp: number | null
  readonly carry_to_vol: number | null
  readonly summary_id: string
  readonly summary_en: string
}

export interface FxG8HeatmapMatrix {
  readonly as_of: string
  readonly currencies: Readonly<Record<string, FxG8CurrencySummary>>
  readonly dol_factor_z: number | null
  readonly carry_factor_z: number | null
  readonly lustig_verdelhan?: {
    readonly dol_factor_z: number | null
    readonly carry_factor_z: number | null
  }
  readonly matrix_28_pairs: Readonly<Record<string, FxG8PairMatrixEntry>>
  readonly corr_60d_matrix: Readonly<Record<string, Readonly<Record<string, number | null>>>>
  readonly high_corr_overlaps: readonly FxG8HighCorrOverlap[]
  readonly top_divergences: readonly FxG8TopDivergence[]
  readonly triangular_integrity?: {
    readonly ok: boolean
    readonly checked: number
    readonly violation_count: number
    readonly threshold_bps: number
    readonly source: string
  }
  readonly return_basis: string
}

export interface FxG8SpilloverCell {
  readonly r_20d: number | null
  readonly r_60d: number | null
  readonly ewma_15d: number | null
  readonly n_20d: number
  readonly n_60d: number
  readonly shift_delta: number | null
  readonly regime_shift: boolean
  readonly note_id: string | null
  readonly note_en: string | null
}

export interface FxG8RegimeShiftAlert {
  readonly fx_symbol: string
  readonly asset_symbol: string
  readonly r_20d: number | null
  readonly r_60d: number | null
  readonly ewma_15d: number | null
  readonly shift_delta: number | null
  readonly note_id: string
  readonly note_en: string
}

export interface FxG8CrossAssetSpillover {
  readonly as_of: string
  readonly fx_symbols: readonly string[]
  readonly non_fx_symbols: readonly string[]
  readonly regime_shift_threshold: number
  readonly return_basis: string
  readonly matrix: Readonly<Record<string, Readonly<Record<string, FxG8SpilloverCell>>>>
  readonly regime_shifts: readonly FxG8RegimeShiftAlert[]
}

export interface FxG8HistoryPoint {
  readonly ts: string
  readonly value: number
}

export interface FxG8SeriesBlock {
  readonly series_id: string
  readonly as_of: string | null
  readonly latest: number | null
  readonly chg_3m_pct: number | null
  readonly chg_12m_pct: number | null
  readonly history: readonly FxG8HistoryPoint[]
}

export interface FxG8InterventionTotRadar {
  readonly snb_sight_deposits: {
    readonly as_of: string | null
    readonly latest_chf_m: number | null
    readonly delta_4w_chf_m: number | null
    readonly z_4w: number | null
    readonly surge_active: boolean
    readonly series_id: string
    readonly history: readonly FxG8HistoryPoint[]
  }
  readonly mof_intervention: {
    readonly active?: boolean
    readonly recent_active?: boolean
    readonly as_of: string | null
    readonly latest_amount_jpy_100m: number | null
    readonly recent_events: readonly { readonly ts: string; readonly amount_jpy_100m: number }[]
    readonly series_id: string
    readonly history: readonly FxG8HistoryPoint[]
  }
  readonly rba_i2_bulk: FxG8SeriesBlock
  readonly rba_i2_total: FxG8SeriesBlock
  readonly boc_bcpi_total: FxG8SeriesBlock
  readonly boc_bcpi_energy: FxG8SeriesBlock
  readonly rbnz_commodity_tot: FxG8SeriesBlock
}

export interface FxG8CbToneWireItem {
  readonly bank_code: string
  readonly published_at_utc: string
  readonly title: string
  readonly url: string
  readonly source: string
  readonly tone_score: number
  readonly stance: "HAWKISH" | "DOVISH" | "NEUTRAL" | string
  readonly verbal_intervention_flag: boolean
}

export interface FxG8CbToneBankSummary {
  readonly tone_score?: number | null
  readonly stance?: string | null
  readonly verbal_intervention_active?: boolean
  readonly count?: number
}

export interface FxG8CbToneWire {
  readonly by_bank: Readonly<Record<string, FxG8CbToneBankSummary>>
  readonly recent_items: readonly FxG8CbToneWireItem[]
  readonly item_count: number
}

export interface FxG8XccyPairEntry {
  readonly pair?: string
  readonly status?: string | null
  readonly trade_date?: string | null
  readonly rate_source?: string | null
  readonly rate_quality?: string | null
  readonly front_3m_bp?: number | null
  readonly tenor_1y_bp?: number | null
  readonly slope_1y_3m_bp?: number | null
  readonly state?: string | null
}

export interface GlobalCbPolicyRow {
  readonly iso2: string
  readonly country_en: string
  readonly country_id: string
  readonly bank_code: string
  readonly bank_name: string
  readonly currency: string
  readonly region: "g8" | "asia_asean" | "europe_non_euro" | "latam" | "mea" | string
  readonly series_id: string
  readonly rate_pct: number | null
  readonly as_of: string | null
  readonly chg_3m_bp: number | null
  readonly chg_12m_bp: number | null
  readonly stance: "HIKING" | "CUTTING" | "HOLDING" | string
}

export interface Global39CbDiffusion {
  readonly hiking_3m: number
  readonly holding_3m: number
  readonly cutting_3m: number
  readonly net_diffusion_3m_pct: number
  readonly hiking_12m: number
  readonly holding_12m: number
  readonly cutting_12m: number
  readonly net_diffusion_12m_pct: number
  readonly avg_chg_12m_bp: number | null
  readonly cycle_regime: string
}

export interface Global39CbMatrixPayload {
  readonly as_of: string
  readonly total_banks: number
  readonly diffusion: Global39CbDiffusion
  readonly banks: readonly GlobalCbPolicyRow[]
}

export interface FxG8InstitutionalBundle {
  readonly as_of: string
  readonly cb_scorecard: FxG8CbScorecard
  readonly policy_diffusion: FxG8PolicyDiffusion
  readonly global_39_cb_matrix?: Global39CbMatrixPayload
  readonly heatmap_matrix: FxG8HeatmapMatrix
  readonly cross_asset_spillover: FxG8CrossAssetSpillover
  readonly xccy_7pairs: Readonly<Record<string, FxG8XccyPairEntry>>
  readonly intervention_tot_radar: FxG8InterventionTotRadar
  readonly cb_tone_wire: FxG8CbToneWire
  readonly provenance: {
    readonly study_id: string
    readonly empirical_status: string
    readonly corr_return_basis: string
    readonly live_quote_source: string
    readonly g8_cb_count: number
    readonly global_cb_count?: number
    readonly fx_pair_count: number
  }
}

export interface FxRiskContext {
  readonly study_id: string
  readonly symbol: string
  readonly carry_veto_active: boolean
  readonly carry_veto_reasons: readonly string[]
  readonly snb_intervention_alert: boolean
  readonly snb_sight_4w_z: number | null
  readonly mof_intervention_alert: boolean
  readonly mof_latest_jpy_100m: number | null
  readonly high_corr_peers: readonly FxG8CorrPeer[]
  readonly empirical_status: string
}

import type { WatchGlossaryEntry } from "@phark/shared"

export type ResearchChapterId =
  | "models"
  | "backtest"
  | "methodology"
  | "decisions"
  | "integrity"
  | "queue"

export interface ResearchArchitectureLayer {
  readonly id: string
  readonly title_id: string
  readonly title_en: string
  readonly role_id: string
  readonly role_en: string
  readonly formula_summary: string
  readonly formula_summary_en?: string
  readonly rationale_id: string
  readonly rationale_en: string
  readonly boundary_note_id: string
  readonly boundary_note_en: string
  readonly references: readonly string[]
}

export interface ResearchPillarComponent {
  readonly var: string
  readonly weight: number
  readonly sign: number
  readonly series_ids: readonly string[]
  readonly transform: string
  readonly window: string
}

export interface ResearchPillarSpec {
  readonly block: string
  readonly weight: number
  readonly weight_pct: number
  readonly label: string
  readonly name_id: string
  readonly name_en: string
  readonly glossary_key: string
  readonly formula: string
  readonly components: readonly ResearchPillarComponent[]
  readonly live_state: string | null
  readonly live_z: number | null
  readonly live_detail: string | null
  readonly rationale_id: string
  readonly rationale_en: string
  readonly references: readonly string[]
}

export interface ResearchDriverSpec {
  readonly id: string
  readonly domain: string
  readonly label_id: string
  readonly label_en: string
  readonly weight: number
  readonly weight_min: number
  readonly driver_type: string
  readonly evidence_status: string
  readonly rule_id: string
  readonly rule_en: string
  readonly rationale_id: string
  readonly rationale_en: string
  readonly references: readonly string[]
  readonly link_series: string | null
  readonly live_reading: string | null
  readonly live_impact: number | null
  readonly live_weight: number | null
}

export interface ResearchImpactAssetSpec {
  readonly symbol: string
  readonly name: string
  readonly group: string
  readonly cot_code: string | null
  readonly futures_root: string | null
  readonly etf_key: string | null
  readonly cvol_symbol: string | null
  readonly options_root: string | null
  readonly live_score: number | null
  readonly live_verdict: string | null
  readonly driver_count: number
  readonly max_weight_sum: number
  readonly drivers: readonly ResearchDriverSpec[]
}

export interface ResearchChangelogItem {
  readonly action: string
  readonly driver_id: string
  readonly scope: string
  readonly scope_en?: string
  readonly before: string
  readonly before_en?: string
  readonly after: string
  readonly after_en?: string
  readonly reason_id: string
  readonly reason_en: string
}

export interface ResearchYamlParam {
  readonly key: string
  readonly file: string
  readonly family: string
  readonly value: string | number | boolean
  readonly status: string
  readonly rationale_id: string
  readonly rationale_en: string
  readonly reference: string
}

export interface ResearchModelsPayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly zero_drift_sources: readonly string[]
  readonly architecture: {
    readonly philosophy_id?: string
    readonly philosophy_en?: string
    readonly probabilistic_boundary_id?: string
    readonly probabilistic_boundary_en?: string
    readonly layers?: readonly ResearchArchitectureLayer[]
  }
  readonly kompas_constants: {
    readonly pillar_weights: Readonly<Record<string, number>>
    readonly component_z_clip: number
    readonly regime_risk_on: number
    readonly regime_risk_off: number
    readonly reaccel_low_pct: number
    readonly confirm_pct: number
    readonly cooling_pct: number
    readonly live_regime_score: number | null
    readonly live_quadrant: string | null
  }
  readonly pillars: readonly ResearchPillarSpec[]
  readonly impact_matrix: {
    readonly total_assets: number
    readonly groups: readonly string[]
    readonly assets: readonly ResearchImpactAssetSpec[]
  }
  readonly i075_changelog: {
    readonly issue_id?: string
    readonly commit?: string
    readonly date?: string
    readonly summary_id?: string
    readonly summary_en?: string
    readonly changes?: readonly ResearchChangelogItem[]
  }
  readonly yaml_parameters: readonly ResearchYamlParam[]
}

export interface ResearchProtocolMethod {
  readonly id: string
  readonly title_id: string
  readonly title_en: string
  readonly formula: string
  readonly detail_id: string
  readonly detail_en: string
  readonly reference: string
}

export interface ResearchCohortMeta {
  readonly label_id: string
  readonly label_en: string
  readonly start_date: string
  readonly end_date: string
  readonly n_business_days: number
  readonly n_obs_5d?: number
  readonly n_obs_20d?: number
  readonly n_obs_60d?: number
  readonly mature: boolean
  readonly warning_id: string | null
  readonly warning_en: string | null
  readonly note_id: string
  readonly note_en: string
}

export interface ResearchDalioRow {
  readonly quadrant: string
  readonly subtitle_id?: string
  readonly subtitle_en?: string
  readonly asset: string
  readonly horizon: number
  readonly n_signals: number
  readonly win_rate: number | null
  readonly mean_ret: number | null
  readonly sharpe_d0: number | null
  readonly sharpe_d1: number | null
  readonly hac_p: number | null
  readonly fdr_p: number | null
  readonly verdict_id?: string
  readonly verdict_en?: string
}

export interface ResearchKompasRow {
  readonly component: string
  readonly asset: string
  readonly n_signals: number
  readonly win_rate: number | null
  readonly mean_ret_20d: number | null
  readonly sharpe_d0: number | null
  readonly sharpe_d1: number | null
  readonly max_dd: number | null
  readonly hac_p: number | null
  readonly fdr_p: number | null
  readonly note_id?: string
  readonly note_en?: string
}

export interface ResearchImpactBacktestRow {
  readonly symbol: string
  readonly group: string
  readonly best_horizon: number
  readonly long_n_signals: number
  readonly long_win_rate: number | null
  readonly long_mean_ret: number | null
  readonly long_sharpe_d0: number | null
  readonly long_sharpe_d1: number | null
  readonly long_max_dd: number | null
  readonly long_hac_p: number | null
  readonly long_boot_p: number | null
  readonly long_nonoverlap_p: number | null
  readonly long_nonoverlap_n: number | null
  readonly long_fdr_p: number | null
  readonly before_5d_sharpe: number | null
  readonly after_5d_sharpe: number | null
  readonly before_20d_sharpe: number | null
  readonly after_20d_sharpe: number | null
  readonly before_20d_ic: number | null
  readonly after_20d_ic: number | null
  readonly before_20d_hac_p: number | null
  readonly after_20d_hac_p: number | null
  readonly before_20d_max_dd: number | null
  readonly after_20d_max_dd: number | null
  readonly overlap_20d_signals: number | null
  readonly overlap_20d_win_rate: number | null
  readonly overlap_20d_sharpe: number | null
  readonly overlap_20d_fdr_p: number | null
  readonly status?: string
  readonly note_id?: string
  readonly note_en?: string
}

export interface ResearchEbpRegimeRow {
  readonly regime: string
  readonly label_id: string
  readonly label_en: string
  readonly n_months: number
  readonly us500_1m_win: number
  readonly us500_1m_mean: number
  readonly us500_1m_std: number
  readonly us500_3m_mean: number
  readonly us500_3m_median: number
  readonly xauusd_1m_mean: number
  readonly dxy_1m_mean: number
}

export interface ResearchEdgeNoiseRow {
  readonly group: string
  readonly name: string
  readonly kind: string
  readonly n: number
  readonly ic: number | null
  readonly hac_p: number | null
  readonly fdr_p: number | null
  readonly delta_sharpe: number | null
  readonly classification: string
  readonly note_id?: string
  readonly note_en?: string
}

export interface ResearchCalibrationPayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly audit_date?: string
  readonly source_report?: string
  readonly calibration_issue?: string
  readonly protocol?: {
    readonly engine?: string
    readonly read_only_mode?: boolean
    readonly db_span?: {
      readonly start_date: string
      readonly end_date: string
      readonly long_business_days: number
      readonly overlap_start_date: string
      readonly overlap_end_date: string
      readonly overlap_business_days: number
    }
    readonly pit_coverage?: {
      readonly first_print_count: number
      readonly lag_modeled_count: number
      readonly bootstrap_d0: number
      readonly bootstrap_d1?: number
      readonly seed: number
    }
    readonly methods?: readonly ResearchProtocolMethod[]
  }
  readonly cohorts?: Readonly<Record<string, ResearchCohortMeta>>
  readonly dalio_quadrants?: readonly ResearchDalioRow[]
  readonly kompas_utama?: {
    readonly xauusd_warning_id?: string
    readonly xauusd_warning_en?: string
    readonly rows?: readonly ResearchKompasRow[]
  }
  readonly impact_assets?: readonly ResearchImpactBacktestRow[]
  readonly ebp_case_study?: {
    readonly span: string
    readonly total_months: number
    readonly publication_lag_days: number
    readonly takeaway_id: string
    readonly takeaway_en: string
    readonly regimes: readonly ResearchEbpRegimeRow[]
  }
  readonly fcig_case_study?: {
    readonly series_id: string
    readonly title_id: string
    readonly title_en: string
    readonly raw_level_ic_btc: number
    readonly impulse_3m_ic_btc: number
    readonly impulse_3m_ic_eth: number
    readonly threshold_pp: number
    readonly explanation_id: string
    readonly explanation_en: string
  }
  readonly edge_vs_noise?: readonly ResearchEdgeNoiseRow[]
}

export interface ResearchMethodologyCard {
  readonly id: string
  readonly category: string
  readonly status: string
  readonly title_id: string
  readonly title_en: string
  readonly problem_id: string
  readonly problem_en: string
  readonly formula: string
  readonly evidence_id: string
  readonly evidence_en: string
  readonly implementation_id: string
  readonly implementation_en: string
  readonly limitations_id: string
  readonly limitations_en: string
  readonly references: readonly string[]
}

export interface ResearchDecisionActive {
  readonly id: string
  readonly date: string
  readonly category: string
  readonly status: string
  readonly commit: string
  readonly title_id: string
  readonly title_en: string
  readonly summary_id: string
  readonly summary_en: string
  readonly rationale_id: string
  readonly rationale_en: string
  readonly evidence: string
}

export interface ResearchDecisionSuperseded {
  readonly id: string
  readonly date: string
  readonly status: string
  readonly title_id: string
  readonly title_en: string
  readonly reason_id: string
  readonly reason_en: string
}

export interface ResearchSourceTier {
  readonly tier: string
  readonly label_id: string
  readonly label_en: string
  readonly policy_id: string
  readonly policy_en: string
  readonly sources: readonly { readonly name: string; readonly data: string }[]
}

export interface ResearchKnownTrap {
  readonly id: string
  readonly severity: string
  readonly title_id: string
  readonly title_en: string
  readonly detail_id: string
  readonly detail_en: string
}

export interface ResearchLagRow {
  readonly series_id: string
  readonly name: string
  readonly block: string
  readonly freq: string
  readonly primary_source: string
  readonly lag_days: number
  readonly has_first_print: boolean
  readonly first_print_rows: number
  readonly first_print_min_ts: string | null
  readonly first_print_max_ts: string | null
}

export interface ResearchAnchorRow {
  readonly series_id: string
  readonly anchor_date: string
  readonly expected: number | string | null
  readonly tolerance: number | string | null
  readonly provenance: string
}

export interface ResearchQueueItem {
  readonly id: string
  readonly priority: string
  readonly status: string
  readonly title_id: string
  readonly title_en: string
  readonly assets: readonly string[]
  readonly hypothesis_id: string
  readonly hypothesis_en: string
  readonly trigger_id: string
  readonly trigger_en: string
  readonly pass_criteria_id: string
  readonly pass_criteria_en: string
  readonly outcome_id?: string
  readonly outcome_en?: string
  readonly study_doc?: string
}

export interface ResearchGovernancePayload {
  readonly ok: boolean
  readonly built_at_utc: string
  readonly methodologies: readonly ResearchMethodologyCard[]
  readonly decisions: {
    readonly active: readonly ResearchDecisionActive[]
    readonly superseded: readonly ResearchDecisionSuperseded[]
  }
  readonly source_hierarchy: readonly ResearchSourceTier[]
  readonly known_traps: readonly ResearchKnownTrap[]
  readonly publication_lags: {
    readonly total_series_with_explicit_lag: number
    readonly default_freq_lag_days: Readonly<Record<string, number>>
    readonly alfred_first_print_series_count: number
    readonly series: readonly ResearchLagRow[]
  }
  readonly golden_anchors: {
    readonly total_anchors: number
    readonly by_source: readonly { readonly source: string; readonly count: number }[]
    readonly anchors: readonly ResearchAnchorRow[]
  }
  readonly open_research_queue: readonly ResearchQueueItem[]
}

export interface WatchResearchResponse {
  readonly models: ResearchModelsPayload | null
  readonly calibration: ResearchCalibrationPayload | null
  readonly governance: ResearchGovernancePayload | null
  readonly asOfUtc: string | null
  readonly glossary: Readonly<Record<string, WatchGlossaryEntry>>
}

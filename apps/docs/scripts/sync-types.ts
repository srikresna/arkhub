export interface LayerSpec {
  id: string
  title_id: string
  title_en: string
  role_id: string
  role_en: string
  formula_summary: string
  formula_summary_en?: string
  rationale_id: string
  rationale_en: string
  boundary_note_id: string
  boundary_note_en: string
  references: string[]
}

export interface PillarSpec {
  name_id: string
  name_en: string
  glossary_key: string
  rationale_id: string
  rationale_en: string
  references: string[]
}

export interface DriverSpec {
  label_id: string
  label_en: string
  driver_type: string
  evidence_status: string
  rule_id: string
  rule_en: string
  rationale_id: string
  rationale_en: string
  references: string[]
}

export interface ChangelogItem {
  action: string
  driver_id: string
  scope: string
  scope_en?: string
  before: string
  before_en?: string
  after: string
  after_en?: string
  reason_id: string
  reason_en: string
}

export interface ParameterProvenance {
  status: string
  rationale_id: string
  rationale_en: string
  reference: string
}

export interface MethodologyItem {
  id: string
  category: string
  status: string
  title_id: string
  title_en: string
  problem_id: string
  problem_en: string
  formula: string
  evidence_id: string
  evidence_en: string
  implementation_id: string
  implementation_en: string
  limitations_id: string
  limitations_en: string
  references: string[]
}

export interface ActiveDecision {
  id: string
  date: string
  category: string
  status: string
  commit: string
  title_id: string
  title_en: string
  summary_id: string
  summary_en: string
  rationale_id: string
  rationale_en: string
  evidence: string
}

export interface SupersededDecision {
  id: string
  date: string
  status: string
  title_id: string
  title_en: string
  reason_id: string
  reason_en: string
}

export interface SourceTier {
  tier: string
  label_id: string
  label_en: string
  policy_id: string
  policy_en: string
  sources: Array<{ name: string; data: string }>
}

export interface KnownTrap {
  id: string
  severity: string
  title_id: string
  title_en: string
  detail_id: string
  detail_en: string
}

export interface ResearchQueueItem {
  id: string
  priority: string
  status: string
  title_id: string
  title_en: string
  assets: string[]
  hypothesis_id: string
  hypothesis_en: string
  outcome_id?: string
  outcome_en?: string
  study_doc?: string
  trigger_id: string
  trigger_en: string
  pass_criteria_id: string
  pass_criteria_en: string
}

export interface ResearchDecisionsDoc {
  schema_version: number
  updated_at: string
  architecture: {
    philosophy_id: string
    philosophy_en: string
    probabilistic_boundary_id: string
    probabilistic_boundary_en: string
    layers: LayerSpec[]
  }
  pillar_catalog: Record<string, PillarSpec>
  driver_catalog: Record<string, DriverSpec>
  i075_changelog: {
    issue_id: string
    commit: string
    date: string
    summary_id: string
    summary_en: string
    changes: ChangelogItem[]
  }
  parameter_provenance: Record<string, ParameterProvenance>
  methodologies: MethodologyItem[]
  decisions: {
    active: ActiveDecision[]
    superseded: SupersededDecision[]
  }
  source_hierarchy: SourceTier[]
  known_traps: KnownTrap[]
  open_research_queue: ResearchQueueItem[]
}

export interface CalibrationSummaryDoc {
  schema_version: number
  generated_at_utc: string
  audit_date: string
  source_report: string
  calibration_issue: string
  protocol: {
    engine: string
    read_only_mode: boolean
    db_span: {
      start_date: string
      end_date: string
      long_business_days: number
      overlap_start_date: string
      overlap_end_date: string
      overlap_business_days: number
    }
    pit_coverage: {
      first_print_count: number
      lag_modeled_count: number
      bootstrap_d0: number
      bootstrap_d1: number
      seed: number
    }
    methods: Array<{
      id: string
      title_id: string
      title_en: string
      formula: string
      detail_id: string
      detail_en: string
      reference: string
    }>
  }
  cohorts: {
    long_history: {
      label_id: string
      label_en: string
      start_date: string
      end_date: string
      n_business_days: number
      mature: boolean
      note_id: string
      note_en: string
    }
    fase1_fase2_overlap: {
      label_id: string
      label_en: string
      start_date: string
      end_date: string
      n_business_days: number
      n_obs_5d: number
      n_obs_20d: number
      n_obs_60d: number
      mature: boolean
      warning_id: string
      warning_en: string
      note_id: string
      note_en: string
    }
  }
  dalio_quadrants: Array<{
    quadrant: string
    subtitle_id: string
    subtitle_en: string
    asset: string
    horizon: number
    n_signals: number
    win_rate: number
    mean_ret: number
    sharpe_d0: number
    sharpe_d1: number
    hac_p: number
    fdr_p: number
    verdict_id: string
    verdict_en: string
  }>
  kompas_utama: {
    xauusd_warning_id: string
    xauusd_warning_en: string
    rows: Array<{
      component: string
      asset: string
      n_signals: number
      win_rate: number | null
      mean_ret_20d: number | null
      sharpe_d0: number
      sharpe_d1: number | null
      max_dd: number | null
      hac_p: number
      fdr_p: number
      note_id: string
      note_en: string
    }>
  }
  impact_assets: Array<{
    symbol: string
    group: string
    best_horizon: number
    long_n_signals: number
    long_win_rate: number
    long_mean_ret: number
    long_sharpe_d0: number
    long_sharpe_d1: number
    long_max_dd: number
    long_hac_p: number
    long_boot_p: number
    long_nonoverlap_p: number
    long_nonoverlap_n: number
    long_fdr_p: number
    before_5d_sharpe: number
    after_5d_sharpe: number
    before_20d_sharpe: number
    after_20d_sharpe: number
    before_20d_ic: number
    after_20d_ic: number
    before_20d_hac_p: number
    after_20d_hac_p: number
    before_20d_max_dd: number
    after_20d_max_dd: number
    overlap_20d_signals: number | null
    overlap_20d_win_rate: number | null
    overlap_20d_sharpe: number | null
    overlap_20d_fdr_p: number | null
    status: string
    note_id: string
    note_en: string
  }>
  ebp_case_study: {
    span: string
    total_months: number
    publication_lag_days: number
    takeaway_id: string
    takeaway_en: string
    regimes: Array<{
      regime: string
      label_id: string
      label_en: string
      n_months: number
      us500_1m_win: number
      us500_1m_mean: number
      us500_1m_std: number
      us500_3m_mean: number
      us500_3m_median: number
      xauusd_1m_mean: number
      dxy_1m_mean: number
    }>
  }
  fcig_case_study: {
    series_id: string
    title_id: string
    title_en: string
    raw_level_ic_btc: number
    impulse_3m_ic_btc: number
    impulse_3m_ic_eth: number
    threshold_pp: number
    explanation_id: string
    explanation_en: string
  }
  edge_vs_noise: Array<{
    group: string
    name: string
    kind: string
    n: number
    ic: number | null
    hac_p: number | null
    fdr_p: number | null
    delta_sharpe: number | null
    classification: string
    note_id: string
    note_en: string
  }>
  fast_daily_bias_protocol: {
    issue: string
    engine: string
    horizon_days: number
    start_date: string
    end_date: string
    n_dates: number
    execution_lags: string[]
    multiple_testing: string
    status: string
    note_id: string
    note_en: string
    assets: Array<{
      symbol: string
      group: string
      n_signals: number
      d0_sharpe: number
      d0_win_rate_pct: number
      d0_ic: number
      d0_hac_p: number
      d0_fdr_p: number
      d1_sharpe: number
      d1_win_rate_pct: number
      d1_ic: number
      d1_hac_p: number
      d1_fdr_p: number
    }>
  }
}

export interface SyncBundle {
  decisions: ResearchDecisionsDoc
  calibration: CalibrationSummaryDoc
  paramsSignals: Record<string, unknown>
  paramsBlockC: Record<string, unknown>
  publicationLags: Record<string, number>
}

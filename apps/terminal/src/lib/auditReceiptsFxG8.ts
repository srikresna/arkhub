import type {
  FxG8CbScorecard,
  FxG8CrossAssetSpillover,
  FxG8HeatmapMatrix,
  FxG8InterventionTotRadar
} from "@/lib/apiFxG8Types"
import {
  buildPythonVerifyScript,
  fmtNum,
  fmtSignedNum,
  type CalculationReceiptData,
  type CalculationReceiptStep
} from "./auditReceiptsCore"

export function buildG8ImpliedRatePathReceipt(
  scorecard: FxG8CbScorecard
): CalculationReceiptData {
  const formula =
    "ImpliedPath_bp = (Y2_Yield - PolicyRate) * 100; RealPolicy = PolicyRate - CoreCPI_YoY; NetDiffusion = ((Hiking - Cutting) / N_CB) * 100%"
  const exportSeriesIds = [
    "FRED:DFF",
    "FRED:DGS2",
    "FRED:ECBDFR",
    "GLOBAL:YIELD_2Y_DE",
    "GLOBAL:POLICY_BOE",
    "GLOBAL:YIELD_2Y_UK",
    "GLOBAL:POLICY_BOJ",
    "GLOBAL:YIELD_2Y_JP",
    "GLOBAL:POLICY_RBA",
    "RBA:ACGB_2Y",
    "BOC:TARGET_RATE",
    "BOC:GOC_2Y",
    "SNB:SARON_ON",
    "SNB:CONFED_2Y",
    "RBNZ:OCR",
    "RBNZ:NZGB_2Y"
  ]
  const steps: CalculationReceiptStep[] = scorecard.banks.map((b) => ({
    label: `${b.bank_code} (${b.currency}) · ${b.pricing_stance}`,
    rawValue: `Policy ${fmtNum(b.policy_rate, 2, "%")} · 2Y ${fmtNum(b.y2_yield, 2, "%")}`,
    transformed: `Real ${fmtSignedNum(b.real_policy_rate, 2, "%")} · 2s10s ${fmtSignedNum(b.slope_2s10s_bp, 0, "bp")}`,
    weight: `BS Δ13W ${fmtSignedNum(b.balance_sheet_delta_13w_pct, 1, "%")}`,
    contribution: fmtSignedNum(b.implied_rate_path_bp, 1, " bp"),
    asOf: scorecard.as_of
  }))
  const diff = scorecard.policy_diffusion
  return {
    id: "i102-g8-implied-rate-path",
    title: "G8 Implied Rate Path & Policy Diffusion",
    subtitle: "2Y/OIS vs policy-rate pricing across Fed, ECB, BoE, BoJ, RBA, BoC, SNB & RBNZ",
    headlineValue: `Net ${fmtSignedNum(diff.net_diffusion_pct, 0, "%")} (${diff.hiking_count}H / ${diff.holding_count}N / ${diff.cutting_count}C)`,
    asOf: scorecard.as_of,
    formula,
    params: [
      { label: "Central Banks", value: String(scorecard.banks.length) },
      { label: "Hike/Cut Band", value: "±15 bp (2Y − Policy)" },
      { label: "G8 Liq Δ13W", value: fmtSignedNum(scorecard.g8_liquidity_impulse_13w_pct, 2, "%") }
    ],
    steps,
    notes: [
      "Positive Implied Rate Path (+15 bp or higher) marks HIKES_PRICED; −15 bp or lower marks CUTS_PRICED.",
      "G8 Liquidity Impulse Δ13W aggregates USD-converted balance-sheet changes across covered G8 central banks."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "G8 Implied Rate Path (I-102)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildG8HeatmapCorrReceipt(
  heatmap: FxG8HeatmapMatrix
): CalculationReceiptData {
  const formula =
    "PairScore(B/Q) = clip((Strength(B) - Strength(Q)) * 0.5, -100, +100); Carry/Vol = (r_B - r_Q) / max(RV20_ann, 3%); Corr60D = Pearson(daily_EOD_log_returns, 60D)"
  const exportSeriesIds = [
    "FRED:DGS2",
    "GLOBAL:YIELD_2Y_DE",
    "GLOBAL:YIELD_2Y_JP",
    "RBA:ICP_BULK_USD",
    "BOC:BCPI_TOTAL",
    "RBNZ:COMMODITY_TOT_IDX"
  ]
  const steps: CalculationReceiptStep[] = heatmap.top_divergences.slice(0, 5).map((d) => ({
    label: `${d.pair} (${d.direction})`,
    rawValue: `2Y Spread ${fmtSignedNum(d.yield_2y_spread_bp, 0, " bp")}`,
    transformed: `Carry/Vol ${fmtSignedNum(d.carry_to_vol, 2)}`,
    weight: "6-Factor Strength Diff",
    contribution: `Score ${fmtSignedNum(d.macro_score, 1)}`,
    asOf: heatmap.as_of
  }))
  return {
    id: "i102-g8-heatmap-corr",
    title: "5-Mode 8×8 Heatmap & 60D Correlation",
    subtitle: "28-pair G8 antisymmetric FX matrix, Lustig-Verdelhan DOL/Carry Z, and |r| ≥ 0.75 overlap guard",
    headlineValue: `DOL ${fmtSignedNum(heatmap.dol_factor_z, 2, "σ")} · Carry ${fmtSignedNum(heatmap.carry_factor_z, 2, "σ")}`,
    asOf: heatmap.as_of,
    formula,
    params: [
      { label: "Pairs", value: String(Object.keys(heatmap.matrix_28_pairs).length) },
      { label: "Return Basis", value: heatmap.return_basis },
      { label: "High-Corr Overlaps", value: `${heatmap.high_corr_overlaps.length} (|r| ≥ 0.75)` },
      { label: "RQ-09v2 Audit", value: "2000-2026 Strict-PIT · m=5 · DSR > 0.95 · q < 0.05" }
    ],
    steps,
    notes: [
      "DISPLAY_ONLY_RQ09_V2: Completed 27-year strict-PIT total-return turnover-weighted audit (2000-2026, m=5 composite rules, DSR > 0.95 & BH-FDR q < 0.05). All 25 expansion G8 FX pairs currently remain Display Only; future promoted pairs graduate to CALIBRATED_RQ09_V2.",
      "Correlations use aligned daily EOD log-returns to prevent cross-timezone intraday Epps downward bias."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "G8 8x8 Heatmap & 60D Correlation (I-102)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildSnbSightDepositsReceipt(
  radar: FxG8InterventionTotRadar,
  asOf: string
): CalculationReceiptData {
  const snb = radar.snb_sight_deposits
  const mof = radar.mof_intervention
  const formula =
    "Delta4W_t = Sight_t - Sight_{t-4}; Z_4W = (Delta4W_t - mean_52w) / std_52w; SurgeAlert <=> Z_4W >= +2.0"
  const exportSeriesIds = [
    "SNB:SIGHT_DEPOSITS_TOTAL",
    "MOF_BOJ:FX_INTERVENTION_JPY_100M",
    "RBA:ICP_BULK_USD",
    "BOC:BCPI_TOTAL",
    "RBNZ:COMMODITY_TOT_IDX"
  ]
  const steps: CalculationReceiptStep[] = [
    {
      label: "SNB Weekly Sight Deposits",
      seriesId: "SNB:SIGHT_DEPOSITS_TOTAL",
      rawValue: `CHF ${fmtNum(snb.latest_chf_m, 1)}M`,
      transformed: `Δ4W ${fmtSignedNum(snb.delta_4w_chf_m, 1, "M")}`,
      weight: "52W Rolling Z",
      contribution: `Z ${fmtSignedNum(snb.z_4w, 2, "σ")} (${snb.surge_active ? "SURGE" : "NORMAL"})`,
      asOf: snb.as_of ?? asOf
    },
    {
      label: "MoF Japan FX Intervention",
      seriesId: "MOF_BOJ:FX_INTERVENTION_JPY_100M",
      rawValue: `${fmtNum(mof.latest_amount_jpy_100m, 1)} (100M JPY)`,
      transformed: (mof.active ?? mof.recent_active) ? "ACTIVE (14D)" : "QUIET",
      weight: "14D Lookback",
      contribution: `${mof.recent_events.length} events`,
      asOf: mof.as_of ?? asOf
    },
    {
      label: "RBA I2 Bulk Commodity ToT",
      seriesId: "RBA:ICP_BULK_USD",
      rawValue: fmtNum(radar.rba_i2_bulk?.latest, 2),
      transformed: `3M ${fmtSignedNum(radar.rba_i2_bulk?.chg_3m_pct, 1, "%")}`,
      weight: "AUD ToT",
      contribution: `12M ${fmtSignedNum(radar.rba_i2_bulk?.chg_12m_pct, 1, "%")}`,
      asOf: radar.rba_i2_bulk?.as_of ?? asOf
    },
    {
      label: "BoC BCPI Total Commodity ToT",
      seriesId: "BOC:BCPI_TOTAL",
      rawValue: fmtNum(radar.boc_bcpi_total?.latest, 2),
      transformed: `3M ${fmtSignedNum(radar.boc_bcpi_total?.chg_3m_pct, 1, "%")}`,
      weight: "CAD ToT",
      contribution: `12M ${fmtSignedNum(radar.boc_bcpi_total?.chg_12m_pct, 1, "%")}`,
      asOf: radar.boc_bcpi_total?.as_of ?? asOf
    },
    {
      label: "RBNZ Commodity Terms of Trade",
      seriesId: "RBNZ:COMMODITY_TOT_IDX",
      rawValue: fmtNum(radar.rbnz_commodity_tot?.latest, 2),
      transformed: `3M ${fmtSignedNum(radar.rbnz_commodity_tot?.chg_3m_pct, 1, "%")}`,
      weight: "NZD ToT",
      contribution: `12M ${fmtSignedNum(radar.rbnz_commodity_tot?.chg_12m_pct, 1, "%")}`,
      asOf: radar.rbnz_commodity_tot?.as_of ?? asOf
    }
  ]
  return {
    id: "i102-snb-sight-deposits",
    title: "SNB Weekly Sight Deposits & Intervention Radar",
    subtitle: "Weekly SNB CHF liquidity proxy, MoF Japan official intervention, and G8 commodity ToT trackers",
    headlineValue: `SNB Z ${fmtSignedNum(snb.z_4w, 2, "σ")} · ${snb.surge_active ? "SURGE ACTIVE" : "NORMAL"}`,
    asOf: snb.as_of ?? asOf,
    formula,
    params: [
      { label: "SNB Surge Threshold", value: "Z_4W ≥ +2.0σ" },
      { label: "MoF Lookback", value: "14 Days" },
      { label: "ToT Baskets", value: "RBA I2 · BoC BCPI · RBNZ ToT" }
    ],
    steps,
    notes: [
      "SNB sight deposits update weekly every Monday morning (Zurich) and provide early detection of CHF selling intervention.",
      "MoF Japan publishes official FX intervention totals monthly with daily execution breakdowns."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "SNB Sight Deposits & Intervention Radar (I-102)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

export function buildFxCarryCrashRegimeShiftReceipt(
  spillover: FxG8CrossAssetSpillover,
  opts?: {
    readonly fsiTotal?: number | null
    readonly vix?: number | null
    readonly move?: number | null
    readonly xccyShortageActive?: boolean
  }
): CalculationReceiptData {
  const formula =
    "CarryVeto = (OFR_FSI >= 2.0 OR VIX >= 28 OR MOVE >= 120 OR XCCY_SHORTAGE); RegimeShift <=> |r_20D - r_60D| >= 0.35 (daily EOD log-returns)"
  const exportSeriesIds = ["OFR:FSI_TOTAL", "FRED:VIXCLS", "YAHOO:MOVE", "XCCY:EURUSD_3M", "XCCY:USDJPY_3M"]
  const steps: CalculationReceiptStep[] = [
    {
      label: "RQ-09b Stress Gate Inputs",
      seriesId: "OFR:FSI_TOTAL",
      rawValue: `FSI ${fmtSignedNum(opts?.fsiTotal, 2)} · VIX ${fmtNum(opts?.vix, 1)} · MOVE ${fmtNum(opts?.move, 1)} · XCCY ${opts?.xccyShortageActive ? "USD_SHORTAGE" : "OK"}`,
      transformed: "Thresholds: FSI≥2.0 | VIX≥28 | MOVE≥120 | XCCY_SHORTAGE",
      weight: "Carry Gate",
      contribution:
        (typeof opts?.fsiTotal === "number" && opts.fsiTotal >= 2.0) ||
        (typeof opts?.vix === "number" && opts.vix >= 28) ||
        (typeof opts?.move === "number" && opts.move >= 120) ||
        Boolean(opts?.xccyShortageActive)
          ? "VETO ACTIVE"
          : "CLEAR",
      asOf: spillover.as_of
    },
    ...spillover.regime_shifts.slice(0, 6).map((sh) => ({
      label: `${sh.fx_symbol} ↔ ${sh.asset_symbol}`,
      rawValue: `20D ${fmtSignedNum(sh.r_20d, 2)} vs 60D ${fmtSignedNum(sh.r_60d, 2)}`,
      transformed: `EWMA15 ${fmtSignedNum(sh.ewma_15d, 2)}`,
      weight: `|Δr| ≥ ${spillover.regime_shift_threshold.toFixed(2)}`,
      contribution: `Δr ${fmtSignedNum(sh.shift_delta, 2)}`,
      asOf: spillover.as_of
    }))
  ]
  return {
    id: "i102-fx-carry-crash-regime-shift",
    title: "FX Carry-Crash & Cross-Asset Regime Shift",
    subtitle: "RQ-09b Menkhoff-Brunnermeier carry veto telemetry and 10×11 daily EOD correlation shift audit",
    headlineValue: `${spillover.regime_shifts.length} Regime Shifts (|Δr| ≥ ${spillover.regime_shift_threshold.toFixed(2)})`,
    asOf: spillover.as_of,
    formula,
    params: [
      { label: "FX × Non-FX Grid", value: `${spillover.fx_symbols.length} × ${spillover.non_fx_symbols.length}` },
      { label: "Return Basis", value: spillover.return_basis },
      { label: "Status", value: "DISPLAY_ONLY_RQ09_V2" },
      { label: "RQ-09v2 Gate", value: "2000-2026 Strict-PIT · m=5 · DSR > 0.95 · q < 0.05" }
    ],
    steps,
    notes: [
      "RQ-09v2 completed a 27-year strict-PIT total-return turnover-weighted audit (2000-2026, m=5, DSR > 0.95, q < 0.05); non-graduated G8 cross pairs stay DISPLAY_ONLY_RQ09_V2 until promoted to CALIBRATED_RQ09_V2.",
      "Daily EOD log-returns avoid cross-timezone Epps bias across Tokyo, London, and New York market closes.",
      "Carry-Crash Veto protects high-beta carry pairs (AUD/NZD/CAD vs JPY/CHF/USD) during volatility regimes."
    ],
    exportSeriesIds,
    pythonSnippet: buildPythonVerifyScript({
      title: "FX Carry-Crash & Cross-Asset Regime Shift (I-102)",
      formula,
      seriesIds: exportSeriesIds
    })
  }
}

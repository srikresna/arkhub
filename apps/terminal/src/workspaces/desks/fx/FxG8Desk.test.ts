import { describe, expect, test } from "bun:test"
import {
  BANK_TO_CURRENCY,
  isSupportedFlagCurrency,
  splitFxCurrencies,
  SUPPORTED_FLAG_CURRENCIES
} from "@/components/CurrencyFlagBadge"
import type {
  FxG8CrossAssetSpillover,
  FxG8HeatmapMatrix,
  FxRiskContext
} from "@/lib/apiFxG8Types"
import { WATCH_GLOSSARY } from "@phark/shared"
import { resolveSeriesGlossaryKey } from "@/components/funnel/ProvenanceDrawer"
import { ASSET_GROUPS_ORDER } from "@/lib/navigation"
import {
  buildFxCarryCrashRegimeShiftReceipt,
  buildG8ImpliedRatePathReceipt,
  buildSnbSightDepositsReceipt
} from "@/lib/auditReceipts"
import { getSeriesPolarity } from "@/lib/seriesPolarity"
import { evaluateFxRiskOverlayStatus } from "@/workspaces/impact/FxRiskOverlayCard"
import { filterDualCurrencyEvents } from "@/workspaces/impact/PairDualCurrencyEventStrip"
import {
  filterCrossAssetRegimeShifts,
  filterHighCorrOverlaps,
  heatmapToneStyle,
  resolveHeatmapCellValue
} from "./fxG8Helpers"

const SAMPLE_HEATMAP: FxG8HeatmapMatrix = {
  as_of: "2026-04-17",
  currencies: {
    AUD: {
      currency: "AUD",
      bank_code: "RBA",
      strength_score: 48,
      components: {
        rate_diff: 45,
        curve_slope: 20,
        tot_commodity: 60,
        reer_valuation: 10,
        cot_positioning: 30,
        cb_tone: 40
      },
      policy_rate: 4.35,
      y2_yield: 4.15,
      y10_yield: 4.45,
      slope_2s10s_bp: 30
    },
    JPY: {
      currency: "JPY",
      bank_code: "BOJ",
      strength_score: -36,
      components: {
        rate_diff: -70,
        curve_slope: -15,
        tot_commodity: null,
        reer_valuation: 35,
        cot_positioning: -25,
        cb_tone: -10
      },
      policy_rate: 0.5,
      y2_yield: 0.72,
      y10_yield: 1.42,
      slope_2s10s_bp: 70
    }
  },
  dol_factor_z: 1.12,
  carry_factor_z: -0.84,
  matrix_28_pairs: {
    AUDJPY: {
      pair: "AUDJPY",
      base: "AUD",
      quote: "JPY",
      is_major: false,
      macro_score: 42.0,
      yield_2y_spread_bp: 343.0,
      yield_2y_spread_chg_20d_bp: 14.5,
      ret_today_live_pct: 0.45,
      today_source: "fmp_live",
      ret_4h_pct: 0.18,
      ret_1d_pct: 0.41,
      ret_5d_pct: 1.22,
      ret_20d_pct: 2.85,
      rv_20d_ann_pct: 11.2,
      carry_to_vol: 0.34,
      high_corr_peers: [{ symbol: "NZDJPY", corr_60d: 0.88, sign: "SAME" }]
    },
    EURUSD: {
      pair: "EURUSD",
      base: "EUR",
      quote: "USD",
      is_major: true,
      macro_score: -18.5,
      yield_2y_spread_bp: -195.0,
      yield_2y_spread_chg_20d_bp: -8.0,
      ret_today_live_pct: -0.22,
      today_source: "fmp_live",
      ret_4h_pct: -0.05,
      ret_1d_pct: -0.2,
      ret_5d_pct: -0.65,
      ret_20d_pct: -1.4,
      rv_20d_ann_pct: 7.4,
      carry_to_vol: -0.25,
      high_corr_peers: []
    }
  },
  corr_60d_matrix: {
    EURUSD: { EURUSD: 1.0, AUDJPY: 0.42 },
    AUDJPY: { EURUSD: 0.42, AUDJPY: 1.0 }
  },
  high_corr_overlaps: [
    { pair_a: "AUDJPY", pair_b: "NZDJPY", corr_60d: 0.88, abs_corr: 0.88, sign: "SAME", n_obs: 60 },
    { pair_a: "EURUSD", pair_b: "USDCHF", corr_60d: -0.82, abs_corr: 0.82, sign: "INVERSE", n_obs: 60 },
    { pair_a: "GBPUSD", pair_b: "USDJPY", corr_60d: -0.61, abs_corr: 0.61, sign: "INVERSE", n_obs: 60 }
  ],
  top_divergences: [],
  return_basis: "daily_eod_log_returns"
}

describe("I-102 CurrencyFlagBadge & pair splitting", () => {
  test("supports all 9 currencies and central-bank lookup", () => {
    expect(SUPPORTED_FLAG_CURRENCIES).toEqual([
      "USD",
      "EUR",
      "GBP",
      "JPY",
      "AUD",
      "CAD",
      "CHF",
      "NZD",
      "CNY"
    ])
    for (const ccy of SUPPORTED_FLAG_CURRENCIES) {
      expect(isSupportedFlagCurrency(ccy)).toBe(true)
    }
    expect(BANK_TO_CURRENCY.RBNZ).toBe("NZD")
    expect(BANK_TO_CURRENCY.PBOC).toBe("CNY")
  })

  test("splits 6-letter FX symbols and DXY cleanly, rejecting non-FX symbols", () => {
    expect(splitFxCurrencies("AUDJPY")).toEqual(["AUD", "JPY"])
    expect(splitFxCurrencies("eurusd")).toEqual(["EUR", "USD"])
    expect(splitFxCurrencies("DXY")).toEqual(["USD", "USD"])
    expect(splitFxCurrencies("XAUUSD")).toBeNull()
    expect(splitFxCurrencies("BTCUSD")).toBeNull()
    expect(splitFxCurrencies("ES1")).toBeNull()
  })
})

describe("I-102 5-mode 8x8 Heatmap antisymmetry & overlap guard", () => {
  test("resolves all 5 modes with exact antisymmetry between base/quote and inverted cells", () => {
    const fwdMacro = resolveHeatmapCellValue(SAMPLE_HEATMAP, "AUD", "JPY", "macro", "today")
    const invMacro = resolveHeatmapCellValue(SAMPLE_HEATMAP, "JPY", "AUD", "macro", "today")
    expect(fwdMacro.canonicalPair).toBe("AUDJPY")
    expect(fwdMacro.value).toBe(42)
    expect(invMacro.canonicalPair).toBe("AUDJPY")
    expect(invMacro.inverted).toBe(true)
    expect(invMacro.value).toBe(-42)

    const fwdY2 = resolveHeatmapCellValue(SAMPLE_HEATMAP, "AUD", "JPY", "yield2y", "today")
    const invY2 = resolveHeatmapCellValue(SAMPLE_HEATMAP, "JPY", "AUD", "yield2y", "today")
    expect(fwdY2.value).toBe(343)
    expect(invY2.value).toBe(-343)

    const mom5d = resolveHeatmapCellValue(SAMPLE_HEATMAP, "AUD", "JPY", "momentum", "5d")
    const invMom5d = resolveHeatmapCellValue(SAMPLE_HEATMAP, "JPY", "AUD", "momentum", "5d")
    expect(mom5d.value).toBe(1.22)
    expect(invMom5d.value).toBe(-1.22)

    const carryFwd = resolveHeatmapCellValue(SAMPLE_HEATMAP, "AUD", "JPY", "carryVol", "today")
    const carryInv = resolveHeatmapCellValue(SAMPLE_HEATMAP, "JPY", "AUD", "carryVol", "today")
    expect(carryFwd.value).toBe(0.34)
    expect(carryInv.value).toBe(-0.34)

    const corrCell = resolveHeatmapCellValue(SAMPLE_HEATMAP, "AUD", "JPY", "corr60d", "today", "EURUSD")
    expect(corrCell.value).toBe(0.42)
    expect(corrCell.hasHighCorrOverlap).toBe(false)
  })

  test("filters high-correlation overlaps strictly at |r| >= 0.75", () => {
    const overlaps = filterHighCorrOverlaps(SAMPLE_HEATMAP, 0.75)
    expect(overlaps).toHaveLength(2)
    expect(overlaps[0]?.pair_a).toBe("AUDJPY")
    expect(overlaps[1]?.pair_b).toBe("USDCHF")
  })
})

describe("I-102 Cross-Asset regime-shift filter, dual-currency calendar, risk overlay & 39 assets", () => {
  test("filters cross-asset regime shifts with |shift_delta| >= 0.35", () => {
    const spillover: FxG8CrossAssetSpillover = {
      as_of: "2026-04-17",
      fx_symbols: ["USDJPY"],
      non_fx_symbols: ["NQ1", "XAUUSD"],
      regime_shift_threshold: 0.35,
      return_basis: "daily_eod_log_returns",
      matrix: {},
      regime_shifts: [
        {
          fx_symbol: "USDJPY",
          asset_symbol: "NQ1",
          r_20d: -0.32,
          r_60d: 0.28,
          ewma_15d: -0.25,
          shift_delta: -0.6,
          note_id: "Pergeseran rezim",
          note_en: "Regime shift"
        },
        {
          fx_symbol: "USDJPY",
          asset_symbol: "XAUUSD",
          r_20d: -0.1,
          r_60d: -0.3,
          ewma_15d: -0.12,
          shift_delta: 0.2,
          note_id: "Minor",
          note_en: "Minor"
        }
      ]
    }
    const filtered = filterCrossAssetRegimeShifts(spillover, 0.35)
    expect(filtered).toHaveLength(1)
    expect(filtered[0]?.asset_symbol).toBe("NQ1")
  })

  test("filters PairDualCurrencyEventStrip strictly to base & quote countries within 14 days", () => {
    const nowMs = Date.parse("2026-04-17T00:00:00Z")
    const events = [
      { country: "AU", name: "RBA Cash Rate Decision", importance: "HIGH", ts_utc: "2026-04-20T04:30:00Z" },
      { country: "JP", name: "BoJ Policy Statement", importance: "HIGH", ts_utc: "2026-04-24T03:00:00Z" },
      { country: "US", name: "US CPI YoY", importance: "HIGH", ts_utc: "2026-04-21T12:30:00Z" },
      { country: "AU", name: "Far Future RBA", importance: "HIGH", ts_utc: "2026-05-20T04:30:00Z" }
    ]
    const matched = filterDualCurrencyEvents("AUDJPY", events, nowMs, 14)
    expect(matched).toHaveLength(2)
    expect(matched.map((m) => m.currency)).toEqual(["AUD", "JPY"])
    expect(filterDualCurrencyEvents("XAUUSD", events, nowMs, 14)).toHaveLength(0)
  })

  test("evaluates FxRiskOverlayCard gating accurately", () => {
    const activeCtx: FxRiskContext = {
      study_id: "RQ-09b",
      symbol: "AUDJPY",
      carry_veto_active: true,
      carry_veto_reasons: ["VIX=31.2"],
      snb_intervention_alert: false,
      snb_sight_4w_z: null,
      mof_intervention_alert: true,
      mof_latest_jpy_100m: -32000,
      high_corr_peers: [{ symbol: "NZDJPY", corr_60d: 0.87, sign: "SAME" }],
      empirical_status: "DISPLAY_ONLY_PENDING_RQ09"
    }
    const status = evaluateFxRiskOverlayStatus(activeCtx)
    expect(status.anyAlertActive).toBe(true)
    expect(status.carryVetoActive).toBe(true)
    expect(status.interventionActive).toBe(true)
    expect(status.overlapCount).toBe(1)
  })

  test("registers exact 39-asset group totals (3+2+3+2+8+21) and G8 polarity rules", () => {
    const counts = Object.fromEntries(ASSET_GROUPS_ORDER.map((g) => [g.group, g.symbols.length]))
    expect(counts).toEqual({
      INDICES: 3,
      CRYPTO: 2,
      METALS: 3,
      ENERGY: 2,
      FX: 8,
      FX_CROSS: 21
    })
    const total = ASSET_GROUPS_ORDER.reduce((acc, g) => acc + g.symbols.length, 0)
    expect(total).toBe(39)

    expect(getSeriesPolarity("SNB:SIGHT_DEPOSITS_TOTAL")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("XCCY:USDCAD_3M")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("RBA:ICP_BULK_USD")).toBe("higher_is_bullish")
    expect(getSeriesPolarity("RBNZ:OCR")).toBe("higher_is_stress")

    const receipt = buildG8ImpliedRatePathReceipt({
      as_of: "2026-04-17",
      banks: [],
      by_bank: {},
      policy_diffusion: { hiking_count: 1, holding_count: 5, cutting_count: 2, net_diffusion_pct: -12.5 },
      g8_liquidity_impulse_13w_pct: 0.4,
      g8_liquidity_banks_included: 8
    })
    expect(receipt.exportSeriesIds).toContain("GLOBAL:POLICY_RBA")
    expect(receipt.exportSeriesIds).not.toContain("RBA:CASH_TARGET")
  })

  test("caps heatmapToneStyle alpha <= 0.24, omits diagonal corr60d overlap, threads xccyShortageActive & RBNZ step, and maps FXG8 glossary keys", () => {
    const peak = heatmapToneStyle(1)
    const match = peak.backgroundColor.match(/rgba\([^,]+,\s*[^,]+,\s*[^,]+,\s*([0-9.]+)\)/)
    expect(match).not.toBeNull()
    expect(Number(match?.[1])).toBeLessThanOrEqual(0.24)

    const diagCorr = resolveHeatmapCellValue(SAMPLE_HEATMAP, "EUR", "USD", "corr60d", "today", "EURUSD")
    expect(diagCorr.hasHighCorrOverlap).toBe(false)

    const carryReceipt = buildFxCarryCrashRegimeShiftReceipt(
      {
        as_of: "2026-04-17",
        fx_symbols: ["USDJPY"],
        non_fx_symbols: ["NQ1"],
        regime_shift_threshold: 0.35,
        return_basis: "daily_eod_log_returns",
        matrix: {},
        regime_shifts: []
      },
      { fsiTotal: 0.5, vix: 18, move: 95, xccyShortageActive: true }
    )
    expect(carryReceipt.steps[0]?.contribution).toBe("VETO ACTIVE")
    expect(carryReceipt.steps[0]?.rawValue).toContain("USD_SHORTAGE")

    const snbReceipt = buildSnbSightDepositsReceipt(
      {
        snb_sight_deposits: {
          as_of: "2026-04-17",
          latest_chf_m: 450000,
          delta_4w_chf_m: 2000,
          z_4w: 0.5,
          surge_active: false,
          series_id: "SNB:SIGHT_DEPOSITS_TOTAL",
          history: []
        },
        mof_intervention: {
          active: false,
          as_of: "2026-04-17",
          latest_amount_jpy_100m: 0,
          recent_events: [],
          series_id: "MOF_BOJ:FX_INTERVENTION_JPY_100M",
          history: []
        },
        rba_i2_bulk: { series_id: "RBA:ICP_BULK_USD", as_of: "2026-04-01", latest: 110, chg_3m_pct: 2, chg_12m_pct: 5, history: [] },
        rba_i2_total: { series_id: "RBA:ICP_TOTAL_USD", as_of: "2026-04-01", latest: 105, chg_3m_pct: 1, chg_12m_pct: 3, history: [] },
        boc_bcpi_total: { series_id: "BOC:BCPI_TOTAL", as_of: "2026-04-01", latest: 520, chg_3m_pct: 1.5, chg_12m_pct: 4, history: [] },
        boc_bcpi_energy: { series_id: "BOC:BCPI_ENERGY", as_of: "2026-04-01", latest: 410, chg_3m_pct: 3, chg_12m_pct: 6, history: [] },
        rbnz_commodity_tot: { series_id: "RBNZ:COMMODITY_TOT_IDX", as_of: "2026-04-01", latest: 104.2, chg_3m_pct: 2.1, chg_12m_pct: 7.4, history: [] }
      },
      "2026-04-17"
    )
    expect(snbReceipt.steps.some((s) => s.seriesId === "RBNZ:COMMODITY_TOT_IDX")).toBe(true)

    const glossaryCases: readonly (readonly [string, string])[] = [
      ["RBNZ:OCR", "g7_cb_pricing_matrix"],
      ["RBNZ:COMMODITY_TOT_IDX", "fx_terms_of_trade_icp_bcpi"],
      ["FXG8:POLICY_DIFFUSION_PCT", "nelson_siegel_fx_curve"],
      ["SNB:SIGHT_DEPOSITS_TOTAL", "snb_sight_deposits"],
      ["RBA:ICP_BULK_USD", "fx_terms_of_trade_icp_bcpi"],
      ["BOC:BCPI_TOTAL", "fx_terms_of_trade_icp_bcpi"],
      ["MOF_BOJ:TANKAN_LARGE_MFG_DI", "boj_tankan_di"]
    ]
    for (const [sid, expectedKey] of glossaryCases) {
      expect(resolveSeriesGlossaryKey(sid)).toBe(expectedKey)
      expect(WATCH_GLOSSARY[expectedKey]).toBeDefined()
    }
  })
})

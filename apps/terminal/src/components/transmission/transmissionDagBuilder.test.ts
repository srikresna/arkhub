import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type {
  AssetImpactItem,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse,
  WatchQuantWorkbenchResponse,
  WatchSeriesBundleEntry
} from "@/lib/api"
import { buildMacroTransmissionDag, computeVisibleGraphState, mapShapleyFactorToPipe } from "./transmissionDagBuilder"
import { TRANSMISSION_CORE_ASSETS, type TransmissionDagInput } from "./transmissionTypes"

function makePoints(start: number, step: number, count = 25): readonly (readonly [string, number])[] {
  return Array.from({ length: count }, (_, i) => [`2026-11-${String(i + 1).padStart(2, "0")}`, Number((start + step * i).toFixed(4))] as const)
}

function makeBundle(start: number, step: number, count = 25): WatchSeriesBundleEntry {
  const points = makePoints(start, step, count)
  const last = points[points.length - 1]!
  return { latest: { ts: last[0], value: last[1] }, points }
}

function makeAsset(
  symbol: string,
  name: string,
  group: AssetImpactItem["group"],
  score: number,
  verdict: AssetImpactItem["verdict"],
  totalR2Pct: number,
  factors: readonly (readonly [string, number, number])[],
  extras?: Partial<AssetImpactItem>
): AssetImpactItem {
  return {
    symbol, name, group, score, verdict,
    tailwind_count: verdict === "TAILWIND" ? 3 : 1,
    headwind_count: verdict === "HEADWIND" ? 3 : 1,
    verdict_id: verdict, verdict_en: verdict,
    price_eod: { source_symbol: symbol, as_of: "2026-12-15", close: 100, chg_1d_pct: 0.4, chg_5d_pct: 1.1, chg_20d_pct: score / 10, range_52w_pos_pct: 62, sparkline_30d: makePoints(100, 0.5, 25) },
    active_drivers_now: {
      window_days: 90, half_life_days: 18, total_r2: totalR2Pct / 100, total_r2_pct: totalR2Pct, as_of: "2026-12-15", excluded_own_vol: [], dxy_source: "PRICE:DXY",
      factors: factors.map(([id, share_pct, ewma_beta], idx) => ({
        id, label: id, shapley_r2: Number(((totalR2Pct / 100) * (share_pct / 100)).toFixed(4)),
        shapley_r2_pct: Number(((totalR2Pct * share_pct) / 100).toFixed(1)), share_pct, ewma_beta,
        ewma_corr: ewma_beta >= 0 ? 0.55 : -0.55, rank: idx === 0 ? "ACTIVE_DOMINANT" : "SECONDARY"
      }))
    },
    drivers: [],
    ...extras
  }
}

function buildRichFixture(overrides?: {
  readonly goldParadoxActive?: boolean
  readonly stockBondRegime?: "INFLATION_SUPPLY" | "INFLATION_POSITIVE" | "GROWTH_HEDGE" | "NEUTRAL"
  readonly sofrIorbBp?: number
  readonly cashDrainFlag?: boolean
  readonly es1GexRegime?: "NEG_GAMMA" | "POS_GAMMA"
  readonly jkRegime?: string
}): TransmissionDagInput {
  const seriesBundles: Record<string, WatchSeriesBundleEntry> = {
    "FRED:GDPNOW": makeBundle(2.1, 0.02),
    "FRED:CFNAIMA3": makeBundle(0.1, 0.01),
    "FRED:T5YIFR": makeBundle(2.25, 0.008),
    "FRED:T10YIE": makeBundle(2.2, 0.009),
    "FRED:DCOILWTICO": makeBundle(71, 0.25),
    "FRED:DGS2": makeBundle(4.1, 0.012),
    "FRED:DFII10": makeBundle(1.85, 0.01),
    "NYFED:ACMTP10": makeBundle(0.35, 0.01),
    "FRED:T10Y2Y": makeBundle(0.15, 0.005),
    "FRED:BAMLH0A0HYM2": makeBundle(3.1, 0.02),
    "FEDBOARD:EBP": makeBundle(0.05, 0.005),
    "YAHOO:MOVE": makeBundle(95, 0.4),
    "FRED:VIXCLS": makeBundle(16, 0.2),
    "FRED:VXVCLS": makeBundle(18, 0.1),
    "FRED:DTWEXBGS": makeBundle(124.2, 0.14),
    "FISCAL:DEBT_TOTAL": makeBundle(36100, 15),
    "FISCAL:AUCTION_10Y_DEALER_PCT": makeBundle(14.5, 0.2),
    "IMF:IRFCL_GOLD_TONNES_CHN": makeBundle(2260, 2),
    "PRICE:HG1": makeBundle(4.2, 0.01),
    "PRICE:XAUUSD": makeBundle(2620, 4)
  }

  const macro = {
    regime: {
      regime: { value: 0.42, state: "RISK_ON", ts: "2026-12-15" },
      pillars: { A: { value: 0.85 }, B: { value: -0.65 }, C: { value: 0.55 }, E: { value: -0.4 } },
      quadrant: { current: "REFLATION", growth_z: 0.85, inflation_heat: 0.55 },
      dollar_smile: { latest: 0.72, history: [{ ts: "2026-12-15", value: 0.72 }] }
    },
    curve: null,
    liquidity: { history: Array.from({ length: 25 }, (_, i) => ({ ts: `2026-11-${String(i + 1).padStart(2, "0")}`, walcl_b: 6900 - i * 8, tga_b: 750 + i * 3, rrp_b: 180 - i * 2, net_liquidity_b: 5970 - i * 9 })) },
    volterm: { vix_vix3m: 1.05 },
    fedwatch: null,
    deepBundles: {
      daily_policy_pulse: { jk_shock: { regime: overrides?.jkRegime ?? "PURE_HAWKISH" } },
      daily_liquidity_pulse: {
        status: (overrides?.sofrIorbBp ?? 11) >= 10 ? "ACUTE_SCARCITY" : "ABUNDANT",
        thermometer: { sofr_iorb_bp: overrides?.sofrIorbBp ?? 11, xccy_eurusd_bp: -14.5 },
        cash_drain: { flag: overrides?.cashDrainFlag ?? true, onrrp_b: 92 }
      },
      fiscal_divergence: { summary: { us_fiscal_balance_pct: -6.4, us_fiscal_impulse_pp: 0.8 } },
      fx_g8_institutional: { policy_diffusion: { net_diffusion_pct: 38 } }
    },
    seriesBundles,
    calendar: null, pillarLineage: {}, seriesMeta: [], raw: { soma: [], fiscal: [], calendar: [] }, asOfUtc: "2026-12-15T12:00:00Z"
  } as unknown as WatchMacroResponse

  const specs: readonly (readonly [string, string, AssetImpactItem["group"], number, AssetImpactItem["verdict"], number, readonly (readonly [string, number, number])[]])[] = [
    ["XAUUSD", "Gold", "METALS", 32, "TAILWIND", 62, [["real_yield_10y", 48, -0.62], ["dxy_daily", 32, -0.58], ["hy_oas", 12, 0.25], ["oil_cl1", 8, 0.14]]],
    ["XAGUSD", "Silver", "METALS", 20, "TAILWIND", 54, [["dxy_daily", 52, -0.71], ["real_yield_10y", 34, -0.45], ["hy_oas", 14, -0.22]]],
    ["HG1", "Copper", "METALS", 18, "TAILWIND", 46, [["dxy_daily", 44, -0.52], ["hy_oas", 36, -0.49], ["yield_2y", 20, 0.31]]],
    ["CL1", "WTI Crude", "ENERGY", 24, "TAILWIND", 42, [["dxy_daily", 40, -0.44], ["hy_oas", 35, -0.38], ["breakeven_10y", 25, 0.61]]],
    ["BZ1", "Brent Crude", "ENERGY", 19, "TAILWIND", 40, [["dxy_daily", 45, -0.41], ["hy_oas", 35, -0.35], ["breakeven_10y", 20, 0.54]]],
    ["ES1", "S&P 500", "INDICES", -28, "HEADWIND", 68, [["real_yield_10y", 42, -0.55], ["hy_oas", 38, -0.68], ["dxy_daily", 20, -0.33]]],
    ["NQ1", "Nasdaq 100", "INDICES", -34, "HEADWIND", 71, [["real_yield_10y", 54, -0.78], ["hy_oas", 28, -0.51], ["dxy_daily", 18, -0.29]]],
    ["YM1", "Dow Jones", "INDICES", -12, "MIXED", 52, [["hy_oas", 48, -0.61], ["real_yield_10y", 32, -0.35], ["dxy_daily", 20, -0.24]]],
    ["DXY", "US Dollar Index", "FX", 35, "TAILWIND", 58, [["real_yield_10y", 64, 0.72], ["yield_2y", 26, 0.58], ["hy_oas", 10, 0.18]]],
    ["EURUSD", "Euro / USD", "FX", -31, "HEADWIND", 74, [["dxy_daily", 72, -0.92], ["real_yield_10y", 18, -0.41], ["hy_oas", 10, -0.21]]],
    ["GBPUSD", "British Pound / USD", "FX", -18, "HEADWIND", 60, [["dxy_daily", 66, -0.81], ["hy_oas", 22, -0.39], ["real_yield_10y", 12, -0.28]]],
    ["USDJPY", "USD / Japanese Yen", "FX", 28, "TAILWIND", 66, [["real_yield_10y", 52, 0.67], ["dxy_daily", 38, 0.64], ["vix_vol", 10, -0.31]]],
    ["BTCUSD", "Bitcoin", "CRYPTO", -26, "HEADWIND", 51, [["net_liq", 46, 0.82], ["dxy_daily", 32, -0.61], ["hy_oas", 14, -0.44], ["real_yield_10y", 8, -0.22]]],
    ["ETHUSD", "Ethereum", "CRYPTO", -22, "HEADWIND", 48, [["net_liq", 42, 0.77], ["dxy_daily", 36, -0.59], ["hy_oas", 22, -0.48]]]
  ]

  const assets = specs.map(([sym, name, grp, sc, verd, r2, facs]) =>
    makeAsset(sym, name, grp, sc, verd, r2, facs, sym === "XAUUSD"
      ? { metals_regime_context: { study_id: "RQ-12", bias: "DEFENSIVE", defensive_long_overlay_active: true, quadrant: "REFLATION", deflation_active: false, ebp_pp: 0.22, ebp_threshold_pp: 0.5, ebp_stress_active: false, triggers: ["FISCAL"], pillars_weights_modified: false, held_drivers: [], sample_maturity_gate_months: 12, summary_id: "", summary_en: "", hold_note_id: "", hold_note_en: "" } }
      : sym === "BTCUSD"
        ? { crypto_risk_context: { study_id: "RQ-04", annualization_days: 365, target_vol_pct: 20, realized_vol_20d_pct: 58, vol_scale: 0.34, pillar_f_z: -1.4, pillar_f_threshold: -1.0, pillar_f_veto: true, g3_delta_13w_b: -180, g3_threshold_b: -100, g3_veto: true, veto_active: true, veto_reasons: ["LIQ_VETO"], posture: "DEFENSIVE", effective_long_scale: 0, headwind_policy: "CAP", headwind_max_short_scale: 0.5, headwind_vol_scaled_short_cap: 0.3, summary_id: "", summary_en: "", headwind_note_id: "", headwind_note_en: "" } }
        : undefined)
  )

  const sbReg = overrides?.stockBondRegime ?? "INFLATION_SUPPLY"
  const correlations = {
    asOf: "2026-12-15", cached: true, computedAtUtc: "2026-12-15T12:00:00Z", assets: [...TRANSMISSION_CORE_ASSETS],
    correlations: { w20: [], w60: [], w252: [], delta20vs252: [], regimeBreaks: [{ assetA: "XAUUSD", assetB: "ES1", corr20: 0.48, corr60: 0.42, corr252: -0.18, delta: 0.66, signFlip: true }] },
    macroBetas: { factors: ["DXY", "DFII10", "DGS2", "T10YIE", "HY_OAS", "CL1", "VIX", "NET_LIQ"], windowDays: 60, cells: TRANSMISSION_CORE_ASSETS.map(() => Array.from({ length: 8 }, () => ({ beta: -0.25, r2: 0.18, n: 60 }))), matrix: TRANSMISSION_CORE_ASSETS.map(() => [-0.4, -0.35, -0.2, 0.15, -0.3, 0.1, -0.25, 0.42]) },
    multivariateMacroBetas: { method: "multivariate_ridge_ols", lambda: 1e-6, windowDays: 60, assets: [...TRANSMISSION_CORE_ASSETS], factors: ["DXY", "DFII10", "DGS2", "T10YIE", "HY_OAS", "CL1", "VIX", "NET_LIQ"], cells: TRANSMISSION_CORE_ASSETS.map(() => Array.from({ length: 8 }, () => ({ beta: -0.22, r2: 0.55, n: 60 }))), matrix: TRANSMISSION_CORE_ASSETS.map(() => [-0.41, -0.33, -0.18, 0.12, -0.29, 0.08, -0.21, 0.39]), r2ByAsset: Object.fromEntries(TRANSMISSION_CORE_ASSETS.map((s) => [s, 0.55])), nByAsset: Object.fromEntries(TRANSMISSION_CORE_ASSETS.map((s) => [s, 60])) },
    stockBondBeta: { beta60d: sbReg === "GROWTH_HEDGE" ? -0.28 : 0.34, beta252d: -0.22, realYieldBeta60d: 0.29, breakevenCorr60d: 0.18, regime: sbReg, summaryId: "", summaryEn: "" },
    goldSafeHavenParadox: { corrXauEs1_20d: 0.48, corrXauEs1_60d: 0.42, corrXauEs1_252d: -0.15, status: overrides?.goldParadoxActive === false ? "NORMAL" : "EXPLOSIVE_PARADOX", paradoxActive: overrides?.goldParadoxActive ?? true, severity: overrides?.goldParadoxActive === false ? "NORMAL" : "PARADOX", bsadfProxyXau: 2.6, bsadfProxyEs1: 1.1, bsadfXauExplosive: overrides?.goldParadoxActive ?? true, noteId: "", noteEn: "" },
    systemicRisk: { absorptionRatio: { current: 0.78, deltaArZ: 1.8, fragilityAlert: true, topK: 3, nAssets: 14, history: [] }, turbulence: { current: 24.5, normalizedDt: 1.75, correlationSurprise: 1.62, percentile: 94.2, regimeShiftAlert: true, history: [] } },
    spillover: { hubs: ["ES1", "DFII10", "DXY", "XAUUSD", "CL1", "HY_OAS", "BTCUSD", "VIX"], horizon: 10, windowDays: 200, tci: 64.5, from: { ES1: 58, DFII10: 44, DXY: 41, XAUUSD: 55, CL1: 48, HY_OAS: 51, BTCUSD: 62, VIX: 53 }, to: { ES1: 50, DFII10: 54, DXY: 59, XAUUSD: 40, CL1: 42, HY_OAS: 55, BTCUSD: 46, VIX: 66 }, net: { ES1: -8, DFII10: 10, DXY: 18, XAUUSD: -15, CL1: -6, HY_OAS: 4, BTCUSD: -16, VIX: 13 }, matrix: [], topTransmitter: { hub: "DXY", net: 18 }, topReceiver: { hub: "BTCUSD", net: -16 } }
  } as unknown as WatchQuantCorrelationResponse

  const gexCta: WatchGexCtaResponse = {
    available: true, asOfUtc: "2026-12-15T12:00:00Z", gexCta: null, cta: null, executionLadder: null, rvMatrix: null, deribitSummary: null,
    gex: { products: { ES1: { symbol: "ES1", status: "ok", regime: overrides?.es1GexRegime ?? "NEG_GAMMA", netGexUsd1Pct: (overrides?.es1GexRegime ?? "NEG_GAMMA") === "NEG_GAMMA" ? -640_000_000 : 410_000_000 } } }
  }

  const decisionSheet: WatchDecisionSheetResponse = {
    available: true, asOfUtc: "2026-12-15T12:00:00Z", decisionSheet: null, openBookSummary: null,
    items: [
      { symbol: "XAUUSD", bucket: "TOP_LONGS", maxRiskScalar: 1.0, vetoActive: false },
      { symbol: "ES1", bucket: "TOP_SHORTS", maxRiskScalar: 0.75, vetoActive: false },
      { symbol: "BTCUSD", bucket: "FLAT_VETOED", maxRiskScalar: 0, vetoActive: true },
      { symbol: "EURUSD", bucket: "TOP_SHORTS", maxRiskScalar: 0.8, vetoActive: false },
      { symbol: "CL1", bucket: "WAIT_PULLBACK", maxRiskScalar: 0.5, vetoActive: false }
    ]
  }

  const workbench = {
    rollingShapley: null, rollingShapleyAsOfUtc: null, eventStudies: null, eventStudiesAsOfUtc: null, walkforwardAudit: null, walkforwardAuditAsOfUtc: null, alfredRevisions: null, alfredRevisionsAsOfUtc: null,
    liquidityCycle: { asOf: "2026-12-15", index: 38.4, momentum13w: -6.2, phase: "TURBULENCE", subPillars: { cbBalanceSheet: 40, repoPlumbing: 32, privateCredit: 43 }, weights: { cbBalanceSheet: 0.4, repoPlumbing: 0.3, privateCredit: 0.3 }, history: [] },
    pitArchiveAvailable: true, pitArchiveAsOfUtc: "2026-12-15T00:00:00Z", signalSeriesIds: [], signalSeriesMeta: []
  } as unknown as WatchQuantWorkbenchResponse

  return { macro, seriesBundles, assets, workbench, correlations, gexCta, decisionSheet }
}

describe("transmissionDagBuilder — Empirical 4-Layer Institutional Causal DAG", () => {
  test("maps exact live Shapley & Ridge factor IDs into the 4 L2 transmission pipes", () => {
    expect(mapShapleyFactorToPipe("real_yield_10y")).toBe("l2_rates")
    expect(mapShapleyFactorToPipe("yield_2y")).toBe("l2_rates")
    expect(mapShapleyFactorToPipe("breakeven_10y")).toBe("l2_rates")
    expect(mapShapleyFactorToPipe("DFII10")).toBe("l2_rates")
    expect(mapShapleyFactorToPipe("net_liq")).toBe("l2_liquidity")
    expect(mapShapleyFactorToPipe("NET_LIQ")).toBe("l2_liquidity")
    expect(mapShapleyFactorToPipe("hy_oas")).toBe("l2_credit")
    expect(mapShapleyFactorToPipe("vix_vol")).toBe("l2_credit")
    expect(mapShapleyFactorToPipe("HY_OAS")).toBe("l2_credit")
    expect(mapShapleyFactorToPipe("dxy_daily")).toBe("l2_fx")
    expect(mapShapleyFactorToPipe("DXY")).toBe("l2_fx")
  })

  test("builds 4 impulses, 4 pipes (keeping FRED:DTWEXBGS), 4 gates, 5 compact clusters, and all 14 core assets", () => {
    const dag = buildMacroTransmissionDag(buildRichFixture())
    expect(dag.impulses.map((n) => n.id)).toEqual(["l1_growth", "l1_inflation", "l1_policy", "l1_fiscal"])
    expect(dag.pipes.map((n) => n.id)).toEqual(["l2_rates", "l2_liquidity", "l2_credit", "l2_fx"])
    expect(dag.gates.map((n) => n.id)).toEqual(["r1_stock_bond", "r2_gold_paradox", "r3_reserve_knee", "r4_gex_cta"])
    expect(dag.compactAssets.map((n) => n.id)).toEqual(["l4_xau", "l4_eq", "l4_btc", "l4_g8fx", "l4_comm"])
    expect(dag.fullCoreAssets.map((a) => a.symbol)).toEqual([...TRANSMISSION_CORE_ASSETS])

    const fxPipe = dag.pipes.find((p) => p.id === "l2_fx")!
    expect(fxPipe.seriesId).toBe("FRED:DTWEXBGS")
    expect(fxPipe.gfevdNet).toBe(18)
    expect(fxPipe.gfevdRole).toBe("TX")
    expect(fxPipe.sparkline20d.length).toBeGreaterThanOrEqual(15)
    expect(dag.impulses.find((n) => n.id === "l1_policy")!.shockTag).toContain("HAWKISH")
    expect(dag.compactAssets.find((c) => c.id === "l4_eq")!.subTag).toBe("NQ1")
  })

  test("computes Executive Synthesis Header with real GFEVD TX, TCI, Dalio quadrant, Stock-Bond, Reserve status, and Macro R2", () => {
    const dag = buildMacroTransmissionDag(buildRichFixture())
    expect(dag.synthesis.dominantPipe.pipeId).toBe("l2_fx")
    expect(dag.synthesis.dominantPipe.gfevdNetTx).toBe(18)
    expect(dag.synthesis.dominantPipe.tci).toBe(64.5)
    expect(dag.synthesis.regimeLens.dalioQuadrant).toBe("REFLATION")
    expect(dag.synthesis.regimeLens.stockBondBeta60d).toBe(0.34)
    expect(dag.synthesis.regimeLens.stockBondRegime).toBe("INFLATION_SUPPLY")
    expect(dag.synthesis.regimeLens.reserveStatus).toBe("Scarce")
    expect(dag.synthesis.regimeLens.sofrIorbBp).toBe(11)
    expect(dag.synthesis.regimeBreaks.activeCount).toBe(4)
    expect(dag.synthesis.macroR2Confidence.sampleCount).toBe(14)
    expect(dag.synthesis.macroR2Confidence.avgR2Pct).toBeGreaterThan(50)
    expect(dag.synthesis.macroR2Confidence.medianR2Pct).toBeGreaterThan(50)
    expect(dag.synthesis.macroR2Confidence.regime).toBe("MACRO_DRIVEN")
  })

  test("weights L2->L4 edges by real Shapley share_pct, marks Gold Paradox & Stock-Bond regime breaks, and sets GEX amplifier", () => {
    const dag = buildMacroTransmissionDag(buildRichFixture({ stockBondRegime: "INFLATION_POSITIVE" }))
    const ratesToXau = dag.edges.find((e) => e.source === "l2_rates" && e.target === "l4_xau")!
    expect(ratesToXau.shapleySharePct).toBe(56)
    expect(ratesToXau.weightSource).toBe("shapley_r2")
    expect(ratesToXau.isRegimeBreak).toBe(true)
    expect(ratesToXau.polarity).toBe("regime_break")
    expect(ratesToXau.isDominant).toBe(true)
    expect(ratesToXau.gateIds).toContain("r2_gold_paradox")

    const ratesToEs1 = dag.edges.find((e) => e.source === "l2_rates" && e.target === "l4_eq")!
    expect(ratesToEs1.shapleySharePct).toBe(42)
    expect(ratesToEs1.isRegimeBreak).toBe(true)
    expect(ratesToEs1.polarity).toBe("regime_break")
    expect(ratesToEs1.isAmplified).toBe(true)
    expect(ratesToEs1.gateIds).toContain("r1_stock_bond")
    expect(ratesToEs1.gateIds).toContain("r4_gex_cta")

    const liqToBtc = dag.edges.find((e) => e.source === "l2_liquidity" && e.target === "l4_btc")!
    expect(liqToBtc.shapleySharePct).toBe(46)
    expect(liqToBtc.isDominant).toBe(true)
    expect(liqToBtc.gateIds).toContain("r3_reserve_knee")

    const creditToXau = dag.edges.find((e) => e.source === "l2_credit" && e.target === "l4_xau")!
    expect(creditToXau.shapleySharePct).toBe(12)
    expect(creditToXau.isDominant).toBe(false)
  })

  test("clears regime breaks when Gold Paradox, Stock-Bond, Reserve Knee, and GEX/Systemic are calm", () => {
    const fixture = buildRichFixture({ goldParadoxActive: false, stockBondRegime: "GROWTH_HEDGE", sofrIorbBp: 1, cashDrainFlag: false, es1GexRegime: "POS_GAMMA", jkRegime: "GROWTH_SHOCK" })
    const corr = fixture.correlations as unknown as Record<string, unknown>
    corr.systemicRisk = {
      absorptionRatio: { current: 0.55, deltaArZ: 0.1, fragilityAlert: false, topK: 3, nAssets: 14, history: [] },
      turbulence: { current: 8.2, normalizedDt: 0.6, correlationSurprise: 0.9, percentile: 40, regimeShiftAlert: false, history: [] }
    }
    const dag = buildMacroTransmissionDag(fixture)
    expect(dag.synthesis.regimeBreaks.activeCount).toBe(0)
    expect(dag.synthesis.regimeLens.reserveStatus).toBe("Ample")
    expect(dag.gates.every((g) => g.status !== "BREAK")).toBe(true)
    expect(dag.edges.find((e) => e.source === "l2_rates" && e.target === "l4_xau")!.isRegimeBreak).toBe(false)
  })

  test("computes visible graph state for Top-K pruning, channel filters, and focused node or gate locking", () => {
    const dag = buildMacroTransmissionDag(buildRichFixture())
    const defaultVis = computeVisibleGraphState(dag, "all_active", null)
    const domEdge = dag.edges.find((e) => e.source === "l2_rates" && e.target === "l4_xau")!
    const weakEdge = dag.edges.find((e) => e.source === "l2_credit" && e.target === "l4_xau")!
    expect(defaultVis.edgeOpacity[domEdge.id]).toBe(1)
    expect(defaultVis.edgeOpacity[weakEdge.id]).toBe(0.1)

    const fxFilter = computeVisibleGraphState(dag, "fx", null)
    expect(fxFilter.nodeOpacity["l2_fx"]).toBe(1)
    expect(fxFilter.nodeOpacity["l2_credit"]).toBe(0.12)

    const breakFilter = computeVisibleGraphState(dag, "regime_breaks", null)
    expect(breakFilter.edgeOpacity[domEdge.id]).toBe(1)
    expect(breakFilter.edgeOpacity[weakEdge.id]).toBe(0.12)

    const lockedPolicy = computeVisibleGraphState(dag, "all_active", "l1_policy")
    expect(lockedPolicy.nodeOpacity["l1_policy"]).toBe(1)
    expect(lockedPolicy.nodeOpacity["l2_rates"]).toBe(1)
    expect(lockedPolicy.nodeOpacity["l2_liquidity"]).toBe(1)
    expect(lockedPolicy.nodeOpacity["l1_growth"]).toBe(0.12)

    const lockedGate = computeVisibleGraphState(dag, "all_active", "r2_gold_paradox")
    expect(lockedGate.nodeOpacity["r2_gold_paradox"]).toBe(1)
    expect(lockedGate.nodeOpacity["l4_xau"]).toBe(1)
    expect(lockedGate.nodeOpacity["l4_btc"]).toBe(0.12)

    const lockedXau = computeVisibleGraphState(dag, "all_active", "l4_xau")
    expect(lockedXau.nodeOpacity["l4_xau"]).toBe(1)
    expect(lockedXau.nodeOpacity["l2_rates"]).toBe(1)
    expect(lockedXau.nodeOpacity["l2_fx"]).toBe(1)
    expect(lockedXau.nodeOpacity["l2_liquidity"]).toBe(0.12)
    expect(lockedXau.nodeOpacity["l2_credit"]).toBe(0.12)
  })

  test("degrades gracefully with zero NaN/Infinity on empty input or preview-mode malformed quantCorrelation payload", () => {
    const emptyDag = buildMacroTransmissionDag({})
    expect(emptyDag.impulses.length).toBe(4)
    expect(emptyDag.pipes.length).toBe(4)
    expect(emptyDag.gates.length).toBe(4)
    expect(emptyDag.compactAssets.length).toBe(5)
    expect(emptyDag.fullCoreAssets.length).toBe(14)

    const previewDag = buildMacroTransmissionDag({ correlations: { key: "quant:correlation", payload: null } })
    expect(previewDag.synthesis.dominantPipe.gfevdNetTx).toBeNull()
    expect(previewDag.synthesis.dominantPipe.tci).toBeNull()
    expect(previewDag.synthesis.macroR2Confidence.regime).toBe("UNAVAILABLE")
    for (const edge of previewDag.edges) {
      expect(Number.isFinite(edge.strokeWidth)).toBe(true)
      expect(edge.strokeWidth).toBeGreaterThan(0)
      expect(edge.shapleySharePct).toBeNull()
    }
    const serialized = JSON.stringify(previewDag)
    expect(serialized).not.toContain("NaN")
    expect(serialized).not.toContain("Infinity")
  })

  test("wires decision sheet action buckets, risk scalars, vetoes, and bilingual inspector entries", () => {
    const dag = buildMacroTransmissionDag(buildRichFixture())
    const btcRow = dag.fullCoreAssets.find((a) => a.symbol === "BTCUSD")!
    expect(btcRow.actionBucket).toBe("FLAT_VETOED")
    expect(btcRow.maxRiskScalar).toBe(0)
    expect(btcRow.vetoActive).toBe(true)
    expect(btcRow.topPipeId).toBe("l2_liquidity")
    const xauRow = dag.fullCoreAssets.find((a) => a.symbol === "XAUUSD")!
    expect(xauRow.actionBucket).toBe("TOP_LONGS")
    expect(xauRow.vetoActive).toBe(false)
    expect(xauRow.beta60Vs252Flip).toBe(true)

    const fxVetoFixture = buildRichFixture()
    const eurAsset = (fxVetoFixture.assets as AssetImpactItem[]).find((a) => a.symbol === "EURUSD")!
    ;(eurAsset as unknown as Record<string, unknown>).fx_risk_context = { carry_veto_active: true }
    const clSheet = (fxVetoFixture.decisionSheet!.items as Record<string, unknown>[]).find((i) => i.symbol === "CL1")!
    clSheet.maxRiskScalar = 0
    const fxVetoDag = buildMacroTransmissionDag(fxVetoFixture)
    expect(fxVetoDag.fullCoreAssets.find((a) => a.symbol === "EURUSD")!.vetoActive).toBe(true)
    expect(fxVetoDag.fullCoreAssets.find((a) => a.symbol === "CL1")!.vetoActive).toBe(true)

    const uniOnlyDag = buildMacroTransmissionDag({
      correlations: {
        assets: ["BTCUSD", "XAUUSD"],
        macroBetas: {
          factors: ["DXY", "NET_LIQ"],
          windowDays: 60,
          cells: [
            [{ beta: -0.2, r2: 0.1, n: 60 }, { beta: 0.8, r2: 0.4, n: 60 }],
            [{ beta: -0.7, r2: 0.45, n: 60 }, { beta: 0.1, r2: 0.05, n: 60 }]
          ],
          matrix: [[-0.2, 0.8], [-0.7, 0.1]]
        }
      }
    })
    const btcUni = uniOnlyDag.fullCoreAssets.find((a) => a.symbol === "BTCUSD")!
    expect(btcUni.pipeShares.l2_liquidity).toBe(80)
    expect(btcUni.pipeShares.l2_fx).toBe(20)
    const xauUni = uniOnlyDag.fullCoreAssets.find((a) => a.symbol === "XAUUSD")!
    expect(xauUni.pipeShares.l2_fx).toBe(90)
    expect(xauUni.pipeShares.l2_liquidity).toBe(10)

    for (const node of [...dag.impulses, ...dag.pipes, ...dag.gates, ...dag.compactAssets]) {
      const insp = dag.inspectorById[node.id]
      expect(insp).toBeDefined()
      expect(insp!.beginnerId.length).toBeGreaterThan(10)
      expect(insp!.beginnerEn.length).toBeGreaterThan(10)
    }
    for (const edge of dag.edges) expect(dag.inspectorById[edge.id]).toBeDefined()
  })

  test("includes all extended assets beyond 14 core assets with driver-to-pipe fallback and dynamic L4 cluster membership", () => {
    const base = buildRichFixture()
    const extendedAssets: AssetImpactItem[] = [
      ...(base.assets ?? []),
      {
        symbol: "XPTUSD",
        name: "Platinum",
        group: "METALS",
        score: 22,
        verdict: "TAILWIND",
        tailwind_count: 3,
        headwind_count: 1,
        verdict_id: "Tailwind",
        verdict_en: "Tailwind",
        drivers: [
          { id: "real_yield", domain: "MACRO", label: "Real Yield", reading: "2.0%", impact: 1, weight: 2.5, reason_id: "r", reason_en: "r", link_series: "FRED:DFII10" },
          { id: "broad_usd", domain: "MACRO", label: "Broad USD", reading: "123", impact: 1, weight: 1.5, reason_id: "r", reason_en: "r", link_series: "FRED:DTWEXBGS" }
        ]
      },
      {
        symbol: "RTY1",
        name: "Russell 2000",
        group: "INDICES",
        score: -18,
        verdict: "HEADWIND",
        tailwind_count: 1,
        headwind_count: 3,
        verdict_id: "Headwind",
        verdict_en: "Headwind",
        drivers: [
          { id: "hy_oas", domain: "MACRO", label: "HY OAS", reading: "4.1%", impact: -1, weight: 3.0, reason_id: "r", reason_en: "r", link_series: "FRED:BAMLH0A0HYM2" }
        ]
      },
      {
        symbol: "EURJPY",
        name: "Euro / Yen",
        group: "FX_CROSS",
        score: 31,
        verdict: "TAILWIND",
        tailwind_count: 4,
        headwind_count: 1,
        verdict_id: "Tailwind",
        verdict_en: "Tailwind",
        fx_risk_context: { carry_veto_active: false } as AssetImpactItem["fx_risk_context"],
        drivers: [
          { id: "fx_carry", domain: "MACRO", label: "FX Carry", reading: "+2.8%", impact: 1, weight: 2.0, reason_id: "r", reason_en: "r", link_series: "FRED:DTWEXBGS" },
          { id: "vix_risk", domain: "FLOW", label: "VIX", reading: "18", impact: 1, weight: 1.0, reason_id: "r", reason_en: "r", link_series: "FRED:VIXCLS" }
        ]
      },
      {
        symbol: "AUDUSD",
        name: "Aussie / USD",
        group: "FX",
        score: -12,
        verdict: "MIXED",
        tailwind_count: 2,
        headwind_count: 2,
        verdict_id: "Mixed",
        verdict_en: "Mixed",
        drivers: []
      }
    ]
    const dag = buildMacroTransmissionDag({ ...base, assets: extendedAssets })
    expect(dag.fullCoreAssets.length).toBe(18)
    expect(dag.fullCoreAssets.filter((r) => r.isCore).length).toBe(14)
    expect(dag.fullCoreAssets.filter((r) => !r.isCore).length).toBe(4)

    const xpt = dag.fullCoreAssets.find((r) => r.symbol === "XPTUSD")!
    expect(xpt.isCore).toBe(false)
    expect(xpt.topPipeId).toBe("l2_rates")
    expect(xpt.pipeShares.l2_rates).toBeGreaterThan(50)

    const rty = dag.fullCoreAssets.find((r) => r.symbol === "RTY1")!
    expect(rty.topPipeId).toBe("l2_credit")
    expect(rty.pipeShares.l2_credit).toBe(100)

    const eurjpy = dag.fullCoreAssets.find((r) => r.symbol === "EURJPY")!
    expect(eurjpy.group).toBe("FX_CROSS")
    expect(eurjpy.topPipeId).toBe("l2_fx")
    expect(eurjpy.isDisplayOnly).toBe(true)

    expect(dag.compactAssets.find((c) => c.id === "l4_xau")!.members).toContain("XPTUSD")
    expect(dag.compactAssets.find((c) => c.id === "l4_eq")!.members).toContain("RTY1")
    expect(dag.compactAssets.find((c) => c.id === "l4_g8fx")!.members).toContain("EURJPY")
    expect(dag.compactAssets.find((c) => c.id === "l4_g8fx")!.members).toContain("AUDUSD")
  })

  test("enforces <= 650 LOC and zero comments in transmission engine files", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const name of ["transmissionTypes.ts", "transmissionAssetRows.ts", "transmissionDagBuilder.ts", "transmissionDagBuilder.test.ts"]) {
      const content = readFileSync(resolve(import.meta.dir, name), "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})

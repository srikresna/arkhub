import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import { WATCH_GLOSSARY, type CroPortfolioRiskResult } from "@phark/shared"
import {
  buildChinaCreditImpulseReceipt,
  buildCroMeucciPcaReceipt,
  buildCtaVolControlReceipt,
  buildG7CbMatrixReceipt,
  buildGexReceipt,
  buildMacroFairValueReceipt,
  receiptToCsv,
  receiptToMarkdown
} from "./auditReceipts"
import { getSeriesPolarity, isDeltaFavorable } from "./seriesPolarity"
import { resolveSeriesGlossaryKey } from "../components/funnel/ProvenanceDrawer"

function makeMockCroPortfolio(): CroPortfolioRiskResult {
  return {
    accountEquityUsd: 250_000,
    grossNotionalUsd: 375_000,
    netNotionalUsd: 125_000,
    grossLeverageRatio: 1.5,
    netLeverageRatio: 0.5,
    totalBookHeatUsd: 5_000,
    totalBookHeatPct: 2.0,
    positionCount: 2,
    observationDays: 252,
    positions: [
      {
        symbol: "ES1",
        direction: "LONG",
        signedNotionalUsd: 250_000,
        absNotionalUsd: 250_000,
        equityWeight: 1.0,
        riskUsd: 3_000,
        riskPct: 1.2,
        standaloneVolAnnPct: 16.5,
        marginalVar95_5dPct: 3.1,
        componentVar95_5dPct: 3.1,
        componentVar95_5dUsd: 7_750,
        componentVar95_20dPct: 6.2,
        componentVar95_20dUsd: 15_500,
        componentVarPct: 68.4,
        tradeCount: 1
      },
      {
        symbol: "USDJPY",
        direction: "SHORT",
        signedNotionalUsd: -125_000,
        absNotionalUsd: 125_000,
        equityWeight: -0.5,
        riskUsd: 2_000,
        riskPct: 0.8,
        standaloneVolAnnPct: 11.2,
        marginalVar95_5dPct: 2.86,
        componentVar95_5dPct: 1.43,
        componentVar95_5dUsd: 3_575,
        componentVar95_20dPct: 2.86,
        componentVar95_20dUsd: 7_150,
        componentVarPct: 31.6,
        tradeCount: 1
      }
    ],
    pca: {
      assetCount: 2,
      observationDays: 252,
      windowTargetDays: 252,
      shrinkageApplied: true,
      shrinkageAlpha: 0.14,
      conditionNumber: 12.4,
      portfolioDailyVol: 0.0124,
      portfolioAnnualizedVolPct: 19.68,
      nEffShannon: 1.38,
      nEffHhi: 1.29,
      nEffThreshold: 1.5,
      pc1RiskSharePct: 79.4,
      concentrationAlert: true,
      concentrationReasons: [
        "Shannon N_eff (1.38) is below diversification floor 1.50 for 2 assets.",
        "PC1 accounts for 79.4% of total portfolio variance (>= 65% cap)."
      ],
      factors: [
        {
          pcIndex: 1,
          id: "PC1",
          eigenvalue: 1.45,
          eigenvalueSharePct: 72.5,
          varianceContribution: 0.000122,
          portfolioRiskShare: 0.794,
          portfolioRiskSharePct: 79.4,
          volWeightedExposure: 0.0092,
          label: "PC1: Global Risk-On (ρ=+0.88 US500)",
          primaryAnchor: "US500",
          primaryAnchorCorr: 0.88,
          anchorCorrelations: [{ anchor: "US500", themeLabel: "Global Risk-On", corr: 0.88 }],
          topLoadings: [
            { symbol: "ES1", loading: 0.7071 },
            { symbol: "USDJPY", loading: -0.7071 }
          ]
        },
        {
          pcIndex: 2,
          id: "PC2",
          eigenvalue: 0.55,
          eigenvalueSharePct: 27.5,
          varianceContribution: 0.000032,
          portfolioRiskShare: 0.206,
          portfolioRiskSharePct: 20.6,
          volWeightedExposure: 0.0076,
          label: "PC2: USD (ρ=+0.61 DXY)",
          primaryAnchor: "DXY",
          primaryAnchorCorr: 0.61,
          anchorCorrelations: [{ anchor: "DXY", themeLabel: "USD", corr: 0.61 }],
          topLoadings: [
            { symbol: "USDJPY", loading: 0.7071 },
            { symbol: "ES1", loading: 0.7071 }
          ]
        }
      ],
      correlationMatrix: [
        [1, -0.45],
        [-0.45, 1]
      ],
      symbols: ["ES1", "USDJPY"]
    },
    var5d: {
      horizonDays: 5,
      historicalMethod: "rolling_window",
      historicalVar95Pct: 4.82,
      historicalVar99Pct: 7.15,
      historicalEs95Pct: 5.91,
      historicalEs99Pct: 8.44,
      historicalVar95Usd: 12_050,
      historicalVar99Usd: 17_875,
      historicalEs95Usd: 14_775,
      historicalEs99Usd: 21_100,
      parametricVar95Pct: 4.56,
      parametricVar99Pct: 6.45,
      parametricEs95Pct: 5.72,
      parametricEs99Pct: 7.39,
      parametricVar95Usd: 11_400,
      parametricVar99Usd: 16_125,
      parametricEs95Usd: 14_300,
      parametricEs99Usd: 18_475
    },
    var20d: {
      horizonDays: 20,
      historicalMethod: "rolling_window",
      historicalVar95Pct: 9.4,
      historicalVar99Pct: 14.1,
      historicalEs95Pct: 11.6,
      historicalEs99Pct: 16.5,
      historicalVar95Usd: 23_500,
      historicalVar99Usd: 35_250,
      historicalEs95Usd: 29_000,
      historicalEs99Usd: 41_250,
      parametricVar95Pct: 9.12,
      parametricVar99Pct: 12.9,
      parametricEs95Pct: 11.44,
      parametricEs99Pct: 14.78,
      parametricVar95Usd: 22_800,
      parametricVar99Usd: 32_250,
      parametricEs95Usd: 28_600,
      parametricEs99Usd: 36_950
    },
    eventVar: {
      windowHours: 72,
      eventCount: 1,
      totalEventVarPct: 1.64,
      totalEventVarUsd: 4_100,
      worstCaseEventVarPct: 1.95,
      worstCaseEventVarUsd: 4_875,
      events: [
        {
          id: "CPI:2026-12-10",
          title: "US CPI YoY",
          eventType: "CPI",
          scheduledAtUtc: "2026-12-10T13:30:00Z",
          hoursUntil: 28,
          corrAdjustedRiskPct: 1.64,
          corrAdjustedRiskUsd: 4_100,
          worstCaseRiskPct: 1.95,
          worstCaseRiskUsd: 4_875,
          assetShocks: [
            { symbol: "ES1", sigmaJPct: 1.35, equityShockPct: 1.35, shockUsd: 3_375 },
            { symbol: "USDJPY", sigmaJPct: 1.2, equityShockPct: 0.6, shockUsd: 1_500 }
          ]
        }
      ]
    },
    preTradeSimulation: null
  }
}

describe("I-101 glass-box calculation receipts", () => {
  test("buildGexReceipt includes Black-76 Gamma/Vanna/Charm, Zero-Gamma Flip, unsigned-OI caveat & inverse 6J/6C/6S note", () => {
    const receipt = buildGexReceipt({
      asOf: "2026-12-06",
      riskFreeRatePct: 4.25,
      selectedSymbol: "USDJPY",
      products: {
        ES1: {
          symbol: "ES1",
          productCode: "ES",
          spotPrice: 6050.5,
          zeroGammaFlip: 5980.0,
          flipDistancePct: 1.18,
          regime: "POS_GAMMA",
          callWall: 6150,
          putWall: 5900,
          putCallOiRatio: 1.12,
          netGexUsd1Pct: 485_000_000,
          netVannaUsd1Vol: 32_000_000,
          netCharmUsd1Day: -14_500_000,
          isInverseQuoted: false
        },
        USDJPY: {
          symbol: "USDJPY",
          productCode: "JPU",
          spotPrice: 151.25,
          zeroGammaFlip: 153.4,
          flipDistancePct: -1.4,
          regime: "NEG_GAMMA",
          callWall: 155.0,
          putWall: 148.5,
          putCallOiRatio: 0.84,
          netGexUsd1Pct: -62_400_000,
          netVannaUsd1Vol: -9_100_000,
          netCharmUsd1Day: 4_200_000,
          isInverseQuoted: true
        }
      }
    })

    expect(receipt.id).toBe("i101-dealer-gex-black76")
    expect(receipt.steps).toHaveLength(2)
    expect(receipt.steps[0].label).toContain("USDJPY/JPU")
    expect(receipt.steps[0].label).toContain("INV 1/K")
    expect(receipt.formula).toContain("Gamma_B76")
    expect(receipt.formula).toContain("Vanna")
    expect(receipt.formula).toContain("Charm")
    expect(receipt.formula).toContain("NetGEX(F_flip) = 0")
    const notesJoined = (receipt.notes ?? []).join(" ")
    expect(notesJoined).toContain("UNSIGNED-OI")
    expect(notesJoined).toContain("6J->USDJPY")
    expect(notesJoined).toContain("6C->USDCAD")
    expect(notesJoined).toContain("6S->USDCHF")
    expect(notesJoined).toContain("/api/watch/gex-cta")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receiptToCsv(receipt)).toContain("i101-dealer-gex-black76")
    expect(receiptToMarkdown(receipt)).toContain("Black-76 Dealer GEX")
  })

  test("buildCtaVolControlReceipt encodes 4-horizon trend, bisection pivots & Vol-Control |r*| trigger", () => {
    const receipt = buildCtaVolControlReceipt({
      asOf: "2026-12-06",
      selectedSymbol: "ES1",
      rows: {
        ES1: {
          cta: {
            compositeScore: 1.32,
            trendState: "STRONG_LONG",
            nextDayPivots: { strongShort: 5620, short: 5790, flat: 5915, long: 6010, strongLong: 6180 }
          },
          volControl: {
            rv10Pct: 11.4,
            rv20Pct: 10.2,
            rv60Pct: 12.1,
            activeRvPct: 12.1,
            leverage: 0.83,
            maxLeverage: 1.5,
            deleverTrigger1dAbsPct: 1.42,
            deltaLeverage2Sigma: -0.18
          }
        }
      }
    })

    expect(receipt.id).toBe("i101-cta-vol-control-pivots")
    expect(receipt.headlineValue).toContain("ES1 CTA +1.32")
    expect(receipt.headlineValue).toContain("|r*| 1.42%")
    expect(receipt.formula).toContain("{20,50,100,200}")
    expect(receipt.formula).toContain("max(RV10,RV20,RV60)")
    expect(receipt.formula).toContain("|r*_{t+1}|")
    expect(receipt.steps[0].rawValue).toContain("Flat 5915.0")
    expect(receipt.steps[0].contribution).toContain("|r*| 1.42%")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receiptToCsv(receipt)).toContain("PRICE:ES1")
  })

  test("buildCroMeucciPcaReceipt audits Correlation PCA, Shannon & HHI N_eff, 5D/20D CVaR & 72h Event-VaR", () => {
    const receipt = buildCroMeucciPcaReceipt({
      asOf: "2026-12-06",
      equitySource: "crm_account",
      portfolio: makeMockCroPortfolio()
    })

    expect(receipt.id).toBe("i101-cro-meucci-pca")
    expect(receipt.headlineValue).toContain("N_eff 1.38")
    expect(receipt.headlineValue).toContain("HHI 1.29")
    expect(receipt.formula).toContain("R = D^{-1} Sigma D^{-1}")
    expect(receipt.formula).toContain("w_vol = D w")
    expect(receipt.formula).toContain("N_eff = exp(-sum(p_k ln p_k))")
    expect(receipt.formula).toContain("N_eff_HHI = 1 / sum(p_k^2)")
    expect(receipt.steps.some((s) => s.label.includes("5D Swing VaR"))).toBe(true)
    expect(receipt.steps.some((s) => s.label.includes("20D Swing VaR"))).toBe(true)
    expect(receipt.steps.some((s) => s.label.includes("72h Portfolio Event-VaR"))).toBe(true)
    expect(receipt.steps.some((s) => s.label.includes("[Component VaR] ES1"))).toBe(true)
    expect((receipt.notes ?? []).join(" ")).toContain("/api/watch/cro/portfolio-risk")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
    expect(receiptToMarkdown(receipt)).toContain("Meucci (2009) Correlation PCA")
  })

  test("buildMacroFairValueReceipt enforces PIT Rolling Ridge, ECM decoupling gate & DGS10 anti-tautology guard", () => {
    const receipt = buildMacroFairValueReceipt({
      asOf: "2026-12-06",
      irp10y: 0.46,
      tipsLiq10yBp: 35.5,
      selectedAnchor: "XAUUSD",
      models: {
        XAUUSD: {
          anchor: "XAUUSD",
          actual: 2650.0,
          fairValue: 2380.0,
          mispricingPct: 11.34,
          fairValueZ: 2.15,
          valuationState: "RICH",
          regimeDecoupled: true,
          activeFactors: ["FRED:DFII10", "PRICE:DXY"],
          ecm: { gamma: -0.002, tGamma: -1.1, halfLifeDays: 346, r2Oos: 0.08, regimeDecoupled: true }
        },
        DGS10: {
          anchor: "DGS10",
          actual: 4.21,
          fairValue: 4.05,
          mispricingBp: 16.0,
          fairValueZ: 0.85,
          valuationState: "FAIR",
          regimeDecoupled: false,
          activeFactors: ["FRED:DGS2", "FRED:CFNAIMA3"],
          ecm: { gamma: -0.032, tGamma: -3.4, halfLifeDays: 21, r2Oos: 0.62, regimeDecoupled: false }
        }
      }
    })

    expect(receipt.id).toBe("i101-macro-fair-value-ridge")
    expect(receipt.headlineValue).toContain("XAUUSD Z_FV +2.15σ")
    expect(receipt.headlineValue).toContain("1/2 Decoupled")
    expect(receipt.formula).toContain("W=504D")
    expect(receipt.formula).toContain("lambda=15")
    expect(receipt.formula).toContain("Delta(e_t) = alpha + gamma * e_{t-1}")
    expect(receipt.steps[0].label).toContain("REGIME DECOUPLED")
    expect(receipt.steps.some((s) => s.seriesId === "CLEVE:IRP_10Y_MODEL")).toBe(true)
    const notesJoined = (receipt.notes ?? []).join(" ")
    expect(notesJoined).toContain("DGS10 ANTI-TAUTOLOGY GUARD")
    expect(notesJoined).toContain("FRED:DFII10")
    expect(notesJoined).toContain("FRED:T10YIE")
    expect(notesJoined).toContain("/api/watch/fair-value")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
  })

  test("buildG7CbMatrixReceipt covers all 7 CB conventions incl. BoE log-DF SVD, BoJ TRR, RBA, BoC, SNB H2..H5 & FedWatch vs Dot Plot", () => {
    const receipt = buildG7CbMatrixReceipt({
      asOf: "2026-12-06",
      banks: [
        {
          bank: "FED",
          currency: "USD",
          currentRate: 4.375,
          nextMeetingDate: "2026-12-09",
          nextMeetingImpliedBp: -18.5,
          pricedBp12m: -75,
          terminalRate: 3.625,
          terminalDate: "2027-09-15",
          policyDivergenceVsFedBp: 0,
          marketMinusDotPlotBp: -25,
          method: "fedwatch"
        },
        {
          bank: "BOE",
          currency: "GBP",
          currentRate: 4.5,
          nextMeetingDate: "2026-12-17",
          nextMeetingImpliedBp: -5.0,
          pricedBp12m: -50,
          terminalRate: 4.0,
          terminalDate: "2027-09-16",
          policyDivergenceVsFedBp: 25,
          method: "boe_log_df_svd"
        },
        {
          bank: "BOJ",
          currency: "JPY",
          currentRate: 0.5,
          nextMeetingDate: "2026-12-18",
          nextMeetingImpliedBp: 12.0,
          pricedBp12m: 40,
          terminalRate: 0.9,
          terminalDate: "2027-10-29",
          policyDivergenceVsFedBp: 115,
          gcRepoBasisBp: -8.5,
          gcRepoSpecialnessFlag: true,
          method: "boj_jsda_trr"
        }
      ]
    })

    expect(receipt.id).toBe("i101-g7-cb-pricing-matrix")
    expect(receipt.headlineValue).toContain("FED 12M -75 bp")
    expect(receipt.formula).toContain("-ln DF(T_k)")
    expect(receipt.formula).toContain("BoE continuous log-DF SVD")
    expect(receipt.formula).toContain("JSDA TRR")
    expect(receipt.formula).toContain("RBA F17")
    expect(receipt.formula).toContain("BoC Valet")
    expect(receipt.formula).toContain("H2..H5")
    expect(receipt.steps[0].weight).toContain("Mkt-Dot -25 bp")
    expect(receipt.steps[2].weight).toContain("[SPECIAL]")
    const notesJoined = (receipt.notes ?? []).join(" ")
    expect(notesJoined).toContain("+8 to +12 bp")
    expect(notesJoined).toContain("H6..H8")
    expect(notesJoined).toContain("/api/watch/macro-expansion")
    expect(receipt.pythonSnippet).toContain("/api/quant/v1/export")
  })

  test("buildChinaCreditImpulseReceipt documents exact Biggs-Mayer-Pick (2010) 2nd derivative on BIS XDC & 770", () => {
    const receipt = buildChinaCreditImpulseReceipt({
      asOf: "2026-12-06",
      unit: "% GDP",
      method: "exact_biggs_mayer_pick_2010",
      latest: {
        ts: "2026-06-30",
        value: 1.85,
        exactImpulsePctGdp: 1.85,
        ratioProxyPp: 2.1,
        creditFlow4qPctGdp: 14.2,
        creditToGdpPct: 212.5,
        creditStockXdc: 278_400,
        impliedGdp4qXdc: 131_011.8,
        method: "exact_biggs_mayer_pick_2010"
      },
      history: [
        { ts: "2026-03-31", exactImpulsePctGdp: 0.95 },
        { ts: "2026-06-30", exactImpulsePctGdp: 1.85 }
      ]
    })

    expect(receipt.id).toBe("i101-china-credit-impulse-bmp")
    expect(receipt.headlineValue).toBe("+1.85% GDP (Exact BMP-2010)")
    expect(receipt.formula).toContain("Y_t = 100 * C_XDC,t / R_770,t")
    expect(receipt.formula).toContain("(C_t - C_{t-4})/Y_t - (C_{t-4} - C_{t-8})/Y_{t-4}")
    expect(receipt.steps.some((s) => s.seriesId === "GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC")).toBe(true)
    expect(receipt.steps.some((s) => s.seriesId === "GLOBAL:BIS_CN_PRIVATE_CREDIT_GDP")).toBe(true)
    expect(receipt.steps.some((s) => s.seriesId === "DIY:CN_CREDIT_IMPULSE_GDP_PCT")).toBe(true)
    expect(receipt.steps.some((s) => s.contribution === "ΔQ +0.90 pp")).toBe(true)
    expect(receipt.pythonSnippet).toContain("GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC")
    expect(receiptToCsv(receipt)).toContain("DIY:CN_CREDIT_IMPULSE_GDP_PCT")
  })
})

describe("I-101 seriesPolarity classifications", () => {
  test("classifies all I-101 stress, yield, credit, rent, wage & depreciation series as higher_is_stress", () => {
    const stressSeries = [
      "EODHD:SOV_CDS_US",
      "EODHD:SOV_CDS_IT",
      "EODHD:SOV_CDS_CN",
      "EODHD:SOV_RISK_PREM_IT",
      "EODHD:SOV_RISK_PREM_FR",
      "DIY:HY_CCC_BB_SPREAD",
      "FRED:BAMLH0A3HYC",
      "FRED:BAMLH0A1HYBB",
      "ZILLOW:US_ZORI",
      "ZILLOW:US_ZORI_YOY_PCT",
      "ZILLOW:US_ZORI_3M_ANN_PCT",
      "ECB:EWT_INWS_YOY",
      "ECB:EWT_INWX_YOY",
      "ECB:EWT_INWR_YOY",
      "CAL_JP:TOKYO_CORE_CPI_YOY",
      "DIY:CNY_FIX_SPOT_DIV_PIPS",
      "DIY:CNH_CNY_BASIS_PIPS",
      "CFETS:USDCNY_FIX",
      "EODHD:GBOND_CN2Y",
      "EODHD:GBOND_CN30Y",
      "EODHD:GBOND_DE2Y",
      "EODHD:GBOND_JP2Y",
      "RBA:FZCY100D",
      "BOC:CORRA",
      "SNB:SAR3M",
      "RICHMOND:MFG_PRICES_PAID_NSA",
      "KCFED:MFG_PRICES_PAID"
    ]
    for (const sid of stressSeries) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_stress")
      expect(isDeltaFavorable(sid, -0.1)).toBe(true)
      expect(isDeltaFavorable(sid, 0.1)).toBe(false)
    }
  })

  test("classifies all I-101 growth, regional Fed, credit impulse, CLI diffusion, ICI flows, China PMI/TSF & ESI as higher_is_bullish", () => {
    const bullishSeries = [
      "FRED:WEI",
      "FRED:STLENI",
      "FRED:BACTSAMFRBDAL",
      "RICHMOND:MFG_COMPOSITE",
      "RICHMOND:MFG_NEW_ORDERS",
      "RICHMOND:MFG_SHIPMENTS",
      "RICHMOND:MFG_EMPLOYMENT",
      "KCFED:MFG_COMPOSITE",
      "KCFED:MFG_NEW_ORDERS",
      "DIY:REGIONAL_FED_MFG_5",
      "DIY:CN_CREDIT_IMPULSE_GDP_PCT",
      "DIY:OECD_CLI_DIFFUSION_PCT",
      "ICI:FLOW_TOTAL_M",
      "ICI:FLOW_EQ_DOM_M",
      "ICI:FLOW_BOND_TAXABLE_M",
      "CAL_CN:NBS_MFG_PMI",
      "CAL_CN:NBS_NONMFG_PMI",
      "CAL_CN:CAIXIN_MFG_PMI",
      "CAL_CN:CAIXIN_SERVICES_PMI",
      "CAL_CN:TSF",
      "CAL_CN:NEW_YUAN_LOANS",
      "ESI:US",
      "ESI:US_MINUS_EU",
      "ESI:SPREAD_US_JP"
    ]
    for (const sid of bullishSeries) {
      expect(getSeriesPolarity(sid)).toBe("higher_is_bullish")
      expect(isDeltaFavorable(sid, 0.5)).toBe(true)
      expect(isDeltaFavorable(sid, -0.5)).toBe(false)
    }
  })
})

describe("I-101 ProvenanceDrawer glossary prefix mappings", () => {
  test("maps all new I-101 prefixes & series to valid WATCH_GLOSSARY keys", () => {
    const cases: readonly (readonly [string, string])[] = [
      ["CFETS:USDCNY_FIX", "fx_xccy_cip_basis"],
      ["ICI:FLOW_TOTAL_M", "ici_weekly_flows"],
      ["ICI:FLOW_EQ_DOM_M", "ici_weekly_flows"],
      ["ZILLOW:US_ZORI_YOY_PCT", "inflation_pipeline"],
      ["RICHMOND:MFG_COMPOSITE", "pillar_d"],
      ["KCFED:MFG_NEW_ORDERS", "pillar_d"],
      ["RBA:FZCY100D", "g7_cb_pricing_matrix"],
      ["BOC:CORRA", "g7_cb_pricing_matrix"],
      ["SNB:SAR3M", "g7_cb_pricing_matrix"],
      ["CBWATCH:BOE_PRICED_12M_BP", "g7_cb_pricing_matrix"],
      ["CAL_CN:NBS_MFG_PMI", "biggs_credit_impulse"],
      ["CAL_CN:TSF", "biggs_credit_impulse"],
      ["CAL_JP:TOKYO_CORE_CPI_YOY", "inflation_pipeline"],
      ["ESI:US_MINUS_EU", "relative_esi_spread"],
      ["EODHD:SOV_CDS_IT", "cftc_cds_aggregates"],
      ["EODHD:SOV_RISK_PREM_FR", "global_sovereign_yields"],
      ["EODHD:GBOND_CN2Y", "global_sovereign_yields"],
      ["ECB:EWT_INWS_YOY", "inflation_pipeline"],
      ["DIY:CN_CREDIT_IMPULSE_GDP_PCT", "biggs_credit_impulse"],
      ["DIY:OECD_CLI_DIFFUSION_PCT", "china_credit_impulse"],
      ["DIY:HY_CCC_BB_SPREAD", "hy_credit_oas"],
      ["DIY:REGIONAL_FED_MFG_5", "pillar_d"],
      ["DIY:CNY_FIX_SPOT_DIV_PIPS", "fx_xccy_cip_basis"],
      ["FRED:BAMLH0A3HYC", "hy_credit_oas"],
      ["FRED:WEI", "pillar_d"],
      ["GLOBAL:BIS_CN_PRIVATE_CREDIT_XDC", "biggs_credit_impulse"]
    ]

    for (const [seriesId, expectedKey] of cases) {
      const resolved = resolveSeriesGlossaryKey(seriesId)
      expect(resolved).toBe(expectedKey)
      expect(WATCH_GLOSSARY[expectedKey]).toBeDefined()
    }
  })
})

describe("I-101 receipts, polarity & provenance code hygiene", () => {
  const ownedFiles = [
    resolve(import.meta.dir, "auditReceiptsI101.ts"),
    resolve(import.meta.dir, "auditReceipts.ts"),
    resolve(import.meta.dir, "seriesPolarity.ts"),
    resolve(import.meta.dir, "../components/funnel/ProvenanceDrawer.tsx"),
    resolve(import.meta.dir, "i101ReceiptsPolarity.test.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/scripts/sync/data-catalog.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/scripts/sync/katex.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/scripts/sync/glossary.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/scripts/sync-arkwatch.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/scripts/sync-pages.test.ts"),
    resolve(import.meta.dir, "../../../../apps/docs/astro.config.mjs")
  ]

  test("enforces zero comments and <= 650 LOC across all I-101 owned files", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    for (const filePath of ownedFiles) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
    }
  })
})

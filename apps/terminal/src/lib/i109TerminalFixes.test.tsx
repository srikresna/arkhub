import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import { computeAutoFxNotionalUsd, computeCanonicalPositionSizing } from "@phark/shared"
import type { AssetImpactItem, CrmTradeJournalItem, FxRiskContext } from "./api"
import { buildLiquidityCycleReceipt } from "./auditReceipts"
import { buildMacroFairValueReceipt } from "./auditReceiptsI101"
import { buildDollarSmileReceipt, buildSectorClockReceipt } from "./auditReceiptsI106"
import { buildLeadLagReceipt } from "./auditReceiptsQuant"
import { buildFxSpotRatesFromAssets } from "./fxSpotRates"
import { buildChartData, computeCausalBands, computeSmaMaps } from "../components/richChartMath"
import {
  classifyHorizonRow,
  formatHorizonFastCell,
  formatStructureNote
} from "../components/HorizonAlignmentMatrix"
import { prepareCatalogChartSeries } from "../workspaces/catalog/CatalogSeriesDetail"
import { humanizeDeskToken, resolveXccyRateQualityLabel } from "../workspaces/desks/deskFormat"
import { formatInsiderBuySellRatio } from "../workspaces/flow/InsiderClusterSection"
import { formatFxInterventionSummary } from "../workspaces/impact/FxRiskOverlayCard"
import { isAssetVetoActive, SYMBOL_TO_CME_OPT_CODE } from "../workspaces/impact/impactHelpers"
import { humanizeDecoupleReason } from "../workspaces/macro/MacroFairValueDetail"
import { buildInflationMultiGaugeVerdict } from "../workspaces/macro/MacroInflationSection"
import { buildOverviewInstStressModel } from "../workspaces/overview/OverviewInstStressStrip"
import { inferEventUnit } from "../workspaces/quant/QuantIntradayEventDrawer"
import { resolveWeightsFromCrmTrades } from "../workspaces/quant/quantWhatIfHelpers"

function makePriceEod(
  overrides: Partial<NonNullable<AssetImpactItem["price_eod"]>> = {}
): NonNullable<AssetImpactItem["price_eod"]> {
  return {
    source_symbol: "EURUSD",
    close: 1.0842,
    as_of: "2026-12-07",
    chg_1d_pct: 0.2,
    chg_5d_pct: 0.5,
    chg_20d_pct: 1.1,
    range_52w_pos_pct: 62,
    sparkline_30d: [],
    ...overrides
  }
}

function makeFxRiskContext(overrides: Partial<FxRiskContext> = {}): FxRiskContext {
  return {
    symbol: "USDCHF",
    study_id: "RQ-09b",
    carry_veto_active: false,
    carry_veto_reasons: [],
    snb_intervention_alert: false,
    snb_sight_4w_z: null,
    mof_intervention_alert: false,
    mof_latest_jpy_100m: null,
    high_corr_peers: [],
    empirical_status: "DISPLAY_ONLY_PENDING_RQ09",
    ...overrides
  }
}

function makeAsset(overrides: Partial<AssetImpactItem> = {}): AssetImpactItem {
  return {
    symbol: "EURUSD",
    name: "Euro / US Dollar",
    group: "FX",
    score: 25,
    verdict: "TAILWIND",
    tailwind_count: 3,
    headwind_count: 1,
    verdict_id: "Mendukung",
    verdict_en: "Tailwind",
    drivers: [],
    price_eod: makePriceEod(),
    ...overrides
  }
}

describe("I-109 P0 fixes: CDS fraction scaling, chart precision, and CME option letter codes", () => {
  test("scales fraction / EODHD:CDS_* series by 10,000 into bps with 1 decimal", () => {
    const raw: readonly (readonly [string, number])[] = [
      ["2026-12-01", 0.0044],
      ["2026-12-02", 0.00385]
    ]
    const scaled = prepareCatalogChartSeries(raw, "fraction", "EODHD:CDS_US_5Y")
    expect(scaled.unit).toBe("bps")
    expect(scaled.decimals).toBe(1)
    expect(scaled.points[0]?.[1]).toBeCloseTo(44, 6)
    expect(scaled.points[1]?.[1]).toBeCloseTo(38.5, 6)

    const passthrough = prepareCatalogChartSeries(raw, "%", "FRED:DGS10")
    expect(passthrough.unit).toBe("%")
    expect(passthrough.decimals).toBeUndefined()
    expect(passthrough.points[0]?.[1]).toBe(0.0044)
  })

  test("richChartMath preserves >= 6 decimals on plotted primary, bands, SMA, and overlays", () => {
    const pts: (readonly [string, number])[] = Array.from({ length: 30 }, (_, i) => [
      `2026-11-${String(i + 1).padStart(2, "0")}`,
      Number((0.004123 + i * 0.000017).toFixed(6))
    ])
    const fxPts: (readonly [string, number])[] = Array.from({ length: 30 }, (_, i) => [
      `2026-11-${String(i + 1).padStart(2, "0")}`,
      Number((1.084231 + i * 0.000142).toFixed(6))
    ])
    const bands = computeCausalBands(pts, "p20_p80", false, null, 2)
    const smaMaps = computeSmaMaps(pts, true)
    const rows = buildChartData({
      visiblePoints: pts,
      activeOverlays: [{ id: "ov", label: "FX", points: fxPts }],
      isRebasedActive: false,
      basePrimary: null,
      decimals: 2,
      enableTechnicalLevels: true,
      showSma20: true,
      smaMaps,
      bandMode: "p20_p80",
      causalBandByTs: bands.byTs
    })
    const last = rows[rows.length - 1]!
    expect(last.primary).toBeCloseTo(0.004616, 6)
    expect(last.primary).not.toBe(0)
    expect(Number(last.bandLo)).toBeGreaterThan(0.004)
    expect(Number(last.bandHi)).toBeGreaterThan(Number(last.bandLo))
    expect(Number(last.sma20)).toBeGreaterThan(0.004)
    expect(Number(last.overlay0)).toBeCloseTo(1.088349, 6)
  })

  test("SYMBOL_TO_CME_OPT_CODE maps all canonical CME option letter codes without numeric IDs", () => {
    const expected: Record<string, string> = {
      XAUUSD: "OG",
      XAGUSD: "SO",
      HG1: "HXE",
      CL1: "LO",
      ES1: "ES",
      NQ1: "NQ",
      BTCUSD: "BTC",
      ETHUSD: "ETH",
      EURUSD: "EUU",
      GBPUSD: "GBU",
      USDJPY: "JPU",
      AUDUSD: "ADU",
      USDCAD: "CAU",
      USDCHF: "CHU"
    }
    for (const [sym, code] of Object.entries(expected)) {
      expect(SYMBOL_TO_CME_OPT_CODE[sym]).toBe(code)
    }
    for (const code of Object.values(SYMBOL_TO_CME_OPT_CODE)) {
      expect(/^\d+$/.test(code)).toBe(false)
    }
  })
})

describe("I-109 P1 fixes: Nowcast key, FX notional/sizing live spots, sigmaPit guard, XCCY label, veto parity", () => {
  test("buildInflationMultiGaugeVerdict reads Cleveland Nowcast from deepBundles.i095_vol_plumbing", () => {
    const verdict = buildInflationMultiGaugeVerdict(
      undefined,
      { i095_vol_plumbing: { cleveland_nowcast: { core_pce_mom: 0.34, cpi_mom: 0.31 } } },
      false
    )
    expect(verdict).not.toBeNull()
    expect(verdict?.severity).toBe("stress")
    expect(verdict?.headline).toContain("Cleveland Nowcast Core PCE 0.34% MoM")
  })

  test("resolveWeightsFromCrmTrades uses computeAutoFxNotionalUsd without 155x USDJPY inflation", () => {
    const trades: CrmTradeJournalItem[] = [
      {
        id: "fx1",
        assetClass: "forex",
        symbol: "USDJPY",
        direction: "long",
        entryPrice: 155,
        positionSize: 1,
        contractMultiplier: 100_000,
        notionalValue: null,
        riskAmount: 1000,
        rMultiple: null,
        netPnl: null,
        openedAt: "2026-12-01",
        closedAt: null,
        setupTags: [],
        reviewStatus: "draft"
      },
      {
        id: "fx2",
        assetClass: "forex",
        symbol: "EURUSD",
        direction: "long",
        entryPrice: 1.1,
        positionSize: 1,
        contractMultiplier: 100_000,
        notionalValue: null,
        riskAmount: 1000,
        rMultiple: null,
        netPnl: null,
        openedAt: "2026-12-01",
        closedAt: null,
        setupTags: [],
        reviewStatus: "draft"
      }
    ]
    const res = resolveWeightsFromCrmTrades(trades, { USDJPY: 155, EURUSD: 1.1 })
    expect(res.mode).toBe("notional")
    expect(res.weights.USDJPY).toBeCloseTo(100_000 / 210_000, 3)
    expect(res.weights.EURUSD).toBeCloseTo(110_000 / 210_000, 3)
  })

  test("buildFxSpotRatesFromAssets powers live cross-pair sizing and notional USD", () => {
    const fxSpotRates = buildFxSpotRatesFromAssets([
      makeAsset({ symbol: "USDJPY", price_eod: makePriceEod({ source_symbol: "USDJPY", close: 140 }) }),
      makeAsset({ symbol: "USDCHF", price_eod: makePriceEod({ source_symbol: "USDCHF", close: 0.8 }) })
    ])
    expect(fxSpotRates.USDJPY).toBe(140)
    expect(fxSpotRates.USDCHF).toBe(0.8)

    const liveNotional = computeAutoFxNotionalUsd("EURJPY", 160, 1, 100_000, null, fxSpotRates)
    expect(liveNotional).toBeCloseTo((100_000 * 160) / 140, 1)

    const liveSized = computeCanonicalPositionSizing({
      accountEquityUsd: 25_000,
      riskBudgetPct: 1,
      entryPrice: 160,
      direction: "LONG",
      assetSymbol: "EURJPY",
      assetGroup: "FX_CROSS",
      canonicalAtr14: 1.2,
      fxSpotRates
    })
    const staticSized = computeCanonicalPositionSizing({
      accountEquityUsd: 25_000,
      riskBudgetPct: 1,
      entryPrice: 160,
      direction: "LONG",
      assetSymbol: "EURJPY",
      assetGroup: "FX_CROSS",
      canonicalAtr14: 1.2
    })
    expect(liveSized.lots).not.toBe(staticSized.lots)

    const volSrc = readFileSync(resolve(import.meta.dir, "../components/VolSizingCard.tsx"), "utf8")
    const actSrc = readFileSync(resolve(import.meta.dir, "../components/CrmBridgeActions.tsx"), "utf8")
    const modSrc = readFileSync(resolve(import.meta.dir, "../components/CrmBridgeModal.tsx"), "utf8")
    expect(volSrc).toContain("fxSpotRates")
    expect(actSrc).toContain("fxSpotRates")
    expect(modSrc).toContain("fxSpotRates")
  })

  test("QuantEventScenarioPlaybook removes 0.25 sigmaPit fallback and shows bilingual notice", () => {
    const src = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantEventScenarioPlaybook.tsx"),
      "utf8"
    )
    expect(src).not.toContain("?? 0.25")
    expect(src).not.toContain("0.250 (est)")
    expect(src).toContain("σ_PIT belum tersedia: gunakan slider Z langsung")
    expect(src).toContain("σ_PIT unavailable: use direct Z slider")
  })

  test("pair-aware secured_repo_curve labels USDCHF as SNB SARON Curve and USDJPY as JSDA GC Repo", () => {
    expect(resolveXccyRateQualityLabel("secured_repo_curve", "USDCHF")).toBe("SNB SARON Curve")
    expect(resolveXccyRateQualityLabel("secured_repo_curve", "USDJPY")).toBe("JSDA GC Repo")
    expect(humanizeDeskToken("secured_repo_curve")).toBe("Secured Repo Curve")

    const model = buildOverviewInstStressModel(
      {
        i095_global_fx_flows: {
          as_of: "2026-12-07",
          fx_xccy_term_structure: {
            as_of: "2026-12-07",
            pairs: [
              {
                pair: "USDCHF",
                status: "ok",
                front_3m_bp: -20.0,
                tenor_1y_bp: -15.0,
                slope_1y_3m_bp: 5.0,
                state: "TIGHT",
                rate_source: "snb_saron_curve",
                rate_quality: "secured_repo_curve"
              }
            ]
          }
        }
      },
      false
    )
    const xccyTile = model.tiles.find((t) => t.id === "worst_xccy")
    expect(xccyTile?.sub).toBe("SNB SARON Curve")
  })

  test("isAssetVetoActive checks crypto veto, FX carry veto, and sheet vetoed symbols", () => {
    const fxCarryVetoAsset = makeAsset({
      symbol: "AUDJPY",
      group: "FX_CROSS",
      fx_risk_context: makeFxRiskContext({
        symbol: "AUDJPY",
        carry_veto_active: true,
        carry_veto_reasons: ["VIX >= 28"]
      })
    })
    expect(isAssetVetoActive(fxCarryVetoAsset)).toBe(true)
    expect(isAssetVetoActive(makeAsset({ symbol: "EURUSD" }), new Set(["EURUSD"]))).toBe(true)
    expect(isAssetVetoActive(makeAsset({ symbol: "EURUSD" }))).toBe(false)

    const impactSrc = readFileSync(resolve(import.meta.dir, "../workspaces/ImpactWorkspace.tsx"), "utf8")
    const mapSrc = readFileSync(resolve(import.meta.dir, "../workspaces/overview/OverviewAssetMap.tsx"), "utf8")
    expect(impactSrc).toContain("isAssetVetoActive(")
    expect(mapSrc).toContain("isAssetVetoActive(")
  })
})

describe("I-109 P2 fixes: FX overlay formatting, receipts alignment, lead-lag asOf, Horizon null safety, drawer & insider", () => {
  test("formatFxInterventionSummary eliminates +-0.85σ and renders both SNB & MoF on CHFJPY", () => {
    const verbalCtx = makeFxRiskContext({
      symbol: "USDCHF",
      snb_intervention_alert: true,
      snb_sight_4w_z: -0.85
    })
    expect(formatFxInterventionSummary(verbalCtx, false)).toBe("SNB Z -0.85σ")

    const dualCtx = makeFxRiskContext({
      symbol: "CHFJPY",
      snb_intervention_alert: true,
      snb_sight_4w_z: 2.35,
      mof_intervention_alert: true,
      mof_latest_jpy_100m: 55_000
    })
    const dualText = formatFxInterventionSummary(dualCtx, false)
    expect(dualText).toContain("SNB Z +2.35σ")
    expect(dualText).toContain("MoF ")
  })

  test("audit receipts and card descriptions match live Python formulas, thresholds, and weights", () => {
    const fvReceipt = buildMacroFairValueReceipt({ asOf: "2026-12-07", models: {} })
    expect(fvReceipt.formula).toContain("e_t / rms_126(e)")
    expect(fvReceipt.formula).toContain("-4.4185")
    expect(humanizeDecoupleReason("WEAK_ECM_TSTAT", false)).toContain("-4.4185")

    const clockReceipt = buildSectorClockReceipt({ as_of: "2026-12-07", sectors: [] })
    expect(clockReceipt.formula).toContain("JdK Double-WMA")
    expect(clockReceipt.formula).toContain("WMA_10")

    const smileReceipt = buildDollarSmileReceipt({ as_of: "2026-12-07" })
    expect(smileReceipt.formula).toContain("Z_1008d")
    expect(smileReceipt.formula).toContain("Z_1460d")
    expect(smileReceipt.formula).toContain("Z_60m")
    expect(smileReceipt.formula).toContain("VIX >= 20")

    const gliReceipt = buildLiquidityCycleReceipt({
      asOf: "2026-12-07",
      index: 50,
      momentum13w: 1,
      phase: "CALM",
      subPillars: { cbBalanceSheet: 50, repoPlumbing: 50, privateCredit: 50 },
      weights: undefined as never,
      history: []
    })
    expect(gliReceipt.formula).toContain("0.40 * CB_BalanceSheet")
    expect(gliReceipt.formula).toContain("0.35 * Repo_Plumbing")
    expect(gliReceipt.formula).toContain("0.25 * Private_Credit")
  })

  test("buildLeadLagReceipt derives asOf from rolling60/rolling252 timestamps instead of wall clock", () => {
    const receipt = buildLeadLagReceipt({
      seriesA: "XAUUSD",
      seriesB: "DFII10",
      resolvedSeriesA: "PRICE:XAUUSD",
      resolvedSeriesB: "FRED:DFII10",
      maxLag: 10,
      modeA: "pct",
      modeB: "diff",
      alignedObs: 250,
      syncCorr: -0.62,
      bestLag: { k: 0, corr: -0.62, n: 250, leader: "SYNC" },
      lags: [],
      rolling60: [["2025-10-15", -0.58]],
      rolling252: [["2025-11-28", -0.61]]
    })
    expect(receipt.asOf).toBe("2025-11-28")

    const emptyReceipt = buildLeadLagReceipt({
      seriesA: "XAUUSD",
      seriesB: "DFII10",
      resolvedSeriesA: "PRICE:XAUUSD",
      resolvedSeriesB: "FRED:DFII10",
      maxLag: 10,
      modeA: "pct",
      modeB: "diff",
      alignedObs: 0,
      syncCorr: null,
      bestLag: null,
      lags: [],
      rolling60: [],
      rolling252: []
    })
    expect(emptyReceipt.asOf).toBe("—")
  })

  test("HorizonAlignmentMatrix renders — when range_52w_pos_pct or fast?.score is null/undefined", () => {
    const missingAsset = makeAsset({
      fast_daily_bias: null,
      price_eod: makePriceEod({
        close: 1.08,
        chg_1d_pct: null,
        chg_5d_pct: null,
        chg_20d_pct: null,
        range_52w_pos_pct: null
      })
    })
    const row = classifyHorizonRow(missingAsset, 10, "MIXED", null)
    expect(row.scoreFast).toBeNull()
    expect(row.structurePos52w).toBeNull()
    expect(formatHorizonFastCell(row, false)).toBe("—")
    expect(formatStructureNote(row, false)).toBe("Range · 52W —")
  })

  test("QuantIntradayEventDrawer removes dead ternary and InsiderClusterSection renders Buy-Only/∞", () => {
    expect(inferEventUnit("NFP")).toBe("K")
    expect(inferEventUnit("CPI")).toBe("%")
    expect(inferEventUnit("FOMC")).toBe("bp")
    const drawerSrc = readFileSync(
      resolve(import.meta.dir, "../workspaces/quant/QuantIntradayEventDrawer.tsx"),
      "utf8"
    )
    expect(drawerSrc).not.toContain('? "K" : "K"')

    expect(formatInsiderBuySellRatio(5, 0, Number.POSITIVE_INFINITY, false)).toBe("∞ (Buy-Only)")
    expect(formatInsiderBuySellRatio(5, 0, Number.POSITIVE_INFINITY, true)).toBe("∞ (Beli Saja)")
    expect(formatInsiderBuySellRatio(5, 1, 5, false)).toBe("5.00")
  })
})

describe("I-109 code hygiene: <= 650 LOC, zero comments, zero Recharts Fragments", () => {
  const editedFiles = [
    "fxSpotRates.ts",
    "auditReceipts.ts",
    "auditReceiptsI101.ts",
    "auditReceiptsI106.ts",
    "auditReceiptsQuant.ts",
    "i109TerminalFixes.test.tsx",
    "../components/richChartMath.ts",
    "../components/VolSizingCard.tsx",
    "../components/CrmBridgeActions.tsx",
    "../components/CrmBridgeModal.tsx",
    "../components/HorizonAlignmentMatrix.tsx",
    "../workspaces/ImpactWorkspace.tsx",
    "../workspaces/OverviewWorkspace.tsx",
    "../workspaces/catalog/CatalogSeriesDetail.tsx",
    "../workspaces/desks/deskFormat.ts",
    "../workspaces/flow/FlowI106SectorClockCard.tsx",
    "../workspaces/flow/InsiderClusterSection.tsx",
    "../workspaces/impact/FxRiskOverlayCard.tsx",
    "../workspaces/impact/impactHelpers.ts",
    "../workspaces/impact/ImpactI095ContextStrip.tsx",
    "../workspaces/macro/MacroFairValueCard.tsx",
    "../workspaces/macro/MacroFairValueDetail.tsx",
    "../workspaces/macro/MacroI106DollarSmileCard.tsx",
    "../workspaces/macro/MacroInflationSection.tsx",
    "../workspaces/overview/OverviewAssetMap.tsx",
    "../workspaces/overview/OverviewInstStressStrip.tsx",
    "../workspaces/quant/QuantEventScenarioPlaybook.tsx",
    "../workspaces/quant/QuantIntradayEventDrawer.tsx",
    "../workspaces/quant/quantWhatIfHelpers.ts",
    "../workspaces/quant/QuantWhatIfShockLab.tsx"
  ]

  test("all 30 touched files obey <= 650 LOC, zero comments, and zero Recharts Fragments", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const rel of editedFiles) {
      const content = readFileSync(resolve(import.meta.dir, rel), "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const blocks = content.match(chartBlockRe) ?? []
      for (const blk of blocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(blk)).toBe(false)
      }
    }
  })
})

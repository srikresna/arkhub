import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { describe, expect, test } from "bun:test"
import type { AssetImpactItem, CrmTradeJournalItem, CrmTradingPlanItem } from "./api"
import { computeVolSizingMetrics, resolveHorizonDelta, type OhlcBar } from "../components/volSizingMath"
import { resolveEiaSeasonalStats, resolveLatestOfrRepoSpread } from "./i096Format"
import {
  findEthBurnMetric,
  findFinraShortPosition,
  findSeriesExact,
  fmtCompactShares
} from "../workspaces/desks/DeskI098CrossAssetPanels"
import {
  extractLiveNetLiqLevelB,
  extractLivePillarCHeatZ,
  normalizeCoreSymbolWithSign,
  resolveWeightsFromCrmTrades
} from "../workspaces/quant/quantWhatIfHelpers"
import {
  formatRegimeSensitivityCell,
  pickNowcastSources
} from "../workspaces/quant/QuantEventIntelligenceCard"
import { getDefaultContractMultiplier } from "../components/CrmBridgeModal"
import { evaluateCrmSyncForAsset } from "../components/CrmBridgeActions"
import { computeStationaryRollingCorrelation } from "../components/richChartMath"
import { resolveAlertSymbolAction } from "../components/AlertCenterDrawer"

function makeAsset(overrides: Partial<AssetImpactItem> = {}): AssetImpactItem {
  return {
    symbol: "BTCUSD",
    name: "Bitcoin",
    group: "CRYPTO",
    score: 40,
    verdict: "TAILWIND",
    tailwind_count: 3,
    headwind_count: 0,
    verdict_id: "Positif",
    verdict_en: "Positive",
    drivers: [],
    ...overrides
  }
}

function makePriceSeries(days: number, start = 100, step = 1): readonly (readonly [string, number])[] {
  const out: (readonly [string, number])[] = []
  const base = Date.UTC(2026, 0, 1)
  for (let i = 0; i < days; i += 1) {
    const dt = new Date(base + i * 86_400_000).toISOString().slice(0, 10)
    const swing = i % 2 === 0 ? 1.02 : 0.99
    out.push([dt, Number(((start + i * step) * swing).toFixed(4))])
  }
  return out
}

describe("BUG-P0-01 VolSizingCard math: Wilder True Range ATR(14), sqrt(365), crypto hard caps", () => {
  test("computes True Range Wilder ATR(14) when OHLC bars are present and honest fallback when close-only", () => {
    const bars: OhlcBar[] = []
    const base = Date.UTC(2026, 0, 1)
    for (let i = 0; i < 25; i += 1) {
      const ts = new Date(base + i * 86_400_000).toISOString().slice(0, 10)
      const close = 100 + (i % 2 === 0 ? 1 : -1)
      bars.push({ ts, open: close, high: close + 6, low: close - 4, close })
    }
    const asset = makeAsset({ symbol: "XAUUSD", group: "METALS", crypto_risk_context: null })
    const closeOnly = bars.map((b) => [b.ts, b.close] as const)

    const withOhlc = computeVolSizingMetrics({ asset, pricePoints: closeOnly, ohlcBars: bars })
    const withoutOhlc = computeVolSizingMetrics({ asset, pricePoints: closeOnly })

    expect(withOhlc).not.toBeNull()
    expect(withOhlc!.atrMethod).toBe("wilder_tr")
    expect(withOhlc!.annDays).toBe(252)
    expect(withOhlc!.atr14).toBeGreaterThanOrEqual(9.5)

    expect(withoutOhlc).not.toBeNull()
    expect(withoutOhlc!.atrMethod).toBe("close_only_proxy")
    expect(withoutOhlc!.atr14).toBeLessThan(withOhlc!.atr14)
  })

  test("enforces crypto sqrt(365), 40% target vol cap 1.0x, 0x veto, and <= 0.25x HEADWIND cap", () => {
    const pts = makePriceSeries(30, 50000, 10)
    const baseCtx = {
      study_id: "RQ-03",
      annualization_days: 365,
      target_vol_pct: 40,
      realized_vol_20d_pct: 30,
      vol_scale: 1,
      pillar_f_z: 0.2,
      pillar_f_threshold: -0.5,
      pillar_f_veto: false,
      g3_delta_13w_b: 50,
      g3_threshold_b: -150,
      g3_veto: false,
      veto_active: false,
      veto_reasons: [],
      posture: "LONG_VOL_SCALED",
      effective_long_scale: 1,
      headwind_policy: "DEFENSIVE_CASH_OR_CAPPED_SHORT_0_25X",
      headwind_max_short_scale: 0.25,
      headwind_vol_scaled_short_cap: 0.25,
      summary_id: "",
      summary_en: "",
      headwind_note_id: "",
      headwind_note_en: ""
    }

    const tailwindRes = computeVolSizingMetrics({
      asset: makeAsset({ verdict: "TAILWIND", crypto_risk_context: baseCtx }),
      pricePoints: pts
    })
    expect(tailwindRes!.annDays).toBe(365)
    expect(tailwindRes!.targetVolPct).toBe(40)
    expect(tailwindRes!.effectiveMultiplier).toBeLessThanOrEqual(1.0)
    expect(tailwindRes!.capMode).toBe("CRYPTO_VOL_SCALED")

    const vetoRes = computeVolSizingMetrics({
      asset: makeAsset({ verdict: "TAILWIND", crypto_risk_context: { ...baseCtx, veto_active: true } }),
      pricePoints: pts
    })
    expect(vetoRes!.effectiveMultiplier).toBe(0)
    expect(vetoRes!.capMode).toBe("CRYPTO_VETO")

    const headwindRes = computeVolSizingMetrics({
      asset: makeAsset({ verdict: "HEADWIND", crypto_risk_context: baseCtx }),
      pricePoints: pts
    })
    expect(headwindRes!.effectiveMultiplier).toBeLessThanOrEqual(0.25)
    expect(headwindRes!.capMode).toBe("CRYPTO_HEADWIND_CAP")
  })
})

describe("BUG-P0-02 & BUG-P1-09 horizon delta alignment", () => {
  test("matches delta value to lookback window and falls back cleanly without mislabeling", () => {
    const pts = makePriceSeries(70, 100, 1)
    const eod = {
      source_symbol: "XAUUSD",
      as_of: "2026-03-11",
      close: 170,
      chg_1d_pct: 0.5,
      chg_5d_pct: 2.2,
      chg_20d_pct: 8.4,
      range_52w_pos_pct: 85,
      sparkline_30d: []
    }

    expect(resolveHorizonDelta(5, eod, pts, false)).toEqual({ delta: 2.2, windowLabel: "5d" })
    expect(resolveHorizonDelta(20, eod, pts, false)).toEqual({ delta: 8.4, windowLabel: "20d" })
    const d60 = resolveHorizonDelta(60, eod, pts, false)
    expect(d60.windowLabel).toBe("60d")
    expect(d60.delta).not.toBe(8.4)

    const shortPts = pts.slice(-10)
    const fallback60 = resolveHorizonDelta(60, eod, shortPts, false)
    expect(fallback60).toEqual({ delta: 8.4, windowLabel: "20d" })
  })
})

describe("BUG-P0-08 EIA seasonal fallback & OFR staggered-date DVP-SOFR", () => {
  test("falls back to eia_seasonal_summary when eia_weekly row lacks seasonal stats", () => {
    const stats = resolveEiaSeasonalStats(
      { z_seasonal_5y: null, pctile_5y: null },
      "W_EPC0_SAX_YCUOK_MBBL",
      {
        eia_seasonal_summary: {
          W_EPC0_SAX_YCUOK_MBBL: { seasonal_5y_z: -2.35, seasonal_5y_pctile: 12.4 }
        }
      }
    )
    expect(stats.zSeasonal5y).toBe(-2.35)
    expect(stats.pctile5y).toBe(12.4)
  })

  test("walks backwards past staggered null row to resolve latest aligned DVP-SOFR", () => {
    const hist = [
      { ts: "2026-12-01", dvp_rate: 4.35, gcf_rate: 4.4, tri_rate: 4.3, sofr_rate: 4.32 },
      { ts: "2026-12-02", dvp_rate: 4.5, gcf_rate: 4.55, tri_rate: 4.31, sofr_rate: 4.33 },
      { ts: "2026-12-03", dvp_rate: null, gcf_rate: null, tri_rate: null, sofr_rate: 4.34 }
    ]
    const res = resolveLatestOfrRepoSpread(hist, "dvp_rate", "sofr_rate")
    expect(res.spreadBp).toBeCloseTo(17, 5)
    expect(res.ts).toBe("2026-12-02")
    expect(res.latestTs).toBe("2026-12-03")
    expect(res.isStaggered).toBe(true)
  })
})

describe("BUG-P0-10 I-098 cross-asset exact selectors and share formatting", () => {
  test("matches exact keys without alphabetical collision and formats shares without USD symbol", () => {
    const cfRows = [
      { metricKey: "BTC_MEMPOOL_DIFFICULTY_CURRENT", value: 999999 },
      { metricKey: "BTC_MEMPOOL_FEE_ECONOMY_SATVB", value: 3 },
      { metricKey: "BTC_MEMPOOL_FEE_FASTEST_SATVB", value: 18 },
      { metricKey: "ETH_BLOB_ARBITRUM_TOTAL_BLOBS", value: 120 },
      { metricKey: "ETH_BLOB_ROLLUP_TOTAL_BLOBS", value: 5400 },
      { metricKey: "TVL_ETHEREUM_USD", value: 64_500_000_000 },
      { metricKey: "ETH_NET_ISSUANCE_ANN_7D_PCT", value: -0.42, source: "ultrasound" }
    ]
    expect(findSeriesExact(cfRows, "BTC_MEMPOOL_FEE_FASTEST_SATVB")).toBe(18)
    expect(findSeriesExact(cfRows, "ETH_BLOB_ROLLUP_TOTAL_BLOBS")).toBe(5400)
    expect(findSeriesExact(cfRows, "TVL_ETHEREUM_USD")).toBe(64_500_000_000)
    expect(findEthBurnMetric(cfRows)).toEqual({ value: -0.42, kind: "pct" })

    const eqRows = [
      { metricKey: "TSMC_MONTHLY_REV_NTD_M", value: 314240 },
      { metricKey: "TSMC_MONTHLY_REV_YOY_PCT", value: 34.2 },
      { metricKey: "FINRA_SHORT_POSITION", symbol: "DIA", value: 8_200_000 },
      { metricKey: "FINRA_SHORT_POSITION", symbol: "SPY", value: 62_400_000 }
    ]
    expect(findSeriesExact(eqRows, "TSMC_MONTHLY_REV_YOY_PCT")).toBe(34.2)
    const si = findFinraShortPosition(eqRows)
    expect(si).toMatchObject({ value: 62_400_000, symbol: "SPY" })
    expect(fmtCompactShares(si!.value)).toBe("62.4M sh")
    expect(fmtCompactShares(si!.value)).not.toContain("$")
  })
})

describe("BUG-P0-11 & BUG-P2-01 What-If Shock Lab inverse 6J1!, notional fallback & live baselines", () => {
  test("inverts 6J1! long to short USDJPY and preserves trades missing notional via fallback", () => {
    expect(normalizeCoreSymbolWithSign("6J1!")).toEqual({ asset: "USDJPY", sign: -1 })
    const trades: CrmTradeJournalItem[] = [
      {
        id: "t1",
        assetClass: "forex",
        symbol: "6J1!",
        direction: "long",
        notionalValue: 100_000,
        riskAmount: 1000,
        rMultiple: null,
        netPnl: null,
        openedAt: "2026-12-01",
        closedAt: null,
        setupTags: [],
        reviewStatus: "draft"
      },
      {
        id: "t2",
        assetClass: "commodities",
        symbol: "GC1!",
        direction: "long",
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

    const res = resolveWeightsFromCrmTrades(trades)
    expect(res.mode).toBe("notional")
    expect(res.matchedCount).toBe(2)
    expect(res.fallbackCount).toBe(1)
    expect(res.droppedCount).toBe(0)
    expect(res.weights.USDJPY).toBeCloseTo(-0.5, 4)
    expect(res.weights.XAUUSD).toBeCloseTo(0.5, 4)
  })

  test("extracts live netLiqLevelB and live pillarCHeatZ from macro/regime payloads", () => {
    expect(
      extractLivePillarCHeatZ({
        quadrant: { current: "REFLATION", heat_z: 0.72 }
      })
    ).toBe(0.72)
    expect(
      extractLiveNetLiqLevelB({
        liquidity: { latest: { net_liquidity_b: 5842.5 } }
      } as never)
    ).toBe(5842.5)
  })
})

describe("BUG-P0-12 Event Intelligence prediction markets & conditional sensitivity separation", () => {
  test("never multiplies impliedMean by 100 and preserves binary PM odds separately", () => {
    const badges = pickNowcastSources({
      eventType: "CPI",
      unit: "%",
      predictionMarkets: {
        impliedMean: 0.28,
        unit: "%",
        topContracts: [{ probYes: 0.64 }]
      }
    })
    expect(badges.find((b) => b.label === "Kalshi/Poly Mean")?.formatted).toBe("0.28%")
    expect(badges.find((b) => b.label === "PM Odds")?.formatted).toBe("64%")

    const binaryOnly = pickNowcastSources({
      eventType: "FOMC",
      predictionMarkets: {
        impliedMean: null,
        topContracts: [{ probYes: 0.82 }]
      }
    })
    expect(binaryOnly).toEqual([{ label: "PM Odds", formatted: "82%" }])

    const cell = formatRegimeSensitivityCell({ reactionSlope: -0.45, medianD0Pct: -0.32, n: 18 })
    expect(cell).toContain("β -0.45%/σ")
    expect(cell).toContain("Med -0.32%")
    expect(cell).toContain("(n=18)")
  })
})

describe("BUG-P1-03 CRM contractMultiplier & alias/inverse conflict sync", () => {
  test("returns smart defaults for contractMultiplier and evaluates aliased/inverse open trades", () => {
    expect(getDefaultContractMultiplier("EURUSD")).toBe(100000)
    expect(getDefaultContractMultiplier("XAUUSD")).toBe(100)
    expect(getDefaultContractMultiplier("XAGUSD")).toBe(5000)
    expect(getDefaultContractMultiplier("ES1")).toBe(50)
    expect(getDefaultContractMultiplier("BTCUSD")).toBe(1)

    const btcTrade: CrmTradeJournalItem = {
      id: "b1",
      assetClass: "crypto",
      symbol: "BTCUSDT",
      direction: "long",
      rMultiple: null,
      netPnl: null,
      openedAt: "2026-12-01",
      closedAt: null,
      setupTags: [],
      reviewStatus: "draft"
    }
    const btcSync = evaluateCrmSyncForAsset("BTCUSD", "TAILWIND", true, [], [btcTrade])
    expect(btcSync.hasActive).toBe(true)
    expect(btcSync.hasConflict).toBe(true)
    expect(btcSync.severity).toBe("danger")

    const jpyPlan: CrmTradingPlanItem = {
      id: "p1",
      periodType: "weekly",
      periodKey: "2026-W49",
      assetClass: "forex",
      symbol: "6J1!",
      bias: "bullish",
      narrative: "Long yen",
      keyLevels: null,
      invalidation: null,
      executionTrigger: null,
      version: 1,
      reviewOutcome: "pending"
    }
    const jpySync = evaluateCrmSyncForAsset("USDJPY", "TAILWIND", false, [jpyPlan], [])
    expect(jpySync.hasActive).toBe(true)
    expect(jpySync.hasConflict).toBe(true)
    expect(jpySync.severity).toBe("warn")
  })
})

describe("BUG-P1-06 stationary rolling correlation & BUG-P1-10 alert pill navigation", () => {
  test("eliminates spurious high correlation between two independent upward trends", () => {
    const a: (readonly [string, number])[] = []
    const b: (readonly [string, number])[] = []
    const base = Date.UTC(2026, 0, 1)
    let va = 100
    let vb = 200
    for (let i = 0; i < 100; i += 1) {
      const ts = new Date(base + i * 86_400_000).toISOString().slice(0, 10)
      const stepA = 0.4 + Math.sin(i * 1.7) * 2.5
      const stepB = 0.6 + Math.cos(i * 2.3) * 3.1
      va = Math.max(10, va + stepA)
      vb = Math.max(10, vb + stepB)
      a.push([ts, va])
      b.push([ts, vb])
    }
    const corr = computeStationaryRollingCorrelation(a, b, 60)
    expect(corr.length).toBeGreaterThan(20)
    const latestR = corr[corr.length - 1][1]
    expect(Math.abs(latestR)).toBeLessThan(0.35)
  })

  test("routes SERIES_THRESHOLD to provenance and INSTITUTIONAL_TRIGGER to relevant desk", () => {
    expect(resolveAlertSymbolAction("SERIES_THRESHOLD", "OFR:FSI_TOTAL")).toEqual({
      kind: "series",
      seriesId: "OFR:FSI_TOTAL"
    })
    expect(resolveAlertSymbolAction("INSTITUTIONAL_TRIGGER", "basis_trade_squeeze")).toEqual({
      kind: "page",
      page: "desk_plumbing"
    })
    expect(resolveAlertSymbolAction("INSTITUTIONAL_TRIGGER", "xccy_shortage")).toEqual({
      kind: "page",
      page: "desk_global_fx"
    })
    expect(resolveAlertSymbolAction("INSTITUTIONAL_TRIGGER", "deribit_vol_shock")).toEqual({
      kind: "page",
      page: "desk_crypto_inst"
    })
    expect(resolveAlertSymbolAction("INSTITUTIONAL_TRIGGER", "eia_cushing_shock")).toEqual({
      kind: "page",
      page: "desk_commodities"
    })
    expect(resolveAlertSymbolAction("ASSET_SCORE_CROSS", "XAUUSD")).toEqual({
      kind: "asset",
      symbol: "XAUUSD"
    })
  })
})

describe("Phase 0 code hygiene: zero comments, <= 650 LOC, zero Recharts fragments", () => {
  const touchedFiles = [
    resolve(import.meta.dir, "../components/volSizingMath.ts"),
    resolve(import.meta.dir, "../components/VolSizingCard.tsx"),
    resolve(import.meta.dir, "../workspaces/ImpactWorkspace.tsx"),
    resolve(import.meta.dir, "../workspaces/OverviewWorkspace.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskCommoditiesPage.tsx"),
    resolve(import.meta.dir, "../workspaces/flow/FlowI095MetalsEnergyCard.tsx"),
    resolve(import.meta.dir, "../workspaces/impact/ImpactI095ContextStrip.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskPlumbingPage.tsx"),
    resolve(import.meta.dir, "../workspaces/overview/OverviewInstStressStrip.tsx"),
    resolve(import.meta.dir, "../workspaces/macro/MacroI096PlumbingCharts.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskI098CrossAssetPanels.tsx"),
    resolve(import.meta.dir, "../workspaces/desks/DeskCryptoInstPage.tsx"),
    resolve(import.meta.dir, "../workspaces/quant/QuantApiExportTab.tsx"),
    resolve(import.meta.dir, "../workspaces/quant/quantWhatIfHelpers.ts"),
    resolve(import.meta.dir, "../workspaces/quant/QuantWhatIfShockLab.tsx"),
    resolve(import.meta.dir, "../workspaces/quant/QuantEventIntelligenceCard.tsx"),
    resolve(import.meta.dir, "../workspaces/quant/QuantWalkForwardCard.tsx"),
    resolve(import.meta.dir, "auditReceiptsI095.ts"),
    resolve(import.meta.dir, "auditReceiptsQuant.ts"),
    resolve(import.meta.dir, "../components/CrmBridgeModal.tsx"),
    resolve(import.meta.dir, "../components/CrmBridgeActions.tsx"),
    resolve(import.meta.dir, "../components/AppSidebar.tsx"),
    resolve(import.meta.dir, "../components/richChartMath.ts"),
    resolve(import.meta.dir, "../components/RichMetricChart.tsx"),
    resolve(import.meta.dir, "../hooks/useWatchStream.ts"),
    resolve(import.meta.dir, "seriesPolarity.ts"),
    resolve(import.meta.dir, "../components/AlertCenterDrawer.tsx"),
    resolve(import.meta.dir, "../components/AlertRulesPanel.tsx"),
    resolve(import.meta.dir, "../workspaces/catalog/CatalogDomainDrawer.tsx"),
    resolve(import.meta.dir, "../components/funnel/ProvenanceDrawer.tsx"),
    resolve(import.meta.dir, "../workspaces/flow/FlowI096EnergyChart.tsx"),
    resolve(import.meta.dir, "../workspaces/FlowWorkspace.tsx"),
    resolve(import.meta.dir, "i096Format.ts"),
    resolve(import.meta.dir, "apiI096Types.ts"),
    resolve(import.meta.dir, "apiTypes.ts")
  ]

  test("enforces <= 650 LOC, zero comments, and zero Recharts v2 Fragments on all touched files", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g
    for (const filePath of touchedFiles) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      expect(lineCount).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(block.includes("<>")).toBe(false)
        expect(block.includes("<Fragment")).toBe(false)
      }
    }
  })
})

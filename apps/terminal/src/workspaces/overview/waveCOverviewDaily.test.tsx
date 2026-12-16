import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import type {
  WatchDeskContextInstrument,
  WatchDeskLiveInstrument,
  WatchIntradayBarsResponse
} from "@phark/shared"
import type {
  AssetImpactItem,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse
} from "@/lib/api"
import {
  buildRegimeTimelineModel,
  classifyRegimePhase,
  RegimeTimelineRibbonView
} from "@/components/RegimeTimelineRibbon"
import {
  classifyHorizonRow,
  extractGexRegimeMap,
  HorizonAlignmentMatrixView
} from "@/components/HorizonAlignmentMatrix"
import { buildMacroTransmissionDag } from "@/components/transmission/transmissionDagBuilder"
import {
  buildAssetCausalPathView,
  ImpactCausalPathStripView
} from "@/workspaces/impact/ImpactCausalPathStrip"
import { DailyDeskHeader, formatDeskClock } from "./daily/DailyDeskHeader"
import { buildLiveCorrelationMatrices } from "./daily/DailyDesk"
import { DeskInstrumentCard } from "./daily/DeskInstrumentCard"
import {
  buildIntradaySparklineGeometry,
  formatSpreadRegimeBadge,
  IntradaySparklineMini
} from "./daily/IntradaySparklineMini"
import {
  buildDeskCardModel,
  buildDeskKillzoneSummary,
  buildDeskRiskView,
  summarizeDeskFeeds
} from "./daily/deskModel"

function makeAsset(overrides: Partial<AssetImpactItem> = {}): AssetImpactItem {
  return {
    symbol: "ES1",
    name: "S&P 500 Futures",
    group: "INDICES",
    score: 38,
    verdict: "TAILWIND",
    tailwind_count: 4,
    headwind_count: 1,
    verdict_id: "Mendukung",
    verdict_en: "Tailwind",
    price_eod: {
      source_symbol: "ES1",
      as_of: "2026-12-15",
      close: 6025,
      chg_1d_pct: 0.4,
      chg_5d_pct: 1.2,
      chg_20d_pct: 3.1,
      range_52w_pos_pct: 78,
      atr_14: 45,
      atr_14_pct: 0.75,
      sparkline_30d: []
    },
    fast_daily_bias: {
      horizon: "1-5D",
      score: 24,
      verdict: "BULLISH_1_5D",
      active_signals: 3,
      drivers: []
    },
    active_drivers_now: {
      window_days: 90,
      half_life_days: 18,
      total_r2: 0.54,
      total_r2_pct: 54,
      as_of: "2026-12-15",
      excluded_own_vol: [],
      dxy_source: "FRED:DTWEXBGS",
      factors: [
        {
          id: "real_yield_10y",
          label: "10Y Real Yield",
          shapley_r2: 0.3,
          shapley_r2_pct: 30,
          share_pct: 55.6,
          ewma_beta: -0.42,
          ewma_corr: -0.58,
          rank: "ACTIVE_DOMINANT"
        },
        {
          id: "hy_oas",
          label: "HY Credit OAS",
          shapley_r2: 0.14,
          shapley_r2_pct: 14,
          share_pct: 25.9,
          ewma_beta: -0.21,
          ewma_corr: -0.35,
          rank: "SECONDARY"
        }
      ]
    },
    drivers: [],
    ...overrides
  }
}

function makeMacroWithRegimeSeries(): WatchMacroResponse {
  return {
    regime: {
      regime: { value: 0.88, state: "EXPANSION" },
      quadrant: { current: "GOLDILOCKS" },
      pillars: {
        A: { z: 0.9 },
        B: { z: -0.4 },
        C: { z: -0.2 },
        E: { z: -0.7 }
      }
    },
    curve: null,
    liquidity: null,
    volterm: null,
    fedwatch: null,
    deepBundles: {
      daily_liquidity_pulse: {
        status: "ACUTE_SCARCITY",
        thermometer: { sofr_iorb_bp: 12.5 },
        cash_drain: { flag: true }
      }
    },
    seriesBundles: {
      "SIGNAL:REGIME_SCORE": {
        latest: { ts: "2026-12-15", value: 0.88 },
        points: [
          ["2020-03-15", -1.4],
          ["2020-04-15", -1.1],
          ["2021-06-15", 1.15],
          ["2022-06-15", -0.95],
          ["2022-10-15", -1.2],
          ["2023-05-15", -0.35],
          ["2024-03-15", 0.35],
          ["2025-02-15", 0.45],
          ["2026-08-15", 0.92],
          ["2026-12-15", 0.88]
        ]
      },
      "FRED:DFII10": {
        latest: { ts: "2026-12-15", value: 1.95 },
        points: [
          ["2026-11-15", 2.15],
          ["2026-12-15", 1.95]
        ]
      }
    },
    calendar: null,
    pillarLineage: {},
    seriesMeta: [],
    raw: { soma: [], fiscal: [], calendar: [] },
    asOfUtc: "2026-12-15T10:00:00Z"
  }
}

function makeContextInstrument(): WatchDeskContextInstrument {
  return {
    deskId: "XAUUSD",
    group: "METALS",
    nameId: "Emas",
    nameEn: "Gold",
    swingSymbol: "XAUUSD",
    boundary: "NY17",
    priceDecimals: 2,
    eodSymbol: "XAUUSD",
    eodSource: "EODHD",
    eodLastDate: "2026-12-15",
    nDays: 500,
    lastClose: 2648,
    lastHigh: 2665,
    lastLow: 2635,
    atr14: 30,
    atr14Pct: 1.13,
    adr20Pct: 1.2,
    sigma1dPct: 1,
    expectedRangePct: 1.6,
    sigmaSource: "IMPLIED",
    rangeVsAtrQuantiles: null,
    rangeVsAtrN: 0,
    priorWeek: null,
    levelTakeStats: null
  }
}

function makeLiveInstrument(): WatchDeskLiveInstrument {
  return {
    deskId: "XAUUSD",
    price: 2654.2,
    priceSource: "EODHD_WS",
    priceTsUtc: "2026-12-15T09:59:55Z",
    priceAgeSec: 5,
    marketOpen: true,
    tradingDay: "2026-12-15",
    dayStartUtc: "2026-12-14T22:00:00Z",
    prevClose: 2648,
    anchorSource: "LIVE_ROLL",
    changePct: 0.23,
    changeSigma: 0.23,
    dayOpen: 2649,
    dayHigh: 2658,
    dayLow: 2642,
    rangePct: 0.6,
    rangeUsedPct: 38,
    rangeBucket: "p20-50",
    remaining1SigmaPct: 0.77,
    openLocation: "UPPER_HALF",
    levels: [
      { id: "PDH", price: 2665, distPct: 0.4, distSigma: 0.4, taken: false },
      { id: "DAY_OPEN", price: 2649, distPct: -0.2, distSigma: 0.2, taken: true },
      { id: "PDL", price: 2635, distPct: -0.7, distSigma: 0.7, taken: false }
    ],
    sessions: {},
    status: []
  }
}

describe("Wave C1: Empirical RegimeTimelineRibbon", () => {
  test("classifies EXPANSION / GOLDILOCKS / TIGHTENING / STRESS and renders empirical SVG ribbon without static 2020-2026 prose", () => {
    expect(classifyRegimePhase(0.9)).toBe("EXPANSION")
    expect(classifyRegimePhase(0.25)).toBe("GOLDILOCKS")
    expect(classifyRegimePhase(-0.3)).toBe("TIGHTENING")
    expect(classifyRegimePhase(-1.1)).toBe("STRESS")

    const macroData = makeMacroWithRegimeSeries()
    const model = buildRegimeTimelineModel({ macroData, activeRegimeScore: 0.88, windowMode: "ALL" })
    expect(model.source).toBe("live_series")
    expect(model.hasMoreThan5Y).toBe(true)
    expect(model.segments.map((s) => s.phase)).toContain("STRESS")
    expect(model.segments.map((s) => s.phase)).toContain("TIGHTENING")
    expect(model.segments.map((s) => s.phase)).toContain("GOLDILOCKS")
    expect(model.segments.map((s) => s.phase)).toContain("EXPANSION")

    const html = renderToStaticMarkup(
      <RegimeTimelineRibbonView
        isId={false}
        activeQuadrant="GOLDILOCKS"
        activeRegimeScore={0.88}
        macroData={macroData}
        onNavigatePage={() => {}}
      />
    )
    expect(html).toContain("Empirical Regime Score Ribbon")
    expect(html).toContain("EXPANSION")
    expect(html).toContain("STRESS")
    expect(html).toContain("Open Regime Analogues")
    expect(html).toContain("<svg")
    expect(html).not.toContain("COVID-19")
    expect(html).not.toContain("9.1% CPI")
  })

  test("degrades cleanly when SIGNAL:REGIME_SCORE is empty", () => {
    const empty = buildRegimeTimelineModel({ macroData: null, activeRegimeScore: null })
    expect(empty.source).toBe("empty")
    expect(empty.segments).toEqual([])
    const html = renderToStaticMarkup(
      <RegimeTimelineRibbonView isId={false} activeQuadrant={null} activeRegimeScore={null} macroData={null} />
    )
    expect(html).toContain("SIGNAL:REGIME_SCORE")
    expect(html).not.toContain("NaN")
  })
})

describe("Wave C2: Empirical HorizonAlignmentMatrix", () => {
  test("removes hardcoded quadrant bias and wires live decisionSheetData + gexCtaData across dynamic rows.length", () => {
    const neutralAsset = makeAsset({
      symbol: "XAUUSD",
      group: "METALS",
      score: 10,
      verdict: "MIXED",
      price_eod: {
        source_symbol: "XAUUSD",
        as_of: "2026-12-15",
        close: 2650,
        chg_1d_pct: 0,
        chg_5d_pct: 0,
        chg_20d_pct: 0.5,
        range_52w_pos_pct: 50,
        sparkline_30d: []
      },
      fast_daily_bias: null
    })
    const rowGoldilocks = classifyHorizonRow(neutralAsset, 10, "MIXED", "Goldilocks")
    const rowStagflation = classifyHorizonRow(neutralAsset, 10, "MIXED", "Stagflation")
    expect(rowGoldilocks.structureDir).toBe("NEUTRAL")
    expect(rowStagflation.structureDir).toBe("NEUTRAL")

    const gexCtaData: WatchGexCtaResponse = {
      available: true,
      asOfUtc: "2026-12-15T10:00:00Z",
      gexCta: null,
      gex: {
        products: [
          { symbol: "ES1", regime: "NEG_GAMMA", netGexUsd1Pct: -450 },
          { symbol: "XAUUSD", regime: "POS_GAMMA", netGexUsd1Pct: 220 }
        ]
      },
      cta: null,
      executionLadder: null,
      rvMatrix: null,
      deribitSummary: null
    }
    const gexMap = extractGexRegimeMap(gexCtaData)
    expect(gexMap.get("ES1")).toBe("NEG_GEX")
    expect(gexMap.get("XAUUSD")).toBe("POS_GEX")

    const decisionSheetData: WatchDecisionSheetResponse = {
      available: true,
      asOfUtc: "2026-12-15T10:00:00Z",
      decisionSheet: { asOf: "2026-12-15" },
      items: [
        {
          symbol: "ES1",
          name: "S&P 500",
          group: "INDICES",
          bucket: "TOP_LONGS",
          direction: "LONG",
          vetoActive: false,
          maxRiskScalar: 0.75,
          ruleFired: "FULL_CONFLUENCE_ALIGNED",
          horizon: "5-20D",
          score20d: 38,
          verdict20d: "TAILWIND"
        },
        {
          symbol: "BTCUSD",
          name: "Bitcoin",
          group: "CRYPTO",
          bucket: "FLAT_VETOED",
          direction: "FLAT",
          vetoActive: true,
          maxRiskScalar: 0,
          ruleFired: "HARD_VETO_RQ03_CRYPTO",
          horizon: "FLAT",
          score20d: -45,
          verdict20d: "HEADWIND"
        }
      ],
      openBookSummary: null
    }

    const html = renderToStaticMarkup(
      <HorizonAlignmentMatrixView
        isId={false}
        assets={[makeAsset(), neutralAsset, makeAsset({ symbol: "BTCUSD", group: "CRYPTO", score: -45, verdict: "HEADWIND" })]}
        quadrant="GOLDILOCKS"
        decisionSheetData={decisionSheetData}
        gexCtaData={gexCtaData}
        watchlist={["ES1"]}
        onOpenAssetDeepDive={() => {}}
        onToggleWatchlistSymbol={() => {}}
      />
    )
    expect(html).toContain("across all 3 instruments")
    expect(html).toContain("NEG GEX")
    expect(html).toContain("POS GEX")
    expect(html).toContain("TOP LONGS · 0.75×")
    expect(html).toContain("Risk Veto Active")
    expect(html).not.toContain("14 instruments")
  })
})

describe("Wave C3: Daily Desk timezone, live correlation, weekend stale suppression & 1m sparklines", () => {
  test("DailyDeskHeader formats ET/UTC/WIB clocks, displays live correlation label, and suppresses false weekend Feed stale", () => {
    const weekday = new Date("2026-12-15T14:30:00Z")
    expect(formatDeskClock(weekday, "ET", false).tzLabel).toBe("ET")
    expect(formatDeskClock(weekday, "UTC", false).secondaryUtcLabel).toBeNull()
    expect(formatDeskClock(weekday, "WIB", true).timeLabel).toBe("21:30")

    const weekend = new Date("2026-12-13T12:00:00Z")
    const weekendKz = buildDeskKillzoneSummary(weekend, false)
    expect(weekendKz.isWeekendClosed).toBe(true)

    const risk = buildDeskRiskView([], {}, weekday)
    const weekendHtml = renderToStaticMarkup(
      <DailyDeskHeader
        isId={false}
        now={weekend}
        timezone="ET"
        killzone={weekendKz}
        risk={risk}
        correlationSource="live"
        riskUnavailableReason={null}
        feeds={summarizeDeskFeeds([])}
        sseDisconnected={false}
        feedStale
        sizingSettings={{ equityUsd: 10000, riskPct: 1 }}
        equityFromJournal={false}
        onSizingChange={() => {}}
      />
    )
    expect(weekendHtml).toContain("ET")
    expect(weekendHtml).toContain("correlation: live")
    expect(weekendHtml).not.toContain("Feed stale")

    const weekdayHtml = renderToStaticMarkup(
      <DailyDeskHeader
        isId={false}
        now={weekday}
        timezone="UTC"
        killzone={buildDeskKillzoneSummary(weekday, false)}
        risk={risk}
        correlationSource="live"
        riskUnavailableReason={null}
        feeds={summarizeDeskFeeds([])}
        sseDisconnected={false}
        feedStale
        sizingSettings={{ equityUsd: 10000, riskPct: 1 }}
        equityFromJournal={false}
        onSizingChange={() => {}}
      />
    )
    expect(weekdayHtml).toContain("Feed stale")
    expect(weekdayHtml).toContain("UTC")
  })

  test("buildLiveCorrelationMatrices maps terminal and desk IDs from /api/watch/quant/correlation", () => {
    const corr = {
      assets: ["ES1", "NQ1", "XAUUSD"],
      correlations: {
        w20: [],
        w60: [
          [1, 0.91, 0.25],
          [0.91, 1, 0.2],
          [0.25, 0.2, 1]
        ],
        w252: [
          [1, 0.89, 0.15],
          [0.89, 1, 0.12],
          [0.15, 0.12, 1]
        ],
        delta20vs252: [],
        regimeBreaks: []
      }
    } as unknown as WatchQuantCorrelationResponse

    const mats = buildLiveCorrelationMatrices(corr)
    expect(mats).not.toBeNull()
    expect(mats?.corr60d.US500?.US100).toBe(0.91)
    expect(mats?.corr252d.ES1?.XAUUSD).toBe(0.15)
    expect(buildLiveCorrelationMatrices(null)).toBeNull()
  })

  test("IntradaySparklineMini & DeskInstrumentCard render 1m SVG path, PDH/PDL/Open, Abdi-Ranaldo spread badge, and Swing / DAG handoff", () => {
    expect(formatSpreadRegimeBadge("NORMAL").label).toBe("SPREAD OK")
    expect(formatSpreadRegimeBadge("ELEVATED").label).toBe("SPREAD ELEVATED")
    expect(formatSpreadRegimeBadge("LIQUIDITY_VACUUM").label).toBe("SPREAD VACUUM")
    expect(formatSpreadRegimeBadge("NORMAL", true).label).toBe("SPREAD —")

    const barsResponse: WatchIntradayBarsResponse = {
      symbol: "XAUUSD",
      asOfUtc: "2026-12-15T10:00:00Z",
      source: "MEMORY_RING",
      bars: [
        { bucketUtc: "2026-12-15T09:57:00Z", open: 2648, high: 2651, low: 2647, close: 2650, volume: 120 },
        { bucketUtc: "2026-12-15T09:58:00Z", open: 2650, high: 2654, low: 2649, close: 2653, volume: 150 },
        { bucketUtc: "2026-12-15T09:59:00Z", open: 2653, high: 2656, low: 2651, close: 2654.2, volume: 140 }
      ],
      spread: {
        effectiveSpreadBps: 14.2,
        baselineSpreadBps: 7.1,
        spreadRatio: 2.0,
        regime: "ELEVATED",
        riskScalar: 0.5,
        sampleBars: 3,
        insufficientData: false
      }
    }

    const geom = buildIntradaySparklineGeometry({
      bars: barsResponse.bars,
      pdh: 2665,
      pdl: 2635,
      dayOpen: 2649
    })
    expect(geom).not.toBeNull()
    expect(geom?.barCount).toBe(3)
    expect(geom?.path).toContain("M0.0,")

    const miniHtml = renderToStaticMarkup(
      <IntradaySparklineMini
        bars={barsResponse.bars}
        pdh={2665}
        pdl={2635}
        dayOpen={2649}
        spreadRegime="LIQUIDITY_VACUUM"
        spreadBps={32.4}
        decimals={2}
        isId={false}
      />
    )
    expect(miniHtml).toContain("SPREAD VACUUM")
    expect(miniHtml).toContain("32.4 bp")
    expect(miniHtml).toContain("PDH 2665.00")
    expect(miniHtml).toContain("Open 2649.00")
    expect(miniHtml).toContain("PDL 2635.00")

    const model = buildDeskCardModel({
      instrument: makeContextInstrument(),
      live: makeLiveInstrument(),
      swing: null,
      nextEvent: null,
      risk: buildDeskRiskView([], {}, new Date("2026-12-15T10:00:00Z")),
      cfdOffset: null,
      isId: false
    })
    const cardHtml = renderToStaticMarkup(
      <DeskInstrumentCard
        model={model}
        isId={false}
        onOpenDeepDive={() => {}}
        onSaveCfdOffset={async () => true}
        onToggleWatch={() => {}}
        journalAction={null}
        intradayBars={barsResponse}
      />
    )
    expect(cardHtml).toContain("SPREAD ELEVATED")
    expect(cardHtml).toContain("Swing / DAG →")
    expect(cardHtml).toContain("<svg")
  })
})

describe("Wave C4: ImpactCausalPathStrip", () => {
  test("uses buildMacroTransmissionDag to render upstream L1->L2 Shapley pipe, active L3 gates, and Overview DAG jump", () => {
    const dag = buildMacroTransmissionDag({
      macro: makeMacroWithRegimeSeries(),
      seriesBundles: makeMacroWithRegimeSeries().seriesBundles ?? null,
      assets: [makeAsset({ symbol: "XAUUSD", name: "Gold", group: "METALS" }), makeAsset()],
      correlations: {
        stockBondBeta: { beta60d: 0.32, beta252d: 0.18, regime: "INFLATION_SUPPLY" },
        goldSafeHavenParadox: { corrXauEs1_60d: 0.48, status: "EXPLOSIVE_PARADOX", severity: "PARADOX", paradoxActive: true }
      },
      gexCta: {
        available: true,
        asOfUtc: "2026-12-15T10:00:00Z",
        gexCta: null,
        gex: { products: [{ symbol: "ES1", regime: "NEG_GAMMA", netGexUsd1Pct: -320 }] },
        cta: null,
        executionLadder: null,
        rvMatrix: null,
        deribitSummary: null
      }
    })

    const view = buildAssetCausalPathView("XAUUSD", dag)
    expect(view.pipe?.id).toBe("l2_rates")
    expect(view.shapleySharePct).not.toBeNull()
    expect(view.activeGates.map((g) => g.id)).toContain("r2_gold_paradox")
    expect(view.activeGates.map((g) => g.id)).toContain("r3_reserve_knee")

    const html = renderToStaticMarkup(
      <ImpactCausalPathStripView
        symbol="XAUUSD"
        isId={false}
        dag={dag}
        onNavigateOverview={() => {}}
      />
    )
    expect(html).toContain("Active Causal Path · XAUUSD")
    expect(html).toContain("Shapley")
    expect(html).toContain("Gold Paradox")
    expect(html).toContain("Reserve Knee")
    expect(html).toContain("Open Overview DAG")
  })
})

describe("Wave C4 code hygiene: <= 650 LOC, zero comments, zero Recharts Fragments", () => {
  test("all C4 owned files obey LOC limits, zero comments, and zero Recharts Fragments", () => {
    const root = resolve(import.meta.dir, "../..")
    const files = [
      resolve(root, "components/RegimeTimelineRibbon.tsx"),
      resolve(root, "components/HorizonAlignmentMatrix.tsx"),
      resolve(root, "workspaces/overview/OverviewBeginnerFlow.tsx"),
      resolve(root, "workspaces/OverviewWorkspace.tsx"),
      resolve(root, "workspaces/overview/daily/DailyDeskHeader.tsx"),
      resolve(root, "workspaces/overview/daily/DailyDesk.tsx"),
      resolve(root, "workspaces/overview/daily/DeskInstrumentCard.tsx"),
      resolve(root, "workspaces/overview/daily/IntradaySparklineMini.tsx"),
      resolve(root, "workspaces/impact/ImpactCausalPathStrip.tsx"),
      resolve(root, "workspaces/ImpactWorkspace.tsx"),
      resolve(root, "workspaces/overview/waveCOverviewDaily.test.tsx")
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g

    for (const filePath of files) {
      const content = readFileSync(filePath, "utf8")
      const lineCount = content.split("\n").length
      const limit = filePath.endsWith("OverviewWorkspace.tsx") ? 630 : 650
      expect(lineCount).toBeLessThanOrEqual(limit)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})

import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { generateLiveVerdict } from "@phark/shared"
import { IntelNewsToolbar } from "./IntelNewsToolbar"
import {
  dedupeCalendarEvents,
  dedupeNewsArticles,
  formatCalendarScheduleLine,
  matchesNewsVelocityTopic,
  normalizeCalendarCountry,
  normalizeIntelTicker,
  type NewsVelocityTopicItem
} from "./intelHelpers"
import { parseSentimentRadars } from "./SentimentRadarsPanel"
import { resolveSeasonalitySampleYears } from "../quant/QuantSeasonalityWorkspace"
import { resolveIntradayReleaseWindow } from "../quant/QuantIntradayEventDrawer"
import { buildInflationMultiGaugeVerdict } from "../macro/MacroInflationSection"
import { buildCreditStressVerdict } from "../macro/MacroCreditSection"
import {
  alignInsiderOverlayWithFlowEquity,
  resolveEffectiveDivergenceClassification
} from "../flow/FlowDivergenceView"
import { classifyOkxInstrument } from "../flow/CryptoDerivativesSection"

describe("Task 4: V-25 News Topic Velocity layout, clickable pills, topic matching & calendar sigma", () => {
  test("IntelNewsToolbar renders horizontal flex-wrap strip and enables clicking all non-zero topic pills", () => {
    const velocityTopics: NewsVelocityTopicItem[] = [
      { topic: "ALL", recentCount: 25, velocityRatio: 1.2, state: "NORMAL" },
      { topic: "BOJ", recentCount: 3, velocityRatio: 9.33, state: "ELEVATED" },
      { topic: "CRYPTO", recentCount: 15, velocityRatio: 1.8, state: "NORMAL" },
      { topic: "GOLD", recentCount: 2, velocityRatio: 1.1, state: "NORMAL" },
      { topic: "EQUITY", recentCount: 3, velocityRatio: 1.0, state: "NORMAL" },
      { topic: "FED", recentCount: 1, velocityRatio: 0.9, state: "NORMAL" }
    ]
    const html = renderToStaticMarkup(
      <IntelNewsToolbar
        isId={false}
        assetFilter="ALL"
        topicFilter="ALL"
        watchlistNewsOnly={false}
        watchlistCount={4}
        articleCount={25}
        velocityTopics={velocityTopics}
        onToggleWatchlistOnly={() => {}}
        onSelectAsset={() => {}}
        onSelectTopic={() => {}}
      />
    )
    expect(html).toContain("flex flex-wrap items-center gap-1.5")
    expect(html).not.toContain('disabled=""')
    expect(html).not.toContain(" disabled")
  })

  test("matchesNewsVelocityTopic filters articles cleanly for macro topics and assets", () => {
    const goldArt = {
      title: "Gold bullion rallies as real yields retreat",
      summary: "Precious metals extend gains.",
      assetsJson: ["XAUUSD"]
    }
    const cryptoArt = {
      title: "Bitcoin ETF inflows accelerate while ETH holds support",
      summary: "Spot crypto demand rebounds.",
      assetsJson: ["BTCUSD"]
    }
    const bojArt = {
      title: "Bank of Japan Governor Ueda watches yen volatility",
      summary: "JGB yields firm.",
      assetsJson: ["USDJPY"]
    }
    expect(matchesNewsVelocityTopic(goldArt, "GOLD")).toBe(true)
    expect(matchesNewsVelocityTopic(goldArt, "CRYPTO")).toBe(false)
    expect(matchesNewsVelocityTopic(cryptoArt, "CRYPTO")).toBe(true)
    expect(matchesNewsVelocityTopic(bojArt, "BOJ")).toBe(true)
    expect(matchesNewsVelocityTopic(bojArt, "ALL")).toBe(true)
  })

  test("events_calendar wraps surprise sigma in normal-case so CSS uppercase does not turn sigma into Sigma", () => {
    const src = readFileSync(resolve(import.meta.dir, "../IntelWorkspace.tsx"), "utf8")
    expect(src).toMatch(/normal-case[^>]*>\{formatSigned\(surprise,\s*2\)\}σ/)
  })
})

describe("Wave 3.2 IntelWorkspace calendar country normalization, dedupe, tickers, spacing & sentiment radars", () => {
  test("normalizes US/USA/null calendar countries, deduplicates identical rows, and formats spacing cleanly", () => {
    expect(normalizeCalendarCountry({ country: "USA", name: "US CPI" })).toBe("US")
    expect(normalizeCalendarCountry({ country: null, name: "3-Year Note Auction" })).toBe("US")
    expect(normalizeCalendarCountry({ country: "JP", name: "BoJ Policy Rate" })).toBe("JP")

    const deduped = dedupeCalendarEvents([
      { ts_utc: "2026-12-08T18:00:00Z", country: "USA", name: "3-Year Note Auction", importance: "high" },
      { ts_utc: "2026-12-08T18:00:00Z", country: null, name: "3-Year Note Auction", importance: "high", actual: 4.15 }
    ])
    expect(deduped.length).toBe(1)
    expect(deduped[0]?.actual).toBe(4.15)

    expect(formatCalendarScheduleLine("01:00 WIB", "US", "3-Year Note Auction")).toBe(
      "01:00 WIB · US · 3-Year Note Auction"
    )
    expect(normalizeIntelTicker("GC1")).toBe("XAUUSD")
    expect(normalizeIntelTicker("SI1")).toBe("XAGUSD")
  })

  test("dedupeNewsArticles collapses duplicate titles and standardizes XAUUSD/XAGUSD tickers", () => {
    const deduped = dedupeNewsArticles([
      { newsId: "1", title: "Gold jumps on softer yields - Reuters", summary: "Short", assetsJson: ["GC1"] },
      { newsId: "2", title: "Gold jumps on softer yields - Bloomberg", summary: "Longer summary text", assetsJson: ["XAU", "SI1"] }
    ])
    expect(deduped.length).toBe(1)
    expect(deduped[0]?.assetsJson).toEqual(["XAUUSD", "XAGUSD"])
  })

  test("parseSentimentRadars reads live schema variants and hydrates from fallback articles instead of 0 Bullish / 0 Bearish", () => {
    const parsedMap = parseSentimentRadars({
      radars: {
        GC1: { net_score: 0.42, sample_count: 5, bias: "POSITIVE" },
        USDJPY: { netStanceScore: -0.35, sampleCount: 4 }
      }
    })
    expect(parsedMap?.assets.find((a) => a.asset === "XAUUSD")?.stance).toBe("BULLISH")
    expect(parsedMap?.assets.find((a) => a.asset === "USDJPY")?.stance).toBe("BEARISH")

    const hydrated = parseSentimentRadars(
      { assets: [{ asset: "XAUUSD", sample_count: 0, net_stance_score: 0, stance: "NEUTRAL" }] },
      [
        {
          source: "Reuters",
          title: "Gold rises",
          publishedAt: "2026-12-08T01:00:00Z",
          assetsJson: ["XAUUSD"],
          sentimentScore: 0.55,
          dimensionsJson: { perAsset: [{ asset: "XAUUSD", stance: "BULLISH", macroChannel: "REAL_YIELDS" }] }
        }
      ]
    )
    expect(hydrated?.assets[0]?.stance).toBe("BULLISH")
    expect(hydrated?.assets[0]?.sampleCount).toBe(1)
  })
})

describe("Wave 3.2 Quant, Macro & Flow domain card bug fixes", () => {
  test("QuantSeasonality syncs ALL sample years to 16Y across header and cards", () => {
    const sampleSlice = {
      nYears: 15,
      yearRange: [2011, 2025] as const,
      currentYear: 2026,
      currentMonth: 12,
      ytdCurrentPct: 12,
      seasonalYtdMedianPct: 20,
      months: [{ month: 1, label: "Jan", nYears: 16, winRatePct: 60, medianPct: 3, meanPct: 4, p25Pct: -2, p75Pct: 10 }],
      quarters: [{ quarter: 1, label: "Q1", nYears: 16, winRatePct: 62, medianPct: 8, meanPct: 9 }],
      ytdPath: []
    }
    const years = resolveSeasonalitySampleYears(
      sampleSlice,
      {
        symbol: "BTCUSD",
        name: "Bitcoin",
        group: "CRYPTO",
        asOf: "2026-12-08",
        firstDate: "2010-07-18",
        nTotalYears: 16,
        currentYear: 2026,
        currentMonth: 12,
        ytdCurrentPct: 12,
        windows: { "10Y": sampleSlice, "15Y": sampleSlice, ALL: sampleSlice }
      },
      "ALL"
    )
    expect(years).toBe(16)
  })

  test("QuantIntradayEventDrawer clearly distinguishes 08:30 ET (CPI/NFP) vs 14:00 ET (FOMC)", () => {
    expect(resolveIntradayReleaseWindow("CPI").timeEt).toBe("08:30 ET")
    expect(resolveIntradayReleaseWindow("NFP").timeEt).toBe("08:30 ET")
    expect(resolveIntradayReleaseWindow("FOMC").timeEt).toBe("14:00 ET")
  })

  test("MacroInflationSection verdict considers Core PCE / Sticky CPI / Cleveland Nowcast beyond T10YIE", () => {
    const verdict = buildInflationMultiGaugeVerdict(
      {
        "FRED:T10YIE": { latest: { ts: "2026-12-07", value: 2.31 }, points: [["2026-12-07", 2.31]] },
        "FRED:CORESTICKM159SFRBATL": { latest: { ts: "2026-11-01", value: 3.4 }, points: [["2026-11-01", 3.4]] },
        "CLEVE:NOW_CORE_PCE_MOM": { latest: { ts: "2026-12-07", value: 0.28 }, points: [["2026-12-07", 0.28]] }
      },
      null,
      false
    )
    expect(verdict).not.toBeNull()
    expect(verdict?.severity).toBe("watch")
    expect(verdict?.headline).toContain("Sticky CPI 3.40%")
    expect(verdict?.headline).toContain("Cleveland Nowcast Core PCE 0.28% MoM")
  })

  test("MacroCreditSection & shared HY_OAS verdict flag P86 (> P80) as elevated stress, never calm/neutral", () => {
    const hyPts: [string, number][] = Array.from({ length: 100 }, (_, i) => [
      `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
      i < 85 ? 2.5 + i * 0.01 : i === 99 ? 3.85 : 3.9 + (i - 85) * 0.02
    ])
    const res = buildCreditStressVerdict({ hyOasPoints: hyPts, isId: false })
    expect(res).not.toBeNull()
    expect((res?.percentile ?? 0) >= 80).toBe(true)
    expect(res?.verdict.severity).not.toBe("calm")

    const sharedVerdict = generateLiveVerdict({
      metricId: "FRED:BAMLH0A0HYM2",
      value: 3.85,
      unit: "%",
      delta: 0.04,
      deltaWindowLabel: "20d",
      asOf: "2026-12-07",
      freq: "D",
      percentile: 86,
      nObs: 750,
      minObsWindow: 252,
      lang: "en"
    })
    expect(sharedVerdict.severity).toBe("watch")
    expect(sharedVerdict.headline.toLowerCase()).not.toContain("remain calm")
  })

  test("FlowDivergence upgrades VX delta +118 out of Balanced and aligns Form 4 with flow_equity", () => {
    expect(
      resolveEffectiveDivergenceClassification({
        classification: "NEUTRAL",
        instScore: 18,
        retailScore: -100,
        divergenceScore: 118
      })
    ).toBe("CONTRARIAN_BULLISH")
    expect(
      resolveEffectiveDivergenceClassification({
        classification: "NEUTRAL",
        instScore: -18,
        retailScore: 100,
        divergenceScore: -118
      })
    ).toBe("CONTRARIAN_BEARISH")

    const aligned = alignInsiderOverlayWithFlowEquity(
      { f13EtfCrowding: null, breadthDivergence: null, insiderOpenBuySell: null },
      { breadth: { buyers_count: 14, sellers_count: 42, buy_sell_ratio: 0.33 } },
      "2026-12-08T00:00:00Z"
    )
    expect(aligned?.insiderOpenBuySell?.buyCount).toBe(14)
    expect(aligned?.insiderOpenBuySell?.sellCount).toBe(42)
  })

  test("CryptoDerivativesSection classifies OKX Crypto vs Equity-Perp cleanly", () => {
    expect(classifyOkxInstrument("BTC-USDT-SWAP")).toBe("crypto")
    expect(classifyOkxInstrument("ETH-USDT-SWAP")).toBe("crypto")
    expect(classifyOkxInstrument("NVDA-USDT-SWAP")).toBe("equity_perp")
    expect(classifyOkxInstrument("TSLA-USDT-SWAP")).toBe("equity_perp")
    expect(classifyOkxInstrument("AAPL-STOCK-USDT-SWAP")).toBe("equity_perp")
  })

  test("all Wave 3.2 edited files enforce <= 650 LOC, zero comments, zero Recharts fragments, and fixed glossary keys", () => {
    const ownedFiles = [
      "../IntelWorkspace.tsx",
      "intelHelpers.ts",
      "SentimentRadarsPanel.tsx",
      "IntelNewsFeedSplit.tsx",
      "../CatalogWorkspace.tsx",
      "../catalog/CatalogSeriesList.tsx",
      "../catalog/CatalogSeriesDetail.tsx",
      "../quant/QuantFormulaApiWorkspace.tsx",
      "../quant/QuantApiExportTab.tsx",
      "../quant/QuantSeasonalityWorkspace.tsx",
      "../quant/QuantIntradayEventDrawer.tsx",
      "../macro/MacroInflationSection.tsx",
      "../macro/MacroInflationGrowthChapter.tsx",
      "../macro/MacroCreditSection.tsx",
      "../macro/MacroVolGeoSection.tsx",
      "../macro/MacroCreditGeoChapter.tsx",
      "../macro/MacroI095GlobalFxCard.tsx",
      "../flow/FlowDivergenceView.tsx",
      "../flow/CryptoDerivativesSection.tsx",
      "../quant/QuantAnaloguesWorkspace.tsx",
      "../quant/QuantAnaloguesControls.tsx",
      "../quant/QuantAnaloguesResults.tsx",
      "../quant/QuantAnaloguesShapleyCard.tsx"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const rechartsFragRe = /<(LineChart|AreaChart|BarChart|ComposedChart)[^>]*>[\s\S]*?<>[\s\S]*?<(Line|Area|Bar|ReferenceLine)\b/
    for (const rel of ownedFiles) {
      const content = readFileSync(resolve(import.meta.dir, rel), "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(rechartsFragRe.test(content)).toBe(false)
    }

    const analoguesWs = readFileSync(resolve(import.meta.dir, "../quant/QuantAnaloguesWorkspace.tsx"), "utf8")
    const shapleyCard = readFileSync(resolve(import.meta.dir, "../quant/QuantAnaloguesShapleyCard.tsx"), "utf8")
    expect(analoguesWs).not.toContain('termKey="shapley_r2"')
    expect(shapleyCard).not.toContain('termKey="shapley_r2"')
    expect(analoguesWs).toContain('termKey="active_drivers_shapley"')
    expect(shapleyCard).toContain('termKey="active_drivers_shapley"')

    const volGeo = readFileSync(resolve(import.meta.dir, "../macro/MacroVolGeoSection.tsx"), "utf8")
    expect(volGeo).toContain('termKey="contango"')
  })
})

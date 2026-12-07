import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { ReactElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { TerminalProvider } from "@/context/TerminalContext"
import { TooltipProvider } from "@/components/ui/tooltip"
import type { QuantDivergenceAssetEntry } from "@/lib/api"
import { DivergenceMarketOverlaysCard } from "@/components/divergence/DivergenceMarketOverlaysCard"
import {
  F13EtfCrowdingCard,
  FmpEtfTrackerCard,
  resolveF13Columns,
  resolveF13TotalValB
} from "./FlowI092EtfPanels"
import { summarizeDivergenceEntries } from "./FlowDivergenceView"
import { computeFlowVerdict } from "./flowVerdict"

function renderWithProviders(node: ReactElement): string {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <TerminalProvider>
        <TooltipProvider>{node}</TooltipProvider>
      </TerminalProvider>
    </QueryClientProvider>
  )
}

function makeDivEntry(
  symbol: string,
  classification: QuantDivergenceAssetEntry["classification"]
): QuantDivergenceAssetEntry {
  return {
    symbol,
    name: symbol,
    group: "FX",
    asOf: "2026-12-07",
    classification,
    instScore: 30,
    retailScore: -30,
    divergenceScore: 60,
    retailSource: "COT",
    summaryEn: "",
    summaryId: "",
    components: { institutional: {}, retail: {} }
  }
}

describe("Task 1: V-14 flow_etf 13F crowding, weekend null 5D BTC ETF verdict, dynamic ETF count", () => {
  test("F13EtfCrowdingCard renders 13F Value ($B) when put/call $B are absent and hides Put/Call columns", () => {
    const items = [
      {
        symbol: "SPY",
        report_date: "2026-09-30",
        put_call_ratio: 1.42,
        total_invested_usd: 42_500_000_000,
        inst_ownership_pct: 68.4,
        holders_count: 3120,
        state: "BALANCED"
      },
      {
        symbol: "GLD",
        report_date: "2026-09-30",
        put_call_ratio: 0.78,
        total_val_b: 18.25,
        inst_ownership_pct: 49.1,
        holders_count: 1450,
        state: "BALANCED"
      }
    ]
    expect(resolveF13TotalValB(items[0])).toBeCloseTo(42.5, 4)
    expect(resolveF13TotalValB(items[1])).toBeCloseTo(18.25, 4)
    expect(resolveF13Columns(items)).toEqual({
      showPutCallCols: false,
      showTotalValCol: true
    })

    const html = renderWithProviders(
      <F13EtfCrowdingCard
        isId={false}
        deepBundles={{ f13_etf_crowding: { as_of: "2026-09-30", items } }}
      />
    )
    expect(html).not.toContain("Put ($B)")
    expect(html).not.toContain("Call ($B)")
    expect(html).toContain("13F Value ($B)")
    expect(html).toContain("$42.50B")
    expect(html).toContain("$18.25B")
  })

  test("F13EtfCrowdingCard hides all $B columns when neither put/call nor total value is present", () => {
    const items = [
      {
        symbol: "SPY",
        report_date: "2026-09-30",
        put_call_ratio: 1.42,
        inst_ownership_pct: 68.4,
        holders_count: 3120,
        state: "BALANCED"
      }
    ]
    expect(resolveF13Columns(items)).toEqual({
      showPutCallCols: false,
      showTotalValCol: false
    })
    const html = renderWithProviders(
      <F13EtfCrowdingCard
        isId={false}
        deepBundles={{ f13_etf_crowding: { as_of: "2026-09-30", items } }}
      />
    )
    expect(html).not.toContain("Put ($B)")
    expect(html).not.toContain("Call ($B)")
    expect(html).not.toContain("13F Value ($B)")
  })

  test("F13EtfCrowdingCard keeps Put ($B) and Call ($B) columns when at least one row has put/call values", () => {
    const items = [
      {
        symbol: "SPY",
        report_date: "2026-09-30",
        put_call_ratio: 1.6,
        total_put_val_b: 12.4,
        total_call_val_b: 7.75,
        state: "HEAVY_HEDGING"
      }
    ]
    expect(resolveF13Columns(items)).toEqual({
      showPutCallCols: true,
      showTotalValCol: false
    })
    const html = renderWithProviders(
      <F13EtfCrowdingCard
        isId={false}
        deepBundles={{ f13_etf_crowding: { as_of: "2026-09-30", items } }}
      />
    )
    expect(html).toContain("Put ($B)")
    expect(html).toContain("Call ($B)")
    expect(html).toContain("$12.40B")
    expect(html).toContain("$7.75B")
  })

  test("computeFlowVerdict filters out null btc_etf_musd weekend rows before summing last 5 trading days", () => {
    const res = computeFlowVerdict({
      subView: "etf_flows",
      finraRollupPoints: [],
      effectiveEntity: "",
      locale: "en",
      isId: false,
      rawRows: [],
      summary: {
        daily: [
          { date: "2026-11-27", btc_etf_musd: 100 },
          { date: "2026-11-30", btc_etf_musd: -200 },
          { date: "2026-12-01", btc_etf_musd: -300 },
          { date: "2026-12-02", btc_etf_musd: -47.7 },
          { date: "2026-12-03", btc_etf_musd: -500 },
          { date: "2026-12-04", btc_etf_musd: -751.3 },
          { date: "2026-12-05", btc_etf_musd: null },
          { date: "2026-12-06", btc_etf_musd: null },
          { date: "2026-12-07", btc_etf_musd: null }
        ]
      },
      asOfUtc: "2026-12-07T02:00:00Z"
    })
    expect(res.verdictInput?.value).toBe(-1799)
    expect(res.verdictInput?.asOf).toBe("2026-12-04")
  })

  test("FmpEtfTrackerCard displays dynamic ETF count instead of hardcoded 30-ETF", () => {
    const etfs = Array.from({ length: 44 }, (_, idx) => ({
      symbol: `ETF${idx + 1}`,
      asset_class: "EQUITY",
      aum_b: 10,
      nav: 100,
      flow_1d_musd: 0,
      flow_5d_musd: 12.5
    }))
    const htmlEn = renderWithProviders(
      <FmpEtfTrackerCard isId={false} tracker={{ as_of: "2026-12-06", etfs }} />
    )
    expect(htmlEn).toContain("44-ETF")
    expect(htmlEn).not.toContain("30-ETF")

    const htmlId = renderWithProviders(
      <FmpEtfTrackerCard isId={true} tracker={{ as_of: "2026-12-06", etfs }} />
    )
    expect(htmlId).toContain("44 ETF")
    expect(htmlId).not.toContain("30 ETF")
  })
})

describe("Task 2: flow_divergence summary counts from merged allEntries and secondary overlays card", () => {
  test("summarizeDivergenceEntries computes all bucket counts and symbols from merged 22 assets", () => {
    const entries: QuantDivergenceAssetEntry[] = [
      makeDivEntry("XAUUSD", "CONTRARIAN_BULLISH"),
      makeDivEntry("ZN", "CONTRARIAN_BULLISH"),
      makeDivEntry("ZB", "CONTRARIAN_BEARISH"),
      makeDivEntry("USDCHF", "CONTRARIAN_BEARISH"),
      makeDivEntry("ES1", "ALIGNED_BULLISH"),
      makeDivEntry("CL1", "ALIGNED_BEARISH"),
      makeDivEntry("EURUSD", "NEUTRAL")
    ]
    const out = summarizeDivergenceEntries(entries)
    expect(out.contrarianBullish).toEqual(["XAUUSD", "ZN"])
    expect(out.contrarianBearish).toEqual(["ZB", "USDCHF"])
    expect(out.alignedBullish).toEqual(["ES1"])
    expect(out.alignedBearish).toEqual(["CL1"])
  })

  test("DivergenceMarketOverlaysCard renders dynamic symbolStrip and appends % to delta P/C values", () => {
    const html = renderToStaticMarkup(
      <TooltipProvider>
        <DivergenceMarketOverlaysCard
          isId={false}
          overlays={{
            f13EtfCrowding: {
              SPY: {
                symbol: "SPY",
                asOf: "2026-09-30",
                nQuarters: 8,
                putCallRatio: 1.45,
                putCallRatioChange: 4.12,
                putCallZ: 1.2,
                investorsHolding: 3200,
                investorsChange: 45,
                shares13f: 1_000_000,
                totalInvestedUsd: 520_000_000_000,
                score: -22.5,
                state: "BEARISH_HEDGED"
              },
              IBIT: {
                symbol: "IBIT",
                asOf: "2026-09-30",
                nQuarters: 4,
                putCallRatio: 0.62,
                putCallRatioChange: -2.35,
                putCallZ: -0.9,
                investorsHolding: 910,
                investorsChange: 120,
                shares13f: 500_000,
                totalInvestedUsd: 48_000_000_000,
                score: 26.0,
                state: "BULLISH_CROWDED"
              }
            },
            insiderOpenBuySell: null,
            breadthDivergence: null
          }}
        />
      </TooltipProvider>
    )
    expect(html).toContain("(SPY · IBIT)")
    expect(html).not.toContain("(SPY · QQQ · GLD · TLT · HYG)")
    expect(html).toContain("+4.12%")
    expect(html).toContain("-2.35%")
  })

  test("edited flow, desks, events, catalog and divergence files enforce zero comments, <= 650 LOC, and zero Recharts fragments", () => {
    const editedFiles = [
      "FlowI092EtfPanels.tsx",
      "flowVerdict.ts",
      "FlowDivergenceView.tsx",
      "../../components/InstRetailDivergencePanel.tsx",
      "../../components/divergence/DivergenceMarketOverlaysCard.tsx",
      "../desks/fx/FxG8CbNewsToneWire.tsx",
      "../desks/DeskPlumbingPage.tsx",
      "../desks/DeskI098CrossAssetPanels.tsx",
      "../events/intelHelpers.ts",
      "../events/IntelNewsToolbar.tsx",
      "../IntelWorkspace.tsx",
      "../catalog/catalogMetadata.ts",
      "../CatalogWorkspace.tsx"
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const fragmentSeriesRe = /<>[\s\S]*?<(Line|Area|Bar|ReferenceLine)\b/
    for (const rel of editedFiles) {
      const content = readFileSync(resolve(import.meta.dir, rel), "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(fragmentSeriesRe.test(content)).toBe(false)
    }
  })
})

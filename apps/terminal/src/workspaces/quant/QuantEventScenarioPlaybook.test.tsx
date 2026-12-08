import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { ReactElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { computeEventScenarioPlaybook, computePortfolioEventScenarioImpact } from "@phark/shared"
import { TerminalProvider } from "@/context/TerminalContext"
import { TooltipProvider } from "@/components/ui/tooltip"
import type {
  QuantEventIntelligenceBundle,
  QuantGlobalEventStudiesBundle,
  WatchGexCtaResponse
} from "@/lib/api"
import { buildEventScenarioReceipt, buildPitNowcastReceipt } from "@/lib/auditReceiptsI108"
import { QuantEventScenarioPlaybook } from "./QuantEventScenarioPlaybook"
import { QuantEventIntelligenceCard } from "./QuantEventIntelligenceCard"
import { QuantEventStudyCard } from "./QuantEventStudyCard"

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

const SAMPLE_INTEL: QuantEventIntelligenceBundle = {
  asOf: "2026-12-08",
  currentMacroRegime: { asOf: "2026-12-08", rhoSB60d: 0.34, regime: "INFLATION_RATES_REGIME", source: "ES1_vs_TLT" },
  latestSpots: { EURUSD: 1.085, ES1: 6050, XAUUSD: 2680, USDJPY: 151.2 },
  upcomingNowcasts: [
    {
      eventType: "NFP",
      country: "US",
      unit: "K",
      name: "US Nonfarm Payrolls",
      scheduledUtc: "2026-12-11T13:30:00Z",
      consensus: 180,
      ensembleNowcast: 215,
      sigmaPit: 42.5,
      nowcastSkewZ: 0.82,
      nowcastValidation: {
        nOos: 24,
        rmseModel: 54.2,
        rmseConsensus: 63.1,
        rmseNaive: 79.4,
        skillVsConsensusPct: 14.1,
        directionHitRatePct: 68.0,
        status: "VALIDATED"
      },
      sources: [{ source: "PIT_RIDGE_NFP", label: "Strict-PIT Ridge (NFP)", value: 215, unit: "K" }]
    },
    {
      eventType: "JP_CORE_CPI",
      country: "JP",
      unit: "%",
      name: "Japan Core CPI YoY",
      scheduledUtc: "2026-12-18T23:30:00Z",
      consensus: 2.3,
      ensembleNowcast: 2.5,
      sigmaPit: 0.15,
      nowcastSkewZ: 1.33,
      nowcastValidation: {
        nOos: 8,
        rmseModel: 0.18,
        rmseConsensus: 0.21,
        rmseNaive: 0.25,
        skillVsConsensusPct: 14.3,
        directionHitRatePct: 62.5,
        status: "LOW_SAMPLE"
      }
    }
  ],
  impliedEventMoves: {
    asOf: "2026-12-08",
    assets: {
      EURUSD: { symbol: "EURUSD", expectedAbsMovePct: 0.45, sigmaJPct: 0.56, preEventIvPctl: 82 },
      ES1: { symbol: "ES1", expectedAbsMovePct: 0.72, sigmaJPct: 0.9, preEventIvPctl: 64 },
      XAUUSD: { symbol: "XAUUSD", expectedAbsMovePct: 0.85, sigmaJPct: 1.06, preEventIvPctl: 58 }
    }
  },
  conditionalMatrix: {
    CPI: {
      totalEvents: 28,
      assets: {
        EURUSD: {
          latestCotZ: 2.1,
          cotCrowdingState: "CROWDED_LONG",
          pooled: { n: 28, reactionSlope: -0.42, medianD0Pct: -0.25 },
          byRegime: {
            INFLATION_RATES_REGIME: { n: 12, reactionSlope: -0.5, medianD0Pct: -0.3 }
          },
          continuationVsFade: { n: 20, continuationRatePct: 60, fadeRatePct: 40 }
        },
        ES1: {
          latestCotZ: 1.9,
          cotCrowdingState: "CROWDED_LONG",
          pooled: { n: 26, reactionSlope: -0.62, medianD0Pct: -0.4 },
          byRegime: {
            INFLATION_RATES_REGIME: { n: 3, reactionSlope: -0.7, medianD0Pct: -0.5 }
          },
          continuationVsFade: { n: 18, continuationRatePct: 55, fadeRatePct: 45 }
        }
      }
    }
  }
}

const SAMPLE_GLOBAL: QuantGlobalEventStudiesBundle = {
  asOf: "2026-12-08",
  displayOnly: true,
  economies: ["EU", "JP", "UK"],
  families: ["EU_CPI", "JP_BOJ_RATE"],
  studies: {
    EU_CPI: {
      family: "EU_CPI",
      label: "Eurozone CPI",
      country: "EU",
      sigmaPit: 0.14,
      totalEvents: 22,
      dateRange: ["2023-01-06", "2026-12-01"],
      targetAssets: ["EURUSD", "DXY"],
      assets: {
        EURUSD: {
          byBucket: {
            ALL: {
              D0: { n: 22, median: 0.12, iqr: 0.3, hitRate: 55, mean: 0.1 },
              "D+1": { n: 22, median: 0.18, iqr: 0.4, hitRate: 58, mean: 0.15 },
              "D+5": { n: 22, median: 0.25, iqr: 0.6, hitRate: 60, mean: 0.2 }
            }
          },
          pooled: { n: 22, reactionSlope: 0.35, medianD0Pct: 0.12 },
          byRegime: { INFLATION_RATES_REGIME: { n: 10, reactionSlope: 0.42, medianD0Pct: 0.15 } },
          continuationRatePct: 57
        }
      },
      recentPrints: []
    },
    JP_BOJ_RATE: {
      family: "JP_BOJ_RATE",
      label: "BoJ Interest Rate Decision",
      country: "JP",
      sigmaPit: 0.1,
      totalEvents: 16,
      dateRange: ["2024-01-23", "2026-12-01"],
      targetAssets: ["USDJPY", "DXY"],
      assets: {
        USDJPY: {
          byBucket: {
            ALL: {
              D0: { n: 16, median: -0.45, iqr: 0.8, hitRate: 35, mean: -0.4 },
              "D+1": { n: 16, median: -0.6, iqr: 1.0, hitRate: 30, mean: -0.55 },
              "D+5": { n: 16, median: -0.9, iqr: 1.4, hitRate: 28, mean: -0.8 }
            }
          },
          pooled: { n: 16, reactionSlope: -0.55, medianD0Pct: -0.45 },
          continuationRatePct: 62
        }
      },
      recentPrints: []
    }
  }
}

const SAMPLE_GEX: WatchGexCtaResponse = {
  available: true,
  asOfUtc: "2026-12-08T00:00:00Z",
  gexCta: null,
  gex: {
    products: {
      EURUSD: { symbol: "EURUSD", regime: "NEG_GAMMA", netGexUsd1Pct: -120000000 },
      ES1: { symbol: "ES1", regime: "POS_GAMMA", netGexUsd1Pct: 450000000 }
    }
  },
  cta: null,
  executionLadder: null,
  rvMatrix: null,
  deribitSummary: null
}

describe("QuantEventScenarioPlaybook & I-107 Quant UI upgrades", () => {
  test("renders probabilistic boundary, 3-scenario table, FX pips, squeeze/vol/GEX badges, POOLED_FALLBACK & CRM P&L strip", () => {
    const html = renderWithProviders(
      <QuantEventScenarioPlaybook
        eventIntelligence={SAMPLE_INTEL}
        globalEventStudies={SAMPLE_GLOBAL}
        gexData={SAMPLE_GEX}
        openTradesOverride={[
          { id: "tr-1", symbol: "EURUSD", direction: "LONG", notionalUsd: 100000, accountEquityUsd: 50000 }
        ]}
        isPendingOverride={false}
      />
    )
    expect(html).toContain("Konteks Probabilistik · Bukan Ramalan Titik")
    expect(html).toContain("EURUSD")
    expect(html).toContain("ES1")
    expect(html).toContain("RISIKO SQUEEZE")
    expect(html).toContain("GEX -γ ACCEL")
    expect(html).toContain("IV CRUSH")
    expect(html).toContain("POOLED_FALLBACK")
    expect(html).toContain("LOW_SAMPLE")
    expect(html).toContain("Dampak Buku Terbuka CRM")
    expect(html).toContain("Audit / Math")
  })

  test("builds Glass-Box Audit Math receipts for Pre-Event Scenario Playbook and Strict-PIT Nowcast (RQ-10)", () => {
    const scenario = computeEventScenarioPlaybook({
      eventType: "CPI",
      eventTitle: "US CPI Inflation",
      country: "US",
      activeRegime: "INFLATION_RATES_REGIME",
      customZ: 1.25,
      assets: [
        {
          symbol: "EURUSD",
          spotPrice: 1.085,
          pooledSlice: { n: 28, reactionSlope: -0.42 },
          byRegime: { INFLATION_RATES_REGIME: { n: 12, reactionSlope: -0.5 } },
          expectedAbsMovePct: 0.45,
          preEventIvPctl: 82,
          latestCotZ: 2.1,
          gexRegime: "NEG_GAMMA"
        }
      ]
    })
    const port = computePortfolioEventScenarioImpact(scenario, [
      { id: "t1", symbol: "EURUSD", direction: "LONG", notionalUsd: 50000, accountEquityUsd: 25000 }
    ])
    const scenReceipt = buildEventScenarioReceipt({
      scenario,
      portfolio: port,
      asOf: "2026-12-08",
      consensus: 0.3,
      sigmaPit: 0.1,
      rawPrint: 0.42,
      unit: "%"
    })
    expect(scenReceipt.id).toBe("event-scenario-cpi")
    expect(scenReceipt.steps.length).toBe(2)
    expect(scenReceipt.headlineValue).toContain("Custom +1.25σ")

    const pitReceipt = buildPitNowcastReceipt({
      items: SAMPLE_INTEL.upcomingNowcasts ?? [],
      asOf: "2026-12-08",
      activeRegime: "INFLATION_RATES_REGIME",
      rhoSb60d: 0.34
    })
    expect(pitReceipt.id).toBe("rq10-pit-nowcast-audit")
    expect(pitReceipt.headlineValue).toContain("1 Validated")
    expect(pitReceipt.steps.some((s) => s.transformed?.includes("VALIDATED"))).toBe(true)
  })

  test("QuantEventIntelligenceCard renders RQ-10 OOS validation badges and country CurrencyFlagBadge SVG", () => {
    const html = renderWithProviders(
      <QuantEventIntelligenceCard
        eventIntelligence={SAMPLE_INTEL}
        asOfUtc="2026-12-08T00:00:00Z"
        isPending={false}
        isId
      />
    )
    expect(html).toContain("VALIDATED")
    expect(html).toContain("OOS n=24")
    expect(html).toContain("Skill +14.1%")
    expect(html).toContain("Hit 68%")
    expect(html).toContain("LOW_SAMPLE")
    expect(html).toContain("JPY flag")
    expect(html).toContain("USD flag")
  })

  test("QuantEventStudyCard renders US vs Global G8+CN region switcher with inline SVG flags", () => {
    const html = renderWithProviders(
      <QuantEventStudyCard
        eventStudies={null}
        globalEventStudies={SAMPLE_GLOBAL}
        isPending={false}
        theme="dark"
        isId
        onOpenAssetDeepDive={() => {}}
      />
    )
    expect(html).toContain("AS (12 Event)")
    expect(html).toContain("Global G8+CN (2 Event)")
    expect(html).toContain("USD flag")
    expect(html).toContain("EUR flag")
  })

  test("enforces strict LOC caps, zero comments, zero Recharts fragments, and zero prose em-dash across all Track 4 owned files", () => {
    const owned: readonly [string, number][] = [
      [resolve(import.meta.dir, "../../lib/api.ts"), 650],
      [resolve(import.meta.dir, "../../lib/auditReceiptsI108.ts"), 220],
      [resolve(import.meta.dir, "QuantEventScenarioPlaybook.tsx"), 480],
      [resolve(import.meta.dir, "QuantEventsAuditWorkspace.tsx"), 650],
      [resolve(import.meta.dir, "QuantEventIntelligenceCard.tsx"), 650],
      [resolve(import.meta.dir, "QuantEventStudyCard.tsx"), 650],
      [resolve(import.meta.dir, "QuantIntradayEventDrawer.tsx"), 650],
      [resolve(import.meta.dir, "../events/BreakingCatalystImpactCard.tsx"), 340],
      [resolve(import.meta.dir, "../IntelWorkspace.tsx"), 650],
      [resolve(import.meta.dir, "QuantEventScenarioPlaybook.test.tsx"), 650],
      [resolve(import.meta.dir, "../events/BreakingCatalystImpactCard.test.tsx"), 650]
    ]
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g
    const proseEmDashRe = /[A-Za-z0-9]\s*—\s*[A-Za-z0-9]/

    for (const [filePath, maxLoc] of owned) {
      const content = readFileSync(filePath, "utf8")
      const lines = content.split("\n").length
      expect(lines).toBeLessThanOrEqual(maxLoc)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(proseEmDashRe.test(content)).toBe(false)
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})

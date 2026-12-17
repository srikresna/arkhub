import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { WatchTransmissionTraceResponse, WaveCIntelBundle } from "@phark/shared"
import { buildTransmissionEcosystem } from "./transmissionEcosystemEnricher"
import { TransmissionCatalystStrip } from "./TransmissionCatalystStrip"
import { TransmissionAssetPicker } from "./TransmissionAssetPicker"
import { TransmissionReverseTracePanel } from "./TransmissionReverseTracePanel"
import type { TransmissionCoreAssetRow } from "./transmissionTypes"

const SAMPLE_TRACE: WatchTransmissionTraceResponse = {
  symbol: "XAUUSD",
  name: "Gold Spot",
  group: "METALS",
  isCore: true,
  isDisplayOnly: false,
  asOfUtc: "2026-12-17T06:00:00Z",
  previewMode: false,
  stage5Outcome: {
    score: 14,
    verdict: "MIXED",
    actionBucket: "WAIT_PULLBACK",
    maxRiskScalar: 0.5,
    vetoActive: false,
    vetoReasons: [],
    macroR2Pct: 59.4,
    chg1dPct: 0.3,
    chg5dPct: 1.1,
    chg20dPct: 4.2,
    closePrice: 2688.4,
    priceAsOf: "2026-12-16",
    scoreWaterfall: { macroContribution: 12, flowContribution: -6, intelContribution: 8, activeDriverCount: 4, totalDriverCount: 6 },
    waveC: {
      harVol5dPct: 17.8,
      harVol20dPct: 16.4,
      cjmJumpProbPct: 24.0,
      cjmRegime: "NORMAL_DIFFUSIVE",
      straddleImpliedMovePct: 1.5,
      straddleRvRatio: 1.22,
      straddleEventName: "US CPI",
      charmVannaRegime: "BALANCED",
      oilPhysicalRegime: null,
      bojRisk: null,
      boeStance: null
    }
  },
  stage4GatesAndFlow: {
    gates: [
      { id: "r1_stock_bond", shortLabel: "R1 · S-B FLIP", labelId: "S-B", labelEn: "S-B", status: "NORMAL", appliesToAsset: true, metric: "β60 -0.09", effectId: "Normal", effectEn: "Normal", jumpPageId: "quant_matrix" },
      { id: "r2_gold_paradox", shortLabel: "R2 · GOLD PARADOX", labelId: "Gold", labelEn: "Gold", status: "BREAK", appliesToAsset: true, metric: "ρ60 +0.52", effectId: "Paradoks aktif", effectEn: "Paradox active", jumpPageId: "quant_matrix" },
      { id: "r3_reserve_knee", shortLabel: "R3 · RESERVE KNEE", labelId: "Reserve", labelEn: "Reserve", status: "WATCH", appliesToAsset: false, metric: "SOFR-IORB +5.0 bp", effectId: "Watch", effectEn: "Watch", jumpPageId: "liq_plumbing" },
      { id: "r4_gex_cta", shortLabel: "R4 · GEX & CJM", labelId: "GEX", labelEn: "GEX", status: "WATCH", appliesToAsset: true, metric: "POS_GAMMA · Jump 24%", effectId: "Waspada", effectEn: "Watch", jumpPageId: "quant_matrix" },
      { id: "r5_flow_crowding", shortLabel: "R5 · FLOW & COT", labelId: "Flow", labelEn: "Flow", status: "BREAK", appliesToAsset: true, metric: "Inst +42 vs Ret -12", effectId: "Institusi beli", effectEn: "Institutions buying", jumpPageId: "flow_divergence" }
    ],
    positioning: {
      available: true,
      asOf: "2026-12-14",
      instScore: 42,
      retailScore: -12,
      divergenceGap: 54,
      summaryId: "Institusi akumulasi saat ritel distribusi",
      summaryEn: "Institutions accumulating while retail distributes",
      smartMoneyNet: 184000,
      smartMoneyZ52w: 1.45,
      retailNet: -9200,
      retailZ52w: -0.62,
      retailSource: "COT Non-Reportables"
    },
    activeCatalysts: [
      { archetype: "BOE_HAWKISH", label: "BoE Hawkish", headline: "BoE guides cautious easing", source: "EODHD", severity: "MEDIUM", matchesAsset: true, empiricalD1Pct: 0.4, empiricalD5Pct: 1.1 }
    ]
  },
  stage3DriversAndPipes: {
    topPipeId: "l2_rates",
    pipeShares: { l2_rates: 48, l2_liquidity: 12, l2_credit: 10, l2_fx: 30 },
    pipeBetas: { l2_rates: -0.62, l2_liquidity: 0.31, l2_credit: 0.14, l2_fx: -0.58 },
    gfevdNet: -11.4,
    driversByDomain: {
      MACRO: [
        { id: "real_yield", label: "US 10Y Real Yield", domain: "MACRO", impact: 1, weight: 20, signedContribution: 20, reading: "2.77% (-15 bp/20d)", reasonId: "Real yield turun", reasonEn: "Real yields falling", pipeId: "l2_rates", pillarIds: ["B"], linkSeries: "FRED:DFII10", rawDomains: [], linkWorkspace: "MACRO" }
      ],
      FLOW: [
        { id: "etf_flow", label: "Spot ETF 5D Net Flow", domain: "FLOW", impact: -1, weight: 16, signedContribution: -16, reading: "-4.3t", reasonId: "Arus keluar ETF", reasonEn: "ETF outflows", pipeId: "l2_credit", pillarIds: [], linkSeries: null, rawDomains: ["etf_flows"], linkWorkspace: "FLOW" }
      ],
      INTEL: [
        { id: "news_sentiment", label: "AI News Sentiment", domain: "INTEL", impact: 1, weight: 8, signedContribution: 8, reading: "+0.22", reasonId: "Berita positif", reasonEn: "Positive news", pipeId: null, pillarIds: [], linkSeries: null, rawDomains: [], linkWorkspace: "INTEL" }
      ]
    }
  },
  stage2PillarsAndFormulas: {
    dalioQuadrant: "GOLDILOCKS",
    regimeScore: 0.35,
    regimeState: "RISK_ON",
    pillars: [
      {
        pillarId: "B",
        labelId: "Pilar B · Real Yield & Term Prem",
        labelEn: "Pillar B · Real Yield & Term Prem",
        isPrimaryForAsset: true,
        value: -0.27,
        weight: 0.2,
        weightedZ: -0.05,
        state: "FALLING",
        ts: "2026-12-17",
        zFormula: "wmean(0.40*-z(d60d(DFII10),1260),0.30*-z(DFII10,1260),0.30*-z(d60d(ACMTP10),1260))",
        parts: [
          { seriesId: "FRED:DFII10", role: "z", z: 0.42, sign: -1, weight: 0.4, window: 1260, nObs: 1700, ts: "2026-12-15", contribution: -0.17, latestValue: 2.77, delta20d: -0.15 }
        ],
        gaps: [
          { code: "release_ts_unknown", level: "L3", nodeId: "obs:FRED:DFII10", severity: "warn", messageId: "Tanggal rilis tidak diketahui", messageEn: "Release ts unknown" }
        ]
      }
    ]
  },
  stage1RawEvidence: {
    seriesCount: 1,
    domainRowCount: 1,
    seriesObservations: [
      {
        seriesId: "FRED:DFII10",
        label: "10Y TIPS Real Yield",
        source: "FRED",
        unit: "%",
        frequency: "D",
        latestTs: "2026-12-15",
        latestValue: 2.77,
        delta20d: -0.15,
        recentPoints: [["2026-12-11", 2.84], ["2026-12-15", 2.77]],
        linkedDrivers: ["US 10Y Real Yield"],
        linkedPillars: ["B"]
      }
    ],
    domainRawRows: [
      {
        domain: "comex_stocks",
        entityKey: "GOLD",
        recordTs: "2026-12-16",
        subKey: "daily",
        source: "CME",
        summaryMetrics: [{ key: "registered", value: "17,200,000" }, { key: "eligible", value: "21,500,000" }]
      }
    ]
  }
}

describe("Transmission Map v3 — Progressive Ecosystem & Reverse-Trace Panel", () => {
  test("buildTransmissionEcosystem builds all 6 real pillars A-F, Wave C L0 signals, and R5 Flow gate", () => {
    const waveC = {
      oil_physical_balance: { regime: "TIGHT_PHYSICAL" },
      boj_boe_watch: { boj: { intervention_risk: "ELEVATED" }, boe: { mpc_stance: "SPLIT_EASING" } },
      har_rsv_cjm: { assets: [{ symbol: "BTCUSD", cjm_jump_prob_pct: 38.5 }] },
      nowcast_residual_straddle: { straddles: [{ symbol: "ES1", event_name: "US CPI", iv_rv_ratio: 1.34 }] }
    } as unknown as WaveCIntelBundle

    const eco = buildTransmissionEcosystem({
      macro: {
        regime: {
          pillars: {
            A: { value: 0.81, weight: 0.2, state: "NEUTRAL", lineage: { z_formula: "fA", parts_detail: [{ series_id: "FRED:DFF" }] } },
            B: { value: -0.27, weight: 0.2, state: "FALLING" },
            C: { value: 0.55, weight: 0.15, state: "COOLING" },
            D: { value: 0.7, weight: 0.15, state: "ACCELERATING" },
            E: { value: 0.36, weight: 0.15, state: "EXPANDING" },
            F: { value: -0.6, weight: 0.15, state: "ELEVATED" }
          }
        }
      } as never,
      workbench: {
        newsCatalystImpact: { activeCatalysts: [{ archetype: "BOE_HAWKISH", label: "BoE Hawkish", headline: "BoE watch", severity: "MEDIUM" }] },
        instRetailDivergence: { assets: { XAUUSD: { instScore: 42, retailScore: -12 } } }
      } as never,
      waveC
    })

    expect(eco.sixPillars.map((p) => p.pillarId)).toEqual(["A", "B", "C", "D", "E", "F"])
    expect(eco.sixPillars.find((p) => p.pillarId === "D")?.value).toBe(0.7)
    expect(eco.catalysts.oilPhysicalRegime).toBe("TIGHT_PHYSICAL")
    expect(eco.catalysts.bojRisk).toBe("ELEVATED")
    expect(eco.catalysts.maxJumpSymbol).toBe("BTCUSD")
    expect(eco.flowGate.status).toBe("BREAK")
    expect(eco.flowGate.topDivergence?.symbol).toBe("XAUUSD")
  })

  test("renders CatalystStrip, AssetPicker (no native select), and 5-Stage ReverseTracePanel in full audit mode", () => {
    const eco = buildTransmissionEcosystem({
      waveC: {
        oil_physical_balance: { regime: "TIGHT_PHYSICAL" },
        boj_boe_watch: { boj: { intervention_risk: "ELEVATED" }, boe: { mpc_stance: "SPLIT_EASING" } }
      } as unknown as WaveCIntelBundle
    })

    const stripHtml = renderToStaticMarkup(
      <TransmissionCatalystStrip
        ecosystem={eco}
        isId
        onTraceSymbol={() => {}}
        onNavigatePage={() => {}}
      />
    )
    expect(stripHtml).toContain("TIGHT_PHYSICAL")
    expect(stripHtml).toContain("R5 · FLOW")
    expect(stripHtml).toContain("D · Pertumbuhan")

    const sampleAssets: TransmissionCoreAssetRow[] = [
      {
        symbol: "XAUUSD", name: "Gold Spot", group: "METALS", isCore: true, isDisplayOnly: false,
        score: 14, verdict: "MIXED", actionBucket: "WAIT_PULLBACK", maxRiskScalar: 0.5, macroR2Pct: 59,
        topPipeId: "l2_rates", pipeShares: { l2_rates: 48, l2_liquidity: 12, l2_credit: 10, l2_fx: 30 },
        pipeBetas: { l2_rates: -0.6, l2_liquidity: null, l2_credit: null, l2_fx: -0.5 },
        ridgeBetas: {}, beta60Vs252Flip: false, gfevdNet: -11, chg20dPct: 4.2, sparkline30d: [], vetoActive: false
      }
    ]
    const pickerHtml = renderToStaticMarkup(
      <TransmissionAssetPicker assets={sampleAssets} selectedSymbol="XAUUSD" isId onSelectSymbol={() => {}} />
    )
    expect(pickerHtml).toContain("XAUUSD")
    expect(pickerHtml).not.toContain("<select")

    const qc = new QueryClient()
    const traceHtml = renderToStaticMarkup(
      <QueryClientProvider client={qc}>
        <TransmissionReverseTracePanel
          symbol="XAUUSD"
          auditAllMode
          isId
          preloadedTrace={SAMPLE_TRACE}
          onNavigatePage={() => {}}
          onOpenAssetDeepDive={() => {}}
          onOpenSeriesProvenance={() => {}}
          onOpenCatalogSeries={() => {}}
        />
      </QueryClientProvider>
    )
    expect(traceHtml).toContain("Tahap 5")
    expect(traceHtml).toContain("Tahap 4")
    expect(traceHtml).toContain("Tahap 3")
    expect(traceHtml).toContain("Tahap 2")
    expect(traceHtml).toContain("Tahap 1")
    expect(traceHtml).toContain("FRED:DFII10")
    expect(traceHtml).toContain("comex_stocks")
    expect(traceHtml).toContain("wmean(0.40*-z(d60d(DFII10),1260)")
  })

  test("hygiene: all v3 transmission files obey <= 650 LOC, zero comments, zero native select, zero one-sided accent borders", () => {
    const files = [
      resolve(import.meta.dir, "transmissionEcosystemEnricher.ts"),
      resolve(import.meta.dir, "TransmissionCatalystStrip.tsx"),
      resolve(import.meta.dir, "TransmissionAssetPicker.tsx"),
      resolve(import.meta.dir, "TransmissionTraceRawStage.tsx"),
      resolve(import.meta.dir, "TransmissionReverseTracePanel.tsx"),
      resolve(import.meta.dir, "TransmissionInspectorBar.tsx"),
      resolve(import.meta.dir, "TransmissionFullscreenModal.tsx"),
      resolve(import.meta.dir, "..", "MacroDominoMap.tsx")
    ]
    for (const f of files) {
      const text = readFileSync(f, "utf8")
      expect(text.split(/\r?\n/).length).toBeLessThanOrEqual(650)
      expect(text).not.toMatch(/^\s*\/\//m)
      expect(text).not.toMatch(/\/\*/)
      expect(text).not.toMatch(/<select[\s>]/i)
      expect(text).not.toMatch(/\bborder-[lr]-[24]\b/)
    }
  })
})

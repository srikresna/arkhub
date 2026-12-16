import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { renderToStaticMarkup } from "react-dom/server"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { TerminalProvider } from "@/context/TerminalContext"
import type {
  AssetImpactItem,
  WatchDecisionSheetResponse,
  WatchGexCtaResponse,
  WatchMacroResponse,
  WatchQuantCorrelationResponse,
  WatchQuantWorkbenchResponse
} from "@/lib/api"
import { buildMacroTransmissionDag, computeVisibleGraphState } from "./transmissionDagBuilder"
import { TRANSMISSION_CORE_ASSETS, type TransmissionDagInput } from "./transmissionTypes"
import { TransmissionSynthesisHeader } from "./TransmissionSynthesisHeader"
import { TransmissionDagSvg } from "./TransmissionDagSvg"
import { TransmissionInspectorBar } from "./TransmissionInspectorBar"
import { TransmissionFullscreenBody } from "./TransmissionFullscreenModal"
import { MacroDominoMap } from "../MacroDominoMap"

function makePoints(start: number, step: number, count = 25): readonly (readonly [string, number])[] {
  return Array.from({ length: count }, (_, idx) => {
    const day = String((idx % 28) + 1).padStart(2, "0")
    return [`2026-11-${day}`, Number((start + idx * step).toFixed(3))] as const
  })
}

function makeAsset(
  symbol: string,
  name: string,
  group: AssetImpactItem["group"],
  score: number,
  verdict: AssetImpactItem["verdict"],
  totalR2Pct: number,
  factors: readonly { readonly id: string; readonly label: string; readonly share_pct: number; readonly ewma_beta: number }[]
): AssetImpactItem {
  return {
    symbol,
    name,
    group,
    score,
    verdict,
    tailwind_count: verdict === "TAILWIND" ? 3 : 1,
    headwind_count: verdict === "HEADWIND" ? 3 : 1,
    verdict_id: verdict,
    verdict_en: verdict,
    drivers: [],
    price_eod: {
      source_symbol: symbol,
      close: 100,
      as_of: "2026-12-15",
      chg_1d_pct: 0.3,
      chg_5d_pct: 0.9,
      chg_20d_pct: score >= 0 ? 2.4 : -1.8,
      range_52w_pos_pct: 62,
      sparkline_30d: makePoints(95, 0.2, 20)
    },
    active_drivers_now: {
      window_days: 60,
      half_life_days: 30,
      total_r2: Number((totalR2Pct / 100).toFixed(4)),
      total_r2_pct: totalR2Pct,
      as_of: "2026-12-15",
      excluded_own_vol: [],
      dxy_source: "FRED:DTWEXBGS",
      factors: factors.map((f, idx) => ({
        id: f.id,
        label: f.label,
        share_pct: f.share_pct,
        shapley_r2: Number(((totalR2Pct * f.share_pct) / 10000).toFixed(4)),
        shapley_r2_pct: Number(((totalR2Pct * f.share_pct) / 100).toFixed(2)),
        ewma_beta: f.ewma_beta,
        ewma_corr: f.ewma_beta >= 0 ? 0.55 : -0.55,
        rank: idx === 0 ? "ACTIVE_DOMINANT" : "SECONDARY"
      }))
    }
  }
}

function makeRichInput(opts?: { readonly activeBreaks?: boolean }): TransmissionDagInput {
  const activeBreaks = opts?.activeBreaks ?? true
  const seriesBundles: WatchMacroResponse["seriesBundles"] = {
    "FRED:GDPNOW": { latest: { ts: "2026-12-15", value: 2.3 }, points: makePoints(1.9, 0.02) },
    "FRED:T5YIFR": { latest: { ts: "2026-12-15", value: 2.35 }, points: makePoints(2.2, 0.006) },
    "FRED:DGS2": { latest: { ts: "2026-12-15", value: 4.18 }, points: makePoints(3.95, 0.01) },
    "FRED:DFII10": { latest: { ts: "2026-12-15", value: 2.05 }, points: makePoints(1.85, 0.008) },
    "NYFED:ACMTP10": { latest: { ts: "2026-12-15", value: 0.42 }, points: makePoints(0.3, 0.005) },
    "FRED:T10Y2Y": { latest: { ts: "2026-12-15", value: 0.28 }, points: makePoints(0.15, 0.005) },
    "FRED:BAMLH0A0HYM2": { latest: { ts: "2026-12-15", value: 3.15 }, points: makePoints(3.4, -0.01) },
    "YAHOO:MOVE": { latest: { ts: "2026-12-15", value: 94 }, points: makePoints(102, -0.3) },
    "FRED:VIXCLS": { latest: { ts: "2026-12-15", value: 15.2 }, points: makePoints(17, -0.07) },
    "FRED:VXVCLS": { latest: { ts: "2026-12-15", value: 17.4 }, points: makePoints(18, -0.02) },
    "FRED:DTWEXBGS": { latest: { ts: "2026-12-15", value: 126.4 }, points: makePoints(124.2, 0.09) }
  }

  const macro = {
    asOfUtc: "2026-12-15T12:00:00Z",
    regime: {
      quadrant: { current: "GOLDILOCKS" },
      pillars: {
        A: { value: 0.85 },
        B: { value: -0.42 },
        C: { value: 0.3 },
        E: { value: -0.65 }
      },
      dollar_smile: { latest: 0.45 }
    },
    liquidity: {
      history: Array.from({ length: 24 }, (_, i) => ({
        ts: `2026-11-${String((i % 28) + 1).padStart(2, "0")}`,
        net_liquidity_b: 5920 + i * 6
      }))
    },
    seriesBundles,
    deepBundles: {
      daily_policy_pulse: { jk_shock: { regime: "PURE_HAWKISH" } },
      daily_liquidity_pulse: {
        status: activeBreaks ? "ACUTE_SCARCITY" : "AMPLE",
        cash_drain: { flag: activeBreaks },
        thermometer: { sofr_iorb_bp: activeBreaks ? 12.5 : 1.2, xccy_eurusd_bp: -14.2 }
      },
      fiscal_divergence: {
        summary: { us_fiscal_balance_pct: -6.4, us_fiscal_impulse_pp: 0.8 }
      },
      fx_g8_institutional: {
        policy_diffusion: { net_diffusion_pct: 18 }
      }
    }
  } as unknown as WatchMacroResponse

  const assets: readonly AssetImpactItem[] = [
    makeAsset("XAUUSD", "Gold", "METALS", 52, "TAILWIND", 64, [
      { id: "real_yield_10y", label: "TIPS", share_pct: 44, ewma_beta: -0.62 },
      { id: "dxy_daily", label: "USD", share_pct: 36, ewma_beta: -0.51 },
      { id: "net_liq", label: "Liq", share_pct: 20, ewma_beta: 0.34 }
    ]),
    makeAsset("ES1", "S&P 500", "INDICES", 38, "TAILWIND", 58, [
      { id: "real_yield_10y", label: "TIPS", share_pct: 38, ewma_beta: -0.45 },
      { id: "hy_oas", label: "Credit", share_pct: 34, ewma_beta: -0.58 },
      { id: "net_liq", label: "Liq", share_pct: 28, ewma_beta: 0.42 }
    ]),
    makeAsset("BTCUSD", "Bitcoin", "CRYPTO", 61, "TAILWIND", 51, [
      { id: "net_liq", label: "Liq", share_pct: 48, ewma_beta: 0.72 },
      { id: "dxy_daily", label: "USD", share_pct: 32, ewma_beta: -0.49 },
      { id: "vix_vol", label: "Vol", share_pct: 20, ewma_beta: -0.31 }
    ]),
    makeAsset("EURUSD", "Euro / USD", "FX", -41, "HEADWIND", 71, [
      { id: "dxy_daily", label: "USD", share_pct: 62, ewma_beta: -0.84 },
      { id: "real_yield_10y", label: "TIPS", share_pct: 38, ewma_beta: -0.35 }
    ]),
    makeAsset("CL1", "WTI Crude", "ENERGY", 14, "MIXED", 34, [
      { id: "dxy_daily", label: "USD", share_pct: 52, ewma_beta: -0.33 },
      { id: "hy_oas", label: "Credit", share_pct: 48, ewma_beta: -0.29 }
    ])
  ]

  const correlations = {
    computedAtUtc: "2026-12-15T12:00:00Z",
    spillover: {
      tci: 61.4,
      to: { DXY: 48.2, DFII10: 41.0, HY_OAS: 35.1 },
      from: { DXY: 33.8, DFII10: 36.4, HY_OAS: 39.2 },
      net: { DXY: 14.4, DFII10: 4.6, HY_OAS: -4.1, XAUUSD: -6.2, ES1: 2.1 }
    },
    stockBondBeta: {
      beta60d: activeBreaks ? 0.34 : -0.28,
      beta252d: -0.22,
      regime: activeBreaks ? "INFLATION_SUPPLY" : "GROWTH_HEDGE"
    },
    goldSafeHavenParadox: {
      paradoxActive: activeBreaks,
      corrXauEs1_60d: activeBreaks ? 0.42 : -0.14,
      status: activeBreaks ? "EXPLOSIVE_PARADOX" : "NORMAL",
      severity: activeBreaks ? "PARADOX" : "NORMAL"
    },
    systemicRisk: {
      absorptionRatio: { deltaArZ: activeBreaks ? 1.45 : 0.2, fragilityAlert: activeBreaks },
      turbulence: { percentile: activeBreaks ? 92 : 38, regimeShiftAlert: activeBreaks }
    },
    correlations: {
      regimeBreaks: activeBreaks ? [{ assetA: "XAUUSD", assetB: "ES1", signFlip: true }] : []
    }
  } as unknown as WatchQuantCorrelationResponse

  const gexCta = {
    available: true,
    asOfUtc: "2026-12-15T12:00:00Z",
    gexCta: null,
    gex: {
      products: {
        ES1: { regime: activeBreaks ? "NEG_GAMMA" : "POS_GAMMA", netGexUsd1Pct: activeBreaks ? -1200 : 1800 }
      }
    },
    cta: null,
    executionLadder: null,
    rvMatrix: null,
    deribitSummary: null
  } as unknown as WatchGexCtaResponse

  const decisionSheet = {
    available: true,
    asOfUtc: "2026-12-15T12:00:00Z",
    decisionSheet: null,
    openBookSummary: null,
    items: [
      { symbol: "XAUUSD", bucket: "TOP_LONGS", maxRiskScalar: 1.0, vetoActive: false },
      { symbol: "EURUSD", bucket: "TOP_SHORTS", maxRiskScalar: 0.75, vetoActive: false },
      { symbol: "ES1", bucket: "WAIT_PULLBACK", maxRiskScalar: 0.5, vetoActive: false },
      { symbol: "BTCUSD", bucket: "FLAT_VETOED", maxRiskScalar: 0, vetoActive: true }
    ]
  } as unknown as WatchDecisionSheetResponse

  const workbench = {
    liquidityCycle: { index: 58.2, phase: "EXPANSION" }
  } as unknown as WatchQuantWorkbenchResponse

  return { macro, seriesBundles, assets, workbench, correlations, gexCta, decisionSheet }
}

describe("TransmissionSynthesisHeader", () => {
  test("renders all 4 executive slots with active regime break badges and finite values", () => {
    const dag = buildMacroTransmissionDag(makeRichInput({ activeBreaks: true }))
    const html = renderToStaticMarkup(
      <TransmissionSynthesisHeader
        synthesis={dag.synthesis}
        isId
        onSelectDominantPipe={() => {}}
        onSelectRegimeBreaks={() => {}}
      />
    )
    expect(html).toContain("Pipa Dominan")
    expect(html).toContain("Lensa Rezim Aktif")
    expect(html).toContain("Regime Break")
    expect(html).toContain("Macro R²")
    expect(html).toContain("TCI 61.4%")
    expect(html).toContain("GOLDILOCKS")
    expect(html).toContain("Gold Paradox")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })

  test("renders calm Normal badge when no regime breaks are active", () => {
    const dag = buildMacroTransmissionDag(makeRichInput({ activeBreaks: false }))
    const html = renderToStaticMarkup(
      <TransmissionSynthesisHeader
        synthesis={dag.synthesis}
        isId={false}
        onSelectDominantPipe={() => {}}
        onSelectRegimeBreaks={() => {}}
      />
    )
    expect(html).toContain("Dominant Pipe")
    expect(html).toContain("Active Regime Lens")
    expect(html).toContain("Normal")
    expect(html).toContain("Macro R²")
    expect(html).not.toContain("NaN")
  })
})

describe("TransmissionDagSvg", () => {
  test("renders 4 layers, mini 20D sparklines, TX/RX badges, dashed regime breaks, keyboard roles, and unique marker IDs", () => {
    const dag = buildMacroTransmissionDag(makeRichInput({ activeBreaks: true }))
    const visible = computeVisibleGraphState(dag, "all_active", null)

    const dualHtml = renderToStaticMarkup(
      <div>
        <TransmissionDagSvg
          dag={dag}
          visible={visible}
          isId
          uiMode="quant"
          selectedId="l2_fx"
          focusedNodeId={null}
          onHoverNode={() => {}}
          onSelectNode={() => {}}
          onSelectEdge={() => {}}
        />
        <TransmissionDagSvg
          dag={dag}
          visible={visible}
          isId={false}
          uiMode="quant"
          selectedId={null}
          focusedNodeId="l2_fx"
          onHoverNode={() => {}}
          onSelectNode={() => {}}
          onSelectEdge={() => {}}
        />
      </div>
    )

    expect(dualHtml).toContain("L1 · IMPULS MAKRO")
    expect(dualHtml).toContain("L2 · PIPA TRANSMISI")
    expect(dualHtml).toContain("L3 · REL REZIM")
    expect(dualHtml).toContain("L4 · TARGET ASET")
    expect(dualHtml).toContain("DTWEXBGS")
    expect(dualHtml).toContain("TX +14.4%")
    expect(dualHtml).toContain("polyline")
    expect(dualHtml).toContain("stroke-dasharray")
    expect(dualHtml).toContain('role="button"')
    expect(dualHtml).toContain('tabindex="0"')
    expect(dualHtml).toContain("overflow-x-auto")
    expect(dualHtml).not.toContain("NaN")
    expect(dualHtml).not.toContain("Infinity")

    const markerIds = Array.from(dualHtml.matchAll(/<marker[^>]*id="([^"]+)"/g)).map((m) => m[1])
    expect(markerIds.length).toBeGreaterThanOrEqual(8)
    expect(new Set(markerIds).size).toBe(markerIds.length)
  })
})

describe("TransmissionInspectorBar", () => {
  test("switches cleanly between concise Beginner explanation and full Pro empirical metrics", () => {
    const dag = buildMacroTransmissionDag(makeRichInput({ activeBreaks: true }))
    const pipeInspector = dag.inspectorById["l2_fx"]!

    const beginnerHtml = renderToStaticMarkup(
      <TransmissionInspectorBar
        inspector={pipeInspector}
        isId
        uiMode="beginner"
        focusedNodeId="l2_fx"
        onResetFocus={() => {}}
        onNavigatePage={() => {}}
        onOpenAssetDeepDive={() => {}}
      />
    )
    const proHtml = renderToStaticMarkup(
      <TransmissionInspectorBar
        inspector={pipeInspector}
        isId
        uiMode="quant"
        focusedNodeId={null}
        onResetFocus={() => {}}
        onNavigatePage={() => {}}
        onOpenAssetDeepDive={() => {}}
      />
    )

    expect(beginnerHtml).toContain("FRED:DTWEXBGS")
    expect(beginnerHtml).toContain("Reset Fokus")
    expect(beginnerHtml).not.toContain("GFEVD Net")
    expect(proHtml).toContain("GFEVD Net")
    expect(proHtml).toContain("Avg Shapley")
    expect(proHtml).toContain("Dollar Smile")
  })
})

describe("TransmissionFullscreenBody", () => {
  test("renders full 4-layer DAG and all 14 core assets with action sheet buckets and beta flip tags", () => {
    const dag = buildMacroTransmissionDag(makeRichInput({ activeBreaks: true }))
    const visible = computeVisibleGraphState(dag, "all_active", null)

    const html = renderToStaticMarkup(
      <TransmissionFullscreenBody
        dag={dag}
        visible={visible}
        isId
        uiMode="quant"
        filter="all_active"
        focusedNodeId={null}
        selectedId="l2_fx"
        onFilterChange={() => {}}
        onHoverNode={() => {}}
        onSelectNode={() => {}}
        onSelectEdge={() => {}}
        onResetFocus={() => {}}
        onNavigatePage={() => {}}
        onOpenAssetDeepDive={() => {}}
      />
    )

    for (const sym of TRANSMISSION_CORE_ASSETS) {
      expect(html).toContain(sym)
    }
    expect(html).toContain("TOP_LONGS")
    expect(html).toContain("TOP_SHORTS")
    expect(html).toContain("WAIT_PULLBACK")
    expect(html).toContain("FLAT_VETOED")
    expect(html).toContain("FLIP")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })

  test("renders ALL live assets beyond 14 core (incl. FX Cross, extended metals/indices) with group filters and dynamic count", () => {
    const input = makeRichInput({ activeBreaks: true })
    const extendedAssets = [
      ...(input.assets ?? []),
      {
        symbol: "XPTUSD",
        name: "Platinum",
        group: "METALS" as const,
        score: 21,
        verdict: "TAILWIND" as const,
        tailwind_count: 3,
        headwind_count: 1,
        verdict_id: "Tailwind",
        verdict_en: "Tailwind",
        drivers: []
      },
      {
        symbol: "EURJPY",
        name: "Euro / Japanese Yen",
        group: "FX_CROSS" as const,
        score: -28,
        verdict: "HEADWIND" as const,
        tailwind_count: 1,
        headwind_count: 4,
        verdict_id: "Headwind",
        verdict_en: "Headwind",
        drivers: []
      }
    ]
    const dag = buildMacroTransmissionDag({ ...input, assets: extendedAssets })
    const visible = computeVisibleGraphState(dag, "all_active", null)

    const html = renderToStaticMarkup(
      <TransmissionFullscreenBody
        dag={dag}
        visible={visible}
        isId
        uiMode="quant"
        filter="all_active"
        focusedNodeId={null}
        selectedId="l4_g8fx"
        onFilterChange={() => {}}
        onHoverNode={() => {}}
        onSelectNode={() => {}}
        onSelectEdge={() => {}}
        onResetFocus={() => {}}
        onNavigatePage={() => {}}
        onOpenAssetDeepDive={() => {}}
      />
    )

    expect(html).toContain("XPTUSD")
    expect(html).toContain("EURJPY")
    expect(html).toContain("16 Aset")
    expect(html).toContain("FX Cross")
    expect(html).toContain("Inti PIT")
  })

  test("TransmissionFullscreenModal closes modal before opening ProvenanceDrawer and preserves tablet margin", () => {
    const src = readFileSync(resolve(import.meta.dir, "TransmissionFullscreenModal.tsx"), "utf8")
    const modalSrc = src.slice(src.indexOf("export function TransmissionFullscreenModal"))
    expect(modalSrc).toContain("sm:w-[calc(100%-2rem)]")
    const provBlockStart = modalSrc.indexOf("onOpenSeriesProvenance={")
    expect(provBlockStart).toBeGreaterThan(-1)
    const provBlock = modalSrc.slice(provBlockStart, provBlockStart + 260)
    expect(provBlock).toContain("onOpenChange(false)")
    expect(provBlock).toContain("onOpenSeriesProvenance(seriesId)")
    expect(provBlock.indexOf("onOpenChange(false)")).toBeLessThan(
      provBlock.indexOf("onOpenSeriesProvenance(seriesId)")
    )
  })
})

describe("MacroDominoMap v2 integration", () => {
  test("renders channel filter pills, fullscreen trigger, and degrades gracefully with minimal props", () => {
    const queryClient = new QueryClient()
    const html = renderToStaticMarkup(
      <QueryClientProvider client={queryClient}>
        <TerminalProvider>
          <MacroDominoMap seriesBundles={{}} assets={[]} />
        </TerminalProvider>
      </QueryClientProvider>
    )
    expect(html).toContain("Rates &amp; Term")
    expect(html).toContain("USD &amp; FX")
    expect(html).toContain("Regime Breaks")
    expect(html).toContain("FRED:DTWEXBGS")
    expect(html).not.toContain("NaN")
    expect(html).not.toContain("Infinity")
  })
})

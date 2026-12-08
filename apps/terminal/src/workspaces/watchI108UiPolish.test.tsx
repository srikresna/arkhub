import { describe, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import type { ReactElement } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderToStaticMarkup } from "react-dom/server"
import { resetCalcParams } from "@phark/shared"
import { TerminalProvider } from "@/context/TerminalContext"
import { TooltipProvider } from "@/components/ui/tooltip"
import {
  ALL_NAV_ITEMS,
  BEGINNER_CORE_PAGE_IDS,
  getVisibleNavItems,
  isPageVisibleInUiMode
} from "@/lib/navigation"
import { filterCommandPalettePages } from "@/components/CommandPalette"
import {
  extractTenThirtyYearAuctions,
  resolveMacroDeskBridge
} from "./MacroWorkspace"
import {
  MacroCompassView,
  parseDalioTickerSegments,
  PILLAR_TARGET_PAGES
} from "./macro/MacroCompassView"
import {
  resolveFlowDeepDiveSymbol,
  resolveFlowDeskBridge
} from "./FlowWorkspace"
import {
  QUANT_MATRIX_TABS,
  QuantMatrixWorkspace,
  resolveDefaultQuantMatrixTab
} from "./quant/QuantMatrixWorkspace"
import { QuantEventsAuditWorkspace } from "./quant/QuantEventsAuditWorkspace"
import {
  computeFiscalStanceMix,
  DeskGlobalFxPage,
  stripInlineMarkdown
} from "./desks/DeskGlobalFxPage"
import { DeskPlumbingPage } from "./desks/DeskPlumbingPage"
import { DeskCryptoInstPage } from "./desks/DeskCryptoInstPage"
import {
  DeskCommoditiesPage,
  formatEiaInventoryPolarity
} from "./desks/DeskCommoditiesPage"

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

describe("Wave 4 Option A IA de-duplication & hero focus", () => {
  test("MacroWorkspace removes duplicated I095/I096 deep-desk cards and maps canonical desk CTAs", () => {
    const src = readFileSync(resolve(import.meta.dir, "MacroWorkspace.tsx"), "utf8")
    expect(src).not.toContain("MacroI095GlobalFxCard")
    expect(src).not.toContain("MacroI095PlumbingVolCard")
    expect(src).not.toContain("MacroI096GlobalCurvesCharts")
    expect(src).not.toContain("MacroI096PlumbingCharts")
    expect(src).toContain("Buka Desk Penuh →")
    expect(src).toContain("Open Full Desk →")
    expect(src).toContain('seriesId: "NET_LIQUIDITY"')
    expect(src).toContain("10Y / 30Y")

    const sampleBundles = {
      i095_global_fx_flows: {
        fx_xccy_term_structure: {
          pairs: [
            { pair: "EURUSD", front_3m_bp: -12.5 },
            { pair: "USDJPY", front_3m_bp: -34.2 }
          ]
        }
      },
      fx_g8_institutional: { policy_diffusion: { net_diffusion_pct: 25 } },
      i095_vol_plumbing: {
        ofr_fsi: { total: 0.45 },
        cleveland_nowcast: { cpi_mom: 0.28, core_pce_mom: 0.24 },
        cboe_vol: [{ symbol: "VVIX", value: 98.4 }, { symbol: "COR1M", value: 24.5 }]
      },
      i096_plumbing_energy_charts: {
        ofr_repo_history: [{ ts: "2026-12-07", dvp_rate: 4.42, sofr_rate: 4.35 }]
      },
      i095_metals_energy: {
        comex_stocks: [{ metal: "GOLD", registered_pct: 38.2 }]
      },
      auctions: [
        { term: "10-Year", issue_date: "2026-12-02", bid_to_cover: 2.58, percentile: 64, state: "SOLID" },
        { term: "30-Year", issue_date: "2026-12-03", bid_to_cover: 2.42, percentile: 52, state: "NEUTRAL" }
      ]
    }

    expect(resolveMacroDeskBridge("macro_rates", sampleBundles, true)?.targetPage).toBe("desk_global_fx")
    expect(resolveMacroDeskBridge("liq_global", sampleBundles, true)?.targetPage).toBe("desk_global_fx")
    expect(resolveMacroDeskBridge("macro_inflation", sampleBundles, true)?.targetPage).toBe("desk_commodities")
    expect(resolveMacroDeskBridge("liq_plumbing", sampleBundles, true)?.targetPage).toBe("desk_plumbing")
    expect(resolveMacroDeskBridge("liq_fiscal", sampleBundles, true)?.targetPage).toBe("desk_plumbing")
    expect(resolveMacroDeskBridge("risk_credit", sampleBundles, true)?.targetPage).toBe("desk_plumbing")
    expect(resolveMacroDeskBridge("risk_vol", sampleBundles, true)?.targetPage).toBe("desk_plumbing")

    const auctions = extractTenThirtyYearAuctions(sampleBundles)
    expect(auctions.map((a) => a.term)).toEqual(["10-Year", "30-Year"])
    expect(auctions[0]?.bidToCover).toBe(2.58)
  })

  test("FlowWorkspace removes duplicated COMEX/EIA/Crypto deep cards, sets FINRA seriesId, and maps deep-dive symbols", () => {
    const src = readFileSync(resolve(import.meta.dir, "FlowWorkspace.tsx"), "utf8")
    expect(src).not.toContain("FlowI095MetalsEnergyCard")
    expect(src).not.toContain("FlowI096EnergyChart")
    expect(src).not.toContain("FlowI095CryptoInstCard")
    expect(src).not.toContain("FlowI096CryptoCharts")
    expect(src).not.toContain("FlowI096CotExpandedCard")
    expect(src).toContain("Buka Desk Penuh →")
    expect(src).toContain("FINRA:SHORT_RATIO_")
    expect(src).toContain("Analisis ${deepDiveSymbol} →")

    expect(
      resolveFlowDeepDiveSymbol({
        page: "flow_cot",
        subView: "cot",
        effectiveEntity: "GC",
        etfAssetMetric: "btc",
        activeSymbol: "ES1"
      })
    ).toBe("XAUUSD")
    expect(
      resolveFlowDeepDiveSymbol({
        page: "flow_equity",
        subView: "finra",
        effectiveEntity: "",
        etfAssetMetric: "btc",
        activeSymbol: "XAUUSD"
      })
    ).toBe("ES1")
    expect(resolveFlowDeskBridge("cot", null, true)?.targetPage).toBe("desk_commodities")
    expect(resolveFlowDeskBridge("futures_flow", null, true)?.targetPage).toBe("desk_commodities")
    expect(resolveFlowDeskBridge("crypto_deriv", null, true)?.targetPage).toBe("desk_crypto_inst")
  })

  test("QuantEventsAuditWorkspace moves QuantGexCtaRvPanel out and renders CME Flow CTA", () => {
    const src = readFileSync(resolve(import.meta.dir, "quant/QuantEventsAuditWorkspace.tsx"), "utf8")
    expect(src).not.toContain("QuantGexCtaRvPanel")
    const html = renderWithProviders(<QuantEventsAuditWorkspace />)
    expect(html).toContain("Lihat GEX &amp; CTA di CME Flow →")
  })
})

describe("LiveVerdictBanner placement, QuantMatrix 3 tabs & Beginner Mode", () => {
  test("OverviewWorkspace raises LiveVerdictBanner to top and hides OverviewInstStressStrip in Beginner Mode", () => {
    const src = readFileSync(resolve(import.meta.dir, "OverviewWorkspace.tsx"), "utf8")
    const verdictIdx = src.indexOf("<LiveVerdictBanner")
    const vetoesIdx = src.indexOf("<OverviewRiskVetoesBanner")
    const kpiIdx = src.indexOf("<OverviewKpiHeader")
    const stressIdx = src.indexOf("<OverviewInstStressStrip")
    expect(verdictIdx).toBeGreaterThan(-1)
    expect(verdictIdx).toBeLessThan(vetoesIdx)
    expect(verdictIdx).toBeLessThan(kpiIdx)
    expect(verdictIdx).toBeLessThan(stressIdx)
    expect(src).toContain('uiMode !== "beginner" && (')
    expect(src).toContain('hasLayer1b={uiMode !== "beginner" && hasLayer1b}')
  })

  test("ImpactWorkspace raises LiveVerdictBanner above VolSizingCard", () => {
    const src = readFileSync(resolve(import.meta.dir, "ImpactWorkspace.tsx"), "utf8")
    const verdictIdx = src.indexOf("<LiveVerdictBanner")
    const sizingIdx = src.indexOf("<VolSizingCard")
    expect(verdictIdx).toBeGreaterThan(-1)
    expect(sizingIdx).toBeGreaterThan(-1)
    expect(verdictIdx).toBeLessThan(sizingIdx)
  })

  test("QuantMatrixWorkspace organizes into 3 tabs and defaults to CRO when open CRM trades exist", () => {
    expect(QUANT_MATRIX_TABS.map((t) => t.id)).toEqual(["cro", "correlation", "systemic"])
    expect(QUANT_MATRIX_TABS.map((t) => t.labelEn)).toEqual([
      "CRO Portfolio & Stress",
      "Correlation & Lead-Lag",
      "Systemic & Diagnostics"
    ])
    expect(resolveDefaultQuantMatrixTab(2)).toBe("cro")
    expect(resolveDefaultQuantMatrixTab(0)).toBe("correlation")

    const html = renderWithProviders(<QuantMatrixWorkspace />)
    expect(html).toContain('role="tablist"')
    expect(html).toContain("CRO Portofolio &amp; Stres")
    expect(html).toContain("Korelasi &amp; Lead-Lag")
    expect(html).toContain("Sistemik &amp; Diagnostik")
  })

  test("navigation.ts and CommandPalette synchronize Beginner Mode 5-page visibility and keep all 30 routes", () => {
    expect(ALL_NAV_ITEMS.length).toBe(30)
    expect(BEGINNER_CORE_PAGE_IDS).toEqual([
      "overview",
      "asset_deepdive",
      "macro_compass",
      "events_calendar",
      "events_news"
    ])
    expect(getVisibleNavItems("beginner").map((i) => i.id).sort()).toEqual(
      [...BEGINNER_CORE_PAGE_IDS].sort()
    )
    expect(getVisibleNavItems("quant").length).toBe(30)
    expect(isPageVisibleInUiMode("desk_plumbing", "beginner")).toBe(false)
    expect(isPageVisibleInUiMode("macro_rates", "beginner")).toBe(false)
    expect(isPageVisibleInUiMode("overview", "beginner")).toBe(true)

    const beginnerPages = filterCommandPalettePages("beginner", "")
    expect(beginnerPages.length).toBe(5)
    expect(beginnerPages.every((p) => isPageVisibleInUiMode(p.id, "beginner"))).toBe(true)
    expect(filterCommandPalettePages("beginner", "desk")).toEqual([])
    expect(filterCommandPalettePages("quant", "desk").length).toBeGreaterThanOrEqual(4)
  })
})

describe("Think-to-Trade cross-links & Institutional Desks polish", () => {
  test("MacroCompassView links all 6 pillar cards and makes Dalio quadrant asset tickers clickable", () => {
    expect(PILLAR_TARGET_PAGES).toEqual({
      A: "macro_rates",
      B: "macro_curve",
      C: "macro_inflation",
      D: "macro_growth",
      E: "liq_global",
      F: "risk_credit"
    })
    const segments = parseDalioTickerSegments("XAUUSD, CL1/BZ1, Kas/T-Bills")
    expect(segments.filter((s) => s.symbol).map((s) => s.symbol)).toEqual(["XAUUSD", "CL1", "BZ1"])

    const html = renderWithProviders(
      <MacroCompassView
        locale="id"
        isId
        modified={false}
        calcParams={resetCalcParams()}
        regime={null}
        liveMacro={null}
        isComputing={false}
        isComputeError={false}
        onRetryCompute={() => {}}
        dailyPolicyPulse={null}
        dailyLiquidityPulse={null}
        openGlossary={() => {}}
        openPillarProvenance={() => {}}
      />
    )
    expect(html).toContain(">XAUUSD</button>")
    expect(html).toContain(">CL1</button>")
    expect(html).toContain(">BTCUSD</button>")
    expect(html).toContain(">DXY</button>")
  })

  test("DeskGlobalFxPage fixes SNB contrast, syncs 7-Pair XCCY, syncs Fiscal Mix, strips Kalshi markdown & adds deep-dive CTAs", () => {
    expect(stripInlineMarkdown("**Fed** cuts *25bp* in `Dec`")).toBe("Fed cuts 25bp in Dec")
    expect(
      computeFiscalStanceMix([
        { stance: "EXPANSIONARY" },
        { stance: "EXPANSIONARY" },
        { stance: "NEUTRAL" },
        { stance: "CONSOLIDATION" }
      ])
    ).toEqual({ expansionary: 2, neutral: 1, consolidation: 1, total: 4 })

    const html = renderWithProviders(
      <DeskGlobalFxPage
        isId
        deepBundles={{
          fx_g8_institutional: {
            intervention_tot_radar: {
              snb_sight_deposits: { z_4w: 2.4, surge_active: true, as_of: "2026-12-06" }
            }
          },
          g8_fiscal_divergence: {
            actual_year: 2026,
            summary: { expansionary_count: 9, neutral_count: 9, consolidation_count: 9 },
            countries: [
              { iso3: "USA", currency: "USD", fiscal_balance_pct: -6.2, fiscal_impulse_pp: 0.8, stance: "EXPANSIONARY" },
              { iso3: "DEU", currency: "EUR", fiscal_balance_pct: -2.1, fiscal_impulse_pp: -0.4, stance: "CONSOLIDATION" },
              { iso3: "JPN", currency: "JPY", fiscal_balance_pct: -3.5, fiscal_impulse_pp: 0.0, stance: "NEUTRAL" }
            ]
          }
        }}
      />
    )
    expect(html).toContain("7-Pair XCCY")
    expect(html).not.toContain("6-Pair XCCY")
    expect(html).toContain("1E · 1N · 1C")
    expect(html).toContain("bg-[var(--bg-surface)]")
    expect(html).toContain("Analisis DXY →")
    expect(html).toContain("Analisis EURUSD →")
  })

  test("DeskPlumbingPage removes Equity/Rail panel, links to flow_equity, scrubs PD Gagal Kirim & adds quick CTAs", () => {
    const src = readFileSync(resolve(import.meta.dir, "desks/DeskPlumbingPage.tsx"), "utf8")
    expect(src).not.toContain("DeskI098PlumbingPanel")
    expect(src).not.toContain("PD Gagal Kirim")
    const html = renderWithProviders(<DeskPlumbingPage isId deepBundles={null} />)
    expect(html).toContain("Buka Ekuitas &amp; Dark Pool →")
    expect(html).toContain("Analisis XAUUSD →")
  })

  test("DeskCommoditiesPage and DeskCryptoInstPage render crisp polarity labels and deep-dive CTAs", () => {
    expect(formatEiaInventoryPolarity(-3.2, true)).toEqual({ tag: "Draw (Bullish)", tone: "profit" })
    expect(formatEiaInventoryPolarity(4.1, false)).toEqual({ tag: "Build (Bearish)", tone: "loss" })

    const commHtml = renderWithProviders(<DeskCommoditiesPage isId deepBundles={null} />)
    expect(commHtml).toContain("COMEX Delivery Naik")
    expect(commHtml).toContain("EIA Draw = Bullish")
    expect(commHtml).toContain("Analisis XAUUSD →")
    expect(commHtml).toContain("Analisis CL1 →")

    const cryptoHtml = renderWithProviders(<DeskCryptoInstPage isId deepBundles={null} />)
    expect(cryptoHtml).toContain("Analisis BTCUSD →")
    expect(cryptoHtml).toContain("Analisis ETHUSD →")
  })
})

describe("Wave 4 strict code hygiene: zero comments, <= 650 LOC, zero Recharts fragments, zero prose em-dash", () => {
  const ownedFiles = [
    resolve(import.meta.dir, "OverviewWorkspace.tsx"),
    resolve(import.meta.dir, "ImpactWorkspace.tsx"),
    resolve(import.meta.dir, "quant/QuantMatrixWorkspace.tsx"),
    resolve(import.meta.dir, "MacroWorkspace.tsx"),
    resolve(import.meta.dir, "macro/MacroCompassView.tsx"),
    resolve(import.meta.dir, "macro/MacroLiquidityGlobalPanels.tsx"),
    resolve(import.meta.dir, "FlowWorkspace.tsx"),
    resolve(import.meta.dir, "desks/DeskPlumbingPage.tsx"),
    resolve(import.meta.dir, "desks/DeskGlobalFxPage.tsx"),
    resolve(import.meta.dir, "desks/DeskCryptoInstPage.tsx"),
    resolve(import.meta.dir, "desks/DeskCommoditiesPage.tsx"),
    resolve(import.meta.dir, "quant/QuantEventsAuditWorkspace.tsx"),
    resolve(import.meta.dir, "../lib/navigation.ts"),
    resolve(import.meta.dir, "../components/CommandPalette.tsx"),
    resolve(import.meta.dir, "watchI108UiPolish.test.tsx")
  ]

  test("enforces <= 650 LOC, zero comments, zero Recharts fragments, zero prose em-dash & zero leaked tags", () => {
    const blockCommentRe = /\/\*[\s\S]*?\*\//
    const lineCommentRe = /(^|[^:"'\\])\/\/.*$/m
    const chartBlockRe = /<(Line|Area|Bar|Composed|Pie|Scatter|Radar)Chart\b[\s\S]*?<\/\1Chart>/g
    const proseEmDashRe = /[A-Za-z0-9]\s*—\s*[A-Za-z0-9]/
    const bannedCopyRe = /\b(RQ-02|Lapis 1B Pulse|Ekuitas Breadth|Kopling Tinggi|PD Gagal Kirim)\b/

    for (const filePath of ownedFiles) {
      const content = readFileSync(filePath, "utf8")
      expect(content.split("\n").length).toBeLessThanOrEqual(650)
      expect(blockCommentRe.test(content)).toBe(false)
      expect(lineCommentRe.test(content)).toBe(false)
      expect(proseEmDashRe.test(content)).toBe(false)
      if (!filePath.endsWith("watchI108UiPolish.test.tsx")) {
        expect(bannedCopyRe.test(content)).toBe(false)
        expect(content.includes("DISPLAY ONLY (RQ-09)")).toBe(false)
      }
      const chartBlocks = content.match(chartBlockRe) ?? []
      for (const block of chartBlocks) {
        expect(/<>|<\/>|<Fragment\b|<\/Fragment>|<React\.Fragment\b/.test(block)).toBe(false)
      }
    }
  })
})

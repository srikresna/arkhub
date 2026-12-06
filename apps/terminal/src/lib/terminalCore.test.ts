import { describe, expect, test } from "bun:test"
import { getChartPalette, useChartPalette } from "./chartPalette"
import {
  formatCompactTick,
  formatMetricDelta,
  formatMetricValue,
  humanizeStatusToken
} from "./format"
import {
  CATEGORY_TABS,
  DOMAIN_TO_PAGE,
  cleanSeriesDisplayName,
  formatDomainEntityLabel,
  getHumanDomainLabel
} from "../workspaces/catalog/catalogMetadata"
import { resolveAlertSymbolAction } from "../components/AlertCenterDrawer"
import { getDefaultContractMultiplier } from "../components/CrmBridgeModal"
import {
  normalizeCalendarImportance,
  parseNewsVelocityTopics
} from "../workspaces/events/intelHelpers"
import {
  ALL_NAV_ITEMS,
  NAV_GROUPS,
  RESEARCH_WIKI_BASE,
  buildWikiUrl,
  findNavGroup,
  findNavItem,
  legacyWorkspaceToPage,
  type PageId
} from "./navigation"
import { getDeltaToneColor, getSeriesPolarity, isDeltaFavorable } from "./seriesPolarity"
import { VALID_PAGE_IDS, parsePageFromSearch } from "../context/terminalCalcHelpers"
import {
  buildChartData,
  filterByRange,
  findDelta,
  formatCsvLines,
  haveMismatchedOverlayScales,
  rebaseTo100,
  type OverlaySeriesOption
} from "../components/richChartMath"
import {
  buildAssetImpactReceipt,
  buildAuditLedgerUrl,
  buildLiquidityCycleReceipt,
  buildPythonVerifyScript,
  buildRegimeScoreReceipt,
  buildWalkForwardReceipt,
  receiptToCsv,
  receiptToMarkdown
} from "./auditReceipts"

function hexToRgb(hex: string): readonly [number, number, number] {
  const clean = hex.replace(/^#/, "")
  const r = Number.parseInt(clean.slice(0, 2), 16)
  const g = Number.parseInt(clean.slice(2, 4), 16)
  const b = Number.parseInt(clean.slice(4, 6), 16)
  return [r, g, b]
}

function channelLuminance(channel: number): number {
  const s = channel / 255
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex)
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b)
}

function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex)
  const l2 = relativeLuminance(bgHex)
  const lighter = Math.max(l1, l2)
  const darker = Math.min(l1, l2)
  return (lighter + 0.05) / (darker + 0.05)
}

describe("chartPalette WCAG AA contrast", () => {
  test("getChartPalette('light') meets >= 4.5:1 contrast against #ffffff for all primary series colors", () => {
    const light = getChartPalette("light")
    const primaryKeys = [
      "gold",
      "emerald",
      "rose",
      "blue",
      "cyan",
      "amber",
      "violet",
      "slate"
    ] as const

    for (const key of primaryKeys) {
      const hex = light[key]
      expect(hex).toMatch(/^#[0-9a-fA-F]{6}$/)
      const ratio = contrastRatio(hex, "#ffffff")
      expect(ratio).toBeGreaterThanOrEqual(4.5)
    }
  })

  test("getChartPalette('dark') provides distinct high-visibility dark-mode colors", () => {
    const dark = getChartPalette("dark")
    const light = getChartPalette("light")
    expect(dark.gold).not.toBe(light.gold)
    expect(dark.emerald).not.toBe(light.emerald)
    expect(typeof useChartPalette).toBe("function")
    expect(contrastRatio(dark.gold, "#0b0d12")).toBeGreaterThanOrEqual(4.5)
  })
})

describe("richChartMath pure helpers", () => {
  const samplePoints: readonly (readonly [string, number])[] = [
    ["2025-01-02", 100],
    ["2025-06-15", 110],
    ["2025-12-20", 120],
    ["2026-01-05", 125],
    ["2026-02-01", 130],
    ["2026-02-20", 140],
    ["2026-03-01", 150]
  ]

  test("filterByRange slices 1M, YTD, and MAX accurately", () => {
    const oneMonth = filterByRange(samplePoints, "1M")
    expect(oneMonth.length).toBe(3)
    expect(oneMonth[0][0]).toBe("2026-02-01")
    expect(oneMonth[oneMonth.length - 1][0]).toBe("2026-03-01")

    const ytd = filterByRange(samplePoints, "YTD")
    expect(ytd.every(([ts]) => ts >= "2026-01-01")).toBe(true)
    expect(ytd.length).toBe(4)

    const max = filterByRange(samplePoints, "MAX")
    expect(max.length).toBe(samplePoints.length)
    expect(filterByRange([], "1Y")).toEqual([])
  })

  test("findDelta computes absolute and percentage deltas for nearest lookback point", () => {
    const d7 = findDelta(samplePoints, 7)
    expect(d7).not.toBeNull()
    expect(d7!.abs).toBeCloseTo(10, 6)
    expect(d7!.pct).toBeCloseTo((10 / 140) * 100, 4)

    const d28 = findDelta(samplePoints, 28)
    expect(d28).not.toBeNull()
    expect(d28!.abs).toBeCloseTo(20, 6)
    expect(d28!.pct).toBeCloseTo((20 / 130) * 100, 4)

    expect(findDelta([["2026-03-01", 100]], 7)).toBeNull()
  })

  test("buildChartData applies Base 100 normalization to primary and overlay series", () => {
    const visible: readonly (readonly [string, number])[] = [
      ["2026-02-01", 200],
      ["2026-02-15", 220],
      ["2026-03-01", 250]
    ]
    const overlay: OverlaySeriesOption = {
      id: "dxy",
      label: "DXY",
      unit: "idx",
      points: [
        ["2026-02-01", 100],
        ["2026-02-15", 105],
        ["2026-03-01", 95]
      ]
    }

    const rebasedRows = buildChartData({
      visiblePoints: visible,
      activeOverlays: [overlay],
      isRebasedActive: true,
      basePrimary: 200,
      decimals: 2
    })

    expect(rebasedRows).toHaveLength(3)
    expect(rebasedRows[0].primary).toBe(100)
    expect(rebasedRows[1].primary).toBe(110)
    expect(rebasedRows[2].primary).toBe(125)
    expect(rebasedRows[0].overlay0).toBe(100)
    expect(rebasedRows[1].overlay0).toBe(105)
    expect(rebasedRows[2].overlay0).toBe(95)

    const rawRows = buildChartData({
      visiblePoints: visible,
      activeOverlays: [overlay],
      isRebasedActive: false,
      basePrimary: 200,
      decimals: 2
    })
    expect(rawRows[0].primary).toBe(200)
    expect(rawRows[2].primary).toBe(250)
    expect(rawRows[2].overlay0).toBe(95)

    const csv = formatCsvLines(rebasedRows)
    expect(csv.split("\n")[0]).toBe("ts,primary,overlay0")
    expect(csv).toContain("2026-03-01,125,95")
  })

  test("haveMismatchedOverlayScales detects unit and magnitude mismatches", () => {
    const a: OverlaySeriesOption = {
      id: "a",
      label: "Yield",
      unit: "%",
      points: [["2026-03-01", 4.2]]
    }
    const b: OverlaySeriesOption = {
      id: "b",
      label: "Gold",
      unit: "USD",
      points: [["2026-03-01", 2900]]
    }
    const c: OverlaySeriesOption = {
      id: "c",
      label: "Yield2",
      unit: "%",
      points: [["2026-03-01", 4.5]]
    }
    expect(haveMismatchedOverlayScales(a, b)).toBe(true)
    expect(haveMismatchedOverlayScales(a, c)).toBe(false)
  })

  test("rebaseTo100 and buildChartData preserve upward monotonicity for negative starting values", () => {
    expect(rebaseTo100(-0.5, -0.5)).toBe(100)
    expect(rebaseTo100(0, -0.5)).toBe(200)
    expect(rebaseTo100(1.0, -0.5)).toBe(400)
    expect(rebaseTo100(-1.0, -0.5)).toBe(0)

    const visible: readonly (readonly [string, number])[] = [
      ["2026-01-01", -0.5],
      ["2026-02-01", 0.0],
      ["2026-03-01", 1.0]
    ]
    const negOverlay: OverlaySeriesOption = {
      id: "anfci",
      label: "ANFCI",
      unit: "",
      points: [
        ["2026-01-01", -0.4],
        ["2026-02-01", -0.2],
        ["2026-03-01", 0.2]
      ]
    }
    const rows = buildChartData({
      visiblePoints: visible,
      activeOverlays: [negOverlay],
      isRebasedActive: true,
      basePrimary: -0.5,
      decimals: 2
    })
    expect(rows[0].primary).toBe(100)
    expect(rows[1].primary).toBe(200)
    expect(rows[2].primary).toBe(400)
    expect(rows[0].overlay0).toBe(100)
    expect(rows[1].overlay0).toBe(150)
    expect(rows[2].overlay0).toBe(250)
  })

  test("buildChartData carries forward monthly overlays across weekly primary dates without dropping points", () => {
    const weeklyPrimary: readonly (readonly [string, number])[] = [
      ["2026-01-03", 215000],
      ["2026-01-10", 218000],
      ["2026-01-17", 220000],
      ["2026-01-24", 219000],
      ["2026-02-07", 222000],
      ["2026-02-14", 225000]
    ]
    const monthlyOverlay: OverlaySeriesOption = {
      id: "FRED:UNRATE",
      label: "UNRATE",
      unit: "%",
      points: [
        ["2025-12-01", 4.0],
        ["2026-01-01", 4.1],
        ["2026-02-01", 4.3]
      ]
    }
    const rows = buildChartData({
      visiblePoints: weeklyPrimary,
      activeOverlays: [monthlyOverlay],
      isRebasedActive: false,
      basePrimary: 215000,
      decimals: 0
    })
    expect(rows).toHaveLength(6)
    expect(rows.slice(0, 4).every((r) => r.overlay0 === 4.1)).toBe(true)
    expect(rows.slice(4, 6).every((r) => r.overlay0 === 4.3)).toBe(true)

    const rebased = buildChartData({
      visiblePoints: weeklyPrimary,
      activeOverlays: [monthlyOverlay],
      isRebasedActive: true,
      basePrimary: 215000,
      decimals: 0
    })
    expect(rebased[0].overlay0).toBe(100)
    expect(rebased[4].overlay0).toBeCloseTo((4.3 / 4.1) * 100, 1)
  })
})

describe("auditReceipts glass-box builders and serializers", () => {
  test("builds regime, impact, liquidity cycle, and walk-forward receipts with CSV/Markdown/Python exports", () => {
    const regimeReceipt = buildRegimeScoreReceipt({
      asOf: "2026-12-04",
      score: 18.5,
      quadrant: "REFLATION",
      pillars: [
        { code: "A", label: "Policy", z: 0.6, state: "EASING", weight: 0.2, seriesId: "FRED:DGS2" },
        { code: "E", label: "Liquidity", z: -0.3, state: "CONTRACTING", weight: 0.2, seriesId: "FRED:WALCL" }
      ]
    })
    expect(regimeReceipt.steps).toHaveLength(2)
    expect(regimeReceipt.steps[0].seriesId).toBe("FRED:DGS2")
    const csv = receiptToCsv(regimeReceipt)
    expect(csv).toContain("receipt_id,label,series_id,raw_value,transformed,weight,contribution,as_of")
    expect(csv).toContain("FRED:DGS2")
    const md = receiptToMarkdown(regimeReceipt)
    expect(md).toContain("# Master Macro Regime Score")
    expect(md).toContain("FRED:WALCL")

    const impactReceipt = buildAssetImpactReceipt(
      {
        symbol: "XAUUSD",
        name: "Gold",
        group: "METALS",
        score: 42,
        verdict: "TAILWIND",
        tailwind_count: 2,
        headwind_count: 1,
        verdict_id: "Positif",
        verdict_en: "Positive",
        drivers: [
          {
            id: "real_yield",
            domain: "MACRO",
            label: "10Y Real Yield",
            reading: "1.85%",
            impact: 1,
            weight: 20,
            reason_id: "Turun",
            reason_en: "Falling",
            link_series: "FRED:DFII10"
          }
        ]
      },
      "2026-12-04"
    )
    expect(impactReceipt.headlineValue).toBe("+42 / 100")
    expect(impactReceipt.exportSeriesIds).toEqual(["FRED:DFII10"])

    const gliReceipt = buildLiquidityCycleReceipt({
      asOf: "2026-12-04",
      index: 56.4,
      momentum13w: 3.2,
      phase: "CALM",
      subPillars: { cbBalanceSheet: 58, repoPlumbing: 52, privateCredit: 60 },
      weights: { cbBalanceSheet: 0.45, repoPlumbing: 0.3, privateCredit: 0.25 },
      history: []
    })
    expect(gliReceipt.steps).toHaveLength(3)
    expect(gliReceipt.headlineValue).toBe("56.4 / 100")

    const wfReceipt = buildWalkForwardReceipt({
      asOf: "2026-12-04",
      window: "252D",
      horizon: "20D",
      costModel: "BPS_TIER",
      regime: {},
      assets: {}
    })
    expect(wfReceipt.ledgerKind).toBe("walkforward")
    expect(buildAuditLedgerUrl("walkforward", "csv", { symbol: "XAUUSD" })).toBe(
      "/api/watch/quant/ledger?kind=walkforward&format=csv&symbol=XAUUSD"
    )
    const py = buildPythonVerifyScript({
      title: "Walk-Forward Audit",
      formula: "NetSharpe",
      ledgerKind: "walkforward"
    })
    expect(py).toContain("/api/quant/v1/ledger?kind=walkforward&format=csv")
  })
})

describe("navigation routing and VALID_PAGE_IDS coverage", () => {
  test("buildWikiUrl handles EN and ID locale routing cleanly", () => {
    expect(buildWikiUrl(undefined, "en")).toBe(`${RESEARCH_WIKI_BASE}/`)
    expect(buildWikiUrl("/", "en")).toBe(`${RESEARCH_WIKI_BASE}/`)
    expect(buildWikiUrl(undefined, "id")).toBe(`${RESEARCH_WIKI_BASE}/id/`)
    expect(buildWikiUrl("/", "id")).toBe(`${RESEARCH_WIKI_BASE}/id/`)
    expect(buildWikiUrl("/models/master-compass/", "en")).toBe(
      `${RESEARCH_WIKI_BASE}/models/master-compass/`
    )
    expect(buildWikiUrl("/models/master-compass/", "id")).toBe(
      `${RESEARCH_WIKI_BASE}/id/models/master-compass/`
    )
    expect(buildWikiUrl("glossary/ofr_dvp_repo/", "id")).toBe(
      `${RESEARCH_WIKI_BASE}/id/glossary/ofr_dvp_repo/`
    )
  })

  test("VALID_PAGE_IDS covers every NAV_GROUPS item uniquely and parsePageFromSearch validates", () => {
    const expectedPages: readonly PageId[] = [
      "overview",
      "macro_compass",
      "catalog",
      "macro_rates",
      "macro_curve",
      "macro_inflation",
      "macro_growth",
      "liq_global",
      "liq_plumbing",
      "liq_fiscal",
      "risk_credit",
      "risk_vol",
      "flow_cot",
      "flow_cme",
      "flow_etf",
      "flow_equity",
      "flow_crypto",
      "flow_divergence",
      "events_calendar",
      "events_news",
      "asset_deepdive",
      "desk_plumbing",
      "desk_global_fx",
      "desk_crypto_inst",
      "desk_commodities",
      "quant_analogues",
      "quant_matrix",
      "quant_seasonality",
      "quant_events_audit",
      "quant_formula_api"
    ]

    expect(ALL_NAV_ITEMS.length).toBe(expectedPages.length)
    expect(VALID_PAGE_IDS.size).toBe(expectedPages.length)
    expect(NAV_GROUPS.flatMap((g) => g.items).length).toBe(expectedPages.length)

    for (const id of expectedPages) {
      expect(VALID_PAGE_IDS.has(id)).toBe(true)
      const item = findNavItem(id)
      expect(item.id).toBe(id)
      expect(item.wikiSlug.startsWith("/")).toBe(true)
      expect(findNavGroup(id).id).toBe(item.groupId)
      expect(parsePageFromSearch(`?page=${id}`)).toBe(id)
    }

    expect(parsePageFromSearch("?page=nonexistent_page")).toBe("overview")
    expect(findNavGroup("desk_plumbing").id).toBe("desks_group")
    expect(findNavGroup("desk_commodities").id).toBe("desks_group")
    expect(legacyWorkspaceToPage("IMPACT")).toBe("asset_deepdive")
    expect(legacyWorkspaceToPage("FLOW")).toBe("flow_cot")
    expect(legacyWorkspaceToPage("INTEL")).toBe("events_calendar")
  })
})

describe("seriesPolarity direction for stress/yields vs risk assets", () => {
  test("classifies stress, credit spreads, volatility, and yields as higher_is_stress", () => {
    const stressSeries = [
      "FRED:BAMLH0A0HYM2",
      "FRED:DFII10",
      "FRED:DGS10",
      "FRED:VIXCLS",
      "YAHOO:MOVE",
      "FRED:ICSA",
      "FRED:CPIAUCSL",
      "CUSTOM:HY_OAS_SPREAD",
      "CLEVE:NOWCAST",
      "CLEVE:RECPROB",
      "CLEVE:RECPROB_F12",
      "CLEVE:REALRATE_1Y",
      "CLEVE:REALRATE_10Y",
      "CLEVE:IRP_10Y_MODEL",
      "OFR:MMF_REPO_YIELD",
      "DERIBIT:BTC_DVOL",
      "DERIBIT:ETH_ATM_IV_30D",
      "DERIBIT:BTC_PCR_OI",
      "STABLE:USDT_PEG_DEV_BP",
      "STABLE:USDE_SHARE_PCT",
      "ONCHAIN:BTC_MVRV",
      "ONCHAIN:BTC_MVRV_Z365",
      "ONCHAIN:BTC_EX_NETFLOW_M",
      "ONCHAIN:ETH_EX_SUPPLY_B",
      "PD:FAILS_DELIVER_M",
      "PD:UST_COUPONS_M",
      "PD:UST_TOTAL_M",
      "CME:IVATM_OG",
      "EIA:CRUDE_COMMERCIAL",
      "EIA:CRUDE_CUSHING_WOW",
      "GLOBAL:OIS_3M_UK",
      "GLOBAL:JSDA_TRR_3M_JP"
    ]
    for (const id of stressSeries) {
      expect(getSeriesPolarity(id)).toBe("higher_is_stress")
      expect(isDeltaFavorable(id, -0.15)).toBe(true)
      expect(isDeltaFavorable(id, 0.25)).toBe(false)
      expect(getDeltaToneColor(id, -0.15)).toBe("var(--semantic-profit)")
      expect(getDeltaToneColor(id, 0.25)).toBe("var(--semantic-loss)")
    }
  })

  test("classifies risk assets, growth, and liquidity as higher_is_bullish", () => {
    const bullishSeries = [
      "PRICE:XAUUSD",
      "PRICE:ES1",
      "PRICE:BTCUSD",
      "FRED:CFNAIMA3",
      "FRED:WALCL",
      "PHILLY:ADS",
      "OFR:MMF_REPO_FICC",
      "STABLE:FIAT_USD_B",
      "ONCHAIN:BTC_ACT_ADDR",
      "COMEX:GC_REG_PCT",
      "XCCY:EURUSD_3M",
      "DERIBIT:BTC_RR25_30D"
    ]
    for (const id of bullishSeries) {
      expect(getSeriesPolarity(id)).toBe("higher_is_bullish")
      expect(isDeltaFavorable(id, 1.5)).toBe(true)
      expect(isDeltaFavorable(id, -1.5)).toBe(false)
      expect(getDeltaToneColor(id, 1.5)).toBe("var(--semantic-profit)")
      expect(getDeltaToneColor(id, -1.5)).toBe("var(--semantic-loss)")
    }

    expect(getDeltaToneColor("PRICE:XAUUSD", 0)).toBe("var(--ink-secondary)")
    expect(isDeltaFavorable("PRICE:XAUUSD", 1.0, true)).toBe(false)
    expect(isDeltaFavorable("FRED:VIXCLS", 1.0, false)).toBe(true)
  })
})

describe("I-100 compact formatting, humanizer, receipt dedupe, and catalog metadata", () => {
  test("formatCompactTick and formatMetricValue handle 14-digit USD, WALCL $M, and integer claims", () => {
    expect(formatCompactTick(40_810_000_000_000, "$", "FISCAL:DEBT_TOTAL")).toBe("$40.81T")
    expect(formatCompactTick(6_740_000, "$M", "FRED:WALCL")).toBe("$6.74T")
    expect(formatCompactTick(1_000_000, "USD")).toBe("$1M")
    expect(formatCompactTick(181_000, "persons", "FRED:ICSA")).toBe("181K")

    expect(formatMetricValue(40_810_000_000_000, { unit: "$", seriesId: "FISCAL:DEBT_TOTAL" })).toBe("$40.81T")
    expect(formatMetricValue(6_740_000, { unit: "USD", seriesId: "FRED:WALCL" })).toBe("$6.74T")
    expect(formatMetricValue(203_000, { unit: "persons", seriesId: "FRED:ICSA" })).toBe("203,000")
    expect(formatMetricValue(1_850_000, { unit: "claims", seriesId: "FRED:CCSA" })).toBe("1,850,000")
    expect(formatMetricDelta(-5_000, { unit: "persons", seriesId: "FRED:ICSA" })).toBe("-5,000")
    expect(formatMetricDelta(12_400, { unit: "$M", seriesId: "FRED:WALCL" })).toBe("+$12.4B")
  })

  test("humanizeStatusToken and regime receipt dedupe remove raw enum tokens and duplicate Pillar labels", () => {
    expect(humanizeStatusToken("BEARISH_1_5D")).toBe("Bearish (1–5D)")
    expect(humanizeStatusToken("DEFENSIVE_HEADWIND")).toBe("Defensive Headwind")
    expect(humanizeStatusToken("MONETARY_HAWKISH")).toBe("Monetary Hawkish")

    const deduped = buildRegimeScoreReceipt({
      asOf: "2026-12-05",
      score: 10,
      quadrant: "REFLATION",
      pillars: [
        { code: "A", label: "Pillar A", z: 0.2, state: "NEUTRAL", weight: 0.2 },
        { code: "B", label: "Pillar B · Yield Curve", z: -0.1, state: "NEUTRAL", weight: 0.2 }
      ]
    })
    expect(deduped.steps[0].label).toBe("Pillar A")
    expect(deduped.steps[1].label).toBe("Pillar B · Yield Curve")
  })

  test("catalog helpers clean scraper notes, humanize snake_case domains, and map CFTC codes", () => {
    expect(cleanSeriesDisplayName("US 10Y Breakeven (FusionCharts JSON; browser UA fallback)")).toBe(
      "US 10Y Breakeven"
    )
    expect(formatDomainEntityLabel("cot", "088691")).toBe("Gold (GC) · 088691")
    expect(formatDomainEntityLabel("cot", "06765T")).toBe("WTI Crude Financial (CL) · 06765T")
    expect(
      getHumanDomainLabel(
        {
          domain: "comex_deliveries",
          labelId: "comex_deliveries",
          labelEn: "comex_deliveries",
          category: "FLOW",
          rowCount: 10,
          entityCount: 3,
          latestTs: "2026-12-05"
        },
        false
      )
    ).toBe("COMEX Metals MTD Delivery Notices")
    expect(findNavItem("catalog").badge).toBe("900+")
  })

  test("legacy page aliases, FX alert routing, catalog tabs, FX multipliers, and intel helpers work", () => {
    expect(parsePageFromSearch("?page=macro_liquidity")).toBe("liq_global")
    expect(parsePageFromSearch("?page=macro_credit")).toBe("risk_credit")
    expect(parsePageFromSearch("?page=flow_futures")).toBe("flow_cme")
    expect(parsePageFromSearch("?page=impact")).toBe("asset_deepdive")
    expect(parsePageFromSearch("?page=intel")).toBe("events_calendar")

    for (const key of [
      "fx_snb_sight_dep_surge",
      "fx_mof_jpy_intervention",
      "fx_carry_crash_gate",
      "fx_cb_verbal_intervention"
    ]) {
      expect(resolveAlertSymbolAction("INSTITUTIONAL_TRIGGER", key)).toEqual({
        kind: "page",
        page: "desk_global_fx"
      })
    }

    expect(CATEGORY_TABS.some((t) => t.id === "ETF_PRICE")).toBe(true)
    expect(DOMAIN_TO_PAGE.news_intel).toBe("events_news")
    expect(DOMAIN_TO_PAGE.fx_cb_comms).toBe("desk_global_fx")
    expect(DOMAIN_TO_PAGE.g7_cb_watch).toBe("macro_rates")
    expect(DOMAIN_TO_PAGE.multi_country_esi).toBe("macro_growth")

    expect(getDefaultContractMultiplier("NZDUSD")).toBe(100_000)
    expect(getDefaultContractMultiplier("EURJPY")).toBe(100_000)
    expect(getDefaultContractMultiplier("CHFJPY")).toBe(100_000)
    expect(getDefaultContractMultiplier("GBPNZD")).toBe(100_000)
    expect(getDefaultContractMultiplier("XAUUSD")).toBe(100)

    const topics = parseNewsVelocityTopics({
      topics: {
        GOLD: { topic: "XAUUSD", recent_article_count: 5, velocity_ratio: 3.4, state: "NEWS_SPIKE" },
        ALL: { topic: "ALL", recent_article_count: 12, velocity_ratio: 1.2, state: "NORMAL" }
      }
    })
    expect(topics[0]?.topic).toBe("ALL")
    expect(topics[1]?.state).toBe("NEWS_SPIKE")
    expect(normalizeCalendarImportance("3")).toBe("HIGH")
    expect(normalizeCalendarImportance("2")).toBe("MEDIUM")
  })
})

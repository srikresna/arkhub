import { describe, expect, test } from "bun:test"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TerminalProvider } from "@/context/TerminalContext"
import { deriveVolTermData } from "./macroWorkspaceSelectors"
import { MacroVolDollarGeoRow } from "./MacroVolGeoSection"
import { MacroMoneyMarketPlumbingPanel, resolveXccyBadgeVariant } from "./MacroLiquidityPlumbingFiscalPanels"
import { MacroI101GlobalImpulseCard } from "./MacroI101GlobalImpulseCard"
import { MacroI096GlobalCurvesCharts } from "./MacroI096GlobalCurvesCharts"
import { HqmCreditCdsCard } from "./MacroI092HqmCdsPanel"

function renderWithProviders(node: ReactNode): string {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } }
  })
  return renderToStaticMarkup(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <TerminalProvider>{node}</TerminalProvider>
      </TooltipProvider>
    </QueryClientProvider>
  )
}

describe("V-16 deriveVolTermData schema and date alignment", () => {
  test("reads nested vt.ratio schema and aligns staggered VIX9D to common date", () => {
    const rawVolterm = {
      series: [
        {
          series_id: "CBOE:VIX9D",
          latest: { ts: "2026-12-04", value: 22.55 },
          points: [
            ["2026-12-02", 17.5],
            ["2026-12-03", 17.99],
            ["2026-12-04", 22.55]
          ]
        },
        {
          series_id: "FRED:VIXCLS",
          latest: { ts: "2026-12-03", value: 18.46 },
          points: [
            ["2026-12-02", 18.1],
            ["2026-12-03", 18.46]
          ]
        },
        {
          series_id: "FRED:VXVCLS",
          latest: { ts: "2026-12-03", value: 20.31 },
          points: [
            ["2026-12-02", 19.9],
            ["2026-12-03", 20.31]
          ]
        }
      ],
      ratio: {
        ratio: 0.975,
        state: "NORMAL",
        vix9d: 17.99,
        vix: 18.46,
        ts: "2026-12-03"
      }
    }

    const result = deriveVolTermData(rawVolterm, undefined)
    expect(result.volRatio).toEqual({ ratio: 0.975, state: "NORMAL" })
    expect(result.volCurve).toEqual([
      { seriesId: "CBOE:VIX9D", tenor: "9D", value: 17.99, ts: "2026-12-03" },
      { seriesId: "FRED:VIXCLS", tenor: "30D (VIX)", value: 18.46, ts: "2026-12-03" },
      { seriesId: "FRED:VXVCLS", tenor: "3M (VIX3M)", value: 20.31, ts: "2026-12-03" }
    ])
  })

  test("aligns VIX9D using vt.ratio.ts even when series points arrays are absent", () => {
    const rawVolterm = {
      series: [
        { series_id: "CBOE:VIX9D", latest: { ts: "2026-12-04", value: 22.55 } },
        { series_id: "FRED:VIXCLS", latest: { ts: "2026-12-03", value: 18.46 } },
        { series_id: "CBOE:VIX3M", latest: { ts: "2026-12-03", value: 20.31 } }
      ],
      ratio: {
        ratio: 0.975,
        state: "NORMAL",
        vix9d: 17.99,
        vix: 18.46,
        ts: "2026-12-03"
      }
    }

    const result = deriveVolTermData(rawVolterm, undefined)
    expect(result.volRatio).toEqual({ ratio: 0.975, state: "NORMAL" })
    expect(result.volCurve.map((r) => [r.tenor, r.value, r.ts])).toEqual([
      ["9D", 17.99, "2026-12-03"],
      ["30D (VIX)", 18.46, "2026-12-03"],
      ["3M (VIX3M)", 20.31, "2026-12-03"]
    ])
  })

  test("preserves fallback to legacy top-level ratio_9d_vix and state", () => {
    const rawVolterm = {
      series: [
        { series_id: "CBOE:VIX9D", latest: { ts: "2026-12-04", value: 21.6 } },
        { series_id: "FRED:VIXCLS", latest: { ts: "2026-12-04", value: 20.0 } }
      ],
      ratio_9d_vix: 1.08,
      state: "BACKWARDATION"
    }

    const result = deriveVolTermData(rawVolterm, undefined)
    expect(result.volRatio).toEqual({ ratio: 1.08, state: "BACKWARDATION" })
    expect(result.volCurve.map((r) => [r.tenor, r.value, r.ts])).toEqual([
      ["9D", 21.6, "2026-12-04"],
      ["30D (VIX)", 20.0, "2026-12-04"]
    ])
  })

  test("aligns staggered dates from bundles points without rolling back already aligned tenors", () => {
    const staggered = deriveVolTermData(
      {
        series: [
          { series_id: "CBOE:VIX9D", latest: { ts: "2026-12-04", value: 22.55 } },
          { series_id: "FRED:VIXCLS", latest: { ts: "2026-12-03", value: 18.46 } },
          { series_id: "FRED:VXVCLS", latest: { ts: "2026-12-03", value: 20.31 } }
        ]
      },
      {
        "CBOE:VIX9D": {
          latest: { ts: "2026-12-04", value: 22.55 },
          points: [
            ["2026-12-03", 17.99],
            ["2026-12-04", 22.55]
          ]
        }
      }
    )
    expect(staggered.volCurve.map((r) => [r.tenor, r.value, r.ts])).toEqual([
      ["9D", 17.99, "2026-12-03"],
      ["30D (VIX)", 18.46, "2026-12-03"],
      ["3M (VIX3M)", 20.31, "2026-12-03"]
    ])

    const alreadyAligned = deriveVolTermData(
      {
        series: [
          { series_id: "CBOE:VIX9D", latest: { ts: "2026-12-04", value: 19.1 } },
          { series_id: "FRED:VIXCLS", latest: { ts: "2026-12-04", value: 19.5 } },
          { series_id: "FRED:VXVCLS", latest: { ts: "2026-12-04", value: 20.8 } }
        ],
        ratio: { ratio: 0.975, state: "NORMAL", vix9d: 17.99, vix: 18.46, ts: "2026-12-03" }
      },
      undefined
    )
    expect(alreadyAligned.volCurve.map((r) => [r.tenor, r.value, r.ts])).toEqual([
      ["9D", 19.1, "2026-12-04"],
      ["30D (VIX)", 19.5, "2026-12-04"],
      ["3M (VIX3M)", 20.8, "2026-12-04"]
    ])
  })

  test("MacroVolDollarGeoRow renders Ratio 0.975 title and Normal badge from derived volRatio", () => {
    const derived = deriveVolTermData(
      {
        series: [
          { series_id: "CBOE:VIX9D", latest: { ts: "2026-12-04", value: 22.55 } },
          { series_id: "FRED:VIXCLS", latest: { ts: "2026-12-03", value: 18.46 } },
          { series_id: "FRED:VXVCLS", latest: { ts: "2026-12-03", value: 20.31 } }
        ],
        ratio: { ratio: 0.975, state: "NORMAL", vix9d: 17.99, vix: 18.46, ts: "2026-12-03" }
      },
      undefined
    )
    const html = renderWithProviders(
      <MacroVolDollarGeoRow
        isId={false}
        volCurve={derived.volCurve}
        volRatio={derived.volRatio}
        dollarHistory={[]}
        dollarLatest={123.99}
        bundles={undefined}
      />
    )
    expect(html).toContain("· Ratio 0.975")
    expect(html).toContain(">Normal<")
    expect(html).toContain("17.99")
    expect(html).not.toContain("22.55")
  })
})

describe("V-19 MacroMoneyMarketPlumbingPanel XCCY header badge polarity", () => {
  const makeBundle = (state: string) => ({
    xccy_eurusd: {
      front_contract: "6EH6",
      imm_date: "2026-03-16",
      basis_bps: -16.4,
      r_us: 3.9,
      r_eu: 2.5,
      state
    }
  })

  test("renders amber warn badge for MILD_STRESS, MILD_USD_SHORTAGE, and TIGHT", () => {
    for (const state of ["MILD_STRESS", "MILD_USD_SHORTAGE", "TIGHT"]) {
      const html = renderWithProviders(
        <MacroMoneyMarketPlumbingPanel isId={false} deepBundles={makeBundle(state)} />
      )
      const badgeMatch = html.match(/<span[^>]*data-slot="badge"[^>]*>xccy 6EH6:[^<]*<\/span>/)
      expect(badgeMatch).not.toBeNull()
      expect(badgeMatch?.[0]).toContain("var(--semantic-warn)")
      expect(badgeMatch?.[0]).not.toContain("var(--semantic-profit)")
    }
  })

  test("keeps loss for USD_SHORTAGE and profit for NORMAL", () => {
    const shortageHtml = renderWithProviders(
      <MacroMoneyMarketPlumbingPanel isId={false} deepBundles={makeBundle("USD_SHORTAGE")} />
    )
    const shortageBadge = shortageHtml.match(/<span[^>]*data-slot="badge"[^>]*>xccy 6EH6:[^<]*<\/span>/)
    expect(shortageBadge?.[0]).toContain("var(--semantic-loss)")

    const normalHtml = renderWithProviders(
      <MacroMoneyMarketPlumbingPanel isId={false} deepBundles={makeBundle("NORMAL")} />
    )
    const normalBadge = normalHtml.match(/<span[^>]*data-slot="badge"[^>]*>xccy 6EH6:[^<]*<\/span>/)
    expect(normalBadge?.[0]).toContain("var(--semantic-profit)")

    expect(resolveXccyBadgeVariant("mild_stress")).toBe("warn")
    expect(resolveXccyBadgeVariant(" MILD_USD_SHORTAGE ")).toBe("warn")
    expect(resolveXccyBadgeVariant("TIGHT")).toBe("warn")
    expect(resolveXccyBadgeVariant("USD_SHORTAGE")).toBe("loss")
    expect(resolveXccyBadgeVariant("NORMAL")).toBe("profit")
    expect(resolveXccyBadgeVariant(null)).toBe("outline")
  })
})

describe("V-25 MacroI101GlobalImpulseCard ESI spread pill sigma casing", () => {
  test("wraps spread pill sigma value in normal-case so CSS uppercase does not turn sigma into Sigma", () => {
    const deepBundles = {
      i101_paid_macro: {
        asOf: "2026-12-07T02:22:00Z",
        multiCountryEsi: {
          asOf: "2026-12-07",
          countries: {
            US: { value: 0.15, state: "POSITIVE", nReleases: 120, asOf: "2026-12-07", history: [] },
            EU: { value: 0.12, state: "POSITIVE", nReleases: 100, asOf: "2026-12-07", history: [] }
          },
          spreads: {
            US_MINUS_EU: { value: 0.03, asOf: "2026-12-07" }
          }
        }
      },
      i101_free_cb_global: {}
    }

    const html = renderWithProviders(
      <MacroI101GlobalImpulseCard isId={false} deepBundles={deepBundles} />
    )
    const pillBadge = html.match(/<span[^>]*data-slot="badge"[^>]*>(?:<span[^>]*>)?\+0\.03σ(?:<\/span>)?<\/span>/)
    expect(pillBadge).not.toBeNull()
    expect(pillBadge?.[0]).toContain("normal-case")
    expect(pillBadge?.[0]).not.toMatch(/\buppercase\b/)
  })
})

describe("WARN MacroI096GlobalCurvesCharts tab bar immediate active highlight", () => {
  const sampleGlobalCurves = {
    i096_global_curves_flows: {
      as_of: "2026-12-04",
      sovereign_curves: [
        { tenor: "2Y", us: 4.2, uk: 4.3, de: 2.1, jp: 0.6 },
        { tenor: "10Y", us: 4.5, uk: 4.6, de: 2.4, jp: 1.1 }
      ],
      mof_weekly_history: [
        { ts: "2026-11-21", outward_bonds_b_jpy: 120, outward_equities_b_jpy: -40, inward_bonds_b_jpy: 50, inward_equities_b_jpy: 90 },
        { ts: "2026-11-28", outward_bonds_b_jpy: -80, outward_equities_b_jpy: 30, inward_bonds_b_jpy: 20, inward_equities_b_jpy: 110 }
      ],
      tic_net_history: [
        { ts: "2026-09", net_official_b: -12.4, net_private_b: 45.2, net_total_b: 32.8 },
        { ts: "2026-10", net_official_b: 8.1, net_private_b: 31.0, net_total_b: 39.1 }
      ]
    }
  }

  test("renders accessible tablist with deterministic active classes and no transition-colors lag", () => {
    const html = renderWithProviders(
      <MacroI096GlobalCurvesCharts isId={false} deepBundles={sampleGlobalCurves} defaultTab="mof" />
    )
    expect(html).toContain('role="tablist"')
    const mofTab = html.match(/<button[^>]*role="tab"[^>]*>MoF 52W \(¥B\)<\/button>/)
    const curvesTab = html.match(/<button[^>]*role="tab"[^>]*>G4 Curves<\/button>/)
    const ticTab = html.match(/<button[^>]*role="tab"[^>]*>TIC 48M \(\$B\)<\/button>/)
    expect(mofTab).not.toBeNull()
    expect(curvesTab).not.toBeNull()
    expect(ticTab).not.toBeNull()

    expect(mofTab?.[0]).toContain('aria-selected="true"')
    expect(mofTab?.[0]).toContain('data-state="active"')
    expect(mofTab?.[0]).toContain("bg-[var(--accent-phi-soft)]")
    expect(mofTab?.[0]).toContain("border-[var(--accent-phi)]")
    expect(mofTab?.[0]).not.toContain("transition-colors")

    expect(curvesTab?.[0]).toContain('aria-selected="false"')
    expect(curvesTab?.[0]).toContain('data-state="inactive"')
    expect(curvesTab?.[0]).toContain("bg-[var(--bg-subtle)]")

    expect(ticTab?.[0]).toContain('aria-selected="false"')
    expect(ticTab?.[0]).toContain('data-state="inactive"')
  })
})

describe("V-17 HqmCreditCdsCard HQM 20Y click guard and CFTC CDS gross-only resilience", () => {
  test("disables HQM 20Y button when y20 is null and renders concise CFTC gross-only note when net/entities missing", () => {
    const deepBundles = {
      hqm_credit_cds: {
        as_of: "2026-12-03",
        hqm_curve: {
          y2: 4.65,
          y5: 4.88,
          y10: 5.12,
          y20: null,
          y30: 5.54,
          ts: "2026-12-03",
          hqm_10y_spread_bps: 78,
          hqm_10y_spread_z: 0.4,
          history: []
        },
        cds_aggregates: {
          release_date: "2026-11-13",
          hy_gross_notional_b: 1293.6,
          ig_gross_notional_b: 6258.4,
          total_gross_notional_b: 7552.0,
          total_net_notional_b: null,
          top_entities: [],
          history: []
        },
        us_retail_plumbing: null
      }
    }

    const html = renderWithProviders(
      <HqmCreditCdsCard isId={false} deepBundles={deepBundles} />
    )

    const hqm20Btn = html.match(/<button[^>]*><div[^>]*>HQM 20Y<\/div>[\s\S]*?<\/button>/)
    const hqm10Btn = html.match(/<button[^>]*><div[^>]*>HQM 10Y<\/div>[\s\S]*?<\/button>/)
    expect(hqm20Btn).not.toBeNull()
    expect(hqm10Btn).not.toBeNull()
    expect(hqm20Btn?.[0]).toContain("disabled")
    expect(hqm10Btn?.[0]).not.toMatch(/disabled=""|disabled(?=\s|>)/)

    expect(html).toContain("CFTC weekly summary provides Gross Notional only")
    expect(html).not.toContain(">Total Net<")

    const htmlId = renderWithProviders(
      <HqmCreditCdsCard isId={true} deepBundles={deepBundles} />
    )
    expect(htmlId).toContain("Ringkasan mingguan CFTC hanya menyediakan Gross Notional.")
  })

  test("keeps HQM 20Y non-clickable (no dead EODHD:HQM_PAR_20Y trigger) even when y20 is populated and shows Total Net + table when CDS entities exist", () => {
    const deepBundles = {
      hqm_credit_cds: {
        as_of: "2026-12-03",
        hqm_curve: {
          y2: 4.65,
          y5: 4.88,
          y10: 5.12,
          y20: 5.41,
          y30: 5.54,
          ts: "2026-12-03",
          hqm_10y_spread_bps: 78,
          hqm_10y_spread_z: 0.4,
          history: []
        },
        cds_aggregates: {
          release_date: "2026-11-13",
          hy_gross_notional_b: 1293.6,
          ig_gross_notional_b: 6258.4,
          total_gross_notional_b: 7552.0,
          total_net_notional_b: 1120.5,
          top_entities: [
            { name: "CDX NA IG", sector: "Index", gross_b: 4100.0, net_b: 650.0, date: "2026-11-13" }
          ],
          history: []
        },
        us_retail_plumbing: null
      }
    }

    const html = renderWithProviders(
      <HqmCreditCdsCard isId={false} deepBundles={deepBundles} />
    )

    const hqm20Btn = html.match(/<button[^>]*><div[^>]*>HQM 20Y<\/div>[\s\S]*?<\/button>/)
    expect(hqm20Btn).not.toBeNull()
    expect(hqm20Btn?.[0]).toMatch(/disabled=""|disabled(?=\s|>)/)
    expect(hqm20Btn?.[0]).toContain("5.41%")
    expect(html).toContain(">Total Net<")
    expect(html).toContain("CDX NA IG")
    expect(html).not.toContain("CFTC weekly summary provides Gross Notional only")
  })
})

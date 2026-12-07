import { describe, expect, test } from "bun:test"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { TooltipProvider } from "@/components/ui/tooltip"
import { TerminalProvider } from "@/context/TerminalContext"
import {
  MacroI106FiscalDivergenceCard,
  parseG8FiscalBundle,
  resolveFiscalStanceBadge
} from "./MacroI106FiscalDivergenceCard"
import { MacroTreasuryFiscalPanel } from "./MacroLiquidityPlumbingFiscalPanels"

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

const SAMPLE_FISCAL_BUNDLE = {
  as_of: "2026-10-22",
  actual_year: 2026,
  forecast_year: 2027,
  source: "IMF WEO Oct 2026",
  calibration_status: "DISPLAY_ONLY",
  summary: {
    us_fiscal_balance_pct: -6.4,
    g7_ex_us_avg_balance_pct: -3.55,
    us_minus_g7_balance_pp: -2.85,
    us_fiscal_impulse_pp: 0.62,
    g7_ex_us_avg_impulse_pp: -0.22,
    us_minus_g7_impulse_pp: 0.84,
    expansionary_count: 3,
    consolidation_count: 4,
    neutral_count: 3
  },
  countries: [
    {
      iso3: "JPN",
      code: "JP",
      currency: "JPY",
      name_en: "Japan",
      name_id: "Jepang",
      fiscal_balance_pct: -3.2,
      fiscal_balance_next_f_pct: -2.9,
      primary_balance_pct: -2.1,
      capb_pct: -2.4,
      fiscal_impulse_pp: -0.45,
      fiscal_impulse_next_f_pp: -0.3,
      gross_debt_pct: 251.4,
      debt_delta_3y_pp: -4.2,
      interest_burden_pct: 1.1,
      current_account_pct: 3.8,
      twin_balance_pct: 0.6,
      stance: "CONSOLIDATION",
      history: [
        { year: 2025, fiscal_balance_pct: -3.6, gross_debt_pct: 253.0, capb_pct: -2.85 },
        { year: 2026, fiscal_balance_pct: -3.2, gross_debt_pct: 251.4, capb_pct: -2.4 }
      ]
    },
    {
      iso3: "USA",
      code: "US",
      currency: "USD",
      name_en: "United States",
      name_id: "Amerika Serikat",
      fiscal_balance_pct: -6.4,
      fiscal_balance_next_f_pct: -6.1,
      primary_balance_pct: -3.1,
      capb_pct: -4.2,
      fiscal_impulse_pp: 0.62,
      fiscal_impulse_next_f_pp: -0.15,
      gross_debt_pct: 124.8,
      debt_delta_3y_pp: 5.4,
      interest_burden_pct: 3.3,
      current_account_pct: -3.4,
      twin_balance_pct: -9.8,
      stance: "EXPANSIONARY",
      history: [
        { year: 2026, fiscal_balance_pct: -6.4, gross_debt_pct: 124.8, capb_pct: -4.2 },
        { year: 2025, fiscal_balance_pct: -5.9, gross_debt_pct: 122.1, capb_pct: -3.58 }
      ]
    },
    {
      iso3: "DEU",
      code: "DE",
      currency: "EUR",
      name_en: "Germany",
      name_id: "Jerman",
      fiscal_balance_pct: -2.1,
      fiscal_balance_next_f_pct: -1.8,
      primary_balance_pct: -1.2,
      capb_pct: -1.5,
      fiscal_impulse_pp: 0.05,
      fiscal_impulse_next_f_pp: -0.2,
      gross_debt_pct: 63.4,
      debt_delta_3y_pp: -0.8,
      interest_burden_pct: 0.9,
      current_account_pct: 6.1,
      twin_balance_pct: 4.0,
      stance: "NEUTRAL",
      history: [
        { year: 2024, fiscal_balance_pct: -2.4, gross_debt_pct: 63.8, capb_pct: -1.6 },
        { year: 2025, fiscal_balance_pct: -2.2, gross_debt_pct: 63.6, capb_pct: -1.45 },
        { year: 2026, fiscal_balance_pct: -2.1, gross_debt_pct: 63.4, capb_pct: -1.5 }
      ]
    },
    {
      iso3: "CHE",
      code: "CH",
      currency: "CHF",
      name_en: "Switzerland",
      name_id: "Swiss",
      fiscal_balance_pct: 0.4,
      fiscal_balance_next_f_pct: 0.5,
      primary_balance_pct: 0.6,
      capb_pct: 0.3,
      fiscal_impulse_pp: null,
      fiscal_impulse_next_f_pp: null,
      gross_debt_pct: 37.9,
      debt_delta_3y_pp: -2.1,
      interest_burden_pct: 0.2,
      current_account_pct: 7.5,
      twin_balance_pct: 7.9,
      stance: "UNKNOWN",
      history: []
    }
  ]
}

describe("I-106 parseG8FiscalBundle and stance helpers", () => {
  test("sorts countries into canonical G8+EZ order and sorts history ascending", () => {
    const parsed = parseG8FiscalBundle(SAMPLE_FISCAL_BUNDLE)
    expect(parsed).not.toBeNull()
    expect(parsed?.countries.map((c) => c.iso3)).toEqual(["USA", "DEU", "JPN", "CHE"])
    expect(parsed?.countries[0]?.history.map((h) => h.year)).toEqual([2025, 2026])
    expect(parsed?.summary?.us_minus_g7_impulse_pp).toBe(0.84)
  })

  test("degrades null-safely on missing or malformed input", () => {
    expect(parseG8FiscalBundle(null)).toBeNull()
    expect(parseG8FiscalBundle(undefined)).toBeNull()
    expect(parseG8FiscalBundle("invalid")).toBeNull()
    const empty = parseG8FiscalBundle({ countries: [null, { iso3: "" }] })
    expect(empty?.countries).toEqual([])
  })

  test("maps stance enums to localized labels with zero raw enum leaks", () => {
    expect(resolveFiscalStanceBadge("EXPANSIONARY", true)).toEqual({ label: "Ekspansi", variant: "profit" })
    expect(resolveFiscalStanceBadge("CONSOLIDATION", true)).toEqual({ label: "Konsolidasi", variant: "loss" })
    expect(resolveFiscalStanceBadge("NEUTRAL", true)).toEqual({ label: "Netral", variant: "secondary" })
    expect(resolveFiscalStanceBadge("UNKNOWN", true)).toEqual({ label: "T/A", variant: "outline" })
    expect(resolveFiscalStanceBadge("EXPANSIONARY", false)).toEqual({ label: "Expansion", variant: "profit" })
    expect(resolveFiscalStanceBadge("CONSOLIDATION", false)).toEqual({ label: "Consolidation", variant: "loss" })
    expect(resolveFiscalStanceBadge(null, false)).toEqual({ label: "N/A", variant: "outline" })
  })
})

describe("I-106 MacroI106FiscalDivergenceCard rendering and resilience", () => {
  test("renders US vs G7 impulse spread, (WEO Forecast) label, glossary terms, and zero raw enums", () => {
    const htmlEn = renderWithProviders(
      <MacroI106FiscalDivergenceCard
        isId={false}
        deepBundles={{ g8_fiscal_divergence: SAMPLE_FISCAL_BUNDLE }}
      />
    )
    expect(htmlEn).toContain("+0.84 pp")
    expect(htmlEn).toContain("-2.85 pp")
    expect(htmlEn).toContain("(WEO Forecast)")
    expect(htmlEn).toContain("2027F")
    expect(htmlEn).toContain("IMF WEO Oct 2026")
    expect(htmlEn).toContain("CAPB Impulse")
    expect(htmlEn).toContain("Twin Balance")
    expect(htmlEn).toContain("Audit / Math")
    expect(htmlEn).toContain("Display Only")
    expect(htmlEn).toContain('tabindex="0"')
    expect(htmlEn).toContain('role="tablist"')
    expect(htmlEn).not.toContain("EXPANSIONARY")
    expect(htmlEn).not.toContain("CONSOLIDATION")
    expect(htmlEn).not.toContain("DISPLAY_ONLY")
    expect(htmlEn).not.toContain(">UNKNOWN<")

    const htmlId = renderWithProviders(
      <MacroI106FiscalDivergenceCard
        isId={true}
        deepBundles={{ g8_fiscal_divergence: SAMPLE_FISCAL_BUNDLE }}
      />
    )
    expect(htmlId).toContain("Ekspansi")
    expect(htmlId).toContain("Konsolidasi")
    expect(htmlId).toContain("Netral")
    expect(htmlId).toContain("Tampilan Saja")
    expect(htmlId).toContain("(WEO Forecast)")
    expect(htmlId).not.toContain("EXPANSIONARY")
    expect(htmlId).not.toContain("DISPLAY_ONLY")
  })

  test("renders 10Y trajectory tab with country selector and IMF provenance buttons", () => {
    const html = renderWithProviders(
      <MacroI106FiscalDivergenceCard
        isId={false}
        deepBundles={{ g8_fiscal_divergence: SAMPLE_FISCAL_BUNDLE }}
        defaultTab="trajectory"
        defaultCountry="DEU"
      />
    )
    expect(html).toContain("IMF_FISCAL:DEU_BALANCE_GDP")
    expect(html).toContain("IMF_FISCAL:DEU_DEBT_GDP")
    expect(html).toContain('aria-selected="true"')
  })

  test("degrades gracefully when g8_fiscal_divergence is missing or empty", () => {
    const nullHtml = renderWithProviders(
      <MacroI106FiscalDivergenceCard isId={false} deepBundles={null} />
    )
    expect(nullHtml).toContain("Awaiting IMF WEO G8 fiscal divergence snapshot.")

    const emptyIdHtml = renderWithProviders(
      <MacroI106FiscalDivergenceCard isId={true} deepBundles={{ g8_fiscal_divergence: { countries: [] } }} />
    )
    expect(emptyIdHtml).toContain("Menunggu data divergensi fiskal G8 dari IMF WEO.")
  })

  test("MacroTreasuryFiscalPanel mounts MacroI106FiscalDivergenceCard inside liq_fiscal section", () => {
    const html = renderWithProviders(
      <MacroTreasuryFiscalPanel
        isId={false}
        bundles={undefined}
        deepBundles={{ g8_fiscal_divergence: SAMPLE_FISCAL_BUNDLE }}
        fiscalRaw={[]}
      />
    )
    expect(html).toContain("US Treasury Auctions, Debt Cost &amp; Primary Dealer Inventory")
    expect(html).toContain("G8 Fiscal Policy Divergence (IMF WEO CAPB &amp; Twin Deficits)")
    expect(html).toContain("+0.84 pp")
  })
})
